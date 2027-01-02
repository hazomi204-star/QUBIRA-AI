/** Small offline-first state sync. Uses Gun.js when injected; IndexedDB fallback otherwise.
 * Only public, non-sensitive coordination metadata belongs here, never prompts or secrets.
 */
const DB_NAME="qubira-swarm-v1",STORE="records";
function openDb(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,1);
 r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:"key"});
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export class QubiraSync {
 constructor({gun=null,namespace="public"}={}){this.gun=gun||globalThis.Gun?.();this.namespace=namespace;this.channel=typeof BroadcastChannel!=="undefined"?new BroadcastChannel("qubira:"+namespace):null;}
 async put(key,value){
  if(typeof key!=="string"||key.length>160)throw new Error("Invalid key");
  const record={key:this.namespace+":"+key,value,updatedAt:Date.now()};
  if(this.gun){this.gun.get("qubira").get(this.namespace).get(key).put(record);return record;}
  const db=await openDb();await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  this.channel?.postMessage({type:"update",key,value:record});return record;
 }
 async get(key){
  if(this.gun)return new Promise(resolve=>this.gun.get("qubira").get(this.namespace).get(key).once(v=>resolve(v||null)));
  const db=await openDb();return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).get(this.namespace+":"+key);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);});
 }
 subscribe(listener){
  if(this.gun){const ref=this.gun.get("qubira").get(this.namespace);ref.on((data,key)=>listener({key,data}));return()=>ref.off();}
  if(!this.channel)return()=>{};const fn=e=>listener(e.data);this.channel.addEventListener("message",fn);return()=>this.channel.removeEventListener("message",fn);
 }
 close(){this.channel?.close();}
}
