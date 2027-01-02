const $ = (id) => document.getElementById(id);
let running = false;
let nodeId = sessionStorage.getItem("qubira-node-id") || crypto.randomUUID();
sessionStorage.setItem("qubira-node-id", nodeId);
let broker = "", token = "", heartbeatTimer, pollTimer;
const log = (message) => { $("log").textContent = `[${new Date().toLocaleTimeString()}] ${message}\n` + $("log").textContent.slice(0, 3500); };
const headers = () => ({ "content-type": "application/json", authorization: `Bearer ${token}` });

async function gpuVectorAdd(a, b) {
  if (navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) {
        const device = await adapter.requestDevice();
        const make = (data, usage) => {
          const buffer = device.createBuffer({ size: Math.max(4, data.byteLength), usage, mappedAtCreation: true });
          new Float32Array(buffer.getMappedRange()).set(data); buffer.unmap(); return buffer;
        };
        const usage = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST;
        const ab = make(a, usage), bb = make(b, usage);
        const out = device.createBuffer({ size: a.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
        const read = device.createBuffer({ size: a.byteLength, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const code = await (await fetch("./shaders/vector-add.wgsl")).text();
        const module = device.createShaderModule({ code });
        const pipeline = device.createComputePipeline({ layout: "auto", compute: { module, entryPoint: "main" } });
        const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
          { binding: 0, resource: { buffer: ab } }, { binding: 1, resource: { buffer: bb } }, { binding: 2, resource: { buffer: out } }
        ] });
        const encoder = device.createCommandEncoder();
        const pass = encoder.beginComputePass(); pass.setPipeline(pipeline); pass.setBindGroup(0, bind); pass.dispatchWorkgroups(Math.ceil(a.length / 64)); pass.end();
        encoder.copyBufferToBuffer(out, 0, read, 0, a.byteLength); device.queue.submit([encoder.finish()]);
        await read.mapAsync(GPUMapMode.READ);
        const result = new Float32Array(read.getMappedRange().slice(0)); read.unmap();
        [ab,bb,out,read].forEach(buffer => buffer.destroy()); device.destroy();
        return { result, backend: "webgpu" };
      }
    } catch (error) { log("WebGPU fallback: " + error.message); }
  }
  const glResult = webglVectorAdd(a, b);
  if (glResult) return { result: glResult, backend: "webgl2" };
  const result = new Float32Array(a.length);
  await new Promise(resolve => {
    const work = () => { for (let i=0;i<a.length;i++) result[i]=a[i]+b[i]; resolve(); };
    if ("requestIdleCallback" in window) requestIdleCallback(work, { timeout: 500 }); else setTimeout(work, 0);
  });
  return { result, backend: "idle-cpu" };
}

function webglVectorAdd(a,b) {
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2");
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
  const width = Math.min(1024, Math.max(1, a.length)), height = Math.ceil(a.length / width);
  canvas.width=width; canvas.height=height;
  const pack = data => { const p=new Float32Array(width*height*4); p.set(data); return p; };
  const texture = data => {
    const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,width,height); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGBA,gl.FLOAT,pack(data)); return t;
  };
  const vs=gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(vs,`#version 300 es\nconst vec2 p[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));void main(){gl_Position=vec4(p[gl_VertexID],0.,1.);}`); gl.compileShader(vs);
  const fs=gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(fs,`#version 300 es\nprecision highp float;uniform sampler2D A;uniform sampler2D B;out vec4 color;void main(){ivec2 p=ivec2(gl_FragCoord.xy);color=texelFetch(A,p,0)+texelFetch(B,p,0);}`); gl.compileShader(fs);
  if(!gl.getShaderParameter(vs,gl.COMPILE_STATUS)||!gl.getShaderParameter(fs,gl.COMPILE_STATUS)) return null;
  const program=gl.createProgram(); gl.attachShader(program,vs); gl.attachShader(program,fs); gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
  const ta=texture(a),tb=texture(b),out=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,out); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,width,height);
  const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,out,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) return null;
  gl.viewport(0,0,width,height); gl.useProgram(program); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,ta); gl.uniform1i(gl.getUniformLocation(program,"A"),0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,tb); gl.uniform1i(gl.getUniformLocation(program,"B"),1);
  gl.drawArrays(gl.TRIANGLES,0,3); const pixels=new Float32Array(width*height*4); gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,pixels);
  const result=new Float32Array(a.length); for(let i=0;i<a.length;i++) result[i]=pixels[i]; gl.getExtension("WEBGL_lose_context")?.loseContext(); return result;
}

async function post(path, body) {
  const response = await fetch(broker + path, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || data.error || `HTTP ${response.status}`);
  return data;
}
async function handleJob(job) {
  if (job.kind !== "vector_add") throw new Error("Unsupported task kind");
  const { result, backend } = await gpuVectorAdd(job.payload.a, job.payload.b);
  await post(`/api/jobs/${encodeURIComponent(job.id)}/complete`, { node_id: nodeId, result: { values: Array.from(result), backend } });
  log(`Completed ${job.id} using ${backend}`);
}
async function poll() {
  if (!running) return;
  try {
    const data = await post("/api/jobs/lease", { node_id: nodeId });
    if (data.job) await handleJob(data.job);
  } catch (error) { log("Worker loop: " + error.message); }
  if (running) pollTimer = setTimeout(poll, 2500);
}
$("connect").addEventListener("click", async () => {
  broker=$("broker").value.trim().replace(/\/$/,""); token=$("token").value;
  if (!broker.startsWith("https://") || !token) { $("status").textContent="Enter an HTTPS broker URL and node token."; return; }
  try {
    const capabilities={ webgpu:Boolean(navigator.gpu), webgl2:Boolean(document.createElement("canvas").getContext("webgl2")), hardware_concurrency:navigator.hardwareConcurrency||1, max_vector_size:4096 };
    await post("/api/nodes/register", { id:nodeId, label:navigator.userAgent.slice(0,70), capabilities });
    running=true; $("connect").disabled=true; $("stop").disabled=false; $("status").textContent="Connected · waiting for bounded jobs";
    heartbeatTimer=setInterval(()=>post("/api/nodes/heartbeat",{id:nodeId}).catch(e=>log(e.message)),20000);
    log("Node registered: "+nodeId); poll();
  } catch(error) { $("status").textContent="Connection failed: "+error.message; }
});
$("stop").addEventListener("click",()=>{running=false;clearInterval(heartbeatTimer);clearTimeout(pollTimer);$("connect").disabled=false;$("stop").disabled=true;$("status").textContent="Disconnected";token="";$("token").value="";log("Node disconnected.");});
$("benchmark").addEventListener("click",async()=>{
  const n=4096,a=Float32Array.from({length:n},(_,i)=>i),b=Float32Array.from({length:n},(_,i)=>n-i),start=performance.now();
  const {result,backend}=await gpuVectorAdd(a,b); const ms=performance.now()-start;
  const valid=result.every((v,i)=>v===n); $("benchmarkResult").textContent=JSON.stringify({backend,elements:n,elapsed_ms:Number(ms.toFixed(2)),validation:valid?"PASS":"FAIL",sample:Array.from(result.slice(0,8))},null,2);
});
