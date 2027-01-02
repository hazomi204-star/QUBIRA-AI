import { searchKnowledge } from "./retrieval.js";
import { resolveCapabilityRefs } from "./capability-registry.js";
import { reasonWithNerve } from "./reasoning-engine.js";
import { spreadNerveActivation } from "./associative-memory.js";
import { buildCausalContext } from "./causal-core.js";

/**
 * QUBIRA Nerve: lightweight knowledge activation, not neural-weight training.
 * It connects explanations, capability libraries and source records at request time.
 */
export function activateNerve(records, query, context = "/", options = {}) {
  const limit = Math.min(8, Math.max(1, Number(options.limit) || 5));
  const matches = searchKnowledge(records, query, context, limit * 2);
  const seeds = matches.filter(({ score }) => score >= 2).slice(0, limit);
  const associative = spreadNerveActivation(records, seeds.map(({record}) => ({id:record.record_id ?? record.id})), {maxNeighbors:limit,threshold:0.24});
  const selected = [...seeds.map(item=>({...item,activation_type:"direct_match"}))];
  const selectedIds = new Set(selected.map(item=>String(item.record.record_id ?? item.record.id ?? "")));
  for (const neighbor of associative.records) {
    if (selected.length >= limit || selectedIds.has(neighbor.id)) continue;
    selectedIds.add(neighbor.id);
    selected.push({record:neighbor.record,score:Number((neighbor.score*4).toFixed(4)),activation_type:"associative",activation_sources:neighbor.activation_sources});
  }
  const activated = selected
    .slice(0, limit)
    .map(({ record, score, activation_type, activation_sources }) => ({
      id: record.record_id ?? record.id ?? null,
      title: String(record.title ?? "QUBERA knowledge"),
      score,
      activation_type,
      activation_sources: activation_sources ?? [],
      status: record.status ?? "unverified",
      confidence: Number.isFinite(record.confidence) ? record.confidence : null,
      explanation: String(record.explanation ?? record.summary ?? record.answer ?? ""),
      answer: String(record.answer ?? record.summary ?? ""),
      library_refs: Array.isArray(record.library_refs) ? record.library_refs.slice(0, 8) : [],
      capability_resolution: resolveCapabilityRefs(record.library_refs ?? []),
      sources: Array.isArray(record.sources) ? record.sources.slice(0, 5) : [],
      causal_relations: Array.isArray(record.causal_relations) ? record.causal_relations.slice(0, 24) : (Array.isArray(record.relations) ? record.relations.slice(0, 24) : [])
    }));
  const activation = {
    engine: "QUBIRA_NERVE",
    mode: "runtime_knowledge_activation",
    trained_weights_changed: false,
    query_terms: String(query ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 32),
    activated_count: activated.length,
    associative_memory: { mode: associative.mode, seed_count: associative.seed_count, expanded_count: associative.expanded_count, edges: associative.edges.slice(0, 24) },
    activated,
    evidence_state: activated.length ? "matched" : "no_match"
  };
  activation.causal = buildCausalContext(activated);
  activation.reasoning = reasonWithNerve({ query, activation });
  return activation;
}

export function buildNervePromptContext(activation) {
  if (!activation || !Array.isArray(activation.activated)) return "No QUBIRA Nerve evidence.";
  return JSON.stringify({
    engine: activation.engine,
    evidence_state: activation.evidence_state,
    reasoning: activation.reasoning ?? null,
    causal_graph: activation.causal ?? null,
    records: activation.activated.map(({ id, title, status, confidence, explanation, answer, library_refs, capability_resolution, sources, causal_relations }) => ({
      id, title, status, confidence, explanation, answer, library_refs, capability_resolution, sources, causal_relations
    }))
  });
}
