const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
function response(body, status=200, extra={}) {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra,
    "cross-origin-opener-policy":"same-origin",
    "cross-origin-embedder-policy":"require-corp",
    "cross-origin-resource-policy":"same-origin",
    "x-content-type-options":"nosniff",
    "referrer-policy":"no-referrer" } });
}
function allowedOrigin(request, env) {
  const origin=request.headers.get("Origin");
  const allow=(env.ALLOWED_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean);
  return !origin || allow.includes(origin);
}
export default {
 async fetch(request, env) {
  const url=new URL(request.url);
  if (!allowedOrigin(request,env)) return response({ok:false,error:"origin_not_allowed"},403);\n  const origin=request.headers.get("Origin");\n  const cors=origin?{"access-control-allow-origin":origin,"vary":"Origin"}:{};
  if (request.method==="OPTIONS") return new Response(null,{status:204,headers:{
   "access-control-allow-origin":request.headers.get("Origin")||"null",
   "access-control-allow-methods":"GET,POST,OPTIONS",
   "access-control-allow-headers":"content-type,authorization",
   "access-control-max-age":"600",
   "cross-origin-opener-policy":"same-origin",
   "cross-origin-embedder-policy":"require-corp",
   "cross-origin-resource-policy":"same-origin"
  }});
  if (url.pathname==="/health" && request.method==="GET") return response({
   ok:true,service:"QUBIRA browser compute coordinator",protocol:"qubira-swarm-v1",
   durable_objects:Boolean(env.SWARM_ROOMS),gpu_hardware:false,
   note:"Coordinates consenting browser CPU workers; it does not create or emulate physical GPU hardware."
  });
  const match=url.pathname.match(/^\/signal\/([a-zA-Z0-9_-]{1,64})$/);
  if (match && request.headers.get("Upgrade")?.toLowerCase()==="websocket") {
   if (!env.SWARM_ROOMS) return response({ok:false,error:"durable_object_binding_missing"},503,cors);
   const id=env.SWARM_ROOMS.idFromName(match[1]);
   return env.SWARM_ROOMS.get(id).fetch(request);
  }
  if (url.pathname==="/task" && request.method==="POST") {
   // Tasks are intentionally bounded and public data only. No prompts, secrets or user files.
   let task; try { task=await request.json(); } catch { return response({ok:false,error:"invalid_json"},400); }
   if (!task || !Number.isInteger(task.length) || task.length<1 || task.length>1000000)
    return response({ok:false,error:"length_must_be_1_to_1000000"},400);
   return response({ok:true,accepted:false,reason:"Use the room WebSocket to coordinate peer execution; this endpoint does not execute work."},202,cors);
  }
  return response({ok:false,error:"not_found"},404,cors);
 }
};
export class SwarmRoom {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.sockets=new Set();}
 async fetch(request){
  if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket") return new Response("WebSocket required",{status:426});
  const pair=new WebSocketPair(),client=pair[0],server=pair[1];
  server.accept(); this.sockets.add(server);
  server.send(JSON.stringify({type:"hello",protocol:"qubira-swarm-v1",room:"ephemeral"}));
  server.addEventListener("message",event=>{
   if(typeof event.data!=="string"||event.data.length>16384){server.close(1009,"message too large");return;}
   let msg; try{msg=JSON.parse(event.data);}catch{server.close(1003,"invalid JSON");return;}
   const allowed=new Set(["join","leave","offer","answer","ice","heartbeat","capabilities"]);
   if(!msg||!allowed.has(msg.type)){server.send(JSON.stringify({type:"error",error:"unsupported_message"}));return;}
   // Never relay credentials or arbitrary payloads. WebRTC descriptions/candidates are bounded.
   const clean={type:msg.type,peerId:String(msg.peerId||"").slice(0,80),to:msg.to?String(msg.to).slice(0,80):undefined,
    sdp:msg.sdp&&typeof msg.sdp==="string"?msg.sdp.slice(0,12000):undefined,
    candidate:msg.candidate&&typeof msg.candidate==="object"?msg.candidate:undefined,
    capabilities:msg.capabilities&&typeof msg.capabilities==="object"?{
      cpuThreads:Math.max(1,Math.min(32,Number(msg.capabilities.cpuThreads)||1)),
      memoryHintMB:Math.max(64,Math.min(4096,Number(msg.capabilities.memoryHintMB)||128)),
      consent:msg.capabilities.consent===true
    }:undefined};
   for(const peer of this.sockets){if(peer!==server&&peer.readyState===1)try{peer.send(JSON.stringify(clean));}catch{}}
  });
  const close=()=>this.sockets.delete(server);
  server.addEventListener("close",close);server.addEventListener("error",close);
  return new Response(null,{status:101,webSocket:client});
 }
}
