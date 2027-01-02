const enc=new TextEncoder();
const FORBIDDEN_KEY=/(password|secret|token|credential|api.?key|private.?key|session|cookie|email|phone|address|prompt|conversation|message)/i;
function stable(value){
  if(value===null||typeof value!=="object")return JSON.stringify(value);
  if(Array.isArray(value))return "["+value.map(stable).join(",")+"]";
  return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+stable(value[k])).join(",")+"}";
}
function validatePublicValue(value,depth=0){
  if(depth>8)throw new RangeError("record nesting limit exceeded");
  if(value===null||["string","number","boolean"].includes(typeof value)){
    if(typeof value==="number"&&!Number.isFinite(value))throw new TypeError("non-finite numbers are not syncable");
    if(typeof value==="string"&&value.length>4096)throw new RangeError("string field too large");
    return;
  }
  if(Array.isArray(value)){if(value.length>512)throw new RangeError("array too large");for(const v of value)validatePublicValue(v,depth+1);return;}
  if(typeof value!=="object"||Object.getPrototypeOf(value)!==Object.prototype)throw new TypeError("only JSON-safe public values are syncable");
  for(const [key,v] of Object.entries(value)){if(FORBIDDEN_KEY.test(key))throw new Error("sensitive field rejected from sync");validatePublicValue(v,depth+1);}
}
function openDatabase(indexedDBImpl,name){
  return new Promise((resolve,reject)=>{
    const request=indexedDBImpl.open(name,1);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains("records"))request.result.createObjectStore("records",{keyPath:"storageKey"});};
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
}
function indexedDbStore(indexedDBImpl,name){
  let dbPromise;
  const db=()=>dbPromise??=openDatabase(indexedDBImpl,name);
  return {
    async get(key){const d=await db();return new Promise((resolve,reject)=>{const r=d.transaction("records").objectStore("records").get(key);r.onsuccess=()=>resolve(r.result?.record??null);r.onerror=()=>reject(r.error);});},
    async put(key,record){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction("records","readwrite");tx.objectStore("records").put({storageKey:key,record});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});},
    async close(){if(dbPromise)(await dbPromise).close();}
  };
}
export function compareLamportRecords(a,b){
  if(!a)return -1;if(!b)return 1;
  if(a.clock!==b.clock)return a.clock<b.clock?-1:1;
  return String(a.actorId).localeCompare(String(b.actorId));
}
export class VerifiedSync {
  constructor({namespace="public",identity,trustedKeys={},gun=null,relayUrls=[],trustedRelays=[],store=null,indexedDBImpl=globalThis.indexedDB,cryptoImpl=globalThis.crypto}={}){
    if(!identity?.deviceId||!identity?.privateKey||!identity?.publicJwk)throw new TypeError("a local device identity is required");
    if(typeof namespace!=="string"||!/^[a-z0-9._-]{1,64}$/i.test(namespace))throw new TypeError("invalid namespace");
    for(const url of relayUrls){const parsed=new URL(url);if(!["https:","wss:"].includes(parsed.protocol)||!trustedRelays.includes(url))throw new Error("Gun relay is not explicitly trusted");}
    this.namespace=namespace;this.identity=identity;this.keys=new Map(Object.entries(trustedKeys));this.keys.set(identity.deviceId,identity.publicJwk);
    this.gun=gun;this.relayUrls=[...relayUrls];this.store=store??(indexedDBImpl?indexedDbStore(indexedDBImpl,"qubira-verified-sync-v1"):null);
    if(!this.store)throw new Error("IndexedDB or an explicit store adapter is required");
    this.crypto=cryptoImpl;this.clock=0;this.closed=false;this.gunRef=null;
  }
  storageKey(key){return this.namespace+":"+key;}
  async sign(payload){const sig=await this.crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},this.identity.privateKey,enc.encode(stable(payload)));return [...new Uint8Array(sig)].map(v=>v.toString(16).padStart(2,"0")).join("");}
  async verify(record){
    if(!record||record.version!==1||record.namespace!==this.namespace||typeof record.key!=="string"||record.key.length>128||!Number.isSafeInteger(record.clock)||record.clock<1||typeof record.actorId!=="string"||typeof record.signature!=="string")return false;
    const jwk=this.keys.get(record.actorId);if(!jwk)return false;
    const payload={version:record.version,namespace:record.namespace,key:record.key,value:record.value,clock:record.clock,actorId:record.actorId};
    try{const key=await this.crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);const sig=Uint8Array.from(record.signature.match(/.{1,2}/g)||[],x=>parseInt(x,16));return await this.crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,sig,enc.encode(stable(payload)));}catch{return false;}
  }
  async put(key,value){
    if(this.closed)throw new Error("sync instance is closed");
    if(typeof key!=="string"||!/^[a-zA-Z0-9._:-]{1,128}$/.test(key)||FORBIDDEN_KEY.test(key))throw new TypeError("invalid or sensitive record key");
    validatePublicValue(value);
    if(enc.encode(stable(value)).byteLength>16_384)throw new RangeError("record exceeds 16 KiB");
    const payload={version:1,namespace:this.namespace,key,value,clock:++this.clock,actorId:this.identity.deviceId};
    const record={...payload,signature:await this.sign(payload)};
    await this.store.put(this.storageKey(key),record);
    this.publish(record);
    return record;
  }
  async receive(record){
    if(this.closed||!await this.verify(record))return false;
    try{validatePublicValue(record.value);}catch{return false;}
    const current=await this.store.get(this.storageKey(record.key));
    if(current&&compareLamportRecords(record,current)<=0)return false;
    await this.store.put(this.storageKey(record.key),record);
    this.clock=Math.max(this.clock,record.clock)+1;
    return true;
  }
  publish(record){
    if(!this.gun)return false;
    this.gun.get("qubira").get(this.namespace).get(record.key).put(record);
    return true;
  }
  attachGun(){
    if(!this.gun)throw new Error("Gun.js instance was not supplied");
    if(!this.relayUrls.length)throw new Error("no explicitly trusted Gun relay configured");
    const ref=this.gun.get("qubira").get(this.namespace);this.gunRef=ref;
    ref.map().on((record,key)=>{if(record&&key)void this.receive(record);});
    return ()=>{ref.off();this.gunRef=null;};
  }
  async get(key){return this.store.get(this.storageKey(key));}
  async close(){this.closed=true;this.gunRef?.off();await this.store.close?.();}
}
