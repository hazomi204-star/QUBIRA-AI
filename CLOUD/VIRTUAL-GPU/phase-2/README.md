# QUBIRA Virtual Compute — Phase 2

This phase adds a Cloudflare Worker signaling/coordinator, an opt-in WebRTC peer mesh, and local metadata synchronization.

## Files
- `worker.js`: HTTP health endpoint, bounded request validation, COOP/COEP/CORP response headers, and Durable Object WebSocket signaling room.
- `swarm_webrtc.js`: browser-side WebRTC negotiation. It refuses to connect unless the caller explicitly sets `consent: true`.
- `gun_sync.js`: optional Gun.js adapter when `globalThis.Gun` is installed; otherwise IndexedDB plus BroadcastChannel for same-origin local sync.
- `wrangler.toml`: Worker and Durable Object binding. Review allowed origins and migrations before deployment.

## Deploy
From this directory, install/use Wrangler 4 and run:
`npx wrangler@4 deploy --config wrangler.toml`
Do not deploy until the account has the Durable Object migration applied and the production origin list is reviewed. This repository change does not itself deploy to Cloudflare.

## Security and limits
- A peer is not silently enrolled. The UI/application must obtain explicit user consent.
- Do not send private prompts, credentials, personal files, or model weights to untrusted peers.
- Signaling only relays bounded metadata; actual compute protocol and task scheduler are not implemented here.
- STUN is configured by default. Reliable connectivity behind restrictive NATs may require a TURN service, which can incur cost.
- Cloudflare Worker/Durable Objects coordinate peers; they are not GPUs and do not provide free unlimited compute.
- Browser CPU capacity varies by device, tab lifecycle, thermal limits, and user permissions.
- Gun.js is optional and is not bundled. Without it, sync is local to the same browser origin through IndexedDB/BroadcastChannel; it is not global decentralized replication.
- COOP/COEP headers are included for cross-origin isolation, but third-party resources must also satisfy CORP/CORS.


## Durable Object hibernation state
- `room-state.js` persists bounded room metadata (peer IDs, revision, activity time, and message count) through Durable Object storage transactions.
- The `SwarmRoom` class reconstructs its state wrapper from `ctx.storage`; it does not rely on in-memory room state surviving hibernation.
- The metadata is coordination state only. It contains no prompts, user content, credentials, or tensor payloads.
- Validate the bundle without deploying: `npx wrangler@4.36.0 deploy --dry-run --config CLOUD/VIRTUAL-GPU/phase-2/wrangler.toml`.
