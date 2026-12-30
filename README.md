# QUBIRA-AI

Source-grounded external knowledge and research foundation for the QUBIRA assistant.

> This repository stores retrievable knowledge and agent policy. It does not contain model weights and does not train or alter a foundation model.

## Principles
- Prefer first-party QUBIRA repositories, authorized read-only Cloudflare observations, and official vendor documentation.
- Every factual record identifies its sources, observation date, confidence, scope, and schema version.
- Keep verified facts, observations, proposals, inferences, and unknowns distinct.
- Never collect personal data, credentials, API tokens, private user content, or cross-site browsing activity.
- Never deploy, change DNS, edit secrets, change access policies, mutate production databases, or merge production changes.
- Submit repository changes on review branches and pull requests; sensitive changes require explicit approval.

## Layout
- `BRAIN/research-policy.json` — research and safety policy.
- `MANIFEST/knowledge-record.schema.json` — JSON Schema for knowledge records.
- `MANIFEST/index.json` — versioned record catalogue.
- `SOURCES/registry.json` — source register and provenance.
- `KNOWLEDGE/platform/overview.json` — initial platform snapshot.
- `reports/` — dated research reports.
- `scripts/validate.mjs` — dependency-free structural validation.
- `.github/workflows/validate.yml` — CI validation.

## Validate
Requires Node.js 20+: `node scripts/validate.mjs`.

## Record lifecycle
Discover source → capture URL/reference and observation date → extract supported claims → label evidence status → validate JSON and references → submit branch/PR.

## Current status
Initial inspection found only the original README on `main`. This bootstrap adds an auditable knowledge standard and a first infrastructure snapshot. It is not a complete audit of all QUBIRA services, repositories, or Cloudflare resources.
