import { DurableObject } from "cloudflare:workers";
import { DurableRoomState } from "./room-state.js";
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
  if (!allowedOrigin(request,env)) return response({ok:false,error:"origin_not_allowed"},403);
  const origin=request.headers.get("Origin");
  const cors=origin?{"access-control-allow-origin":origin,"vary":"Origin"}:{};
  if (request.method==="OPTIONS") return new Response(null,{status:204,headers:{
   ...cors,"access-control-allow-methods":"GET,POST,OPTIONS",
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
  },200,cors);
  const match=url.pathname.match(/^\/signal\/([a-zA-Z0-9_-]{1,64})$/);
  if (match && request.headers.get("Upgrade")?.toLowerCase()==="websocket") {
   if (!env.SWARM_ROOMS) return response({ok:false,error:"durable_object_binding_missing"},503,cors);
   const id=env.SWARM_ROOMS.idFromName(match[1]);
   return env.SWARM_ROOMS.get(id).fetch(request);
  }
  if (url.pathname==="/task" && request.method==="POST") {
   let task; try { task=await request.json(); } catch { return response({ok:false,error:"invalid_json"},400,cors); }
   if (!task || !Number.isInteger(task.length) || task.length<1 || task.length>1000000)
    return response({ok:false,error:"length_must_be_1_to_1000000"},400,cors);
   return response({ok:true,accepted:false,reason:"Task execution is not implemented; this endpoint only validates bounded public test metadata."},202,cors);
  }
  return response({ok:false,error:"not_found"},404,cors);
 }
};

export class SwarmRoom extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.ctx=ctx;this.env=env;this.roomState=new DurableRoomState(ctx.storage);}
 async fetch(request){
  if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket") return new Response("WebSocket required",{status:426});
  await this.roomState.recordActivity();
  const pair=new WebSocketPair(),client=pair[0],server=pair[1];
  this.ctx.acceptWebSocket(server);
  server.serializeAttachment({peerId:"",joinedAt:Date.now()});
  server.send(JSON.stringify({type:"hello",protocol:"qubira-swarm-v1",room:"ephemeral"}));
  return new Response(null,{status:101,webSocket:client});
 }
 async webSocketMessage(socket,message){
  if(typeof message!=="string"||message.length>16384){socket.close(1009,"message too large");return;}
  let msg; try{msg=JSON.parse(message);}catch{socket.close(1003,"invalid JSON");return;}
  const allowed=new Set(["join","leave","offer","answer","ice","heartbeat","capabilities"]);
  if(!msg||!allowed.has(msg.type)){socket.send(JSON.stringify({type:"error",error:"unsupported_message"}));return;}
  await this.roomState.recordActivity();
  const state=socket.deserializeAttachment()||{peerId:""};
  if(msg.type==="join"){
   const peerId=String(msg.peerId||"").slice(0,80);
   if(!peerId){socket.close(1008,"peer id required");return;}
   state.peerId=peerId;socket.serializeAttachment(state);await this.roomState.join(peerId);
  }
  if(msg.type==="leave"){await this.roomState.leave(state.peerId);this.broadcast({type:"leave",peerId:state.peerId},socket);socket.close(1000,"peer left");return;}
  const clean={type:msg.type,peerId:state.peerId,to:msg.to?String(msg.to).slice(0,80):undefined,
   sdp:typeof msg.sdp==="string"?msg.sdp.slice(0,12000):undefined,
   candidate:msg.candidate&&typeof msg.candidate==="object"?{
    candidate:typeof msg.candidate.candidate==="string"?msg.candidate.candidate.slice(0,2048):"",
    sdpMid:typeof msg.candidate.sdpMid==="string"?msg.candidate.sdpMid.slice(0,128):null,
    sdpMLineIndex:Number.isInteger(msg.candidate.sdpMLineIndex)?Math.max(0,Math.min(65535,msg.candidate.sdpMLineIndex)):null
   }:undefined,
   capabilities:msg.capabilities&&typeof msg.capabilities==="object"?{
    cpuThreads:Math.max(1,Math.min(32,Number(msg.capabilities.cpuThreads)||1)),
    memoryHintMB:Math.max(64,Math.min(4096,Number(msg.capabilities.memoryHintMB)||128)),
    consent:msg.capabilities.consent===true
   }:undefined};
  this.broadcast(clean,socket);
 }
 broadcast(message,exclude){
  const payload=JSON.stringify(message);
  for(const peer of this.ctx.getWebSockets()){
   if(peer===exclude||peer.readyState!==1)continue;
   const state=peer.deserializeAttachment()||{};
   if(message.to && state.peerId!==message.to)continue;
   try{peer.send(payload);}catch{}
  }
 }
 async webSocketClose(socket,code,reason){
  const state=socket.deserializeAttachment()||{};
  if(state.peerId){await this.roomState.leave(state.peerId);this.broadcast({type:"leave",peerId:state.peerId},socket);}
  if(code>=1000&&code<5000&&![1004,1005,1006,1015].includes(code))socket.close(code,reason);
  else socket.close();
 }
 webSocketError(socket){try{socket.close(1011,"websocket error");}catch{}}
}
