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
