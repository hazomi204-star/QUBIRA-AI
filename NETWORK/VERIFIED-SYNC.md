# Verified synchronization (Sprint 4)
The verified sync layer combines an IndexedDB-backed local store with optional Gun.js relay replication. Each record is signed with the originating device's P-256 key. Receivers verify the signature against an operator-pinned public-key registry before accepting updates.

Conflict resolution uses a deterministic last-writer-wins register ordered by Lamport counter and then actor ID. Accepted remote records advance the local Lamport clock. Only JSON-safe public metadata is accepted; credential-, session-, contact-, prompt-, and conversation-like fields are rejected, and records are capped at 16 KiB.

Gun.js is injected by the host. Relay URLs must use HTTPS/WSS and be explicitly allowlisted. The host remains responsible for creating the Gun instance with exactly those relays and for secure distribution/revocation of trusted public keys. IndexedDB is the default local store; tests use an in-memory adapter. This is signed metadata replication, not encrypted storage of private user content.
