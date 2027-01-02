/**
 * Optional remote compute adapter. The caller supplies an authenticated transport.
 * This module never stores credentials and never transmits prompts, user records,
 * API keys, or private model state. Only explicitly supplied numeric tensors pass.
 */
export function createCloudGpuAdapter({ execute, enabled = false, maxElements = 1_000_000 } = {}) {
  if (typeof execute !== "function") throw new TypeError("execute transport function is required");
  return Object.freeze({
    enabled: Boolean(enabled),
    async runElementwise(payload) {
      if (!enabled) throw new Error("cloud compute adapter is disabled");
      const { a, b, op } = payload ?? {};
      if (!(a instanceof Float32Array) || !(b instanceof Float32Array) || a.length !== b.length) throw new TypeError("cloud adapter accepts equal-length Float32Array tensors only");
      if (a.length > maxElements) throw new RangeError("tensor exceeds configured cloud limit");
      if (!["add", "multiply"].includes(op)) throw new TypeError("unsupported operation");
      return execute({ a: Array.from(a), b: Array.from(b), op });
    }
  });
}
