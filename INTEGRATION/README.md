# QUBIRA Assistant integration

The widget source is maintained in INTEGRATION/qubira-assistant-widget.js. The current production site serves /assistant/widget.js and /assistant/widget.css through the nova Worker.

## Live backend
- API base: https://qubera-ai-lab.qubera.workers.dev
- POST /api/chat: text, image inputs, extracted PDF/DOCX/plain text, and optional page context.
- GET /api/search?q=...: web search results with source URLs.
- POST /api/curate: opt-in question/answer curation to isolated D1 as pending_review.
- GET /health: service and capability status.
- The backend root page is disabled; it is API-only.

## Live visitor experience
- The current deployed widget supports image attachments, PDF/DOCX and common text files, web search, page context, recent route/click labels, and a temporary visual ring around a target control.
- The live widget currently sends its limited page context with a submitted question. The backend filters common contact/secret patterns and suppresses context on account/profile/login/billing/checkout/admin paths.
- Training consent is a separate checkbox. Only question, answer and source references are queued; attachments and page context are not included in training candidates.
- Candidates remain pending review and are never trained automatically.

## New source revision not yet released to nova
- Adds an explicit opt-in switch for page companion mode.
- Fixes current-heading detection and removes query-string values from navigation tracking.
- Adds Office attachments (XLSX, XLS, XLSM, XLSB, ODS, ODT) using Workers AI document conversion.
- The source passes the GitHub syntax-validation workflow, but this updated widget bundle has not yet been deployed to the production nova Worker. Do not treat those three changes as live.

## On-page guidance
The widget can ask the browser to highlight an exact visible control using its label. It draws a temporary ring and scrolls the target into view; it never clicks or submits the control. End-to-end click-through guidance still needs a browser POST test.

## Site QA
The homepage is reachable. The /tools/ application currently reports that it did not finish starting during external QA, so assistant availability on that app page and full site-wide injection still need a separate production release and verification.
