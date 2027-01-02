# QUBERA AI — Training data preparation

This directory contains a small, source-aware Arabic supervised fine-tuning seed set.

## Important status

`dataset_preparation_only`: the examples are prepared for review. No model training has run and no model weights have changed. The current Workers AI proposal is an inference configuration, not a fine-tuning backend.

## Dataset

- `sft-seed.jsonl`: chat-format examples with provenance labels and review flags.
- `config.json`: requirements for selecting a compatible base model and training backend.

## Before training

1. Verify each answer against current QUBERA first-party documentation and repository state.
2. Remove secrets, personal data, stale claims, duplicates, and unsupported capabilities.
3. Add diverse Arabic dialect and English examples only when reviewed.
4. Create topic-separated train, validation, and test splits to prevent leakage.
5. Select a licensed open-weight base model and a compatible GPU training environment.
6. Run a small pilot, compare with the baseline, and evaluate grounding, refusal boundaries, prompt injection, privacy, and multilingual quality.
7. Keep the trained artifact private until evaluation passes; deploy only through a separately approved preview.

Synthetic routing examples are not factual answer targets and must not be merged into this supervised-answer dataset without labeling and review.


## QUBIRA Nerve (runtime learning architecture)

The Nerve architecture is implemented separately from weight training. It activates reviewed explanation records and reusable capability-library references at inference time, then supplies only the relevant evidence to the response engine. This is designed to keep the runtime lightweight and avoid loading a large corpus into each request.

- Architecture: `NERVE/architecture.json`
- Runtime: `ENGINE/nerve.js`
- Tests: `ENGINE/nerve.test.mjs`

This is not a claim that model weights have been trained or that a new foundation model has been created. It is a concrete, testable knowledge-and-tool orchestration approach. The current response generator still depends on an enabled AI binding; without it, the assistant uses its fallback response policy.


## Natural Instructions review corpus

- `natural-instructions-review.jsonl` contains 85 source-attributed task examples exported from the pinned pilot.
- Each record retains task ID, source file SHA, source commit, definition, language, task-level license, attribution, and positive/negative label.
- Records are marked `training_eligible: false` and `review_status: pending_human_review`.
- This is an import and review artifact, not a trained model or verified ground truth.
- CC BY-SA and Apache-licensed task examples retain their distinct terms. Confirm upstream dataset terms and attribution requirements before any weight-training run.


## Hugging Face streaming intake

The pinned source registry is `TRAINING/huggingface-stream-sources.json`. Its three inspected public datasets are:

- Open-Orca/OpenOrca — MIT metadata; 4,233,923 rows reported in the default train split.
- HuggingFaceTB/smollm-corpus — ODC-BY metadata; 236,980,453 rows across its three configs. The exporter uses only the text-bearing Cosmopedia v2 and FineWeb-Edu-dedup configs; python-edu is excluded because its viewer schema exposes repository/path metadata, not source code text.
- NousResearch/hermes-function-calling-v1 — Apache-2.0 metadata; 11,578 rows across five configs.

The exact Hub revisions and observed schemas are pinned in the registry. The source metadata was inspected through Hugging Face; row-preview requests were rejected by the Hub during this pass, so sample-level quality has not yet been verified.

Run a bounded streaming export from the repository root:

```sh
python -m pip install "datasets==3.6.0"
python scripts/stream-huggingface.py --max-records-per-config 100 --acknowledge-review-only
```

This uses `streaming=True`, limits reads to the requested sample cap, deduplicates by SHA-256, applies conservative email/secret-pattern exclusion, and writes review-only candidates plus a manifest under `artifacts/`. It does not download the full corpora, train weights, or add records to runtime retrieval. The manual GitHub Actions workflow `.github/workflows/stream-huggingface-review.yml` can produce a short-lived review artifact; it is not scheduled and does not start training.

Every exported row is marked `training_eligible: false` and `runtime_facts_eligible: false`. Human license, privacy, quality, deduplication and split review is required before training or runtime indexing. Dataset-level license metadata is not a substitute for reviewing upstream component terms.
