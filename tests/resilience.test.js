import test from "node:test";
import assert from "node:assert/strict";
import { DurableRoomState } from "../CLOUD/VIRTUAL-GPU/phase-2/room-state.js";
class MemoryDurableStorage {
  constructor(){this.data=new Map();}
  async get(key){return this.data.get(key)??null;}
  async put(key,value){this.data.set(key,structuredClone(value));}
  async transaction(callback){
    const working=new Map(this.data);
    const tx={get:async k=>working.get(k)??null,put:async(k,v)=>working.set(k,structuredClone(v))};
    const result=await callback(tx);this.data=working;return result;
  }
}
test("room metadata survives object re-instantiation after an idle hibernation window",async()=>{
  const storage=new MemoryDurableStorage();let now=1000;
  const beforeIdle=new DurableRoomState(storage,()=>now);
  await beforeIdle.join("peer-a");await beforeIdle.join("peer-b");await beforeIdle.recordActivity();
  const first=await beforeIdle.snapshot();
  assert.deepEqual(first.peerIds,["peer-a","peer-b"]);assert.equal(first.messageCount,1);
  now+=60*60*1000;
  // A new class instance models the Durable Object being evicted and reconstructed.
  const afterWake=new DurableRoomState(storage,()=>now);
  const restored=await afterWake.snapshot();
  assert.deepEqual(restored.peerIds,["peer-a","peer-b"]);
  assert.equal(restored.revision,3);assert.equal(restored.lastActivityAt,1000);
  await afterWake.recordActivity();
  const updated=await new DurableRoomState(storage,()=>now).snapshot();
  assert.equal(updated.messageCount,2);assert.equal(updated.lastActivityAt,now);
});
test("peer leave persists across reconstructed instances",async()=>{
  const storage=new MemoryDurableStorage(),a=new DurableRoomState(storage,()=>10);
  await a.join("peer-1");await a.leave("peer-1");
  const b=new DurableRoomState(storage,()=>20);
  assert.deepEqual((await b.snapshot()).peerIds,[]);
});
test("room state rejects invalid and excessive peer registrations",async()=>{
  const storage=new MemoryDurableStorage(),room=new DurableRoomState(storage);
  await assert.rejects(()=>room.join("../bad"),/invalid peer id/);
  for(let i=0;i<128;i++) await room.join("peer-"+i);
  await assert.rejects(()=>room.join("peer-overflow"),/limit reached/);
});
test("failed storage transaction does not commit partial room state",async()=>{
  const storage=new MemoryDurableStorage(),room=new DurableRoomState(storage);
  await assert.rejects(()=>room.mutate(async state=>{state.peerIds.push("not-committed");throw new Error("rollback");}),/rollback/);
  assert.deepEqual((await room.snapshot()).peerIds,[]);
});
