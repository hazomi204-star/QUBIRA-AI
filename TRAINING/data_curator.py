#!/usr/bin/env python3
"""Bounded Hugging Face streaming intake. Output is review-only, never training-ready."""
from __future__ import annotations
import argparse, hashlib, json, re
from pathlib import Path
from typing import Any, Callable, Iterable

ALLOWED_LICENSES = {"mit", "apache-2.0", "bsd-3-clause", "cc0-1.0", "cc-by-4.0"}
EMAIL = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.I)
PHONE = re.compile(r"(?<!\w)(?:\+?\d[\d .()\-]{7,}\d)(?!\w)")
SECRET = re.compile(r"(?i)(api[_ -]?key|access[_ -]?token|password|secret)\s*[:=]\s*\S+")
def normalize_text(value: str) -> str:
    return " ".join(value.casefold().split())
def contains_sensitive_data(text: str) -> bool:
    return bool(EMAIL.search(text) or PHONE.search(text) or SECRET.search(text))
def extract_text(record: dict[str, Any]) -> str:
    if isinstance(record.get("text"), str): return record["text"].strip()
    if isinstance(record.get("instruction"), str):
        parts=[record["instruction"], record.get("input", ""), record.get("output", "")]
        return "\n".join(str(x).strip() for x in parts if isinstance(x,str) and x.strip())
    messages=record.get("messages")
    if isinstance(messages,list):
        return "\n".join(str(m.get("content","")) for m in messages if isinstance(m,dict) and isinstance(m.get("content"),str))
    return ""
def license_is_approved(value: Any) -> bool:
    if not isinstance(value,str): return False
    return value.strip().casefold() in ALLOWED_LICENSES
def curate_records(records: Iterable[dict[str,Any]], *, dataset_id: str, revision: str,
                   license_id: str, limit: int = 500, min_chars: int = 8) -> list[dict[str,Any]]:
    if not license_is_approved(license_id):
        raise ValueError("dataset license is missing or not on the approved SPDX allowlist")
    if not 1 <= limit <= 5000: raise ValueError("limit must be between 1 and 5000")
    output=[]; seen=set()
    for record in records:
        if len(output)>=limit: break
        if not isinstance(record,dict): continue
        text=extract_text(record)
        if len(text)<min_chars or contains_sensitive_data(text): continue
        digest=hashlib.sha256(normalize_text(text).encode("utf-8")).hexdigest()
        if digest in seen: continue
        seen.add(digest)
        output.append({"text":text,"dataset_id":dataset_id,"dataset_revision":revision,
            "license":license_id,"source_record_sha256":digest,
            "review_status":"pending_human_review","training_eligible":False})
    return output
def write_jsonl(rows: list[dict[str,Any]], output: str | Path) -> int:
    path=Path(output);path.parent.mkdir(parents=True,exist_ok=True)
    with path.open("w",encoding="utf-8") as handle:
        for row in rows: handle.write(json.dumps(row,ensure_ascii=False,sort_keys=True)+"\n")
    return len(rows)
def run_curation(dataset_id: str, revision: str, split: str, limit: int, output: str,
                 *, metadata_loader: Callable, stream_loader: Callable) -> int:
    info=metadata_loader(dataset_id,revision)
    actual_revision=getattr(info,"sha",None) or revision
    card=getattr(info,"card_data",None) or getattr(info,"cardData",None) or {}
    license_id=card.get("license") if isinstance(card,dict) else getattr(card,"license",None)
    if not license_is_approved(license_id): raise ValueError("dataset license metadata is absent or not approved")
    records=stream_loader(dataset_id,split,actual_revision)
    rows=curate_records(records,dataset_id=dataset_id,revision=actual_revision,license_id=license_id,limit=limit)
    return write_jsonl(rows,output)
def main() -> None:
    parser=argparse.ArgumentParser(description="Stream a bounded licensed dataset into a review-only staging file.")
    parser.add_argument("--dataset-id",required=True);parser.add_argument("--revision",default="main")
    parser.add_argument("--split",default="train");parser.add_argument("--limit",type=int,default=500)
    parser.add_argument("--output",default="TRAINING/staging_dataset.jsonl")
    args=parser.parse_args()
    from datasets import load_dataset
    from huggingface_hub import HfApi
    api=HfApi()
    def metadata_loader(dataset_id,revision): return api.dataset_info(dataset_id,revision=revision)
    def stream_loader(dataset_id,split,revision):
        return load_dataset(dataset_id,split=split,revision=revision,streaming=True)
    count=run_curation(args.dataset_id,args.revision,args.split,args.limit,args.output,
                       metadata_loader=metadata_loader,stream_loader=stream_loader)
    print(json.dumps({"status":"review_only","records":count,"output":args.output,"training_started":False}))
if __name__=="__main__": main()
