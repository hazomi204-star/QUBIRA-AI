const API = window.QUBIRA_COORDINATOR || "";
const $ = (id) => document.getElementById(id);
const valid = (v) => v === -1 || v === 0 || v === 1;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function ternaryAdd(a, b) {
  if (!valid(a) || !valid(b)) throw new TypeError("Ternary values must be -1, 0, or 1");
  return Math.max(-1, Math.min(1, a + b));
}
function ternaryConsensus(a, b) {
  if (!valid(a) || !valid(b)) throw new TypeError("Ternary values must be -1, 0, or 1");
  const conflict = a !== 0 && b !== 0 && a === -b;
  return { value: conflict ? 0 : (a === 0 ? b : a), conflict };
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(message || "Shader compilation failed");
  }
  return shader;
}
async function loadShader(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Cannot load shader: " + url);
  return response.text();
}
async function webglAdd(valuesA, valuesB) {
  const gl = $("gpu-canvas").getContext("webgl2");
  if (!gl) throw new Error("WebGL2 unavailable");
  if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("EXT_color_buffer_float unavailable");
  const count = valuesA.length;
  if (!count || count !== valuesB.length) return [];
  const [fragmentSource] = await Promise.all([
    loadShader("./webgl/ternary-add.frag")
  ]);
  const vertexSource = `#version 300 es
  const vec2 p[3] = vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));
  void main(){ gl_Position=vec4(p[gl_VertexID],0.,1.); }`;
  const program = gl.createProgram();
  gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.viewport(0, 0, count, 1);
  const makeTexture = (unit, values, name) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, count, 1, 0, gl.RED, gl.FLOAT, new Float32Array(values));
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
    return texture;
  };
  const ta = makeTexture(0, valuesA, "uA"), tb = makeTexture(1, valuesB, "uB");
  const output = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, output);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, count, 1, 0, gl.RED, gl.FLOAT, null);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, output, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("Float render target unsupported");
  gl.uniform1i(gl.getUniformLocation(program, "uCount"), count);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const result = new Float32Array(count);
  gl.readPixels(0, 0, count, 1, gl.RED, gl.FLOAT, result);
  [ta, tb, output, framebuffer, program].forEach((resource) => {
    if (resource === framebuffer) gl.deleteFramebuffer(resource);
    else if (resource === program) gl.deleteProgram(resource);
    else gl.deleteTexture(resource);
  });
  return Array.from(result);
}

async function webgpuAvailable() {
  return !!navigator.gpu;
}
function scheduleIdle(callback) {
  if ("requestIdleCallback" in window) window.requestIdleCallback(callback, { timeout: 1500 });
  else setTimeout(() => callback({ timeRemaining: () => 0 }), 25);
}
async function runLocalDemo() {
  const a = [-1, 0, 1, -1], b = [1, 1, -1, 0];
  const cpu = a.map((v, i) => ternaryAdd(v, b[i]));
  let result = cpu, engine = "CPU fallback";
  try {
    if (window.QUBIRA_USE_WEBGL === true) {
      result = await webglAdd(a, b);
      engine = "WebGL2";
    } else if (await webgpuAvailable()) engine = "WebGPU available (compute adapter not initialized in this demo)";
  } catch (error) {
    console.warn(error);
  }
  $("demo-result").textContent = JSON.stringify({ engine, a, b, result });
}
async function coordinatorLoop() {
  const status = $("status");
  const tokenInput = $("node-token");
  let running = false;
  $("connect").addEventListener("click", async () => {
    if (!API) { status.textContent = "Set window.QUBIRA_COORDINATOR to your Worker URL first."; return; }
    const token = tokenInput.value.trim();
    if (!token) { status.textContent = "Enter a short-lived node token."; return; }
    if (running) return;
    running = true;
    status.textContent = "Connected; polling for bounded tasks…";
    while (running) {
      try {
        const response = await fetch(API + "/api/tasks/lease", {
          method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token },
          body: JSON.stringify({ nodeId: "browser-" + crypto.randomUUID() })
        });
        if (response.status === 204) { await pause(1800); continue; }
        if (!response.ok) throw new Error("Lease failed: " + response.status);
        const task = await response.json();
        let result;
        if (task.kind === "ternary_add") result = { value: ternaryAdd(task.input.a, task.input.b) };
        else if (task.kind === "ternary_consensus") result = ternaryConsensus(task.input.a, task.input.b);
        else throw new Error("Unsupported task kind");
        await fetch(API + "/api/tasks/" + encodeURIComponent(task.id) + "/complete", {
          method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token },
          body: JSON.stringify({ nodeId: task.leaseOwner, result })
        });
      } catch (error) { status.textContent = error.message; await pause(3000); }
      await new Promise((resolve) => scheduleIdle(resolve));
    }
  });
  $("disconnect").addEventListener("click", () => { running = false; status.textContent = "Disconnected."; });
}
$("run-demo").addEventListener("click", runLocalDemo);
coordinatorLoop();
