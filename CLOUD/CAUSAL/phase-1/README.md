# QUBIRA Causal Browser Cloud — Phase 1

This is an isolated, review-first implementation track for the browser compute coordinator and ternary arithmetic protocol. It does not replace the existing QUBIRA knowledge/retrieval engine and does not deploy itself.

## Components
- `worker/src/index.js`: Cloudflare Worker API gateway and Durable Object task queue.
- `worker/wrangler.toml`: SQLite-backed Durable Object binding.
- `browser/`: browser node UI, CPU reference implementation, WebGL2 fragment shaders and a WebGPU WGSL compute kernel.
- `protocol/task-schema.json`: versioned task contract.
- `tests/ternary.test.mjs`: dependency-free semantics and schema tests.

## Ternary semantics
Legal values are exactly `-1`, `0`, and `+1`.
- `ternary_add(a,b)` is a saturating sum: `clamp(a+b,-1,+1)`.
- `ternary_consensus(a,b)` retains equal evidence, lets non-zero evidence replace neutral zero, and resolves opposing non-zero evidence to zero while setting `conflict=true`.

These are explicit algebraic operations, not Boolean logic and not a proof of causal understanding.

## Local checks
Run from the repository root:
```sh
node --test CLOUD/CAUSAL/phase-1/tests/*.test.mjs
node --check CLOUD/CAUSAL/phase-1/worker/src/index.js
node --check CLOUD/CAUSAL/phase-1/browser/node.js
```

## Private preview configuration
Before deploying, configure Worker variables/secrets:
- `ALLOWED_ORIGIN`: the exact HTTPS origin hosting the browser page.
- `NODE_TOKEN`: a high-entropy, short-lived token used by this private prototype.

The static browser page never embeds the token. The operator must supply it interactively. Do not expose the prototype publicly with a shared long-lived token. The current coordinator uses a single configured token and is therefore a private prototype, not a public multi-tenant node enrollment service.

## Known limits
- WebGL2 shader execution is opt-in in the demo; float render-target support varies by device/driver.
- WebGPU kernel is supplied as a compute implementation, but adapter/device/pipeline setup is not yet wired into the browser UI.
- The demo defaults to a CPU reference path. It does not automatically pool GPUs, guarantee background execution, or bypass browser throttling.
- WebRTC peer exchange, CRDT synchronization, model training and weight distribution are intentionally deferred until the coordinator protocol is tested.
- No deployment, DNS change, R2 write, secret creation or production mutation is performed by this branch.
