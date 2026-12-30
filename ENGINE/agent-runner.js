const MAX_CONCURRENCY = 8;
const MAX_RESULT_CHARS = 12000;

function safeText(value, max = MAX_RESULT_CHARS) {
  return String(value ?? "").slice(0, max);
}

/**
 * Execute a previously built specialist plan with injected, trusted handlers.
 * The runner never evaluates instructions from task output and never promotes
 * external content to trusted knowledge.
 */
export async function runAgentWorkPlan(plan, options = {}) {
  if (!plan || !Array.isArray(plan.tasks)) throw new TypeError("A valid agent task plan is required");
  if (typeof options.executeTask !== "function") throw new TypeError("A trusted executeTask handler is required");
  const concurrency = Math.max(1, Math.min(MAX_CONCURRENCY, Number(options.concurrency) || 4));
  const now = typeof options.now === "function" ? options.now : () => new Date().toISOString();
  const queue = plan.tasks.slice(0, 32);
  const results = new Array(queue.length);
  let cursor = 0;
  async function worker() {
    while (true) {
      const index = cursor++;
      if (index >= queue.length) return;
      const task = queue[index];
      const startedAt = now();
      try {
        const value = await options.executeTask(Object.freeze({...task}), {signal: undefined});
        const result = value && typeof value === "object" ? value : {summary: value};
        const evidence = Array.isArray(result.evidence) ? result.evidence.slice(0, 20) : [];
        const approved = evidence.length > 0 && evidence.every(item =>
          item && typeof item === "object" &&
          typeof item.source_url === "string" &&
          /^https:\/\//i.test(item.source_url) &&
          typeof item.observed_at === "string"
        );
        results[index] = {
          task_id: task.task_id,
          agent_id: task.agent_id,
          state: approved ? "completed_pending_review" : "completed_needs_evidence",
          summary: safeText(result.summary ?? result.content),
          evidence,
          trust: "untrusted_until_review",
          started_at: startedAt,
          completed_at: now(),
          error: null
        };
      } catch (error) {
        results[index] = {
          task_id: task.task_id,
          agent_id: task.agent_id,
          state: "failed",
          summary: "",
          evidence: [],
          trust: "untrusted",
          started_at: startedAt,
          completed_at: now(),
          error: safeText(error?.message ?? error, 1000)
        };
      }
    }
  }
  await Promise.all(Array.from({length: Math.min(concurrency, queue.length)}, () => worker()));
  const counts = results.reduce((out, item) => {
    out[item.state] = (out[item.state] ?? 0) + 1;
    return out;
  }, {});
  return {
    run_id: safeText(options.runId ?? "local-run", 100),
    coordinator: safeText(plan.coordinator, 100),
    state: "finished_requires_review",
    live_agent_processes: 0,
    planned_tasks: queue.length,
    concurrency,
    counts,
    results,
    note: "Handlers were invoked by this runner; outputs remain untrusted and require independent review before indexing. This library does not start model instances."
  };
}
