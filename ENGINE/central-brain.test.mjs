import test from "node:test";
import assert from "node:assert/strict";
import { answerWithCentralBrain, prepareCentralBrainContext } from "./central-brain.js";

const conflictedRecords = [
  {
    id: "workers-a", title: "Cloudflare Workers deployment", keywords: ["Cloudflare", "Workers"],
    answer: "A Worker can receive requests and call configured bindings.",
    status: "verified", sources: [{ title: "Docs", url: "https://developers.cloudflare.com/workers/" }],
    causal_relations: [{ from: "deployment-control", target_id: "deployment", relation: "causes", confidence: 0.9 }]
  },
  {
    id: "workers-b", title: "Cloudflare Workers deployment", keywords: ["Cloudflare", "Workers"],
    answer: "A Worker deployment can be rolled back.",
    status: "verified", sources: [{ title: "Docs", url: "https://developers.cloudflare.com/workers/" }],
    causal_relations: [{ from: "deployment-control", target_id: "deployment", relation: "inhibits", confidence: 0.8 }]
  }
];

test("central brain exposes a review-required causal gate for conflicting activated evidence", () => {
  const prepared = prepareCentralBrainContext({ query: "Cloudflare Workers deployment", records: conflictedRecords });
  assert.equal(prepared.scope, "in_scope");
  assert.equal(prepared.causal_gate.blocked, true);
  assert.ok(prepared.causal_gate.conflict_count > 0);
});

test("central brain passes the causal gate to generation instead of silently ignoring it", async () => {
  let captured = "";
  const result = await answerWithCentralBrain({
    query: "Cloudflare Workers deployment",
    records: conflictedRecords,
    AI: { run: async (_model, payload) => {
      captured = payload.messages[1].content;
      return { response: "A Worker can receive requests. I cannot infer causation from conflicting records." };
    }}
  });
  assert.match(captured, /causal_gate/);
  assert.match(captured, /Do not assert, infer, or recommend any causal relationship/);
  assert.equal(result.causal_review_required, true);
});
