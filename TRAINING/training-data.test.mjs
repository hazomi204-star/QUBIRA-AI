import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const rows = readFileSync(new URL("./sft-seed.jsonl", import.meta.url), "utf8")
  .trim().split(/\r?\n/).map((line) => JSON.parse(line));

test("SFT seed contains unique, well-formed chat examples", () => {
  assert.ok(rows.length >= 10);
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
  for (const row of rows) {
    assert.equal(row.task, "source_grounded_assistant_response");
    assert.equal(row.quality.grounded, true);
    assert.equal(row.quality.synthetic, false);
    assert.equal(row.quality.review_required, true);
    assert.deepEqual(row.messages.map((message) => message.role), ["system", "user", "assistant"]);
    assert.ok(row.messages.every((message) => typeof message.content === "string" && message.content.length > 0));
  }
});

test("training config clearly does not claim that model weights were trained", () => {
  const config = JSON.parse(readFileSync(new URL("./config.json", import.meta.url), "utf8"));
  assert.equal(config.status, "dataset_preparation_only");
  assert.equal(config.base_model, null);
  assert.equal(config.training_backend, null);
  assert.ok(config.evaluation_split_required);
});
