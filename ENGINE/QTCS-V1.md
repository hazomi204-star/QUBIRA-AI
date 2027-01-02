# QUBIRA Ternary Compute Standard (QTCS) — v1.0

Status: experimental reference standard. This document defines the first interoperable CPU representation; it does not claim hardware-GPU throughput or trained-model quality.

## Symbols and representation

- The only accepted symbols are integers `-1`, `0`, and `+1`. Inputs are rejected rather than silently quantized.
- QTCS v1 uses two unsigned 32-bit bit planes per vector: `positive` and `negative`.
- Symbol `i` is stored in bit `i % 32` of word `floor(i / 32)`, least-significant-bit first.
- `+1`: positive bit set, negative bit clear.
- `-1`: negative bit set, positive bit clear.
- `0`: both bits clear.
- The planes must never overlap. Unused tail bits must be zero in serialized canonical form.

## Arithmetic

For vectors (a,b), the dot product is:
`sum_i(a_i * b_i)`.

The packed kernel computes:
- positive matches: `(aPositive & bPositive) | (aNegative & bNegative)`
- opposite-sign matches: `(aPositive & bNegative) | (aNegative & bPositive)`
- result: `popcount(positiveMatches) - popcount(oppositeMatches)`

The v1 JavaScript reference uses 32-bit unsigned SWAR popcount operations. A scalar reference implementation is retained for conformance tests.

## Matrix-vector

Weights are row-major. For a matrix with `rows * columns` symbols and an activation vector of `columns` symbols, each output is the exact integer dot product of one row and the activation vector. Accumulation uses JavaScript Number with a one-million-symbol input cap, keeping all results in the exact integer range.

## Compatibility and safety

- Encoding identifier: `qtcs-2plane-u32-le-v1`.
- No GPU, WebGPU, WebGL, SIMD, BigInt, or network service is required by the reference implementation.
- Backends must pass the same scalar conformance vectors before being selected by a router.
- Unsupported versions, malformed lengths, overlapping planes, and non-ternary values must fail closed.
- This v1 module is a portable JavaScript CPU kernel, not a claim of a native SIMD instruction or a GPU equivalent.
- Training, optimizer semantics, tensor serialization containers, cryptographic signatures, and distributed scheduling are intentionally outside this v1 encoding/arithmetic contract and require separate versioned specifications.

## Reference implementation

- `ENGINE/ternary-compute.js`
- `tests/ternary_compute.test.js`

