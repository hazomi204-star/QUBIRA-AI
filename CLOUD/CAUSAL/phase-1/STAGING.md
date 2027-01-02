# Isolated staging deployment

The Sprint 1 causal brain is merged to `main`. Its first Cloudflare deployment target is the separately named `staging-worker`, not the existing preview or production Worker.

## Isolation controls

- Uses `wrangler.staging.toml` with `name = "staging-worker"`.
- Uses workers.dev only; no custom domain or production route is configured.
- Uses a separate rate-limit namespace identifier from the existing root Wrangler configuration.
- Does not bind production D1, KV, R2, Queues, Durable Objects, or other persistent resources.
- Deployment is manual only through the `Deploy QUBIRA isolated staging Worker` GitHub Actions workflow. The operator must type `STAGING`.
- The workflow performs the complete repository test suite and a Wrangler dry-run before deployment.
- Requires GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; no credentials are stored in the repository.

## Deploy

1. Add the two GitHub Actions secrets with least-privilege Workers deployment permissions.
2. Open Actions → Deploy QUBIRA isolated staging Worker → Run workflow.
3. Enter `STAGING` in the confirmation input.
4. Verify the deployment URL and call `/health`, then test `/assistant/chat` using non-sensitive test prompts.

This workflow does not deploy automatically on push or pull request. It does not modify the existing `qubera-assistant-preview` Worker or any production Worker. A staging deployment has not been run merely by merging this configuration.
