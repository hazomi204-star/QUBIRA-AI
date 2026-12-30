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
