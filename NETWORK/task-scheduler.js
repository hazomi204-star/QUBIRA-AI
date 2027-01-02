const FORBIDDEN = /prompt|conversation|message|email|password|secret|token|credential|api.?key|private|user.?data/i;
function validateTensorTask(task,maxBytes) {
  if(!task||typeof task!=="object"||Array.isArray(task)) throw new TypeError("task must be an object");
  const allowed=new Set(["id","op","a","b"]);
  for(const key of Object.keys(task)) if(!allowed.has(key)||FORBIDDEN.test(key)) throw new Error("task contains a forbidden or unsupported field");
  if(typeof task.id!=="string"||task.id.length<1||task.id.length>96) throw new TypeError("invalid task id");
  if(!["add","multiply"].includes(task.op)) throw new TypeError("unsupported tensor operation");
  if(!(task.a instanceof Float32Array)||!(task.b instanceof Float32Array)||task.a.length!==task.b.length) throw new TypeError("only equal-length Float32Array tensors are accepted");
  const bytes=task.a.byteLength+task.b.byteLength;
  if(bytes>maxBytes) throw new RangeError("tensor payload exceeds task size limit");
  return bytes;
}
export class SecureTaskScheduler {
  constructor({authenticator,consent=false,maxTaskBytes=2*1024*1024}={}) {
    if(!authenticator)throw new TypeError("DeviceAuthenticator is required");
    this.auth=authenticator;this.consent=consent;this.maxTaskBytes=maxTaskBytes;this.peers=new Map();this.cursor=0;
  }
  setConsent(value){this.consent=Boolean(value);if(!this.consent)this.peers.clear();}
  addPeer({deviceId,channel}) {
    if(!this.consent)throw new Error("explicit local consent is required");
    if(!this.auth.isAuthenticated(deviceId))throw new Error("peer authentication is required");
    if(!channel||channel.readyState!=="open"||typeof channel.send!=="function")throw new Error("an open WebRTC data channel is required");
    this.peers.set(deviceId,channel);return true;
  }
  removePeer(deviceId){this.peers.delete(deviceId);this.auth.revoke(deviceId);}
  dispatchTensorTask(task) {
    if(!this.consent)throw new Error("compute sharing consent is disabled");
    const bytes=validateTensorTask(task,this.maxTaskBytes);
    const available=[...this.peers.entries()].filter(([id,ch])=>ch.readyState==="open"&&this.auth.isAuthenticated(id));
    if(!available.length)throw new Error("no authenticated peers are available");
    const [deviceId,channel]=available[this.cursor++%available.length];
    this.auth.consumeQuota(deviceId,{tasks:1,bytes});
    // WebRTC data channels use DTLS encryption. The wire payload contains only
    // a task id, a bounded numeric operation and tensor values—never user context.
    channel.send(JSON.stringify({v:1,type:"tensor-task",id:task.id,op:task.op,a:Array.from(task.a),b:Array.from(task.b)}));
    return Object.freeze({taskId:task.id,deviceId,bytes});
  }
  close(){this.peers.clear();this.consent=false;}
}
