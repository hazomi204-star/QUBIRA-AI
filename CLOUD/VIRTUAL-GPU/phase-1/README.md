# QUBIRA Virtual SWAR Cloud — Phase 1

This directory contains a browser-side, CPU-only prototype for ternary bitboard experiments. It is not a GPU, does not create physical compute capacity, and does not synthesize learned model knowledge.

## Files

```text
CLOUD/
└── VIRTUAL-GPU/
    └── phase-1/
        ├── index.html
        ├── phantom_core.js
        ├── swar_worker.js
        ├── coi-serviceworker.js
        └── README.md
```

## What is implemented

- Ternary activations in {-1, 0, +1}.
- Packed 64-element input bitboards represented by `BigUint64Array`.
- Two bitboards for each generated ternary weight block: positive and negative.
- SWAR-style popcount using BigInt bitwise arithmetic.
- A deterministic XorShift128+ generator, seeded independently by model seed, layer index, and output row.
- A bounded Web Worker pool. SharedArrayBuffer is used only when `crossOriginIsolated === true`; otherwise execution falls back to one worker and transfers the output buffer back.
- Layer-by-layer execution with bounded widths and reuse of the activation buffer between layers.
- Optional idle-time capsule prefetching with a 50KB per-capsule limit, origin allow-list, and optional SHA-256 verification.
- A static browser demo and a COOP/COEP Service Worker for static hosts.

## Important mathematical detail

For ternary weights and ternary activations, the dot product can be computed as:

`sum(popcount(weightPositive & inputPositive | weightNegative & inputNegative) - popcount(weightPositive & inputNegative | weightNegative & inputPositive))`

This ignores zero-valued positions and counts matching signs positively and opposite signs negatively.

The implementation performs software BigInt operations and a software popcount. It does **not** complete 64 neural operations in one CPU cycle. JavaScript BigInt arithmetic may be slower than optimized native SIMD, and the worker pool competes with other browser activity.

## Phantom weights are not learned weights

The XorShift128+ stream produces reproducible synthetic ternary weights for testing the execution path. These weights are not trained, are not a compressed representation of a 70B model, and do not contain language knowledge. Regenerating a layer avoids storing its weights, but it does not eliminate the arithmetic cost. A real model requires trained parameters, a compatible tokenizer and architecture, and enough compute and memory to execute those parameters.

The current phase intentionally does not load synthetic values into the production QUBIRA inference Worker. Do not treat demo output as a model response or as evidence that QUBIRA has been trained.

## Memory bounds

- Input width is limited to 65,536 values.
- Each phantom layer is limited to 4,096 output values.
- At most 32 layers may be requested in one run.
- Capsule downloads are limited to 50KB each and 100 retained entries in the in-memory cache.
- The configured worker count is capped at 16.

These limits bound the prototype's allocations; they do not guarantee a fixed total browser memory ceiling. Browser runtime overhead, workers, JavaScript engines, and other open tabs consume additional memory.

## COOP / COEP and SharedArrayBuffer

SharedArrayBuffer normally requires a secure, cross-origin-isolated context. The Service Worker adds these headers to same-origin responses:

- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`
- `Cross-Origin-Resource-Policy: same-origin`

The Service Worker cannot guarantee isolation in every browser, embedded frame, or deployment configuration. Cross-origin subresources must satisfy the browser's COEP/CORS rules. The demo reports the actual `crossOriginIsolated` and `SharedArrayBuffer` state rather than assuming success.

For Cloudflare Workers deployments, prefer setting COOP/COEP directly on the HTML and same-origin asset responses. The Service Worker is primarily included for static hosting such as GitHub Pages.

## Run locally

Serve this directory over HTTPS or localhost. Do not open `index.html` as a `file://` URL.

For example, with Python installed:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080/CLOUD/VIRTUAL-GPU/phase-1/` from the repository root. localhost is treated as a potentially trustworthy origin by modern browsers, but Service Worker support and isolation behavior should still be checked in the browser developer tools.

## Connect to QUBIRA

This phase is a separate experimental compute module. It does not replace the deployed Cloudflare Worker and does not modify production model weights. A later integration must explicitly distinguish:
1. the real inference model and its trained weights;
2. the SWAR demo kernel and synthetic test weights;
3. reviewed knowledge capsules;
4. browser peers that have opted into a compute task.

Do not distribute private prompts, user data, model secrets, or unreviewed external data to browser peers.
