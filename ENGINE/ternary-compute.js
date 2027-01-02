const MAX_TERNARY_LENGTH = 1_000_000;

function asTernaryArray(values, name) {
  if (!values || typeof values.length !== "number" || !Number.isSafeInteger(values.length) || values.length > MAX_TERNARY_LENGTH) {
    throw new TypeError(name + " must be an array-like value of at most " + MAX_TERNARY_LENGTH + " ternary symbols");
  }
  for (let i = 0; i < values.length; i += 1) {
    if (values[i] !== -1 && values[i] !== 0 && values[i] !== 1) {
      throw new RangeError(name + "[" + i + "] must be exactly -1, 0, or 1");
    }
  }
  return values;
}

function popcount32(value) {
  let x = value >>> 0;
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  x = (x + (x >>> 4)) & 0x0f0f0f0f;
  x += x >>> 8;
  x += x >>> 16;
  return x & 0x3f;
}

/**
 * Pack ternary symbols into two little-bit-order planes.
 * For symbol i, bit i%32 of word floor(i/32) is set in exactly one plane:
 * positive for +1, negative for -1, neither for 0.
 */
export function packTernary(values) {
  asTernaryArray(values, "values");
  const words = Math.ceil(values.length / 32);
  const positive = new Uint32Array(words);
  const negative = new Uint32Array(words);
  for (let i = 0; i < values.length; i += 1) {
    const bit = (1 << (i % 32)) >>> 0;
    const word = Math.floor(i / 32);
    if (values[i] === 1) positive[word] |= bit;
    else if (values[i] === -1) negative[word] |= bit;
  }
  return Object.freeze({ length: values.length, positive, negative, encoding: "qtcs-2plane-u32-le-v1" });
}

export function unpackTernary(packed) {
  validatePacked(packed);
  const values = new Int8Array(packed.length);
  for (let i = 0; i < packed.length; i += 1) {
    const bit = (1 << (i % 32)) >>> 0;
    const word = Math.floor(i / 32);
    values[i] = (packed.positive[word] & bit) !== 0 ? 1 : (packed.negative[word] & bit) !== 0 ? -1 : 0;
  }
  return values;
}

function validatePacked(packed) {
  if (!packed || packed.encoding !== "qtcs-2plane-u32-le-v1" ||
      !Number.isSafeInteger(packed.length) || packed.length < 0 || packed.length > MAX_TERNARY_LENGTH ||
      !(packed.positive instanceof Uint32Array) || !(packed.negative instanceof Uint32Array) ||
      packed.positive.length !== Math.ceil(packed.length / 32) ||
      packed.negative.length !== Math.ceil(packed.length / 32)) {
    throw new TypeError("invalid packed ternary value or unsupported encoding");
  }
  for (let i = 0; i < packed.positive.length; i += 1) {
    if ((packed.positive[i] & packed.negative[i]) !== 0) throw new RangeError("packed planes overlap");
  }
}

export function ternaryDotProductScalar(left, right) {
  asTernaryArray(left, "left");
  asTernaryArray(right, "right");
  if (left.length !== right.length) throw new RangeError("ternary vector lengths must match");
  let sum = 0;
  for (let i = 0; i < left.length; i += 1) sum += left[i] * right[i];
  return sum;
}

export function ternaryDotProductPacked(left, right) {
  validatePacked(left);
  validatePacked(right);
  if (left.length !== right.length) throw new RangeError("packed ternary vector lengths must match");
  let sum = 0;
  for (let i = 0; i < left.positive.length; i += 1) {
    const lp = left.positive[i], ln = left.negative[i];
    const rp = right.positive[i], rn = right.negative[i];
    const matches = ((lp & rp) | (ln & rn)) >>> 0;
    const mismatches = ((lp & rn) | (ln & rp)) >>> 0;
    sum += popcount32(matches) - popcount32(mismatches);
  }
  return sum;
}

export function ternaryDotProduct(left, right) {
  return ternaryDotProductPacked(packTernary(left), packTernary(right));
}

export function ternaryMatVec(weights, activations, rows, columns) {
  asTernaryArray(weights, "weights");
  asTernaryArray(activations, "activations");
  if (!Number.isSafeInteger(rows) || rows < 0 || !Number.isSafeInteger(columns) || columns < 0 ||
      rows * columns !== weights.length || columns !== activations.length) {
    throw new RangeError("matrix dimensions do not match row-major weights and activation length");
  }
  const packedInput = packTernary(activations);
  const output = new Int32Array(rows);
  for (let row = 0; row < rows; row += 1) {
    const start = row * columns;
    output[row] = ternaryDotProductPacked(packTernary(weights.slice(start, start + columns)), packedInput);
  }
  return output;
}

export const QTCS_V1 = Object.freeze({
  id: "QTCS-1.0",
  encoding: "qtcs-2plane-u32-le-v1",
  symbols: Object.freeze([-1, 0, 1]),
  bitOrder: "least-significant-bit-first within each uint32 word",
  zero: "both planes clear",
  arithmetic: "dot product is positive matches minus opposite-sign matches",
  overflow: "JavaScript Number exact integer range; accepted vector length is capped at 1000000",
  backend: "portable JavaScript Uint32 bitwise operations; no GPU required"
});
