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
The first QUBERA widget version was uploaded to Cloudflare Worker `nova` as version 25, but it was **not deployed**. It uses a small, source-grounded knowledge catalog and retrieval only. A generative model is not connected yet.

Large knowledge corpora should use object storage and retrieval indexing. Do not add synthetic or duplicated data to reach a target file size.


### NERVE reasoning and model selection

The NERVE runtime now combines direct retrieval, bounded one-hop associative activation, evidence-ranked decision support, and an approval-gated action plan. `ENGINE/model-router.js` defaults to `@cf/zai-org/glm-4.7-flash`; a stronger catalogued model can be selected only through an explicit `QUBIRA_AI_MODEL` configuration. No paid model is silently selected. The model receives a compact decision plan and is instructed not to expose hidden reasoning or perform external mutations.


### Worker runtime

`WORKER/index.js` exposes a bounded `/assistant/chat` endpoint that combines the indexed knowledge corpus, NERVE retrieval and associative memory, evidence-ranked decisions, and the configured Workers AI binding. The preview config declares the `AI` and `RATE_LIMITER` bindings. The route fails closed if rate limiting is missing, limits request size, checks browser origins, and never executes external actions. Deploy only after confirming the account's rate-limit namespace is unused and reviewing model costs; the current Cloudflare preview Worker remains unchanged until a reviewed preview deployment is explicitly approved.


## General conversation and open research expansion

- `BRAIN/conversation-policy.json` defines general-purpose safe conversation, evidence handling, language matching and approval-gated tool behavior.
- `DATASETS/conversation-patterns.json` contains original QUBIRA-authored Arabic and English seed examples, including greetings such as "هلا" and "مرحبا", thanks, identity, clarification, general questions and tool planning. These are runtime examples and regression seeds, not foundation-model training data.
- `DATASETS/catalog.json` now tracks OpenAssistant, Natural Instructions, ToolBench, DialoGLUE, DialogStudio and an instruction-dataset discovery index. Entries are catalog records only; no external training datasets have been downloaded.
- `LIBRARIES/registry.json` now catalogs Transformers.js and ONNX Runtime Web as optional inference research, plus MiniSearch pending license verification. None is claimed to be integrated.
- The response engine allows safe general questions. QUBERA-specific claims remain grounded in QUBERA evidence; general questions do not receive unrelated QUBERA retrieval snippets.
- Repository code licenses do not automatically grant rights to every linked dataset, model weight, API or derived artifact. Review upstream dataset/model terms before ingestion, redistribution or commercial use.


## Unified central causal brain and browser cloud

The canonical assistant request path is now:

1. `WORKER/index.js` accepts the protected chat request and routes it through `ENGINE/central-brain.js`.
2. `ENGINE/workers-ai.js` handles scope, language-model generation, and response review.
3. `ENGINE/nerve.js` activates the reviewed QUBIRA knowledge records and associative memory.
4. `ENGINE/causal-core.js` builds an inspectable graph from explicitly typed causal relations, flags opposing evidence and cycles, and refuses to invent causes from similarity or correlation.
5. The selected Workers AI model generates the natural-language answer using the retrieved evidence and causal graph.

The causal core is a verified runtime decision layer, not a newly trained foundation model and not a guarantee of human-like causal understanding. The language model remains the text-generation engine; the central brain coordinates its evidence, constraints, and review.

### Hugging Face data intake

Pinned source metadata and schemas are recorded in `TRAINING/huggingface-stream-sources.json` for OpenOrca, SmolLM-Corpus, and Hermes Function Calling. The streaming exporter reads bounded samples with `streaming=True`, preserves source revision/license/hash, deduplicates, and writes review-only candidates. Human approvals are required before samples can become SFT train/validation/test data. The optional LoRA workflow supports the approved Hugging Face route.

The SmolLM corpus alone reports 236,980,453 rows and hundreds of gigabytes of Parquet data. QUBIRA does not clone or download that entire corpus. The default exporter cap is 100 rows per config; a manual workflow can be run with a larger bounded cap. The intake workflow is manual, not a continuous background download.

### Current verification boundary

- GitHub Actions validation: passed for the central brain, engine tests, syntax checks, source-policy checks, and Worker dry-run.
- Hugging Face: repository metadata, revisions, licenses and dataset schemas inspected; sample streaming/export has not yet been run.
- Model weights: unchanged; no fine-tuning job has run.
- Production: no Worker deployment, DNS change, or production secret mutation has been performed.
- Browser compute: phase-1 ternary coordinator and shaders are present; WebRTC peer mesh and browser-side WebGPU pipeline initialization remain follow-up work.
