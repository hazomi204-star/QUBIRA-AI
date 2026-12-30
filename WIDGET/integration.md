# QUBIRA assistant widget integration

## Staged Worker version
- Worker: `nova`
- Custom domain: `qubera.us.ci`
- Version: 25
- Version ID: `63e399cf-9841-4bbe-a18f-1e66be4da508`
- State: uploaded successfully, **not deployed**
- Routes added to the staged source: `/assistant/widget.js`, `/assistant/widget.css`, and `/assistant/knowledge.json`.
- Injection scope: QUBERA home page, HTML page handlers and QUBERA FILE pages under `/tools/`.

## Behaviour
- Floating launcher and responsive assistant panel.
- Arabic-first interface and quick prompts.
- Local, retrieval-only search over the initial QUBERA knowledge catalog.
- Source links shown with matched answers.
- No external model provider, chat-history storage or account-data retrieval.

## Safety and limitations
- Existing Worker bindings and static asset bundle were preserved.
- No secret values were read or changed.
- No D1 table data or KV values were read or modified.
- No production deployment, DNS change or permission change was made.
- Worker Version URLs were observed as disabled; the uploaded version is not publicly previewable through a Version URL.

## Next integration steps
1. Review the staged source and knowledge catalog.
2. Set up a restricted preview or staging Worker before testing the widget.
3. Run smoke tests for the home page, /tools pages, widget routes and existing account/API routes.
4. Deploy only after preview checks and explicit approval.
5. Replace the embedded starter catalog with a repeatable build that syncs versioned repository knowledge into R2 or another approved store.

## QUBERA-only identity and scope policy (review-branch update)
- The assistant's product identity is QUBERA's in-site guide; this is a service role, not a claim of consciousness or emotion.
- The system policy now requires a scope check before retrieval or generation.
- Clearly unrelated questions must receive a short refusal in the visitor's language, with the default Arabic wording defined in `BRAIN/assistant-system.md`.
- Mixed requests may receive only the QUBERA-related portion; ambiguous relevance should trigger one clarification.
- A conservative scope helper and focused tests have been added to `ENGINE/retrieval.js` and `ENGINE/retrieval.test.mjs`.
- Local smoke check passed 6 scope examples. GitHub Actions for the latest head commit has not yet returned a run.
- **Not yet integrated into the staged Worker version 25 widget.** The helper currently exists in the review branch only; the public widget remains retrieval-only and version 25 remains undeployed.
- Next: wire the scope gate into the actual widget request handler before knowledge retrieval, add end-to-end tests for mixed/ambiguous/prompt-injection inputs, then stage a new Worker version for isolated testing.

## Latest implementation status
- A complete standalone widget implementation has been added at `WIDGET/assistant.js` on this review branch.
- It applies a scope gate before knowledge retrieval, uses page-aware intent only on known QUBERA routes, refuses unrelated requests, handles knowledge endpoint failures safely, ranks matching records and renders source links.
- The repository CI workflow now checks widget syntax and runs the retrieval/scope test suite.
- A Cloudflare Worker version upload was attempted but rejected by Cloudflare because the preserved static-assets binding requires its assets upload manifest/JWT. No Worker version was created by that attempt and no production deployment was changed.
- The staged version 25 remains unchanged; the production deployment is still on Worker version 23.
- The widget implementation is not yet live. Preserve the existing static asset bundle before attempting the next Worker version upload.

- Latest GitHub Actions run for commit `14d5823319215593cb910faec0a326863e8e0aef` completed successfully: JSON/source validation, widget JavaScript syntax check, and retrieval/scope tests all passed.
- The standalone widget is still review-branch code, not the live widget. The active Worker deployment has not been changed.

## Generative model adapter (not enabled)
- Proposed provider/model: Cloudflare Workers AI, `@cf/zai-org/glm-4.7-flash`.
- Server-side adapter: `ENGINE/workers-ai.js`; it refuses out-of-scope requests before inference, retrieves source-grounded QUBERA records, caps prompts/completions, sets `store: false`, and returns citations.
- Automated tests: `ENGINE/workers-ai.test.mjs`.
- The Worker currently has no `AI` binding. The adapter is not live and no paid inference request has been made.
- A Worker version upload cannot proceed safely until the existing static assets binding is preserved with the correct asset upload manifest/JWT.


## Floating launcher and instant diagnostics
- The assistant launcher is a fixed circular button at the bottom-right of the page; the chat panel opens on click and closes with its close button or Escape. It is not rendered as an always-open chat window.
- The widget includes a **فحص** action in the panel header. It checks recorded JavaScript errors, unhandled Promise rejections, failed assistant knowledge requests, broken images, and stylesheet load failures.
- Diagnostic history is kept only in the current page memory (up to 40 recent events). The report is shown locally inside the widget; it is not transmitted to a third party and query strings are removed from resource URLs.
- The monitor starts when the widget script is loaded and records errors that happen afterward. A manual scan reports the current page state; it is not a continuous remote uptime monitor.
- Regression tests now cover Arabic homepage login and account-recovery intent so these requests are not incorrectly rejected as out of scope.
- The current changes are on the review branch only. The live Worker still needs an asset-preserving version upload and isolated preview before deployment.


## Isolated live preview
- Preview Worker: `qubera-assistant-preview` (separate from production Worker `nova`).
- Test URL: https://qubera-assistant-preview.qubera.workers.dev/
- Health URL: https://qubera-assistant-preview.qubera.workers.dev/health
- The preview serves the review-branch widget and 26 public knowledge records. Privileged admin, personal API-token and account-security records are excluded.
- This preview has no production domain route, no production D1/KV bindings, and no AI binding. It is retrieval-only and isolated from the production Worker.
- Live smoke check: landing page returned the QUBERA preview page; `/health` returned `ok: true`; `/assistant/knowledge.json` returned 26 records; `/assistant/widget.js` returned the widget script.
- Production Worker `nova` was not changed. The main-site integration still requires a separate asset-preserving upload and staged validation.
