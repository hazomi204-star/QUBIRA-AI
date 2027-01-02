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

## QUBIRA NERVE and 100-agent knowledge factory

- `BRAIN/agent-team.json` defines 100 specialist task profiles across 10 knowledge departments, coordinated by one bounded orchestrator.
- These profiles are not 100 live model instances. Parallel execution requires a deployed runner, queue, provider, budget controls and monitoring.
- `KNOWLEDGE/identity/qubera-ai.json` defines QUBIRA AI's product provenance: developed by QUBIRA (كيوبيرا), led by Zil Hazem Alomari (زيل حازم العمري), based on the project owner's explicit attribution. This refers to the QUBIRA product, integration and knowledge system, not authorship or pretraining of the upstream foundation model.
- The NERVE layer activates curated explanations, references and capability cards at request time; it does not train foundation-model weights.

## Knowledge collection and evaluation

- `.github/workflows/knowledge-harvest.yml` schedules a bounded daily refresh of public QUBERA pages and curated, license-reviewed GitHub documentation. Results are uploaded as review-only artifacts; they are not silently promoted into trusted knowledge.
- `ENGINE/agent-orchestrator.js` creates bounded specialist task plans (up to eight tasks per request) for the 100-agent registry. It does not claim to execute agents without a deployed queue runner.
- `ENGINE/agent-runner.js` executes task handlers supplied by a trusted host with bounded concurrency, isolates handler failures, and keeps results untrusted until evidence and independent review are complete. It does not create model instances or fetch sources by itself.
- `ENGINE/reasoning-engine.js` ranks activated evidence, classifies research/diagnosis/state changes, and produces inspectable next-step decisions with approval gates.
- `ENGINE/associative-memory.js` expands NERVE activation through shared curated tags, source IDs and capability references; expansion is bounded and metadata-only.
- `EVALUATION/qubira-grounded-benchmark.json` contains 24 authored Arabic evaluation prompts covering identity, technical questions, weak relevance, privacy and capability honesty.

## Current assistant state
- The isolated Cloudflare Worker `staging-worker` is deployed at https://staging-worker.qubera.workers.dev and its live `/health` endpoint reports `ok: true`, Workers AI enabled, rate limiting enabled, and 14 indexed knowledge records (checked 2027-01-02).
- The current inference model is `@cf/zai-org/glm-4.7-flash`. This is hosted model inference through Cloudflare Workers AI; it is not a QUBIRA-owned foundation model and does not imply trained QUBIRA weights.
- The staging Worker has no production route or custom domain. The older `nova` preview/widget deployment is a separate historical deployment and is not the active staging endpoint.
- LoRA is currently disabled (`lora_enabled: false`). No QUBIRA fine-tuning run has completed and no new model weights have been produced.

Large knowledge corpora should use object storage and retrieval indexing. Do not add synthetic or duplicated data to reach a target file size.


### NERVE reasoning and model selection

The NERVE runtime now combines direct retrieval, bounded one-hop associative activation, evidence-ranked decision support, and an approval-gated action plan. `ENGINE/model-router.js` defaults to `@cf/zai-org/glm-4.7-flash`; a stronger catalogued model can be selected only through an explicit `QUBIRA_AI_MODEL` configuration. No paid model is silently selected. The model receives a compact decision plan and is instructed not to expose hidden reasoning or perform external mutations.


### Worker runtime

`WORKER/index.js` exposes a bounded `/assistant/chat` endpoint that combines the indexed knowledge corpus, NERVE retrieval and associative memory, evidence-ranked decisions, and the configured Workers AI binding. The deployed `wrangler.staging.toml` configuration declares `AI` and `RATE_LIMITER`; the live health response confirms both bindings are active. The route fails closed if rate limiting is missing, limits request size, checks browser origins, and never executes external actions. A real POST/chat smoke test passed on 2027-01-02: the Worker returned `status: answered` from `@cf/zai-org/glm-4.7-flash` for a controlled prompt. This verifies the live inference path, not broad answer quality or production readiness. `.github/workflows/deploy-staging-worker.yml` now redeploys this isolated staging Worker on relevant `main` changes and runs the same smoke check after each deployment.


## General conversation and open research expansion

- `BRAIN/conversation-policy.json` defines general-purpose safe conversation, evidence handling, language matching and approval-gated tool behavior.
- `DATASETS/conversation-patterns.json` contains original QUBIRA-authored Arabic and English seed examples, including greetings such as "هلا" and "مرحبا", thanks, identity, clarification, general questions and tool planning. These are runtime examples and regression seeds, not foundation-model training data.
- `DATASETS/catalog.json` now tracks OpenAssistant, Natural Instructions, ToolBench, DialoGLUE, DialogStudio and an instruction-dataset discovery index. Entries are catalog records only; no external training datasets have been downloaded.
- `LIBRARIES/registry.json` now catalogs Transformers.js and ONNX Runtime Web as optional inference research, plus MiniSearch pending license verification. None is claimed to be integrated.
- The response engine allows safe general questions. QUBERA-specific claims remain grounded in QUBERA evidence; general questions do not receive unrelated QUBERA retrieval snippets.
- Repository code licenses do not automatically grant rights to every linked dataset, model weight, API or derived artifact. Review upstream dataset/model terms before ingestion, redistribution or commercial use.


## Hybrid compute, secure device mesh and verified sync
- `ENGINE/device-profiler.js` and `ENGINE/compute-router.js` provide WebGPU capability probing, numeric tensor compute, and local fallback routing. Hardware execution still requires browser/GPU smoke testing.
- `NETWORK/device-auth.js` and `NETWORK/task-scheduler.js` provide pinned-key challenge authentication and consent-gated numeric tensor dispatch over WebRTC.
- `NETWORK/verified-sync.js` signs public metadata records, stores them locally in IndexedDB, and verifies updates before optional Gun.js relay replication.

## Data curation and training
- `TRAINING/data_curator.py` streams a bounded Hugging Face sample into a review-only JSONL file after license checks and basic PII/secret filtering.
- Human approval is mandatory before training. Only records marked `training_eligible: true` and `review_status: approved` are accepted.
- `TRAINING/train_runner.py` wraps the existing LoRA trainer and provides an experimental, parameter-capped two-point MeZO runner.
- See `TRAINING/PIPELINE.md`. The manual `.github/workflows/train.yml` workflow separates public-data curation from training on a self-hosted GPU runner.


## Sprint 6 — resilience and verification
- Durable Object room metadata is persisted through storage transactions and restored when the class is reconstructed after hibernation.
- Run all JavaScript tests with Node.js 20+: `node --experimental-default-type=module --test ENGINE/*.test.mjs WORKER/*.test.mjs scripts/*.test.mjs tests/*.test.js`.
- Run Python policy tests with Python 3.11+: `python -m unittest tests.test_training_pipeline`.
- Validate the signaling Durable Object bundle without deploying: `npx wrangler@4.36.0 deploy --dry-run --config CLOUD/VIRTUAL-GPU/phase-2/wrangler.toml`.
- Staging assistant Worker deployment is a separate manual workflow. Add repository Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, then run `.github/workflows/deploy-staging-worker.yml` with confirmation `STAGING`. This Sprint does not deploy any Worker.


## Training status and next gate

- `TRAINING/review-only/` and `TRAINING/sft-seed.jsonl` contain candidates only; they are not approved ground truth.
- The LoRA workflow now requires human-reviewed `TRAINING/approved/train.jsonl`, `validation.jsonl`, and `test.jsonl` splits, each with explicit approval and source/license provenance.
- Training is pinned to `mistralai/Mistral-7B-Instruct-v0.2` for compatibility with the catalogued Cloudflare LoRA target. The current default GLM-4.7-Flash model cannot consume that Mistral adapter; runtime model selection and adapter attachment must be switched together after training and validation.
- The training workflow requires a self-hosted Linux x64 GPU runner. No approved splits are currently present in the repository, and availability of a registered self-hosted GPU runner has not been verified; therefore no training run has started.
- Never promote an adapter to staging or production until held-out evaluation, license review, secret/PII checks, and a separate deployment approval pass.
