const MASK64 = (1n << 64n) - 1n;
const U64 = value => BigInt.asUintN(64, value);

function popcount64(value) {
  let x = U64(value);
  x = x - ((x >> 1n) & 0x5555555555555555n);
  x = (x & 0x3333333333333333n) + ((x >> 2n) & 0x3333333333333333n);
  x = (x + (x >> 4n)) & 0x0f0f0f0f0f0f0f0fn;
  x += x >> 8n;
  x += x >> 16n;
  x += x >> 32n;
  return Number(x & 0x7fn);
}

function hashSeed(value) {
  let hash = 0xcbf29ce484222325n;
  for (const character of String(value)) {
    hash ^= BigInt(character.codePointAt(0));
    hash = U64(hash * 0x100000001b3n);
  }
  return hash;
}

function splitmix64(state) {
  const nextState = U64(state + 0x9e3779b97f4a7c15n);
  let z = nextState;
  z = U64((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n);
  z = U64((z ^ (z >> 27n)) * 0x94d049bb133111ebn);
  return [U64(z ^ (z >> 31n)), nextState];
}

function makeXorShift128Plus(seed) {
  let state = U64(seed);
  let first;
  let second;
  [first, state] = splitmix64(state);
  [second, state] = splitmix64(state);
  if (first === 0n && second === 0n) second = 1n;
  let s0 = first;
  let s1 = second;
  return function next() {
    let x = s0;
    const y = s1;
    s0 = y;
    x = U64(x ^ U64(x << 23n));
    x = U64(x ^ (x >> 17n));
    x = U64(x ^ y);
    x = U64(x ^ (y >> 26n));
    s1 = x;
    return U64(s1 + y);
  };
}

function generatedTernaryWord(nextRandom) {
  const random = nextRandom();
  let positive = 0n;
  let negative = 0n;
  for (let bit = 0; bit < 32; bit += 1) {
    const symbol = Number((random >> BigInt(bit * 2)) & 3n);
    if (symbol === 1) positive |= 1n << BigInt(bit);
    if (symbol === 2) negative |= 1n << BigInt(bit);
  }
  return [positive, negative];
}

function calculateRow(inputPositive, inputNegative, columns, seed, layerIndex, rowIndex) {
  const nextRandom = makeXorShift128Plus(hashSeed(seed + ":" + layerIndex + ":" + rowIndex));
  const blocks = Math.ceil(columns / 64);
  let total = 0;
  for (let block = 0; block < blocks; block += 1) {
    const [positiveLow, negativeLow] = generatedTernaryWord(nextRandom);
    const [positiveHigh, negativeHigh] = generatedTernaryWord(nextRandom);
    const weightPositive = positiveLow | (positiveHigh << 32n);
    const weightNegative = negativeLow | (negativeHigh << 32n);
    const inputPos = inputPositive[block];
    const inputNeg = inputNegative[block];
    const matches = (weightPositive & inputPos) | (weightNegative & inputNeg);
    const mismatches = (weightPositive & inputNeg) | (weightNegative & inputPos);
    total += popcount64(matches) - popcount64(mismatches);
  }
  return total;
}

self.addEventListener("message", event => {
  const message = event.data;
  if (!message || message.type !== "run") return;
  try {
    const inputPositive = new BigUint64Array(message.inputPositiveBuffer);
    const inputNegative = new BigUint64Array(message.inputNegativeBuffer);
    const output = new Int8Array(message.outputBuffer);
    const columns = message.columns;
    const start = message.rowStart;
    const end = message.rowEnd;
    if (!Number.isInteger(columns) || columns < 1 || columns > 65536) {
      throw new RangeError("columns must be an integer between 1 and 65536");
    }
    for (let row = start; row < end; row += 1) {
      const sum = calculateRow(inputPositive, inputNegative, columns, String(message.seed), message.layerIndex, row);
      output[row] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
    }
    const shared = typeof SharedArrayBuffer !== "undefined" && message.outputBuffer instanceof SharedArrayBuffer;
    if (shared) {
      self.postMessage({ type: "done", taskId: message.taskId, rowStart: start, rowEnd: end });
    } else {
      self.postMessage({ type: "done", taskId: message.taskId, rowStart: start, rowEnd: end, outputBuffer: message.outputBuffer }, [message.outputBuffer]);
    }
  } catch (error) {
    self.postMessage({ type: "error", taskId: message.taskId, message: error instanceof Error ? error.message : String(error) });
  }
});
