const finitePositive = value => Number.isFinite(value) && value > 0 ? value : null;

export async function profileDevice(options = {}) {
  const nav = options.navigator ?? globalThis.navigator ?? {};
  const gpu = nav.gpu;
  let adapter = null;
  let gpuInfo = null;
  let webgpu = { supported: false, available: false, reason: "navigator.gpu is unavailable" };

  if (gpu && typeof gpu.requestAdapter === "function") {
    webgpu = { supported: true, available: false, reason: "No compatible adapter returned" };
    try {
      adapter = await gpu.requestAdapter({ powerPreference: options.powerPreference ?? "high-performance" });
      if (adapter) {
        const limits = {};
        for (const key of ["maxBufferSize", "maxStorageBufferBindingSize", "maxComputeWorkgroupSizeX", "maxComputeInvocationsPerWorkgroup"]) {
          const value = adapter.limits?.[key];
          if (Number.isFinite(value)) limits[key] = value;
        }
        gpuInfo = { limits, features: Array.from(adapter.features ?? []) };
        webgpu = { supported: true, available: true, reason: null };
      }
    } catch (error) {
      webgpu = { supported: true, available: false, reason: error instanceof Error ? error.message : String(error) };
    }
  }

  let wasmSimd = false;
  try {
    if (typeof WebAssembly !== "undefined" && typeof WebAssembly.validate === "function") {
      // A tiny module containing a v128.const instruction.
      wasmSimd = WebAssembly.validate(new Uint8Array([
        0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,22,1,20,0,65,0,253,12,
        0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,26,11
      ]));
    }
  } catch {}

  return Object.freeze({
    userAgent: typeof nav.userAgent === "string" ? nav.userAgent : "unknown",
    hardwareConcurrency: Math.max(1, Number(nav.hardwareConcurrency) || 1),
    deviceMemoryGB: finitePositive(nav.deviceMemory),
    crossOriginIsolated: globalThis.crossOriginIsolated === true,
    wasmSimd,
    webgpu,
    gpu: gpuInfo,
    recommendedBackend: webgpu.available ? "webgpu" : "swar-cpu",
    measuredAt: new Date().toISOString()
  });
}
