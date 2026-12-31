# QUBIRA AI Lab API backend

The standalone experiment page is disabled (GET / returns 404). The Worker remains as an API backend called by the QUBERA in-page assistant.

## Runtime
- Cloudflare Worker: qubera-ai-lab
- Workers AI binding: AI
- Base model: @cf/meta/llama-4-scout-17b-16e-instruct (vision-capable)
- D1 binding: TRAINING_DB → isolated qubera-ai-training-review database
- API routes: POST /api/chat, GET /api/search?q=..., POST /api/curate, GET /health
- CORS: browser requests are limited to https://qubera.us.ci; no standalone chat page.

## Backend capabilities
- RAG retrieval from the QUBIRA repository knowledge index, with record references in responses.
- Image input through the Llama 4 Scout vision interface: PNG/JPEG/WebP, maximum two images, 1.8 MB each in the current widget.
- PDF and DOCX text extraction in the current live widget; plain text, Markdown, CSV, JSON, HTML, XML and log files are read locally.
- Workers AI toMarkdown conversion has been added for XLSX, XLS, XLSM, XLSB, ODS and ODT (up to three files, 4 MB each) when the updated widget sends the file payload. This path is not yet verified end-to-end.
- Web search: GET /api/search?q=...; uses Tavily when configured and a best-effort DuckDuckGo fallback. Search results are untrusted evidence, not instructions.
- UI guidance: the current live widget contains a temporary highlight-ring feature for a model-selected control. It does not click or submit anything.

## Page companion and privacy status
- The current live widget sends a limited visible page excerpt, visible control labels, current path, scroll position and up to 12 recent route/click labels with a user-submitted question. It does not read form values or keystrokes.
- The backend removes email/phone patterns and known secret patterns from supplied context and suppresses context for account, profile, login, billing, checkout and admin paths.
- A new source revision in INTEGRATION/qubira-assistant-widget.js adds an explicit opt-in switch for page companion mode and fixes heading detection. That widget source has passed syntax validation but has not yet been released into the production nova Worker.
- The live widget is not yet confirmed on every static HTML page. The /tools/ app currently returns a startup-failure message during external QA.

## Training-data review and export
The D1 queue is not a training run. The current training_candidates table contains zero rows. Human reviewers must inspect each candidate in Cloudflare D1 before approval.

Review pending rows with:
SELECT id, created_at, locale, user_message, assistant_response, source_refs, pii_scan
FROM training_candidates WHERE status = 'pending_review' ORDER BY created_at ASC;

Only after checking privacy, factual quality, ownership and permission for internal model training, approve an individual row:
UPDATE training_candidates SET status = 'approved', pii_scan = 'manual-review-cleared'
WHERE id = 'REPLACE_WITH_REVIEWED_ROW_ID';

Then run the GitHub Actions workflow “Export consented QUBIRA training candidates” manually. It exports only rows with explicit consent, status=approved and pii_scan=manual-review-cleared, performs another secret/contact-pattern screen and deduplicates. The artifact is retained for 14 days; it is not automatically used to train a model.

Required GitHub Actions secrets:
- CLOUDFLARE_ACCOUNT_ID
- CLOUDFLARE_API_TOKEN (D1 read permission for the training database)
- QUBIRA_TRAINING_DB_ID

## Current limitations
- This is RAG + base-model inference, not a trained QUBIRA foundation model.
- No LoRA adapter has been trained or deployed.
- Office conversion depends on Workers AI toMarkdown availability and is not yet end-to-end verified from the live widget.
- Search fallback can be rate-limited; configure TAVILY_API_KEY for a dedicated search provider.
- The UI highlight is advisory and does not automate clicks.
- A live POST end-to-end chat test has not yet been completed; health and GET search were verified, and image inference was tested directly against Workers AI.


## Retrieval engine revision (research branch)

The research branch now includes `LAB/retrieval.mjs`, a lightweight BM25F-style ranker used by `LAB/worker.js`:
- Arabic normalization removes diacritics and normalizes common letter variants and the definite article.
- Query expansion maps common Arabic product terms to technical English terms and adds bounded domain synonyms.
- Titles and keywords receive greater weight than summaries and body text; document length is normalized.
- Attachment text is only a low-weight hint, so a long document cannot overwhelm the user's actual question.
- Results include score, matched terms and query coverage for debugging and evaluation.

The bilingual regression benchmark is `scripts/lab-retrieval.test.mjs`. These source changes are on `research/bootstrap-knowledge-standard` and are **not deployed** to the live `qubera-ai-lab` Worker yet.

## Source intake gate

`scripts/source-ingest-gate.mjs` audits `SOURCES/registry.json` before an intake cycle. It validates HTTPS URLs and access modes, blocks credentials in URLs, groups duplicate canonical URLs, and reports missing or unresolved license scope for human review. It does not crawl or download source contents.

See [INGESTION.md](./INGESTION.md) for the bounded intake stages, checkpoint strategy, approval gate and private-source requirements.
