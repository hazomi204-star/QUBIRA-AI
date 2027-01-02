import { profileDevice } from "./device-profiler.js";
import { chunkTypedArray } from "./task-chunker.js";
import { ternaryDotProduct, ternaryMatVec } from "./ternary-compute.js";
const WGSL = `
struct Params { length: u32, op: u32 };
@group(0) @binding(0) var<storage, read> a: array<f32>;
@group(0) @binding(1) var<storage, read> b: array<f32>;
@group(0) @binding(2) var<storage, read_write> out: array<f32>;
@group(0) @binding(3) var<uniform> params: Params;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x;
  if (i >= params.length) { return; }
  if (params.op == 0u) { out[i] = a[i] + b[i]; }
  else { out[i] = a[i] * b[i]; }
}`;
function cpuElementwise(a,b,op) {
  const out = new Float32Array(a.length);
  // Typed-array lane loop: predictable CPU fallback. Actual parallelism is supplied
  // only by an injected worker pool; this is not a claim of hardware SIMD execution.
  for (let i=0;i<a.length;i++) out[i] = op === "add" ? a[i] + b[i] : a[i] * b[i];
  return out;
}
async function runWebGpu(adapter,a,b,op) {
  const device = await adapter.requestDevice();
  const usage = globalThis.GPUBufferUsage ?? { STORAGE:128, COPY_SRC:4, COPY_DST:8, UNIFORM:64, MAP_READ:1 };
  const mapMode = globalThis.GPUMapMode ?? { READ:1 };
  const bytes = a.byteLength;
  const createInput = values => {
    const buffer=device.createBuffer({size:Math.max(4,bytes),usage:usage.STORAGE|usage.COPY_DST});
    device.queue.writeBuffer(buffer,0,values);
    return buffer;
  };
  const ab=createInput(a), bb=createInput(b);
  const out=device.createBuffer({size:Math.max(4,bytes),usage:usage.STORAGE|usage.COPY_SRC});
  const params=device.createBuffer({size:8,usage:usage.UNIFORM|usage.COPY_DST});
  device.queue.writeBuffer(params,0,new Uint32Array([a.length,op==="add"?0:1]));
  const read=device.createBuffer({size:Math.max(4,bytes),usage:usage.COPY_DST|usage.MAP_READ});
  const module=device.createShaderModule({code:WGSL});
  const pipeline=device.createComputePipeline({layout:"auto",compute:{module,entryPoint:"main"}});
  const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
    {binding:0,resource:{buffer:ab}},{binding:1,resource:{buffer:bb}},
    {binding:2,resource:{buffer:out}},{binding:3,resource:{buffer:params}}
  ]});
  const encoder=device.createCommandEncoder();
  const pass=encoder.beginComputePass(); pass.setPipeline(pipeline); pass.setBindGroup(0,bind);
  pass.dispatchWorkgroups(Math.ceil(a.length/64)); pass.end();
  encoder.copyBufferToBuffer(out,0,read,0,Math.max(4,bytes));
  device.queue.submit([encoder.finish()]);
  await read.mapAsync(mapMode.READ);
  const result=new Float32Array(read.getMappedRange().slice(0,bytes));
  read.unmap();
  for (const buffer of [ab,bb,out,params,read]) buffer.destroy();
  device.destroy?.();
  return result;
}
export function createComputeRouter({ navigatorImpl = globalThis.navigator, profiler = profileDevice, workerPool = null, cloudAdapter = null, preferCloud = false, chunkSize = 16_384 } = {}) {
  let profilePromise;
  const getProfile = () => profilePromise ??= profiler({ navigatorImpl });
  return Object.freeze({
    async capabilities() { const p=await getProfile(); return { hardwareConcurrency:p.hardwareConcurrency, deviceMemoryGiB:p.deviceMemoryGiB, wasmSimd:p.wasmSimd, webgpuAvailable:p.webgpu.available, cloudAvailable:Boolean(preferCloud && cloudAdapter?.enabled), ternaryBackend:"cpu-swar-uint32", ternaryStandard:"QTCS-1.0" }; },
    async runTernaryDotProduct({ weights, activations, signal } = {}) {
      if (signal?.aborted) throw new DOMException("Operation aborted","AbortError");
      const result = ternaryDotProduct(weights, activations);
      if (signal?.aborted) throw new DOMException("Operation aborted","AbortError");
      return { result, backend:"cpu-swar-ternary", standard:"QTCS-1.0" };
    },
    async runTernaryMatVec({ weights, activations, rows, columns, signal } = {}) {
      if (signal?.aborted) throw new DOMException("Operation aborted","AbortError");
      const result = ternaryMatVec(weights, activations, rows, columns);
      if (signal?.aborted) throw new DOMException("Operation aborted","AbortError");
      return { result, backend:"cpu-swar-ternary", standard:"QTCS-1.0" };
    },
    async runElementwise({ a, b, op = "add", signal } = {}) {
      if (!(a instanceof Float32Array) || !(b instanceof Float32Array) || a.length !== b.length) throw new TypeError("a and b must be equal-length Float32Array values");
      if (!["add","multiply"].includes(op)) throw new TypeError("op must be add or multiply");
      if (signal?.aborted) throw new DOMException("Operation aborted","AbortError");
      if (a.length === 0) return { result:new Float32Array(0), backend:"cpu-fallback" };
      const p=await getProfile();
      if (preferCloud && cloudAdapter?.enabled) {
        try {
          const result=await cloudAdapter.runElementwise({a,b,op});
          if (Array.isArray(result) && result.length===a.length) return {result:Float32Array.from(result),backend:"cloud-adapter"};
        } catch { /* fail closed to local compute */ }
      }
      if (p.webgpu.available) {
        try { return { result:await runWebGpu(p.webgpu.adapter,a,b,op), backend:"webgpu" }; }
        catch { /* device loss, shader failure, or unsupported adapter: local fallback */ }
      }
      const chunks=chunkTypedArray(a,chunkSize);
      let result;
      if (workerPool && typeof workerPool.map==="function") {
        const pieces=await workerPool.map(chunks, async chunk => {
          const right=b.slice(chunk.offset,chunk.offset+chunk.data.length);
          return cpuElementwise(chunk.data,right,op);
        },{signal});
        result=new Float32Array(a.length); let offset=0;
        for (const piece of pieces) { result.set(piece,offset); offset+=piece.length; }
        if (offset!==a.length) throw new Error("worker pool returned incomplete output");
        return {result,backend:"cpu-workers"};
      }
      result=cpuElementwise(a,b,op);
      return {result,backend:p.wasmSimd?"cpu-wasm-simd-capable":"cpu-fallback"};
    }
  });
}
