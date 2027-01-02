const MAX_WIDTH = 4096;
const MAX_INPUTS = 65536;
const MAX_CAPSULE_BYTES = 50 * 1024;
const MAX_MANIFEST_BYTES = 256 * 1024;

function allocateBuffer(byteLength, preferShared) {
  if (preferShared && typeof SharedArrayBuffer !== "undefined") {
    try { return new SharedArrayBuffer(byteLength); } catch {}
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

function packActivations(values, buffers) {
  const positive = new BigUint64Array(buffers.positive);
  const negative = new BigUint64Array(buffers.negative);
  positive.fill(0n);
  negative.fill(0n);
  for (let i = 0; i < values.length; i += 1) {
    const block = Math.floor(i / 64);
    const bit = 1n << BigInt(i % 64);
    if (values[i] === 1) positive[block] |= bit;
    if (values[i] === -1) negative[block] |= bit;
  }
  return buffers;
}

function idle(callback, timeout = 1200) {
  if (typeof requestIdleCallback === "function") return { kind: "idle", id: requestIdleCallback(callback, { timeout }) };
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
    const hardware = globalThis.navigator?.hardwareConcurrency || 2;
    this.maxWorkers = Math.max(1, Math.min(16, Number(options.maxWorkers) || Math.max(1, hardware - 1)));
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
      this.workers.push(new Worker(this.workerUrl, { type: "module", name: "qubira-swar-" + index }));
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

    const maxBlocks = Math.ceil(Math.max(input.length, ...widths) / 64);
    const packedBuffers = {
      positive: allocateBuffer(maxBlocks * BigUint64Array.BYTES_PER_ELEMENT, this.preferShared),
      negative: allocateBuffer(maxBlocks * BigUint64Array.BYTES_PER_ELEMENT, this.preferShared)
    };
    const maxWidth = Math.max(...widths);
    const outputBuffers = [
      allocateBuffer(maxWidth * Int8Array.BYTES_PER_ELEMENT, this.preferShared),
      allocateBuffer(maxWidth * Int8Array.BYTES_PER_ELEMENT, this.preferShared)
    ];
    const seed = String(options.seed ?? "QUBIRA-PHANTOM-DEMO");
    const collectedLayers = options.collectLayers === true ? [] : null;
    let current = input;

    for (let layerIndex = 0; layerIndex < widths.length; layerIndex += 1) {
      if (options.signal?.aborted) throw new DOMException("Computation aborted", "AbortError");
      packActivations(current, packedBuffers);
      const slot = layerIndex % 2;
      const result = await this.runLayer(
        packedBuffers,
        outputBuffers[slot],
        current.length,
        widths[layerIndex],
        seed,
        layerIndex
      );
      outputBuffers[slot] = result.buffer;
      current = result.values;
      if (collectedLayers) collectedLayers.push(current.slice());
      if (typeof options.onLayer === "function") {
        options.onLayer({ layerIndex, width: current.length, output: current.slice(), capabilities: this.capabilities });
      }
    }

    return {
      output: current.slice(),
      layerOutputs: collectedLayers,
      capabilities: this.capabilities,
      modelKind: "synthetic-phantom-network"
    };
  }

  runLayer(packedBuffers, outputBuffer, columns, outputWidth, seed, layerIndex) {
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
        resolve(data.outputBuffer || null);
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
        inputPositiveBuffer: packedBuffers.positive,
        inputNegativeBuffer: packedBuffers.negative,
        outputBuffer,
        columns,
        rowStart: start,
        rowEnd: end,
        seed,
        layerIndex
      });
    }))).then(returnedBuffers => {
      let finalBuffer = outputBuffer;
      if (!outputIsShared) {
        finalBuffer = returnedBuffers.find(Boolean);
        if (!finalBuffer) throw new Error("Worker did not return its output buffer");
      }
      return { buffer: finalBuffer, values: new Int8Array(finalBuffer, 0, outputWidth) };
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
    if (new TextEncoder().encode(manifestText).byteLength > MAX_MANIFEST_BYTES) throw new RangeError("Capsule manifest exceeds 256KB");
    const manifest = JSON.parse(manifestText);
    if (!manifest || !Array.isArray(manifest.capsules)) throw new TypeError("Manifest must contain a capsules array");
    const queue = manifest.capsules.slice(0, maxCapsules);
    const completed = [];

    return new Promise((resolve, reject) => {
      const next = async () => {
        this.prefetchHandle = null;
        if (this.prefetchStopped || queue.length === 0) {
          resolve(completed);
          return;
        }
        const item = queue.shift();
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
          if (item.sha256) {
            if (!globalThis.crypto?.subtle) throw new Error("SHA-256 verification is unavailable in this browser");
            const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
            const actual = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
            if (actual.toLowerCase() !== String(item.sha256).toLowerCase()) throw new Error("Capsule SHA-256 mismatch: " + item.url);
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
        if (queue.length) this.prefetchHandle = idle(next, 1500);
        else resolve(completed);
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
