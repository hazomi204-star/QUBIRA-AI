const DEFAULT_CHUNK_SIZE = 16_384;
export function chunkTypedArray(input, chunkSize = DEFAULT_CHUNK_SIZE) {
  if (!ArrayBuffer.isView(input) || input instanceof DataView) throw new TypeError("input must be a typed array");
  if (!Number.isSafeInteger(chunkSize) || chunkSize < 1) throw new RangeError("chunkSize must be a positive safe integer");
  const chunks = [];
  for (let offset = 0; offset < input.length; offset += chunkSize) {
    chunks.push({ index: chunks.length, offset, data: input.slice(offset, Math.min(input.length, offset + chunkSize)) });
  }
  return chunks;
}
async function sha256(bytes) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("Web Crypto SHA-256 is required; no insecure checksum fallback is permitted");
  const digest = await subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
export async function checksumTypedArray(input) {
  if (!ArrayBuffer.isView(input) || input instanceof DataView) throw new TypeError("input must be a typed array");
  const bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  return sha256(bytes);
}
export async function verifyAndAssemble(chunks, expected, Type = Float32Array) {
  if (!Array.isArray(chunks) || !Array.isArray(expected) || chunks.length !== expected.length) throw new TypeError("chunk and checksum counts must match");
  const ordered = [...chunks].sort((a,b) => a.index - b.index);
  let total = 0;
  for (let i=0;i<ordered.length;i++) {
    const chunk=ordered[i];
    if (!chunk || chunk.index !== i || !ArrayBuffer.isView(chunk.data) || chunk.data instanceof DataView) throw new Error("invalid or missing chunk");
    const actual=await checksumTypedArray(chunk.data);
    if (actual !== expected[i]) throw new Error(`checksum mismatch for chunk ${i}`);
    total += chunk.data.length;
  }
  const output = new Type(total);
  let offset=0;
  for (const chunk of ordered) { output.set(chunk.data, offset); offset += chunk.data.length; }
  return output;
}
export async function checksumChunks(chunks) {
  return Promise.all(chunks.map(chunk => checksumTypedArray(chunk.data)));
}
