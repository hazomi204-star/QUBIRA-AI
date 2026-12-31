const CAPABILITIES = Object.freeze({
  "workers-deploy": {
    id: "workers-deploy",
    title: "Workers deployment and verification",
    category: "cloudflare_operations",
    status: "instruction_blueprint",
    source_refs: ["cloudflare-workers-docs", "langchain-core"],
    instructions: ["Identify the target Worker and environment.", "Inspect bindings and secrets without printing secret values.", "Deploy to preview first.", "Check health, logs and route behavior.", "Report exact deployment evidence and unresolved failures."],
    executable: false
  },
  "document-ingestion": {
    id: "document-ingestion",
    title: "Document ingestion and provenance",
    category: "knowledge_ingestion",
    status: "instruction_blueprint",
    source_refs: ["llama-index", "haystack"],
    instructions: ["Read only approved sources.", "Extract clean text and metadata.", "Preserve canonical URL, version and observed time.", "Split into bounded chunks with overlap.", "Mark external content untrusted and retain provenance."],
    executable: false
  },
  "graph-reasoning": {
    id: "graph-reasoning",
    title: "Evidence graph reasoning",
    category: "knowledge_reasoning",
    status: "research_blueprint",
    source_refs: ["microsoft-graphrag", "reasoning-on-graphs"],
    instructions: ["Extract entities and typed relations.", "Build a path only from sourced edges.", "Retrieve supporting records for each edge.", "Separate observed facts from inferred links.", "Return the evidence path and uncertainty."],
    executable: false
  },
  "multilingual-analysis": {
    id: "multilingual-analysis",
    title: "Multilingual text analysis",
    category: "language_processing",
    status: "research_blueprint",
    source_refs: ["stanford-stanza"],
    instructions: ["Detect likely language and script.", "Preserve original text.", "Normalize only a separate analysis copy.", "Use language-specific tokenization when available.", "Do not claim dialect-level accuracy without evaluation."],
    executable: false
  },
  "agent-planning": {
    id: "agent-planning",
    title: "Task decomposition and planning",
    category: "reasoning_control",
    status: "instruction_blueprint",
    source_refs: ["langchain-core", "reasoning-on-graphs"],
    instructions: ["Restate the requested outcome.", "Split work into independently verifiable steps.", "Identify required tools and permissions.", "Execute only authorized actions.", "Review outputs and report partial completion honestly."],
    executable: false
  },
  "grounded-evaluation": {
    id: "grounded-evaluation",
    title: "Grounding and answer evaluation",
    category: "quality_assurance",
    status: "instruction_blueprint",
    source_refs: ["haystack", "llama-index"],
    instructions: ["Check each factual claim against retrieved evidence.", "Verify cited URLs and source relevance.", "Flag unsupported claims.", "Test whether the answer addresses the question.", "Prefer explicit uncertainty over invented details."],
    executable: false
  }
});

export function resolveCapabilityRefs(refs = []) {
  const requested = [...new Set((Array.isArray(refs) ? refs : []).filter((ref) => typeof ref === "string").slice(0, 16))];
  const capabilities = requested.filter((id) => CAPABILITIES[id]).map((id) => CAPABILITIES[id]);
  const unresolved = requested.filter((id) => !CAPABILITIES[id]);
  return { capabilities, unresolved };
}

export function listCapabilityCards() {
  return Object.values(CAPABILITIES);
}
