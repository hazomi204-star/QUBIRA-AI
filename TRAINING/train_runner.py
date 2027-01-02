#!/usr/bin/env python3
"""Reproducible, explicitly gated LoRA / experimental MeZO runner."""
from __future__ import annotations
import argparse, hashlib, json, subprocess, sys
from datetime import datetime, timezone
from pathlib import Path
def sha256_file(path: Path) -> str:
    digest=hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda:handle.read(1024*1024),b""): digest.update(block)
    return digest.hexdigest()
def load_approved_jsonl(path: Path, *, require_messages: bool = False) -> list[dict]:
    rows=[]
    with path.open(encoding="utf-8") as handle:
        for number,line in enumerate(handle,1):
            if not line.strip(): continue
            row=json.loads(line)
            if row.get("training_eligible") is not True or row.get("review_status")!="approved":
                raise ValueError(f"{path}:{number} is not human-approved for training")
            if require_messages:
                messages=row.get("messages")
                if not isinstance(messages,list) or not messages or not all(isinstance(m,dict) and isinstance(m.get("role"),str) and isinstance(m.get("content"),str) for m in messages):
                    raise ValueError(f"{path}:{number} must contain approved chat messages for LoRA")
            elif not isinstance(row.get("text"),str) or not row["text"].strip():
                raise ValueError(f"{path}:{number} has no training text")
            rows.append(row)
    if not rows: raise ValueError(f"no approved records in {path}")
    return rows
def mezo_step(model, batch, *, epsilon: float, learning_rate: float, seed: int, max_parameters: int):
    """Two-point MeZO update for deliberately small models; no autograd/backprop."""
    import torch
    params=[p for p in model.parameters() if p.requires_grad]
    count=sum(p.numel() for p in params)
    if count>max_parameters: raise ValueError(f"MeZO parameter cap exceeded: {count} > {max_parameters}")
    generator=torch.Generator(device="cpu").manual_seed(seed)
    noises=[]
    with torch.no_grad():
        for param in params:
            noise=(torch.randint(0,2,param.shape,generator=generator,dtype=torch.int8).to(param.device,param.dtype)*2-1)
            param.add_(noise,alpha=epsilon);noises.append(noise)
    try:
        plus=float(model(**batch).loss.detach().cpu())
        with torch.no_grad():
            for param,noise in zip(params,noises): param.add_(noise,alpha=-2*epsilon)
        minus=float(model(**batch).loss.detach().cpu())
    finally:
        with torch.no_grad():
            for param,noise in zip(params,noises): param.add_(noise,alpha=epsilon)
    directional=(plus-minus)/(2*epsilon)
    with torch.no_grad():
        for param,noise in zip(params,noises): param.add_(noise,alpha=-learning_rate*directional)
    return {"loss_plus":plus,"loss_minus":minus,"directional_estimate":directional,"parameter_count":count}
def write_manifest(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(payload,ensure_ascii=False,indent=2,sort_keys=True)+"\n",encoding="utf-8")
def run(args) -> dict:
    output=Path(args.output_dir);output.mkdir(parents=True,exist_ok=True)
    if args.method=="lora":
        data_dir=Path(args.data_dir)
        for split in ("train","validation"):
            load_approved_jsonl(data_dir/f"{split}.jsonl",require_messages=True)
        command=[sys.executable,"training/train_lora.py","--model-id",args.model_id,
            "--data-dir",str(data_dir),"--output-dir",str(output),"--epochs",str(args.epochs),
            "--batch-size",str(args.batch_size),"--learning-rate",str(args.learning_rate)]
        subprocess.run(command,check=True)
        method_metrics={"runner":"existing_lora_trainer","status":"completed"}
        dataset_hashes={s:sha256_file(data_dir/f"{s}.jsonl") for s in ("train","validation")}
    else:
        data_file=Path(args.dataset)
        rows=load_approved_jsonl(data_file)
        import torch
        from transformers import AutoModelForCausalLM,AutoTokenizer
        tokenizer=AutoTokenizer.from_pretrained(args.model_id,use_fast=True)
        model=AutoModelForCausalLM.from_pretrained(args.model_id)
        model.to("cuda" if torch.cuda.is_available() else "cpu")
        model.eval();history=[]
        for epoch in range(args.epochs_int):
            for index,row in enumerate(rows):
                batch=tokenizer(row["text"],return_tensors="pt",truncation=True,max_length=args.max_length)
                batch={k:v.to(next(model.parameters()).device) for k,v in batch.items()}
                batch["labels"]=batch["input_ids"].clone()
                history.append(mezo_step(model,batch,epsilon=args.mezo_epsilon,learning_rate=args.learning_rate,
                    seed=args.seed+epoch*len(rows)+index,max_parameters=args.max_parameters))
        model.save_pretrained(output/"mezo-model",safe_serialization=True);tokenizer.save_pretrained(output/"mezo-model")
        method_metrics={"runner":"experimental_two_point_mezo","steps":len(history),
            "mean_loss_plus":sum(x["loss_plus"] for x in history)/len(history) if history else None,
            "max_parameters":args.max_parameters}
        dataset_hashes={"dataset":sha256_file(data_file)}
    manifest={"schema_version":1,"status":"completed","created_at":datetime.now(timezone.utc).isoformat(),
        "method":args.method,"model_id":args.model_id,"dataset_sha256":dataset_hashes,
        "hyperparameters":{"epochs":args.epochs if args.method=="lora" else args.epochs_int,
            "learning_rate":args.learning_rate,"seed":args.seed,"max_length":args.max_length,
            "mezo_epsilon":args.mezo_epsilon,"max_parameters":args.max_parameters},
        "output_dir":str(output),"metrics":method_metrics,
        "weights_sha256":{p.name:sha256_file(p) for p in output.rglob("*") if p.is_file() and p.suffix in {".safetensors",".bin"}}}
    write_manifest(Path(args.manifest),manifest);return manifest
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--method",choices=["lora","mezo"],required=True);p.add_argument("--model-id",required=True)
    p.add_argument("--data-dir",default="TRAINING/approved");p.add_argument("--dataset",default="TRAINING/approved/train.jsonl")
    p.add_argument("--output-dir",default="TRAINING/output");p.add_argument("--manifest",default="TRAINING/training_manifest.json")
    p.add_argument("--epochs",type=float,default=1);p.add_argument("--epochs-int",type=int,default=1)
    p.add_argument("--batch-size",type=int,default=1);p.add_argument("--learning-rate",type=float,default=2e-4)
    p.add_argument("--max-length",type=int,default=512);p.add_argument("--mezo-epsilon",type=float,default=1e-3)
    p.add_argument("--max-parameters",type=int,default=200000);p.add_argument("--seed",type=int,default=2027)
    args=p.parse_args()
    if args.method=="mezo" and (args.epochs_int<1 or args.max_parameters<1 or args.mezo_epsilon<=0): p.error("invalid MeZO limits")
    manifest=run(args);print(json.dumps({"status":manifest["status"],"method":args.method,"manifest":args.manifest}))
if __name__=="__main__": main()
