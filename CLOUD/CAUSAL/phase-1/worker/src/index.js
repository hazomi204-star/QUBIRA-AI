const json = (data, status = 200, extraHeaders = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders }
});
const now = () => Date.now();
const validTernary = (v) => v === -1 || v === 0 || v === 1;
function cors(request, env) {
  const origin = request.headers.get("Origin");
  const allowed = env.ALLOWED_ORIGIN;
  if (!allowed || (origin && origin !== allowed)) return null;
  return {
    "access-control-allow-origin": origin || allowed,
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type,authorization",
    "vary": "Origin"
  };
}
function authorized(request, env) {
  const expected = env.NODE_TOKEN;
  const supplied = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  return !!expected && supplied.length > 0 && supplied === expected;
}
export default {
  async fetch(request, env) {
    const headers = cors(request, env);
    if (!headers) return json({ error: "origin_not_allowed_or_not_configured" }, 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === "/health" && request.method === "GET") return json({ ok: true, service: "qubira-causal-coordinator", version: 1 }, 200, headers);
    if (!env.TASKS) return json({ error: "TASKS_DO_binding_missing" }, 503, headers);
    if (path.startsWith("/api/tasks") && !authorized(request, env)) return json({ error: "unauthorized" }, 401, headers);
    const id = env.TASKS.idFromName("global-queue");
    const upstream = await env.TASKS.get(id).fetch(new Request(request, {
      headers: { ...Object.fromEntries(request.headers), ...headers }
    }));
    const responseHeaders = new Headers(upstream.headers);
    for (const [key, value] of Object.entries(headers)) responseHeaders.set(key, value);
    return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders });
  }
};

export class TaskQueue {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === "POST" && path === "/api/tasks") {
      const body = await request.json().catch(() => null);
      if (!body || !["ternary_add", "ternary_consensus"].includes(body.kind) ||
          !body.input || !validTernary(body.input.a) || !validTernary(body.input.b)) return json({ error: "invalid_task" }, 400);
      const id = crypto.randomUUID();
      const task = { id, kind: body.kind, input: body.input, createdAt: now(), status: "queued" };
      await this.state.storage.put("task:" + id, task);
      const queue = await this.state.storage.get("queue") || [];
      queue.push(id);
      await this.state.storage.put("queue", queue);
      return json({ id, status: "queued" }, 201);
    }
    if (request.method === "POST" && path === "/api/tasks/lease") {
      const body = await request.json().catch(() => null);
      if (!body || typeof body.nodeId !== "string" || body.nodeId.length > 128) return json({ error: "invalid_node" }, 400);
      const queue = await this.state.storage.get("queue") || [];
      while (queue.length) {
        const id = queue.shift();
        const task = await this.state.storage.get("task:" + id);
        if (!task || task.status !== "queued") continue;
        task.status = "leased";
        task.leaseOwner = body.nodeId;
        task.leaseUntil = now() + 30000;
        await this.state.storage.put("task:" + id, task);
        await this.state.storage.put("queue", queue);
        return json(task);
      }
      await this.state.storage.put("queue", queue);
      return new Response(null, { status: 204 });
    }
    const match = path.match(/^\/api\/tasks\/([\w-]+)\/complete$/);
    if (request.method === "POST" && match) {
      const task = await this.state.storage.get("task:" + match[1]);
      const body = await request.json().catch(() => null);
      if (!task || task.status !== "leased" || task.leaseUntil < now() ||
          !body || body.nodeId !== task.leaseOwner || !body.result || typeof body.result !== "object") {
        return json({ error: "invalid_or_expired_lease" }, 409);
      }
      task.status = "complete";
      task.result = body.result;
      task.completedAt = now();
      await this.state.storage.put("task:" + task.id, task);
      return json({ id: task.id, status: task.status });
    }
    const get = path.match(/^\/api\/tasks\/([\w-]+)$/);
    if (request.method === "GET" && get) {
      const task = await this.state.storage.get("task:" + get[1]);
      return task ? json(task) : json({ error: "not_found" }, 404);
    }
    return json({ error: "not_found" }, 404);
  }
}