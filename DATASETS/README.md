# QUBIRA data intake and review

## Arabic first-party seed
`seeds/qubira-arabic-seed.jsonl` contains original Arabic Modern Standard Arabic examples drafted for QUBIRA review. They are **not yet approved training data**: the license marker is `QUBIRA_INTERNAL_REVIEW_REQUIRED`, and an authorized project owner must confirm ownership and training permission before promotion.

## Audit
Run:

```bash
node scripts/audit-corpus.mjs DATASETS/seeds/qubira-arabic-seed.jsonl artifacts/natural-instructions-sft-candidates.jsonl
```

The audit checks required fields, provenance, license status presence, likely secrets, personal-data flags, and exact duplicates. Passing the audit is only a structural check; it does not grant rights or certify factual quality.

## Promotion gates
1. Verify the source and exact license for every dataset and component.
2. Review samples for factual correctness, harmful content, privacy, and prompt-injection payloads.
3. Confirm permission to use the data for training and redistribution.
4. Deduplicate and split by source/task group, not random rows.
5. Keep evaluation-only material out of training.
6. Run Arabic dialect and MSA evaluations separately.
7. Record dataset revision, source commit, hashes, reviewer, and approval.

Do not treat repository code licenses as licenses for the datasets stored in those repositories. Do not assume an index or dataset card grants permission to redistribute the underlying data.
