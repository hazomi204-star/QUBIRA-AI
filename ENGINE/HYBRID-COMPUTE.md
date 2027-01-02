# QUBIRA hybrid compute layer (Sprint 2)
This layer profiles browser capabilities and routes explicitly supplied numeric tensors to WebGPU where available, otherwise to a local typed-array CPU path or an injected worker pool. A caller may opt into a separately supplied cloud adapter.

## API
- `profileDevice()`: hardware concurrency, browser-reported device-memory estimate, WebAssembly SIMD support, and a requested WebGPU adapter.
- `createComputeRouter(options).runElementwise({a,b,op,signal})`: add/multiply for equal-length Float32Array tensors.
- `chunkTypedArray`, `checksumChunks`, `verifyAndAssemble`: chunking and SHA-256 verified assembly.
- `createCloudGpuAdapter({execute,enabled})`: opt-in transport for numeric tensors only.

## Safety and limits
No prompts, user records, credentials, API keys, or model conversations are accepted by the compute APIs. Cloud execution is disabled unless explicitly enabled by the caller and an execute transport is supplied. Remote results should be validated by the caller before use. The browser's `deviceMemory` is an approximate, privacy-reduced hint, not free RAM measurement. WebGPU availability is verified by requesting an adapter; a real browser/GPU execution test is still required for hardware certification.

The local fallback is a typed-array scalar lane loop unless a worker pool is injected. WebAssembly SIMD capability is reported, not automatically used to execute this kernel. This code does not emulate a GPU, does not claim 64 neural operations per CPU cycle, and does not provide unlimited remote compute.
