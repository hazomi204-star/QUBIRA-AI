# QUBIRA AI Lab

A separate, lightweight browser test surface for the existing QUBIRA AI API.

## Live preview

https://qubira-ai-lab-web.qubera.workers.dev/

## Architecture

- Cloudflare Worker: `qubira-ai-lab-web`
- Chat API upstream: `https://qubera-ai-lab.qubera.workers.dev/api/chat`
- Health upstream: `https://qubera-ai-lab.qubera.workers.dev/health`
- The browser talks only to same-origin `/api/*`; the Worker proxies to the model API server-side.
- No database, paid add-on, custom domain, or user conversation persistence is added.

## Deploy

Use Wrangler from this directory:

```sh
npx wrangler deploy
```

The account's existing Workers subdomain is used; the script has no custom-domain route.

## Request contract

The proxy forwards only the expected fields: `message`, `images`, `file_text`, `web_results`, and `page_path`. It validates the message and fixes `page_path` to `/lab`.

## Model status

This is an interface and proxy, not a training job. The current model and retrieval status are read from the upstream health endpoint. Do not describe the model as fine-tuned unless a reviewed training run produces adapter weights and evaluation evidence.

## Security notes

- Never place provider secrets in browser code.
- No conversation history is persisted by this Worker.
- The upstream model service remains responsible for model-level rate limiting and safety policy.
- Keep this Worker separate from the production `nova` Worker and `qubera.us.ci` custom domain.
