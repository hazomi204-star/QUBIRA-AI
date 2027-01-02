#!/usr/bin/env python3
"""Stream bounded public HF dataset samples into review-only QUBIRA candidates.

No full corpus download, model training, or runtime indexing is performed.
Requires: pip install datasets==3.6.0
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from itertools import islice
from pathlib import Path
from typing import Any

from datasets import load_dataset

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "TRAINING" / "huggingface-stream-sources.json"
EMAIL_RE = re.compile(r"\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b", re.I)
SECRET_RE = re.compile(r"(?i)(api[_-]?key|access[_-]?token|password)\\s*[:=]\\s*[^\\s]{8,}")

def stringify(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value.strip()
    return json.dumps(value, ensure_ascii=False, sort_keys=True)

def normalize_record(source: dict, config: dict, row: dict) -> dict | None:
    repo = source["repo"]
    messages: list[dict[str, str]] = []
    text = ""
    if repo == "Open-Orca/OpenOrca":
        system = stringify(row.get("system_prompt"))
        question = stringify(row.get("question"))
        answer = stringify(row.get("response"))
        if system:
            messages.append({"role": "system", "content": system})
        if question:
            messages.append({"role": "user", "content": question})
        if answer:
            messages.append({"role": "assistant", "content": answer})
    elif repo == "HuggingFaceTB/smollm-corpus":
        prompt = stringify(row.get("prompt"))
        body = stringify(row.get("text"))
        if prompt:
            messages.append({"role": "user", "content": prompt})
        if body:
            messages.append({"role": "assistant" if prompt else "document", "content": body})
        text = body
    elif repo == "NousResearch/hermes-function-calling-v1":
        turns = row.get("conversations") or []
        role_map = {"human": "user", "user": "user", "gpt": "assistant", "assistant": "assistant", "system": "system", "tool": "tool", "function": "tool"}
        for turn in turns:
            if not isinstance(turn, dict):
                continue
            role = role_map.get(str(turn.get("from", "")).lower())
            content = stringify(turn.get("value"))
            if role and content:
                messages.append({"role": role, "content": content[:12000]})
        tools = stringify(row.get("tools"))
        if tools:
            messages.append({"role": "tool_schema", "content": tools[:12000]})
    if not messages and not text:
        return None
    joined = "\\n".join(f"{m['role']}: {m['content']}" for m in messages) or text
    if len(joined) < 40 or len(joined) > 40000:
        return None
    if EMAIL_RE.search(joined) or SECRET_RE.search(joined):
        return None
    digest = hashlib.sha256(joined.encode("utf-8")).hexdigest()
    return {
        "sample_id": f"{source['id']}:{config['name']}:{digest[:16]}",
        "source_dataset": repo,
        "source_revision": source["revision"],
        "source_config": config["name"],
        "source_split": config["split"],
        "source_license": source["license"],
        "source_url": source["url"],
        "source_record_id": stringify(row.get("id"))[:200],
        "content_sha256": digest,
        "language": "en",
        "purpose": config["purpose"],
        "messages": messages,
        "text": text[:30000],
        "quality_status": "pending_review",
        "trust": "untrusted_external_candidate",
        "training_eligible": False,
        "runtime_facts_eligible": False
    }

def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--max-records-per-config", type=int, default=100)
    parser.add_argument("--output", type=Path, default=ROOT / "artifacts" / "hf-stream-candidates.jsonl")
    parser.add_argument("--manifest-output", type=Path, default=ROOT / "artifacts" / "hf-stream-manifest.json")
    parser.add_argument("--acknowledge-review-only", action="store_true")
    args = parser.parse_args()
    if not args.acknowledge_review_only:
        parser.error("Pass --acknowledge-review-only; this exporter never approves data for training.")
    if not 1 <= args.max_records_per_config <= 5000:
        parser.error("--max-records-per-config must be between 1 and 5000")

    catalog = json.loads(MANIFEST.read_text(encoding="utf-8"))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    seen: set[str] = set()
    counts = []
    total = 0
    with args.output.open("w", encoding="utf-8") as out:
        for source in catalog["sources"]:
            for config in source["configs"]:
                stream = load_dataset(
                    source["repo"],
                    config["name"],
                    split=config["split"],
                    revision=source["revision"],
                    streaming=True
                )
                scanned = 0
                accepted = 0
                for row in islice(stream, args.max_records_per_config):
                    scanned += 1
                    candidate = normalize_record(source, config, row)
                    if candidate is None or candidate["content_sha256"] in seen:
                        continue
                    seen.add(candidate["content_sha256"])
                    out.write(json.dumps(candidate, ensure_ascii=False) + "\\n")
                    accepted += 1
                    total += 1
                counts.append({
                    "dataset": source["repo"],
                    "revision": source["revision"],
                    "config": config["name"],
                    "scanned": scanned,
                    "accepted": accepted,
                    "status": "review_only_candidates"
                })
    report = {
        "schema_version": "1.0.0",
        "created_by": "scripts/stream-huggingface.py",
        "total_candidates": total,
        "unique_content_hashes": len(seen),
        "sources": counts,
        "training_started": False,
        "runtime_index_updated": False,
        "review_required": True
    }
    args.manifest_output.parent.mkdir(parents=True, exist_ok=True)
    args.manifest_output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
