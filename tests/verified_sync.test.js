import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { createDeviceIdentity } from "../NETWORK/device-auth.js";
import { VerifiedSync, compareLamportRecords } from "../NETWORK/verified-sync.js";
const cryptoImpl=globalThis.crypto??webcrypto;
function memoryStore(){const map=new Map();return{async get(k){return map.get(k)??null;},async put(k,v){map.set(k,v);},async close(){}};}
async function identity(){return createDeviceIdentity(cryptoImpl);}
test("local records are signed, persisted, and verifiable",async()=>{
 const id=await identity(),sync=new VerifiedSync({identity:id,store:memoryStore(),cryptoImpl});
 const rec=await sync.put("model.config",{mode:"preview",version:2});
 assert.equal(await sync.verify(rec),true);assert.deepEqual((await sync.get("model.config")).value,{mode:"preview",version:2});
});
test("rejects tampered, unknown-signer, and sensitive records",async()=>{
 const id=await identity(),other=await identity(),sync=new VerifiedSync({identity:id,store:memoryStore(),cryptoImpl});
 const rec=await sync.put("prefs",{theme:"dark"});
 assert.equal(await sync.receive({...rec,value:{theme:"light"}}),false);
 assert.equal(await sync.receive({...rec,actorId:other.deviceId}),false);
 await assert.rejects(()=>sync.put("account",{apiKey:"no"}),/sensitive/);
});
test("Lamport last-writer ordering is deterministic",()=>{
 assert.equal(compareLamportRecords({clock:2,actorId:"a"},{clock:1,actorId:"z"}),1);
 assert.equal(compareLamportRecords({clock:3,actorId:"b"},{clock:3,actorId:"a"}),1);
});
test("replication accepts valid newer signed record and rejects stale update",async()=>{
 const a=await identity(),b=await identity(),storeA=memoryStore(),storeB=memoryStore();
 const syncA=new VerifiedSync({namespace:"public",identity:a,store:storeA,cryptoImpl});
 const syncB=new VerifiedSync({namespace:"public",identity:b,trustedKeys:{[a.deviceId]:a.publicJwk},store:storeB,cryptoImpl});
 const record=await syncA.put("view.state",{tab:"overview"});
 assert.equal(await syncB.receive(record),true);assert.deepEqual((await syncB.get("view.state")).value,{tab:"overview"});
 assert.equal(await syncB.receive(record),false);
});
test("Gun relay URLs must be explicitly trusted and secure",async()=>{
 const id=await identity();
 assert.throws(()=>new VerifiedSync({identity:id,store:memoryStore(),relayUrls:["https://relay.example"],trustedRelays:[],cryptoImpl}),/trusted/);
 assert.throws(()=>new VerifiedSync({identity:id,store:memoryStore(),relayUrls:["http://relay.example"],trustedRelays:["http://relay.example"],cryptoImpl}),/trusted/);
});
