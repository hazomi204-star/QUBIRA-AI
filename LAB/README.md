# QUBIRA AI Lab

Isolated preview Worker: `qubera-ai-lab`.

## Runtime
- Cloudflare Workers AI binding: `AI`
- Model: `@cf/meta/llama-4-scout-17b-16e-instruct`
- Routes: `GET /`, `GET /health`, `POST /api/chat`
- Public preview: https://qubera-ai-lab.qubera.workers.dev/
- Version preview: https://325dd4bb-qubera-ai-lab.qubera.workers.dev/

## Important status
This is a live inference playground using a hosted base model with QUBIRA system instructions. It is **not a trained QUBIRA foundation model** and does not have a LoRA adapter attached. A direct Workers AI inference smoke test returned an Arabic text completion successfully. Browser end-to-end testing of the hosted page has not yet been completed.

The Worker is separate from the existing preview and production services. No DNS, production routes, datasets, or existing knowledge files were changed. The request limiter is an in-memory best-effort guard and resets when an isolate restarts; it is not a substitute for a durable rate-limit binding.

## Next model-development steps
1. Add reviewed, rights-cleared Arabic and multilingual examples to the SFT pipeline.
2. Build an Arabic held-out benchmark and contamination checks.
3. Run LoRA training on a CUDA GPU runner.
4. Evaluate quality, safety, and latency against the base model.
5. Only after explicit review, attach a trained adapter to a separate staging Worker.
