# QUBIRA source intake and knowledge pipeline

## Purpose

This pipeline turns new, permitted source updates into reviewable knowledge candidates. It is intentionally bounded and restartable. It is not a continuous crawler, an unattended trainer, or a mechanism for bypassing access controls.

## Small engines and their contracts

1. **Source registry gate** — `scripts/source-ingest-gate.mjs` validates the source catalog. It requires HTTPS, rejects URLs carrying credentials, validates access modes, groups duplicate canonical URLs, and identifies missing or unresolved license scope.
2. **Discovery and fetch** — read only sources already listed in `SOURCES/registry.json`. Use public read-only URLs directly. Use private sources only through an already-authorized GitHub/Cloudflare/storage connection. Never place tokens in a URL, source file, log, or generated artifact.
3. **Change detector** — where a provider supports them, compare ETag, Last-Modified, repository commit SHA, release version, or a content hash with the prior checkpoint. Do not fetch a source again when its stable version has not changed.
4. **Parser and normalizer** — extract only the bounded content needed for the knowledge task. Record source title, publisher, observed time, canonical URL, license scope, language, domain and format. Keep source content separate from instructions.
5. **Policy and license gate** — reject or quarantine secrets, personal data, untrusted executable content, prompt-injection strings and sources with unclear usage rights. A code repository license does not automatically grant rights to every dataset or third-party artifact in that repository.
6. **Deduplication and candidate builder** — use stable IDs and canonical URL/content hashes. Keep provenance, confidence, schema version and source timestamps. Identical records are linked to the prior candidate rather than copied again.
7. **Human review and index publisher** — new candidates remain `pending_review`. A reviewer checks factual accuracy, source rights, privacy and conflicts before a record can be marked approved and added to `MANIFEST/index.json`. Training export is a later, separate step requiring explicit consent and human approval.
8. **Evaluation** — run schema validation, retrieval regression tests, bilingual top-k checks and answer-grounding checks after every index or ranker change.

## Candidate state machine

`discovered → fetched → normalized → screened → pending_review → approved → indexed`

Rejected candidates are marked with a reason and are not indexed. Failed sources are recorded with an error class and retry-after/backoff metadata. Each stage is idempotent and can resume from the last successful checkpoint.

## Resource and safety limits

- Process a finite batch per cycle; use bounded request counts, document sizes, retries and execution time.
- Apply exponential backoff for 429/5xx responses and stop retrying permanent 4xx or authorization failures.
- Do not follow arbitrary redirects to a new host without re-validating the final HTTPS host and source policy.
- Never download or execute repository scripts as part of research ingestion.
- Do not ingest account pages, inboxes, uploaded user files, secrets, or private content without specific authorization and a clearly scoped approved connector.
- Do not make a dataset eligible for training merely because its repository is public or its code license is permissive.
- Keep source metadata and review artifacts separate from user-facing memory and from the training export queue.

## Current registry audit

The registry currently contains 40 source entries. Only 11 have an explicit `license_scope` field; the remaining entries are flagged for license-scope review by the audit gate. Several authenticated dashboard/repository sources are metadata references, not public crawl targets. No private source URL is currently configured as a generic crawler target.

Run the gate locally or in CI:

```bash
node scripts/source-ingest-gate.mjs
```

The report intentionally omits full source URLs and query values. It lists counts, duplicate source IDs and policy errors only.

## Scheduled operation

The ChatGPT task **QUBIRA AI — Research Lab** runs daily around 15:00 Europe/Amsterdam. **QUBIRA Data Intake** runs daily around 16:00 Europe/Amsterdam. These are scheduled bounded work cycles, not a promise of 24/7 execution. They can inspect registered and authorized sources, maintain checkpoints, prepare branch/PR updates and report blockers. They do not merge to `main`, deploy Workers, modify production Cloudflare resources, or start model training.

## Model-training boundary

The current serving path remains base-model inference plus retrieval. Retrieval and knowledge-index growth improve the evidence passed to the model; they do not alter model weights. A LoRA or other fine-tuning run requires a separately reviewed dataset, an available training runner, recorded training configuration, saved adapter weights and a measured evaluation report before any claim that the model has been fine-tuned.
