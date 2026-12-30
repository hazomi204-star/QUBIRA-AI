import { searchKnowledge } from "./retrieval.js";
import { resolveCapabilityRefs } from "./capability-registry.js";
import { reasonWithNerve } from "./reasoning-engine.js";

/**
 * QUBIRA Nerve: lightweight knowledge activation, not neural-weight training.
 * It connects explanations, capability libraries and source records at request time.
 */
export function activateNerve(records, query, context = "/", options = {}) {
  const limit = Math.min(8, Math.max(1, Number(options.limit) || 5));
  const matches = searchKnowledge(records, query, context, limit * 2);
  const activated = matches
    .filter(({ score }) => score >= 2)
    .slice(0, limit)
    .map(({ record, score }) => ({
      id: record.record_id ?? record.id ?? null,
      title: String(record.title ?? "QUBERA knowledge"),
      score,
      status: record.status ?? "unverified",
      confidence: Number.isFinite(record.confidence) ? record.confidence : null,
      explanation: String(record.explanation ?? record.summary ?? record.answer ?? ""),
      answer: String(record.answer ?? record.summary ?? ""),
      library_refs: Array.isArray(record.library_refs) ? record.library_refs.slice(0, 8) : [],
      capability_resolution: resolveCapabilityRefs(record.library_refs ?? []),
      sources: Array.isArray(record.sources) ? record.sources.slice(0, 5) : []
    }));
  const activation = {
    engine: "QUBIRA_NERVE",
    mode: "runtime_knowledge_activation",
    trained_weights_changed: false,
    query_terms: String(query ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 32),
    activated_count: activated.length,
    activated,
    evidence_state: activated.length ? "matched" : "no_match"
  };
  activation.reasoning = reasonWithNerve({ query, activation });
  return activation;
}

export function buildNervePromptContext(activation) {
  if (!activation || !Array.isArray(activation.activated)) return "No QUBIRA Nerve evidence.";
  return JSON.stringify({
    engine: activation.engine,
    evidence_state: activation.evidence_state,
    reasoning: activation.reasoning ?? null,
    records: activation.activated.map(({ id, title, status, confidence, explanation, answer, library_refs, capability_resolution, sources }) => ({
      id, title, status, confidence, explanation, answer, library_refs, capability_resolution, sources
    }))
  });
}
