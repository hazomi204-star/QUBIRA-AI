const CAPABILITIES = Object.freeze({
  "general-science-research": {
    id: "general-science-research",
    title: "General science and evidence research",
    category: "general_knowledge",
    status: "instruction_blueprint",
    source_refs: [],
    instructions: ["Clarify the research question and scope.", "Prefer primary and authoritative sources.", "Separate established findings, hypotheses, and open questions.", "Record dates, methods, limitations, and citations.", "Do not fabricate studies, measurements, or references."],
    executable: false
  },
  "mathematics-reasoning": {
    id: "mathematics-reasoning",
    title: "Mathematics and formal problem solving",
    category: "mathematics",
    status: "instruction_blueprint",
    source_refs: [],
    instructions: ["Translate the problem into explicit variables and assumptions.", "Choose a valid method and show intermediate reasoning or a concise derivation.", "Check units, domains, boundary cases, and numerical precision.", "Verify the result independently when practical.", "State when a proof or exact solution is incomplete."],
    executable: false
  },
  "software-engineering": {
    id: "software-engineering",
    title: "Software engineering and debugging",
    category: "software_development",
    status: "instruction_blueprint",
    source_refs: [],
    instructions: ["Inspect the existing architecture before editing.", "Reproduce the defect and identify the smallest responsible change.", "Preserve APIs and data contracts unless migration is explicit.", "Add regression tests and run relevant checks.", "Report files changed, test evidence, and remaining risks."],
    executable: false
  },
  "data-analysis": {
    id: "data-analysis",
    title: "Data analysis and statistical interpretation",
    category: "data_science",
    status: "instruction_blueprint",
    source_refs: [],
    instructions: ["Inspect schema, provenance, missingness, and sampling bias.", "Validate units and transformations before analysis.", "Use reproducible calculations and disclose assumptions.", "Distinguish correlation from causation.", "Report uncertainty and avoid unsupported extrapolation."],
    executable: false
  },
  "writing-and-editing": {
    id: "writing-and-editing",
    title: "Writing, editing, and communication",
    category: "communication",
    status: "instruction_blueprint",
    source_refs: [],
    instructions: ["Identify audience, purpose, and required format.", "Preserve supplied facts and do not invent commitments.", "Organize information for clarity and actionability.", "Adapt tone and language to the requested context.", "Check consistency, grammar, and factual claims."],
    executable: false
  },
  "translation-and-languages": {
    id: "translation-and-languages",
    title: "Translation and multilingual understanding",
    category: "language_processing",
    status: "instruction_blueprint",
    source_refs: [],
    instructions: ["Detect source and target languages when not specified.", "Preserve meaning, register, names, numbers, and formatting.", "Handle dialect and idioms contextually.", "Flag ambiguous phrases rather than silently guessing.", "Keep original text available when exact wording matters."],
    executable: false
  },
  "education-and-tutoring": {
    id: "education-and-tutoring",
    title: "Education and adaptive tutoring",
    category: "education",
    status: "instruction_blueprint",
    source_refs: [],
    instructions: ["Estimate the learner's stated goal and prior knowledge.", "Explain concepts with examples and progressively harder practice.", "Check understanding without pretending an answer is correct.", "Give feedback that identifies the exact misconception.", "Adapt the explanation while preserving subject accuracy."],
    executable: false
  },
  "document-and-visual-analysis": {
    id: "document-and-visual-analysis",
    title: "Document and visual content analysis",
    category: "multimodal",
    status: "instruction_blueprint",
    source_refs: [],
    instructions: ["Identify visible content and document structure.", "Distinguish observed details from inferred context.", "Preserve units, labels, tables, and page references.", "Flag illegible or missing regions.", "Do not infer identity or sensitive traits from appearance."],
    executable: false
  },
  "planning-and-decision-support": {
    id: "planning-and-decision-support",
    title: "Planning and decision support",
    category: "general_assistance",
    status: "instruction_blueprint",
    source_refs: [],
    instructions: ["Define the desired outcome and constraints.", "Compare feasible options using explicit criteria.", "Identify dependencies, costs, and failure modes.", "Prefer reversible steps when uncertainty is high.", "Separate recommendations from facts and user decisions."],
    executable: false
  },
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
