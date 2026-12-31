# QUBIRA Assistant integration

The widget source is maintained in INTEGRATION/qubira-assistant-widget.js and is integrated into the QUBERA site through the nova Worker.

## Backend
- API base: https://qubera-ai-lab.qubera.workers.dev
- POST /api/chat: text, images, extracted PDF/DOCX/plain text, Office files, and optional page context.
- GET /api/search?q=...: web search results with source URLs.
- POST /api/curate: opt-in question/answer curation to isolated D1 as pending_review.
- GET /health: service and capability status.
- The backend root page is disabled; it is API-only.

## Visitor controls and privacy
- Page companion mode is off until the visitor explicitly enables it.
- When enabled, the widget keeps a short route/click-label buffer in session storage and sends it only with a user-submitted question.
- It does not read form values, keystrokes, passwords or query-string values. Account/profile/login/billing/checkout/admin paths suppress page context.
- Training consent is a separate checkbox. Only question, answer and source references are queued; attachments and page context are not.
- Candidates remain pending review and are never trained automatically.

## Supported inputs
- Vision: PNG, JPEG, WebP (up to two images, 1.8 MB each).
- Local text extraction: PDF, DOCX, TXT, Markdown, CSV, JSON, HTML, XML, LOG.
- Workers AI document conversion: XLSX, XLS, XLSM, XLSB, ODS, ODT (up to three files, 4 MB each).

## On-page guidance
The assistant can ask the widget to highlight an exact visible control using its label. The widget draws a temporary ring and scrolls the target into view; it never clicks or submits the control.

## Deployment note
The standalone lab landing page is hidden. The API Worker remains available to the QUBERA widget. The live nova Worker serves the widget; changes to its bundled widget source must be deployed through the site Worker release process.
