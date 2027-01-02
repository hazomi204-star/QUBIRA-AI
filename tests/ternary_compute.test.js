import test from "node:test";
import assert from "node:assert/strict";
import { packTernary, unpackTernary, ternaryDotProduct, ternaryDotProductScalar, ternaryDotProductPacked, ternaryMatVec, QTCS_V1 } from "../ENGINE/ternary-compute.js";

test("QTCS v1 publishes a stable encoding contract", () => {
  assert.equal(QTCS_V1.id, "QTCS-1.0");
  assert.equal(QTCS_V1.encoding, "qtcs-2plane-u32-le-v1");
});
test("pack/unpack round trips symbols across 32-bit word boundaries", () => {
  const input = Int8Array.from({ length: 97 }, (_, i) => [-1, 0, 1][i % 3]);
  assert.deepEqual(unpackTernary(packTernary(input)), input);
});
test("packed dot product matches scalar reference for deterministic vectors", () => {
  for (let length = 0; length < 140; length += 1) {
    const a = Int8Array.from({ length }, (_, i) => ((i * 7 + length) % 3) - 1);
    const b = Int8Array.from({ length }, (_, i) => ((i * 5 + 2 * length) % 3) - 1);
    assert.equal(ternaryDotProduct(a, b), ternaryDotProductScalar(a, b));
    assert.equal(ternaryDotProductPacked(packTernary(a), packTernary(b)), ternaryDotProductScalar(a, b));
  }
});
test("dot product handles all signs and zero padding correctly", () => {
  assert.equal(ternaryDotProduct([1, -1, 0, 1], [1, -1, 1, -1]), 1);
  assert.equal(ternaryDotProduct([1], [-1]), -1);
  assert.equal(ternaryDotProduct([], []), 0);
});
test("invalid symbols and incompatible packed data are rejected", () => {
  assert.throws(() => packTernary([1, 2, 0]), /exactly -1, 0, or 1/);
  assert.throws(() => ternaryDotProduct([1], [1, 0]), /lengths must match/);
  const packed = packTernary([1, -1]);
  packed.positive[0] |= packed.negative[0];
  assert.throws(() => unpackTernary(packed), /planes overlap/);
});
test("ternary matrix-vector product uses row-major weights", () => {
  const result = ternaryMatVec([1, 0, -1, -1, 1, 1], [1, -1, 1], 2, 3);
  assert.deepEqual([...result], [0, -1]);
});
test("matrix dimensions are validated", () => {
  assert.throws(() => ternaryMatVec([1, 0], [1, 0], 2, 2), /dimensions do not match/);
});
