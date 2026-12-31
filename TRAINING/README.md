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
