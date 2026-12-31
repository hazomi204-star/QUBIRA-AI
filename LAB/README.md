# QUBIRA AI Lab backend

Isolated backend Worker: `qubera-ai-lab`.

## Runtime
- Cloudflare Workers AI binding: `AI`
- Model: `@cf/meta/llama-4-scout-17b-16e-instruct` (vision-capable)
- D1 binding: `TRAINING_DB` → isolated `qubera-ai-training-review` database in WEUR
- API: `POST /api/chat`, `GET /api/search?q=...`, `POST /api/curate`, `GET /health`
- Standalone landing page: hidden (GET / returns 404); this Worker is an API backend for the QUBERA in-page widget.

## Capabilities in this release
- RAG retrieval from the QUBIRA repository knowledge index.
- Image understanding for PNG/JPEG/WebP (up to 2 images, 1.8 MB each).
- Browser-side extraction of PDF and DOCX text in the integration widget; plain text formats are read locally.
- Page context and visible controls are passed only when the user sends a question. Route changes and visible click labels are kept in a short in-memory browser buffer; form values and keystrokes are never captured.
- Temporary highlight ring for a visible control when the model emits an exact visible button label. The widget never clicks controls automatically.
- Web search adapter: Tavily via the `TAVILY_API_KEY` Worker secret. DuckDuckGo HTML is a best-effort fallback and may be blocked. Until a provider key is configured, the health endpoint reports web search disabled.
- Training curation is opt-in per message and inserts candidates into D1 with `pending_review`; it does not train a model. Secret-pattern checks are basic and are not a complete PII scrubber.

## Integration files
- `INTEGRATION/qubira-assistant-widget.js`
- `INTEGRATION/README.md`

The live QUBERA homepage still needs the widget script added to its actual source/build pipeline. The backend remains isolated and does not change the `nova` production Worker or DNS.

## Training status
No LoRA adapter has been trained. The D1 queue contains review candidates only; human review, license checks, deduplication, PII review and held-out evaluation remain mandatory before any sample is promoted to SFT.
