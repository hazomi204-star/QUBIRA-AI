import test from "node:test";
import assert from "node:assert/strict";
import { activateNerve, buildNervePromptContext } from "./nerve.js";

test("activates grounded explanation and library records without changing weights", () => {
  const result = activateNerve([{
    id: "workers-1",
    title: "Cloudflare Workers",
    keywords: ["workers", "نشر"],
    summary: "شرح نشر Workers",
    explanation: "شرح يوضح خطوات النشر والتحقق.",
    answer: "افحص الإصدار والسجلات.",
    library_refs: ["workers-deploy"],
    sources: [{ title: "Docs", url: "https://qubera.us.ci/docs" }],
    status: "verified",
    confidence: 0.95
  }], "كيف أنشر Workers؟");
  assert.equal(result.engine, "QUBIRA_NERVE");
  assert.equal(result.trained_weights_changed, false);
  assert.equal(result.activated_count, 1);
  assert.equal(result.associative_memory.mode, "one_hop_metadata_association");
  assert.equal(result.reasoning.engine, "QUBIRA_NERVE_REASONER");
  assert.equal(result.reasoning.safety.external_actions_executed, false);
  assert.equal(result.activated[0].library_refs[0], "workers-deploy");
  assert.equal(result.activated[0].capability_resolution.capabilities[0].id, "workers-deploy");
  assert.equal(result.activated[0].capability_resolution.capabilities[0].executable, false);
  assert.deepEqual(result.query_terms, ["كيف", "أنشر", "Workers؟"]);
  assert.match(buildNervePromptContext(result), /شرح يوضح/);
});

test("returns an explicit no-match state", () => {
  const result = activateNerve([], "سؤال غير موجود");
  assert.equal(result.evidence_state, "no_match");
  assert.equal(result.activated_count, 0);
});

test("attaches explicit causal evidence graph to the central NERVE context", () => {
  const result = activateNerve([{
    id: "cause-record",
    title: "Cause evidence",
    keywords: ["causal", "cause", "سبب"],
    summary: "Explicit causal evidence",
    status: "verified",
    confidence: 0.95,
    sources: [{ title: "Evidence", url: "https://example.org/evidence" }],
    causal_relations: [{ from: "event-a", target_id: "event-b", relation: "causes", confidence: 0.9 }]
  }], "causal cause سبب");
  assert.equal(result.causal.engine, "QUBIRA_CAUSAL_CORE");
  assert.equal(result.causal.edge_count, 1);
  assert.equal(result.causal.verified_edge_count, 1);
  assert.match(buildNervePromptContext(result), /causal_graph/);
});
