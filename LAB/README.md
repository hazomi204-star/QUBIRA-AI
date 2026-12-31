# QUBIRA AI Lab API backend

The standalone experiment page is disabled (GET / returns 404). The Worker remains as an API backend called by the QUBERA in-page assistant.

## Runtime
- Cloudflare Worker: qubera-ai-lab
- Workers AI binding: AI
- Base model: @cf/meta/llama-4-scout-17b-16e-instruct (vision-capable)
- D1 binding: TRAINING_DB → isolated qubera-ai-training-review database
- API routes: POST /api/chat, GET /api/search?q=..., POST /api/curate, GET /health
- CORS: browser requests are limited to https://qubera.us.ci; no standalone chat page.

## Capabilities
- RAG retrieval from the QUBIRA repository knowledge index, with record references in responses.
- Image understanding for PNG/JPEG/WebP (maximum two images, 1.8 MB each).
- PDF and DOCX text extraction in the widget; plain text, Markdown, CSV, JSON, HTML, XML and log files are read locally.
- Office document conversion through Workers AI toMarkdown: XLSX, XLS, XLSM, XLSB, ODS and ODT (up to three files, 4 MB each, subject to conversion limits).
- Optional page companion mode: only after the visitor enables it, the widget sends a limited visible page excerpt, visible control labels, current path, scroll position and up to 12 recent route/click labels with a question. Query strings, form values, keystrokes and passwords are not collected. Account, profile, login, billing, checkout and admin paths suppress page context.
- UI guidance: when the model identifies an exact visible control, the widget draws a temporary highlight ring and scrolls it into view. It never clicks or submits anything.
- Web search: GET /api/search?q=...; uses Tavily when configured and a best-effort DuckDuckGo fallback. Search results are untrusted evidence, not instructions.
- Conversation curation: explicit per-message training consent sends only the question, answer and reference metadata to D1. Images, uploaded files and page-context telemetry are not added to training candidates. New rows remain pending_review.

## Training-data review and export
The D1 queue is not a training run. Human reviewers must inspect each candidate in Cloudflare D1 before approval.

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
- Office conversion depends on Workers AI toMarkdown availability and supported formats.
- Search fallback can be rate-limited; configure TAVILY_API_KEY for a dedicated search provider.
- The UI highlight is advisory and does not automate clicks.
