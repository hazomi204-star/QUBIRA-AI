import test from "node:test";
import assert from "node:assert/strict";
import { buildCausalContext } from "./causal-core.js";

test("does not invent causal edges from ordinary records", () => {
  const result = buildCausalContext([{ id: "a", summary: "A is near B" }, { id: "b" }]);
  assert.equal(result.edge_count, 0);
  assert.equal(result.state, "no_structured_causal_edges");
});

test("records explicit cause and inhibitor conflict with provenance", () => {
  const records = [
    { id: "e1", status: "verified", sources: [{ url: "https://example.org/a" }], causal_relations: [{ from: "cause", target_id: "effect", relation: "causes", confidence: 0.9 }] },
    { id: "e2", status: "verified", sources: [{ url: "https://example.org/b" }], causal_relations: [{ from: "cause", target_id: "effect", relation: "inhibits", confidence: 0.8 }] }
  ];
  const result = buildCausalContext(records);
  assert.equal(result.edge_count, 2);
  assert.equal(result.verified_edge_count, 2);
  assert.equal(result.conflicts[0].type, "opposing_causal_relations");
  assert.equal(result.state, "review_required");
});

test("flags explicit contradictions and directed cycles", () => {
  const result = buildCausalContext([
    { id: "a", causal_relations: [{ target_id: "b", relation: "causes" }] },
    { id: "b", causal_relations: [{ target_id: "a", relation: "causes" }, { target_id: "c", relation: "contradicts" }] }
  ]);
  assert.equal(result.conflicts.some((item) => item.type === "explicit_contradiction"), true);
  assert.equal(result.cycles.length, 1);
});

test("ignores unknown relation types", () => {
  const result = buildCausalContext([{ id: "a", causal_relations: [{ target_id: "b", relation: "maybe" }] }]);
  assert.equal(result.edge_count, 0);
});
