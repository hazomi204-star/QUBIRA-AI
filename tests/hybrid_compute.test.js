import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { profileDevice, supportsWasmSimd } from "../ENGINE/device-profiler.js";
import { createComputeRouter } from "../ENGINE/compute-router.js";
import { chunkTypedArray, checksumChunks, verifyAndAssemble } from "../ENGINE/task-chunker.js";
if (!globalThis.crypto) globalThis.crypto = webcrypto;
test("device profiler reports conservative capability values without browser globals", async () => {
  const p=await profileDevice({navigatorImpl:{hardwareConcurrency:8,deviceMemory:4},wasmImpl:WebAssembly});
  assert.equal(p.hardwareConcurrency,8); assert.equal(p.deviceMemoryGiB,4);
  assert.equal(p.webgpu.available,false); assert.equal(typeof p.wasmSimd,"boolean");
});
test("WebAssembly SIMD probe returns a boolean",()=>assert.equal(typeof supportsWasmSimd(),"boolean"));
test("router falls back locally and computes add/multiply",async()=>{
  const router=createComputeRouter({navigatorImpl:{hardwareConcurrency:4},profiler:async()=>({hardwareConcurrency:4,deviceMemoryGiB:null,wasmSimd:false,webgpu:{available:false}}),chunkSize:2});
  const a=new Float32Array([1,2,3]),b=new Float32Array([4,5,6]);
  const sum=await router.runElementwise({a,b,op:"add"});
  assert.deepEqual([...sum.result],[5,7,9]); assert.equal(sum.backend,"cpu-fallback");
  const product=await router.runElementwise({a,b,op:"multiply"});
  assert.deepEqual([...product.result],[4,10,18]);
});
test("router uses injected worker pool for chunked local work",async()=>{
  const workerPool={map:async(chunks,fn)=>Promise.all(chunks.map(fn))};
  const router=createComputeRouter({workerPool,chunkSize:2,profiler:async()=>({hardwareConcurrency:2,wasmSimd:false,webgpu:{available:false}})});
  const {result,backend}=await router.runElementwise({a:new Float32Array([1,2,3]),b:new Float32Array([1,1,1])});
  assert.deepEqual([...result],[2,3,4]); assert.equal(backend,"cpu-workers");
});
test("chunk checksums verify before assembly and reject tampering",async()=>{
  const chunks=chunkTypedArray(new Float32Array([1,2,3,4,5]),2);
  const hashes=await checksumChunks(chunks);
  const assembled=await verifyAndAssemble(chunks,hashes);
  assert.deepEqual([...assembled],[1,2,3,4,5]);
  chunks[1].data[0]=99;
  await assert.rejects(()=>verifyAndAssemble(chunks,hashes),/checksum mismatch/);
});
test("chunker rejects unsafe inputs",()=>{assert.throws(()=>chunkTypedArray(new DataView(new ArrayBuffer(4))),/typed array/);assert.throws(()=>chunkTypedArray(new Uint8Array(2),0),/positive/);});

test("router exposes QTCS ternary dot and matrix-vector kernels without GPU", async () => {
  const router = createComputeRouter({ profiler: async () => ({ hardwareConcurrency: 2, wasmSimd: false, webgpu: { available: false } }) });
  const dot = await router.runTernaryDotProduct({ weights: [1, -1, 0], activations: [1, -1, 1] });
  assert.equal(dot.result, 2);
  assert.equal(dot.backend, "cpu-swar-ternary");
  assert.equal(dot.standard, "QTCS-1.0");
  const matvec = await router.runTernaryMatVec({ weights: [1, 0, -1, -1, 1, 1], activations: [1, -1, 1], rows: 2, columns: 3 });
  assert.deepEqual([...matvec.result], [0, -1]);
});
