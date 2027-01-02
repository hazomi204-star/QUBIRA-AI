import test from "node:test";
import assert from "node:assert/strict";

const valid = (v) => v === -1 || v === 0 || v === 1;
const add = (a, b) => {
  if (!valid(a) || !valid(b)) throw new TypeError("invalid ternary");
  return Math.max(-1, Math.min(1, a + b));
};
const consensus = (a, b) => {
  if (!valid(a) || !valid(b)) throw new TypeError("invalid ternary");
  const conflict = a !== 0 && b !== 0 && a === -b;
  return { value: conflict ? 0 : (a === 0 ? b : a), conflict };
};

test("saturating ternary addition covers all input pairs", () => {
  const expected = [[-1,-1,-1],[-1,0,-1],[-1,1,0],[0,-1,-1],[0,0,0],[0,1,1],[1,-1,0],[1,0,1],[1,1,1]];
  for (const [a,b,result] of expected) assert.equal(add(a,b), result);
});
test("consensus marks opposing evidence as conflict", () => {
  assert.deepEqual(consensus(-1, 1), { value: 0, conflict: true });
  assert.deepEqual(consensus(1, 0), { value: 1, conflict: false });
  assert.deepEqual(consensus(0, -1), { value: -1, conflict: false });
  assert.deepEqual(consensus(1, 1), { value: 1, conflict: false });
});
test("values outside ternary domain are rejected", () => {
  for (const bad of [-2, 2, 0.5, "1", null]) assert.throws(() => add(bad, 0), TypeError);
});
test("task schema declares strict ternary values and supported operations", async () => {
  const { readFile } = await import("node:fs/promises");
  const schema = JSON.parse(await readFile(new URL("../protocol/task-schema.json", import.meta.url), "utf8"));
  assert.deepEqual(schema.properties.input.properties.a.enum, [-1,0,1]);
  assert.deepEqual(schema.properties.kind.enum, ["ternary_add", "ternary_consensus"]);
});