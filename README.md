# QUBIRA-AI

Source-grounded external knowledge, retrieval engine and operating policy for the QUBIRA in-site assistant.

> This repository stores **retrievable external knowledge and agent policy**. It does not contain model weights and does not train or alter a foundation model.

## Principles
- Prefer first-party QUBERA pages, owned repositories, authorized read-only Cloudflare observations, and official vendor documentation.
- Every factual record identifies its sources, observation date, confidence, scope, and schema version.
- Keep verified facts, observations, proposals, inferences, and unknowns distinct.
- Never collect credentials, personal data, private account content, or cross-site browsing activity.
- Do not deploy, change DNS, edit secrets, change access policies, or mutate production databases without a separate authorized workflow.
- Submit changes on review branches and pull requests.

## Layout
- `BRAIN/` — system instructions, research policy and agent workflow.
- `MANIFEST/` — versioned knowledge schema and index.
- `SOURCES/` — source register and provenance.
- `KNOWLEDGE/` — platform snapshots, website catalog and scale architecture.
- `ENGINE/` — portable retrieval engine and tests.
- `WIDGET/` — site integration notes.
- `reports/` — dated research reports.
- `scripts/validate.mjs` — dependency-free JSON and reference validation.

## Validate
Requires Node.js 20+:
```sh
node scripts/validate.mjs
node --test ENGINE/retrieval.test.mjs
```

## Current assistant state
The first QUBERA widget version was uploaded to Cloudflare Worker `nova` as version 25, but it was **not deployed**. It uses a small, source-grounded knowledge catalog and retrieval only. A generative model is not connected yet.

Large knowledge corpora should use object storage and retrieval indexing. Do not add synthetic or duplicated data to reach a target file size.
