import argparse
import json
import os
from pathlib import Path

import torch
from datasets import load_dataset
from peft import LoraConfig, TaskType, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer, Trainer, TrainingArguments


def parse_args():
    p = argparse.ArgumentParser(description="Train a QUBIRA LoRA adapter from reviewed JSONL splits.")
    p.add_argument("--model-id", required=True, help="Exact Hugging Face checkpoint matching the target Workers AI base model.")
    p.add_argument("--data-dir", default="artifacts/sft")
    p.add_argument("--output-dir", default="training/output")
    p.add_argument("--epochs", type=float, default=2)
    p.add_argument("--batch-size", type=int, default=1)
    p.add_argument("--grad-accum", type=int, default=16)
    p.add_argument("--learning-rate", type=float, default=2e-4)
    p.add_argument("--max-length", type=int, default=2048)
    p.add_argument("--rank", type=int, default=8)
    p.add_argument("--target-modules", default="q_proj,v_proj")
    return p.parse_args()


def main():
    args = parse_args()
    if not torch.cuda.is_available():
        raise SystemExit("A CUDA GPU is required. No CPU fallback: training a large language model on CPU is not practical.")
    data_dir = Path(args.data_dir)
    for split in ("train", "validation"):
        if not (data_dir / f"{split}.jsonl").exists():
            raise SystemExit(f"Missing {split}.jsonl; run scripts/prepare-sft-dataset.mjs first.")
    dataset = load_dataset("json", data_files={
        "train": str(data_dir / "train.jsonl"),
        "validation": str(data_dir / "validation.jsonl")
    })

    tokenizer = AutoTokenizer.from_pretrained(args.model_id, use_fast=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    def render(example):
        messages = example["messages"]
        if hasattr(tokenizer, "apply_chat_template") and tokenizer.chat_template:
            text = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=False)
        else:
            text = "\\n".join(f'{m["role"].upper()}: {m["content"]}' for m in messages) + tokenizer.eos_token
        prompt_messages = messages[:-1]
        if hasattr(tokenizer, "apply_chat_template") and tokenizer.chat_template:
            prompt_text = tokenizer.apply_chat_template(prompt_messages, tokenize=False, add_generation_prompt=True)
        else:
            prompt_text = "\n".join(str(m["role"]).upper() + ": " + str(m["content"]) for m in prompt_messages) + "\nASSISTANT:"
        return {"text": text, "prompt_text": prompt_text}

    dataset = dataset.map(render)

    def tokenize(batch):
        encoded = tokenizer(batch["text"], truncation=True, max_length=args.max_length, padding="max_length")
        prompt_encoded = tokenizer(batch["prompt_text"], truncation=True, max_length=args.max_length, padding=False)
        labels = []
        for ids, attention, prompt_ids in zip(encoded["input_ids"], encoded["attention_mask"], prompt_encoded["input_ids"]):
            prompt_length = min(len(prompt_ids), len(ids))
            labels.append([token if (position >= prompt_length and mask) else -100 for position, (token, mask) in enumerate(zip(ids, attention))])
        encoded["labels"] = labels
        return encoded

    tokenized = dataset.map(tokenize, batched=True, remove_columns=dataset["train"].column_names)
    dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    model = AutoModelForCausalLM.from_pretrained(args.model_id, torch_dtype=dtype, device_map="auto")
    model.config.use_cache = False
    model = get_peft_model(model, LoraConfig(
        r=args.rank,
        lora_alpha=args.rank * 2,
        lora_dropout=0.05,
        bias="none",
        task_type=TaskType.CAUSAL_LM,
        target_modules=[x.strip() for x in args.target_modules.split(",") if x.strip()]
    ))
    model.print_trainable_parameters()

    training_args = TrainingArguments(
        output_dir=args.output_dir,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=1,
        gradient_accumulation_steps=args.grad_accum,
        learning_rate=args.learning_rate,
        logging_steps=10,
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=2,
        bf16=torch.cuda.is_bf16_supported(),
        fp16=not torch.cuda.is_bf16_supported(),
        gradient_checkpointing=True,
        report_to="none",
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        greater_is_better=False
    )
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=tokenized["train"],
        eval_dataset=tokenized["validation"],
        processing_class=tokenizer
    )
    trainer.train()
    output = Path(args.output_dir) / "adapter"
    output.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(output, safe_serialization=True)
    tokenizer.save_pretrained(output)
    config_path = output / "adapter_config.json"
    config = json.loads(config_path.read_text())
    config["model_type"] = getattr(model.config, "model_type", "")
    config_path.write_text(json.dumps(config, indent=2) + "\\n")
    metrics = trainer.evaluate(tokenized["validation"])
    (output / "evaluation.json").write_text(json.dumps(metrics, indent=2) + "\\n")
    print(json.dumps({"adapter_dir": str(output), "model_id": args.model_id, "metrics": metrics}, indent=2))


if __name__ == "__main__":
    main()
