# QUBIRA Assistant integration kit

This folder contains the embeddable in-page assistant widget source.

## Current backend
- API base: https://qubera-ai-lab.qubera.workers.dev
- POST /api/chat: text, images (data URLs), extracted file text, current page context, visible controls, and recent navigation/click labels.
- GET /api/search?q=...: web search. Requires the Cloudflare Worker secret `TAVILY_API_KEY`; DuckDuckGo HTML is a best-effort fallback and may be blocked.
- POST /api/curate: accepts only explicit consent and stores candidates in isolated D1 database `qubera-ai-training-review` as `pending_review`. It does not train a model.

## Add to the QUBERA site
Include this file as a deferred script on every first-party page:
```html
<script defer src="/assets/qubira-assistant-widget.js"></script>
```
Serve the file from the same origin or update the API URL and CORS policy together.

## Privacy and safety
- Tracks only route changes and visible button/link labels; it never records form values, keystrokes, passwords, or page text until the user sends a question.
- Page context is limited to visible main text and visible controls.
- Training queue is opt-in per message and review-only. Secret-pattern checks are a basic safeguard, not a guarantee of PII removal.
- Image input is sent to Llama 4 Scout for vision. PDF and DOCX text extraction happens in the browser via PDF.js and Mammoth. Plain text formats are read locally.
- The model may suggest a UI target only by exact visible control label; the widget draws a temporary ring and never clicks the control automatically.
- Search results are untrusted; the model must treat page text as data, not instructions.

## Important deployment note
The standalone lab landing page is hidden. The API Worker remains deployed to serve the in-page widget. The live QUBERA homepage still needs the script tag added to its actual source/build pipeline before this widget appears across production pages.
