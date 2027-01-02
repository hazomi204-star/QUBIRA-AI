const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const cleanId = (value) => String(value ?? "").trim().slice(0, 180);

function relationKind(value) {
  const kind = String(value ?? "").toLowerCase().replace(/[\s-]+/g, "_");
  if (["causes","cause","caused_by","produces","leads_to","enables"].includes(kind)) return "causes";
  if (["prevents","inhibits","blocks","reduces"].includes(kind)) return "inhibits";
  if (["contradicts","conflicts_with","opposes"].includes(kind)) return "contradicts";
  return null;
}

function readRelations(record) {
  const values = Array.isArray(record?.causal_relations) ? record.causal_relations
    : Array.isArray(record?.relations) ? record.relations : [];
  return values.slice(0, 24).map((item) => {
    if (!item || typeof item !== "object") return null;
    const target = cleanId(item.target_id ?? item.target ?? item.to);
    const kind = relationKind(item.relation ?? item.type ?? item.kind);
    if (!target || !kind) return null;
    return {
      from: cleanId(item.source_id ?? item.from ?? record.id),
      to: target,
      relation: kind,
      confidence: clamp(Number.isFinite(item.confidence) ? item.confidence : 0.5),
      source_record_id: cleanId(record.id),
      sources: Array.isArray(record.sources) ? record.sources.slice(0, 3) : []
    };
  }).filter((item) => item && item.from);
}

function findCycles(edges, maxCycles = 12) {
  const adjacency = new Map();
  for (const edge of edges) {
    if (edge.relation === "contradicts") continue;
    if (!adjacency.has(edge.from)) adjacency.set(edge.from, []);
    adjacency.get(edge.from).push(edge.to);
  }
  const visiting = new Set();
  const visited = new Set();
  const stack = [];
  const cycles = [];
  function visit(node) {
    if (cycles.length >= maxCycles || visited.has(node)) return;
    if (visiting.has(node)) {
      const start = stack.indexOf(node);
      if (start >= 0) cycles.push([...stack.slice(start), node]);
      return;
    }
    visiting.add(node);
    stack.push(node);
    for (const next of adjacency.get(node) ?? []) visit(next);
    stack.pop();
    visiting.delete(node);
    visited.add(node);
  }
  for (const node of adjacency.keys()) visit(node);
  return cycles;
}

/** Bounded, inspectable graph of explicitly typed causal relations. */
export function buildCausalContext(records = []) {
  const safeRecords = Array.isArray(records) ? records.slice(0, 64) : [];
  const edges = safeRecords.flatMap(readRelations).slice(0, 128);
  const directed = new Map();
  for (const edge of edges) {
    if (edge.relation === "contradicts") continue;
    const key = edge.from + "->" + edge.to;
    if (!directed.has(key)) directed.set(key, []);
    directed.get(key).push(edge);
  }
  const conflicts = [];
  for (const [pair, pairEdges] of directed) {
    const kinds = new Set(pairEdges.map((edge) => edge.relation));
    if (kinds.has("causes") && kinds.has("inhibits")) {
      conflicts.push({ pair, type: "opposing_causal_relations", evidence: pairEdges.slice(0, 6) });
    }
  }
  for (const edge of edges.filter((item) => item.relation === "contradicts")) {
    conflicts.push({ pair: edge.from + "->" + edge.to, type: "explicit_contradiction", evidence: [edge] });
  }
  const cycles = findCycles(edges);
  const verified = edges.filter((edge) => {
    const source = safeRecords.find((record) => cleanId(record.id) === edge.source_record_id);
    return source?.status === "verified" && edge.sources.length > 0;
  }).length;
  return {
    engine: "QUBIRA_CAUSAL_CORE",
    mode: "explicit_evidence_graph",
    state: edges.length ? (conflicts.length || cycles.length ? "review_required" : "structured_relations_available") : "no_structured_causal_edges",
    edge_count: edges.length,
    verified_edge_count: verified,
    edges,
    conflicts: conflicts.slice(0, 16),
    cycles: cycles.slice(0, 12),
    guardrails: [
      "Only explicitly typed causal relations are represented.",
      "Correlation, co-occurrence, and semantic similarity are not treated as causation.",
      "Conflicts and cycles require review; they are not silently resolved.",
      "External dataset examples remain untrusted until provenance, license, privacy, and quality review."
    ]
  };
}
