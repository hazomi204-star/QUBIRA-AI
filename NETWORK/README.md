# QUBIRA secure device mesh (Sprint 3)
Device enrollment is pinned to a trusted public-key registry supplied by the host. A peer proves possession of its P-256 private key by signing a one-time, expiring challenge. Private keys are non-exportable when created by `createDeviceIdentity`; public-key trust distribution remains an operator responsibility.

The scheduler is opt-in and requires local consent, an authenticated device, and an open WebRTC data channel. It accepts only bounded `Float32Array` tensors and the `add`/`multiply` operation. Prompts, messages, credentials, API keys, and arbitrary object fields are rejected. WebRTC data channels are protected by DTLS; applications should still authenticate the signaling service and configure trusted STUN/TURN infrastructure.

Quotas are process-local token counters. Production deployments must persist quotas and revocations in a trusted coordinator (for example a Durable Object) and must distribute the pinned-key registry securely. No STUN/TURN credentials are bundled in this repository.
