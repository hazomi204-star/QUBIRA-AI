import test from "node:test";
import assert from "node:assert/strict";
import { listCapabilityCards, resolveCapabilityRefs } from "./capability-registry.js";

test("general assistant cards cover core knowledge and task domains", () => {
  const ids = new Set(listCapabilityCards().map(card => card.id));
  for (const id of [
    "general-science-research", "mathematics-reasoning", "software-engineering",
    "data-analysis", "writing-and-editing", "translation-and-languages",
    "education-and-tutoring", "document-and-visual-analysis", "planning-and-decision-support"
  ]) assert.ok(ids.has(id), "missing capability card: " + id);
});
test("capability resolution is bounded, deduplicated, and reports unknown refs", () => {
  const result = resolveCapabilityRefs(["mathematics-reasoning", "mathematics-reasoning", "unknown-card"]);
  assert.equal(result.capabilities.length, 1);
  assert.deepEqual(result.unresolved, ["unknown-card"]);
  assert.equal(result.capabilities[0].executable, false);
});
