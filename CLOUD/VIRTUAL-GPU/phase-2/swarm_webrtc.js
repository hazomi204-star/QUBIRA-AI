/** Opt-in browser peer mesh. A peer contributes only after an explicit local consent action. */
export class QubiraSwarm {
 constructor({signalUrl,room,consent=false,onPeer=()=>{},onStatus=()=>{},iceServers=[]}={}){
  this.signalUrl=signalUrl;this.room=room;this.consent=consent;this.onPeer=onPeer;this.onStatus=onStatus;
  this.iceServers=iceServers.length?iceServers:[{urls:"stun:stun.l.google.com:19302"}];
  this.ws=null;this.peers=new Map();this.id=crypto.randomUUID();this.closed=false;
 }
 async connect(){
  if(!this.consent) throw new Error("Explicit consent is required before joining the compute swarm.");
  if(!this.signalUrl||!this.room) throw new Error("signalUrl and room are required.");
  const u=new URL(this.signalUrl);u.pathname=u.pathname.replace(/\/$/,"")+"/signal/"+encodeURIComponent(this.room);
  u.protocol=u.protocol==="https:"?"wss:":"ws:";
  this.ws=new WebSocket(u); this.ws.onopen=()=>{this.send({type:"join",peerId:this.id});this.onStatus("connected");};
  this.ws.onmessage=e=>this.handle(JSON.parse(e.data));
  this.ws.onerror=()=>this.onStatus("signaling_error");
  this.ws.onclose=()=>this.onStatus("disconnected");
 }
 send(message){if(this.ws?.readyState===WebSocket.OPEN)this.ws.send(JSON.stringify({...message,peerId:this.id}));}
 async handle(message){
  if(message.peerId===this.id)return;
  if(message.type==="join"){await this.createPeer(message.peerId,true);return;}
  const pc=this.peers.get(message.peerId);if(!pc)return;
  try{
   if(message.type==="offer"){await pc.setRemoteDescription({type:"offer",sdp:message.sdp});const answer=await pc.createAnswer();await pc.setLocalDescription(answer);this.send({type:"answer",to:message.peerId,sdp:answer.sdp});}
   if(message.type==="answer")await pc.setRemoteDescription({type:"answer",sdp:message.sdp});
   if(message.type==="ice"&&message.candidate)await pc.addIceCandidate(message.candidate);
  }catch(error){this.onStatus("peer_negotiation_failed");}
 }
 async createPeer(peerId,initiator=false){
  if(this.peers.has(peerId))return this.peers.get(peerId);
  const pc=new RTCPeerConnection({iceServers:this.iceServers});this.peers.set(peerId,pc);
  pc.onicecandidate=e=>{if(e.candidate)this.send({type:"ice",to:peerId,candidate:e.candidate.toJSON()});};
  pc.ondatachannel=e=>this.onPeer(peerId,e.channel);
  if(initiator){const channel=pc.createDataChannel("qubira-cpu-v1",{ordered:true});this.onPeer(peerId,channel);
   const offer=await pc.createOffer();await pc.setLocalDescription(offer);this.send({type:"offer",to:peerId,sdp:offer.sdp});}
  return pc;
 }
 disconnect(){this.closed=true;for(const pc of this.peers.values())pc.close();this.peers.clear();this.ws?.close();this.onStatus("disconnected");}
}
