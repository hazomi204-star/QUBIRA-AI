const SIMD_PROBE = new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,11]);
function supportsWasmSimd(WebAssemblyImpl = globalThis.WebAssembly) {
  try { return typeof WebAssemblyImpl?.validate === "function" && WebAssemblyImpl.validate(SIMD_PROBE); }
  catch { return false; }
}
export async function profileDevice({ navigatorImpl = globalThis.navigator, wasmImpl = globalThis.WebAssembly } = {}) {
  const nav = navigatorImpl ?? {};
  const cores = Number.isFinite(nav.hardwareConcurrency) ? Math.max(1, Math.floor(nav.hardwareConcurrency)) : 1;
  const memoryGiB = Number.isFinite(nav.deviceMemory) ? nav.deviceMemory : null;
  let gpu = { available: false, adapter: null, info: null, reason: "WebGPU unavailable" };
  if (nav.gpu && typeof nav.gpu.requestAdapter === "function") {
    try {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) {
        let info = null;
        try { info = adapter.info ?? (await adapter.requestAdapterInfo?.()) ?? null; } catch {}
        gpu = { available: true, adapter, info, reason: null };
      } else gpu.reason = "No compatible WebGPU adapter returned";
    } catch (error) { gpu.reason = error instanceof Error ? error.message : String(error); }
  }
  return Object.freeze({
    hardwareConcurrency: cores,
    deviceMemoryGiB: memoryGiB,
    memoryEstimateAvailable: memoryGiB !== null,
    wasmSimd: supportsWasmSimd(wasmImpl),
    webgpu: Object.freeze(gpu),
    profiledAt: new Date().toISOString()
  });
}
export { supportsWasmSimd };
