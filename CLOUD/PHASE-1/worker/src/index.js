const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extra } });
}
function cors(request, env) {
  const origin = request.headers.get("origin");
  const allowed = String(env.ALLOWED_ORIGIN || "").trim();
  const headers = {
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type,authorization",
    "access-control-max-age": "600",
    "vary": "Origin"
  };
  if (origin && allowed && origin === allowed) headers["access-control-allow-origin"] = allowed;
  return headers;
}
function originAllowed(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const allowed = String(env.ALLOWED_ORIGIN || "").trim();
  return Boolean(allowed) && origin === allowed;
}
function authorized(request, secret) {
  const header = request.headers.get("authorization") || "";
  return Boolean(secret) && header === `Bearer ${secret}`;
}
async function readJson(request, maxBytes = 32768) {
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) throw new Error("Request body too large");
  return JSON.parse(text || "{}");
}
function coordinator(env) {
  const id = env.COORDINATOR.idFromName("global-swarm-v1");
  return env.COORDINATOR.get(id);
}

export default {
  async fetch(request, env) {
    const headers = cors(request, env);
    if (!originAllowed(request, env)) return json({ error: "Origin not allowed" }, 403, headers);
    if (request.method === "OPTIONS") {
      if (!request.headers.get("origin")) return new Response(null, { status: 204, headers });
      return new Response(null, { status: headers["access-control-allow-origin"] ? 204 : 403, headers });
    }
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "qubira-swarm-broker", phase: 1, persistence: "Durable Objects SQLite", time: new Date().toISOString() }, 200, headers);
    }
    const nodeRoute = [
      "/api/nodes/register", "/api/nodes/heartbeat",
      "/api/jobs/lease"
    ].includes(url.pathname) || /^\/api\/jobs\/[^/]+\/complete$/.test(url.pathname);
    const adminRoute = (url.pathname === "/api/jobs" && request.method === "POST") || (url.pathname === "/api/stats" && request.method === "GET") || (/^\/api\/jobs\/[^/]+$/.test(url.pathname) && request.method === "GET");
    if (!nodeRoute && !adminRoute) return json({ error: "Not found" }, 404, headers);
    if (nodeRoute && !authorized(request, env.JOIN_TOKEN)) return json({ error: "Node authorization required" }, 401, headers);
    if (adminRoute && !authorized(request, env.ADMIN_TOKEN)) return json({ error: "Administrator authorization required" }, 401, headers);
    try {
      const body = request.method === "GET" ? {} : await readJson(request, Number(env.MAX_JOB_BYTES || 32768));
      const internal = new Request(`https://coordinator.internal${url.pathname}`, {
        method: request.method,
        headers: { "content-type": "application/json" },
        body: request.method === "GET" ? undefined : JSON.stringify(body)
      });
      const response = await coordinator(env).fetch(internal);
      const responseBody = await response.text();
      return new Response(responseBody, { status: response.status, headers: { ...headers, ...JSON_HEADERS } });
    } catch (error) {
      return json({ error: "Broker request failed", detail: String(error?.message || error) }, 400, headers);
    }
  }
};

export class SwarmCoordinator {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS nodes (
        id TEXT PRIMARY KEY, label TEXT NOT NULL, capabilities TEXT NOT NULL,
        status TEXT NOT NULL, last_seen INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload TEXT NOT NULL,
        status TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
        leased_to TEXT, lease_until INTEGER, result TEXT, error TEXT
      );
      CREATE INDEX IF NOT EXISTS jobs_queue_idx ON jobs(status, created_at);
    `);
  }

  async fetch(request) {
    const url = new URL(request.url);
    try {
      if (request.method === "POST" && url.pathname === "/api/nodes/register") return await this.registerNode(request);
      if (request.method === "POST" && url.pathname === "/api/nodes/heartbeat") return await this.heartbeat(request);
      if (request.method === "POST" && url.pathname === "/api/jobs") return await this.createJob(request);
      if (request.method === "POST" && url.pathname === "/api/jobs/lease") return await this.leaseJob(request);
      const complete = url.pathname.match(/^\/api\/jobs\/([^/]+)\/complete$/);
      if (request.method === "POST" && complete) return await this.completeJob(request, decodeURIComponent(complete[1]));
      if (request.method === "GET" && url.pathname === "/api/stats") return this.stats();
      const jobStatus = url.pathname.match(/^\/api\/jobs\/([^/]+)$/);
      if (request.method === "GET" && jobStatus) return this.getJob(decodeURIComponent(jobStatus[1]));
      return json({ error: "Not found" }, 404);
    } catch (error) {
      return json({ error: "Coordinator error", detail: String(error?.message || error) }, 400);
    }
  }

  async registerNode(request) {
    const body = await request.json();
    if (typeof body.id !== "string" || !/^[A-Za-z0-9._:-]{8,80}$/.test(body.id)) return json({ error: "Invalid node id" }, 400);
    const label = String(body.label || "browser-node").slice(0, 80);
    const capabilitiesText = JSON.stringify(body.capabilities || {});
    if (capabilitiesText.length > 4096) return json({ error: "Capabilities too large" }, 413);
    const now = Date.now();
    this.sql.exec(
      "INSERT INTO nodes (id,label,capabilities,status,last_seen) VALUES (?,?,?,'online',?) ON CONFLICT(id) DO UPDATE SET label=excluded.label, capabilities=excluded.capabilities, status='online', last_seen=excluded.last_seen",
      body.id, label, capabilitiesText, now
    );
    return json({ ok: true, node_id: body.id, heartbeat_interval_ms: 20000 });
  }

  async heartbeat(request) {
    const { id } = await request.json();
    if (typeof id !== "string") return json({ error: "Node id required" }, 400);
    const result = this.sql.exec("UPDATE nodes SET status='online', last_seen=? WHERE id=?", Date.now(), id);
    if (!result.rowsWritten) return json({ error: "Node is not registered" }, 404);
    return json({ ok: true, updated: true });
  }

  async createJob(request) {
    const body = await request.json();
    const kind = String(body.kind || "");
    if (kind !== "vector_add") return json({ error: "Unsupported phase-1 job kind" }, 400);
    const a = body.payload?.a, b = body.payload?.b;
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length < 1 || a.length > 4096) {
      return json({ error: "vector_add requires equally sized arrays (1..4096)" }, 400);
    }
    if (![...a, ...b].every(value => Number.isFinite(value) && Math.abs(value) <= 1e30)) {
      return json({ error: "Inputs must be finite numbers within the supported numeric range" }, 400);
    }
    const now = Date.now();
    this.sql.exec("DELETE FROM jobs WHERE expires_at<? AND created_at<?", now, now - 86400000);
    const outstanding = this.sql.exec("SELECT COUNT(*) AS count FROM jobs WHERE status IN ('queued','leased')").toArray()[0].count;
    if (outstanding >= 5000) return json({ error: "Queue capacity reached; retry later" }, 429);
    const id = crypto.randomUUID();
    const ttl = Math.min(Math.max(Number(body.ttl_ms) || 60000, 5000), 300000);
    this.sql.exec(
      "INSERT INTO jobs (id,kind,payload,status,created_at,expires_at) VALUES (?,?,?,'queued',?,?)",
      id, kind, JSON.stringify(body.payload), now, now + ttl
    );
    return json({ ok: true, job_id: id, status: "queued" }, 201);
  }

  async leaseJob(request) {
    const { node_id } = await request.json();
    if (typeof node_id !== "string") return json({ error: "node_id required" }, 400);
    const now = Date.now();
    const node = this.sql.exec("SELECT id FROM nodes WHERE id=? AND last_seen>?", node_id, now - 60000).toArray();
    if (!node.length) return json({ error: "Node is not registered or heartbeat is stale" }, 403);
    this.sql.exec("DELETE FROM jobs WHERE expires_at<? AND created_at<?", now, now - 86400000);
    const candidates = this.sql.exec(
      "SELECT id,kind,payload FROM jobs WHERE expires_at>? AND (status='queued' OR (status='leased' AND lease_until<?)) ORDER BY created_at LIMIT 1",
      now, now
    ).toArray();
    if (!candidates.length) return json({ ok: true, job: null });
    const job = candidates[0];
    const changed = this.sql.exec(
      "UPDATE jobs SET status='leased', leased_to=?, lease_until=? WHERE id=? AND (status='queued' OR lease_until<?)",
      node_id, now + 30000, job.id, now
    );
    if (!changed.rowsWritten) return json({ ok: true, job: null });
    return json({ ok: true, job: { id: job.id, kind: job.kind, payload: JSON.parse(job.payload), lease_ms: 30000 } });
  }

  async completeJob(request, jobId) {
    const body = await request.json();
    if (typeof body.node_id !== "string") return json({ error: "node_id required" }, 400);
    const resultText = JSON.stringify(body.result ?? null);
    if (resultText.length > 65536) return json({ error: "Result too large" }, 413);
    const updated = this.sql.exec(
      "UPDATE jobs SET status=?, result=?, error=?, lease_until=NULL WHERE id=? AND status='leased' AND leased_to=? AND lease_until>?",
      body.error ? "failed" : "completed", resultText, body.error ? String(body.error).slice(0, 1000) : null, jobId, body.node_id, Date.now()
    );
    if (!updated.rowsWritten) return json({ error: "Lease expired, not owned by this node, or job missing" }, 409);
    return json({ ok: true, status: body.error ? "failed" : "completed" });
  }

  getJob(jobId) {
    const rows = this.sql.exec("SELECT id,kind,status,created_at,expires_at,leased_to,lease_until,result,error FROM jobs WHERE id=?", jobId).toArray();
    if (!rows.length) return json({ error: "Job not found" }, 404);
    const job = rows[0];
    return json({ ok: true, job: { ...job, result: job.result === null ? null : JSON.parse(job.result) } });
  }

  stats() {
    const nodes = this.sql.exec("SELECT COUNT(*) AS count FROM nodes WHERE last_seen>?", Date.now() - 60000).toArray()[0].count;
    const jobs = this.sql.exec("SELECT status, COUNT(*) AS count FROM jobs GROUP BY status").toArray();
    return json({ ok: true, online_nodes: nodes, jobs: Object.fromEntries(jobs.map(row => [row.status, row.count])) });
  }
}
