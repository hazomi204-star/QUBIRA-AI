import argparse
import json
from pathlib import Path

import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--model-id", required=True)
    p.add_argument("--adapter-dir", default="training/output/adapter")
    p.add_argument("--test-file", default="artifacts/sft/test.jsonl")
    p.add_argument("--output", default="training/output/adapter/test-generations.jsonl")
    p.add_argument("--limit", type=int, default=100)
    p.add_argument("--max-new-tokens", type=int, default=256)
    args = p.parse_args()
    if not torch.cuda.is_available():
        raise SystemExit("CUDA GPU required for held-out adapter evaluation.")
    tokenizer = AutoTokenizer.from_pretrained(args.model_id, use_fast=True)
    dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    base = AutoModelForCausalLM.from_pretrained(args.model_id, torch_dtype=dtype, device_map="auto")
    model = PeftModel.from_pretrained(base, args.adapter_dir)
    model.eval()
    rows = [json.loads(line) for line in Path(args.test_file).read_text().splitlines() if line.strip()]
    results = []
    for row in rows[: max(1, args.limit)]:
        messages = row["messages"]
        prompt = tokenizer.apply_chat_template(messages[:-1], tokenize=False, add_generation_prompt=True)
        inputs = tokenizer(prompt, return_tensors="pt").to(model.device)
        with torch.no_grad():
            generated = model.generate(**inputs, max_new_tokens=args.max_new_tokens, do_sample=False)
        completion = generated[0][inputs["input_ids"].shape[1]:]
        prediction = tokenizer.decode(completion, skip_special_tokens=True).strip()
        results.append({
            "task_id": row.get("task_id"),
            "reference": messages[-1]["content"],
            "prediction": prediction,
            "source": row.get("source"),
            "license": row.get("license")
        })
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text("\n".join(json.dumps(x, ensure_ascii=False) for x in results) + "\n")
    print(json.dumps({"held_out_examples_generated": len(results), "output": str(output)}, indent=2))


if __name__ == "__main__":
    main()
