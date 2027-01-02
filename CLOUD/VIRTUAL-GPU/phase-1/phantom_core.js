const MAX_WIDTH = 4096;
const MAX_INPUTS = 65536;
const MAX_CAPSULE_BYTES = 50 * 1024;
const MAX_MANIFEST_BYTES = 256 * 1024;

function allocateBuffer(byteLength, preferShared) {
  if (preferShared && typeof SharedArrayBuffer !== "undefined") {
    try {
      return new SharedArrayBuffer(byteLength);
    } catch {
      return new ArrayBuffer(byteLength);
    }
  }
  return new ArrayBuffer(byteLength);
}

function normalizeTernary(values) {
  if (!values || typeof values.length !== "number" || values.length < 1 || values.length > MAX_INPUTS) {
    throw new RangeError("Input must contain between 1 and 65536 values");
  }
  const output = new Int8Array(values.length);
  for (let i = 0; i < values.length; i += 1) {
    const value = Number(values[i]);
    if (!Number.isFinite(value)) throw new TypeError("Input contains a non-finite value");
    output[i] = value > 0 ? 1 : value < 0 ? -1 : 0;
  }
  return output;
}

function packActivations(values, preferShared) {
  const blockCount = Math.ceil(values.length / 64);
  const positiveBuffer = allocateBuffer(blockCount * BigUint64Array.BYTES_PER_ELEMENT, preferShared);
  const negativeBuffer = allocateBuffer(blockCount * BigUint64Array.BYTES_PER_ELEMENT, preferShared);
  const positive = new BigUint64Array(positiveBuffer);
  const negative = new BigUint64Array(negativeBuffer);
  for (let i = 0; i < values.length; i += 1) {
    const block = Math.floor(i / 64);
    const bit = 1n << BigInt(i % 64);
    if (values[i] === 1) positive[block] |= bit;
    if (values[i] === -1) negative[block] |= bit;
  }
  return { positiveBuffer, negativeBuffer, blockCount };
}

function idle(callback, timeout = 1200) {
  if (typeof requestIdleCallback === "function") {
    return { kind: "idle", id: requestIdleCallback(callback, { timeout }) };
  }
  return { kind: "timer", id: setTimeout(() => callback({ didTimeout: true, timeRemaining: () => 0 }), 80) };
}

function cancelIdle(handle) {
  if (!handle) return;
  if (handle.kind === "idle" && typeof cancelIdleCallback === "function") cancelIdleCallback(handle.id);
  if (handle.kind === "timer") clearTimeout(handle.id);
}

export class PhantomCore {
  constructor(options = {}) {
    this.workerUrl = options.workerUrl || new URL("./swar_worker.js", import.meta.url);
    this.maxWorkers = Math.max(1, Math.min(16, Number(options.maxWorkers) || Math.max(1, (globalThis.navigator?.hardwareConcurrency || 2) - 1)));
    this.preferShared = options.sharedMemory !== false && typeof SharedArrayBuffer !== "undefined" && globalThis.crossOriginIsolated === true;
    this.workerCount = this.preferShared ? this.maxWorkers : 1;
    this.workers = [];
    this.taskSequence = 0;
    this.disposed = false;
    this.capsules = [];
    this.prefetchHandle = null;
    this.prefetchStopped = false;
    this.onCapsule = typeof options.onCapsule === "function" ? options.onCapsule : null;
  }

  get capabilities() {
    return {
      engine: "SWAR ternary CPU prototype",
      sharedMemory: this.preferShared,
      workerCount: this.workerCount,
      crossOriginIsolated: globalThis.crossOriginIsolated === true,
      learnedWeightsLoaded: false,
      warning: "Phantom weights are deterministic synthetic test weights, not trained model parameters."
    };
  }

  ensureWorkers() {
    if (this.disposed) throw new Error("PhantomCore has been disposed");
    if (this.workers.length) return;
    if (typeof Worker === "undefined") throw new Error("Web Workers are unavailable in this browser");
    for (let index = 0; index < this.workerCount; index += 1) {
      const worker = new Worker(this.workerUrl, { type: "module", name: "qubira-swar-" + index });
      this.workers.push(worker);
    }
  }

  async run(inputValues, layerSizes, options = {}) {
    const input = normalizeTernary(inputValues);
    if (!Array.isArray(layerSizes) || layerSizes.length < 1 || layerSizes.length > 32) {
      throw new RangeError("layerSizes must contain between 1 and 32 layer widths");
    }
    const widths = layerSizes.map(width => {
      const number = Number(width);
      if (!Number.isInteger(number) || number < 1 || number > MAX_WIDTH) {
        throw new RangeError("Each phantom layer width must be an integer between 1 and " + MAX_WIDTH);
      }
      return number;
    });
    this.ensureWorkers();
    const seed = String(options.seed ?? "QUBIRA-PHANTOM-DEMO");
    const layerOutputs = [];
    let current = input;
    for (let layerIndex = 0; layerIndex < widths.length; layerIndex += 1) {
      if (options.signal?.aborted) throw new DOMException("Computation aborted", "AbortError");
      const next = await this.runLayer(current, widths[layerIndex], seed, layerIndex);
      layerOutputs.push(next);
      current = next;
      if (typeof options.onLayer === "function") {
        options.onLayer({ layerIndex, width: next.length, output: next.slice(), capabilities: this.capabilities });
      }
    }
    return {
      output: current.slice(),
      layerOutputs,
      capabilities: this.capabilities,
      modelKind: "synthetic-phantom-network"
    };
  }

  runLayer(input, outputWidth, seed, layerIndex) {
    const packed = packActivations(input, this.preferShared);
    const outputBuffer = allocateBuffer(outputWidth * Int8Array.BYTES_PER_ELEMENT, this.preferShared);
    const ranges = [];
    const count = this.workers.length;
    for (let workerIndex = 0; workerIndex < count; workerIndex += 1) {
      const start = Math.floor(outputWidth * workerIndex / count);
      const end = Math.floor(outputWidth * (workerIndex + 1) / count);
      if (end > start) ranges.push({ worker: this.workers[workerIndex], start, end });
    }
    const taskId = ++this.taskSequence;
    const outputIsShared = typeof SharedArrayBuffer !== "undefined" && outputBuffer instanceof SharedArrayBuffer;
    return Promise.all(ranges.map(({ worker, start, end }) => new Promise((resolve, reject) => {
      const onMessage = event => {
        const data = event.data || {};
        if (data.taskId !== taskId) return;
        worker.removeEventListener("message", onMessage);
        worker.removeEventListener("error", onError);
        if (data.type === "error") {
          reject(new Error(data.message || "SWAR worker failed"));
          return;
        }
        if (!outputIsShared && data.outputBuffer) {
          this.lastReturnedOutputBuffer = data.outputBuffer;
        }
        resolve();
      };
      const onError = event => {
        worker.removeEventListener("message", onMessage);
        worker.removeEventListener("error", onError);
        reject(new Error(event.message || "SWAR worker crashed"));
      };
      worker.addEventListener("message", onMessage);
      worker.addEventListener("error", onError);
      worker.postMessage({
        type: "run",
        taskId,
        inputPositiveBuffer: packed.positiveBuffer,
        inputNegativeBuffer: packed.negativeBuffer,
        outputBuffer,
        columns: input.length,
        rowStart: start,
        rowEnd: end,
        seed,
        layerIndex
      });
    }))).then(() => {
      const finalBuffer = outputIsShared ? outputBuffer : this.lastReturnedOutputBuffer;
      this.lastReturnedOutputBuffer = null;
      if (!finalBuffer) throw new Error("Worker did not return its output buffer");
      return new Int8Array(finalBuffer);
    });
  }

  async prefetchCapsules(manifestUrl, options = {}) {
    if (this.disposed) throw new Error("PhantomCore has been disposed");
    this.prefetchStopped = false;
    const maxCapsules = Math.max(1, Math.min(100, Number(options.maxCapsules) || 20));
    const allowedOrigins = new Set(options.allowedOrigins || [globalThis.location?.origin].filter(Boolean));
    const response = await fetch(manifestUrl, { cache: "no-store", credentials: "omit" });
    if (!response.ok) throw new Error("Capsule manifest request failed: HTTP " + response.status);
    const manifestBytes = Number(response.headers.get("content-length") || 0);
    if (manifestBytes > MAX_MANIFEST_BYTES) throw new RangeError("Capsule manifest exceeds 256KB");
    const manifestText = await response.text();
    if (new TextEncoder().encode(manifestText).byteLength > MAX_MANIFEST_BYTES) {
      throw new RangeError("Capsule manifest exceeds 256KB");
    }
    const manifest = JSON.parse(manifestText);
    if (!manifest || !Array.isArray(manifest.capsules)) throw new TypeError("Manifest must contain a capsules array");
    const queue = manifest.capsules.slice(0, maxCapsules);
    const completed = [];
    return new Promise((resolve, reject) => {
      const next = async deadline => {
        this.prefetchHandle = null;
        if (this.prefetchStopped) {
          resolve(completed);
          return;
        }
        const item = queue.shift();
        if (!item) {
          resolve(completed);
          return;
        }
        try {
          const url = new URL(item.url, manifestUrl);
          if (url.protocol !== "https:" || !allowedOrigins.has(url.origin)) {
            throw new Error("Capsule origin is not in allowedOrigins: " + url.origin);
          }
          const capsuleResponse = await fetch(url.href, { cache: "no-store", credentials: "omit" });
          if (!capsuleResponse.ok) throw new Error("Capsule request failed: HTTP " + capsuleResponse.status);
          const declaredSize = Number(capsuleResponse.headers.get("content-length") || 0);
          if (declaredSize > MAX_CAPSULE_BYTES) throw new RangeError("Capsule exceeds 50KB");
          const bytes = new Uint8Array(await capsuleResponse.arrayBuffer());
          if (bytes.byteLength > MAX_CAPSULE_BYTES) throw new RangeError("Capsule exceeds 50KB");
          if (item.sha256 && globalThis.crypto?.subtle) {
            const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
            const actual = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
            if (actual.toLowerCase() !== String(item.sha256).toLowerCase()) {
              throw new Error("Capsule SHA-256 mismatch: " + item.url);
            }
          }
          const capsule = { id: String(item.id || item.url), url: url.href, bytes, fetchedAt: Date.now() };
          completed.push(capsule);
          this.capsules.push(capsule);
          if (this.capsules.length > 100) this.capsules.shift();
          if (this.onCapsule) this.onCapsule(capsule);
        } catch (error) {
          if (options.stopOnError) {
            reject(error);
            return;
          }
        }
        if (queue.length) {
          this.prefetchHandle = idle(next, 1500);
        } else {
          resolve(completed);
        }
      };
      this.prefetchHandle = idle(next, 1500);
    });
  }

  stopPrefetch() {
    this.prefetchStopped = true;
    cancelIdle(this.prefetchHandle);
    this.prefetchHandle = null;
  }

  dispose() {
    this.stopPrefetch();
    for (const worker of this.workers) worker.terminate();
    this.workers = [];
    this.disposed = true;
  }
}
