# QUBIRA Zero-Server Cloud — Phase 1

This is a **prototype of opt-in browser compute**, not a free replacement for datacenter GPUs and not a model-training system yet.

## Components
- `worker/`: Cloudflare Worker API gateway plus a SQLite-backed Durable Object coordinator.
- `browser/`: a user-visible browser node with WebGPU compute, WebGL2 fragment-shader fallback, and idle CPU fallback.
- `shaders/vector-add.wgsl`: first bounded GPU kernel.

## Important engineering boundaries
1. Browsers only contribute while the page is open, the user has opted in, and the device/browser permits compute. Browsers cannot be treated as permanent or reliable workers.
2. WebGPU is not supported in every browser/device; WebGL2 and CPU fallback are included.
3. Phase 1 accepts only `vector_add` jobs with at most 4,096 elements. It does not run arbitrary code, model inference, or training.
4. A browser node token is a capability. Do not publish the join token in a public repository or embed it in a public website. Use a short-lived, per-node token service before public rollout.
5. The broker uses SQLite-backed Durable Objects. Cloudflare documents a free allowance, but it is quota-limited—not unlimited or guaranteed zero cost. Monitor usage and set account billing limits. See https://developers.cloudflare.com/durable-objects/platform/pricing/
6. Never hide model weights in ordinary images as a security measure. Phase 5 should use transparent, versioned binary artifacts with checksums and access controls; steganography would add complexity without meaningful protection.

## Local setup
1. Install Wrangler: `npm install --save-dev wrangler`.
2. From this directory: `npx wrangler dev worker/src/index.js` (after setting up the Durable Object binding in wrangler.toml).
3. Set secrets:
   - `npx wrangler secret put JOIN_TOKEN`
   - `npx wrangler secret put ADMIN_TOKEN`
4. In Cloudflare Worker Settings → Variables and Secrets, set the non-secret variable `ALLOWED_ORIGIN` to the exact HTTPS origin serving `browser/` (for example, your own Pages/custom-domain origin). The Worker intentionally rejects browser-origin requests when this value is missing or does not match; do not use `*`.
5. Serve `browser/` over HTTPS. Enter the broker URL and join token in the page to connect. Nodes must register before they can lease work; stale heartbeats are rejected. The coordinator caps queued/leased jobs and prunes old terminal/expired records.

## API
- `GET /health`
- `POST /api/nodes/register` (Bearer JOIN_TOKEN)
- `POST /api/nodes/heartbeat` (Bearer JOIN_TOKEN)
- `POST /api/jobs/lease` (Bearer JOIN_TOKEN)
- `POST /api/jobs/:id/complete` (Bearer JOIN_TOKEN)
- `POST /api/jobs` (Bearer ADMIN_TOKEN; vector_add only)
- `GET /api/jobs/:id` (Bearer ADMIN_TOKEN; inspect status and result)
- `GET /api/stats` (Bearer ADMIN_TOKEN; coordinator counters)

## First smoke test
After deployment, create a test job with the admin token:
```bash
curl -X POST "$BROKER/api/jobs" \
  -H "authorization: Bearer $ADMIN_TOKEN" \
  -H "content-type: application/json" \
  -d '{"kind":"vector_add","payload":{"a":[1,2,3],"b":[4,5,6]}}'
```
Connect a browser node and inspect the result with `curl -H "authorization: Bearer $ADMIN_TOKEN" "$BROKER/api/jobs/$JOB_ID"`; the job should reach `completed` and contain `[5,7,9]`.

## Not included in this phase
- WebRTC peer-to-peer transport/signalling.
- Multi-tenant authentication and abuse prevention.
- Distributed gradient aggregation or model training.
- Durable job retry/dead-letter policies and autoscaling.
- Automatic deployment to a production QUBIRA domain.
