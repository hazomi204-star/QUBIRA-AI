# QUBIRA NERVE training candidates

This directory contains review-only candidates derived from the pinned Natural Instructions snapshot.

- Source commit: 55a365637381ce7f3748fa2eac7aef1a113bbb82
- Tasks: 18
- Positive SFT candidates: 60
- Negative evaluation candidates: 25
- Bulk Instances intentionally excluded: 88187

## Files

- `natural-instructions-sft-seed.jsonl`: task definition + input + positive target output. This is a candidate dataset, not a completed training run.
- `natural-instructions-negative-eval.jsonl`: negative examples retained as rejected/incorrect candidates for human-reviewed evaluation. Never treat these outputs as correct training targets.

## Licensing

Every row retains the source task URL, source file SHA and exact task-level license. The snapshot includes CC BY 4.0, Apache 2.0 and CC BY-SA 4.0 records. Preserve attribution and all applicable share-alike obligations; do not combine or redistribute records without checking the license conditions for the intended use.

## Training status

No model weights were trained or changed by generating these files. Before training, review dataset terms, remove personal/sensitive content if present, deduplicate, validate output quality, split train/validation/test by source task to avoid leakage, and select a model/runtime with a compatible license and available compute. This artifact is not approved for automatic production training.
