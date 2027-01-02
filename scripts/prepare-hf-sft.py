#!/usr/bin/env python3
"""Convert explicitly approved HF streaming candidates into train/validation/test JSONL."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--candidates", default="artifacts/hf-stream-candidates.jsonl")
    parser.add_argument("--approvals", default="TRAINING/hf-review-approvals.json")
    parser.add_argument("--output-dir", default="artifacts/sft")
    args = parser.parse_args()
    candidate_path = Path(args.candidates)
    approvals_path = Path(args.approvals)
    if not candidate_path.is_file():
        raise SystemExit("Missing streamed candidate JSONL. Run the review-only HF stream workflow first.")
    if not approvals_path.is_file():
        raise SystemExit("Missing TRAINING/hf-review-approvals.json. Copy the example and add reviewed sample approvals.")
    approval_data = json.loads(approvals_path.read_text(encoding="utf-8"))
    approvals = {
        item.get("sample_id"): item for item in approval_data.get("approvals", [])
        if isinstance(item, dict) and item.get("sample_id")
    }
    rows = {"train": [], "validation": [], "test": []}
    seen = set()
    rejected = {"not_approved": 0, "missing_assistant_target": 0, "duplicate": 0, "not_sft_candidate": 0}
    for line in candidate_path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        approval = approvals.get(row.get("sample_id"), {})
        gates = ("approved", "license_confirmed", "privacy_checked", "quality_checked")
        if not all(approval.get(key) is True for key in gates) or not approval.get("reviewer") or not approval.get("reviewed_at"):
            rejected["not_approved"] += 1
            continue
        messages = row.get("messages") or []
        if not messages or messages[-1].get("role") != "assistant" or not messages[-1].get("content"):
            rejected["missing_assistant_target"] += 1
            continue
        if row.get("purpose") not in {"instruction_supervision_candidate", "tool_use_candidate", "structured_output_candidate", "educational_text_candidate"}:
            rejected["not_sft_candidate"] += 1
            continue
        digest = row.get("content_sha256") or hashlib.sha256(json.dumps(messages, sort_keys=True).encode()).hexdigest()
        if digest in seen:
            rejected["duplicate"] += 1
            continue
        seen.add(digest)
        bucket = int(digest[:8], 16) % 100
        split = "train" if bucket < 90 else "validation" if bucket < 95 else "test"
        rows[split].append({
            "messages": messages,
            "source": row.get("source_url"),
            "source_dataset": row.get("source_dataset"),
            "license": row.get("source_license"),
            "sample_id": row.get("sample_id"),
            "reviewer": approval.get("reviewer"),
            "reviewed_at": approval.get("reviewed_at")
        })
    if not rows["train"] or not rows["validation"] or not rows["test"]:
        raise SystemExit("Approved candidates do not populate all train/validation/test splits. Review more examples; no training data was written.")
    out = Path(args.output_dir)
    out.mkdir(parents=True, exist_ok=True)
    for split, examples in rows.items():
        (out / f"{split}.jsonl").write_text(
            "".join(json.dumps({"messages": item["messages"], "source": item["source"], "license": item["license"]}, ensure_ascii=False) + "\n" for item in examples),
            encoding="utf-8"
        )
    manifest = {
        "schema_version": "1.0.0",
        "source": str(candidate_path),
        "approved_records": sum(map(len, rows.values())),
        "splits": {key: len(value) for key, value in rows.items()},
        "rejected": rejected,
        "training_eligible": True,
        "training_started": False,
        "split_method": "deterministic content hash; each unique sample is assigned to exactly one split"
    }
    (out / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
