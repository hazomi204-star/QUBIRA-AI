import test from "node:test";
import assert from "node:assert/strict";
import { spreadNerveActivation } from "./associative-memory.js";

test("spreads activation through shared library and source metadata",()=>{
 const records=[
  {record_id:"a",library_refs:["workers-deploy"],source_ids:["cloudflare-docs"],tags:["workers"]},
  {record_id:"b",library_refs:["workers-deploy"],source_ids:["cloudflare-docs"],tags:["runtime"]},
  {record_id:"c",library_refs:["database"],source_ids:["db-docs"],tags:["sql"]}
 ];
 const result=spreadNerveActivation(records,[{id:"a"}]);
 assert.equal(result.expanded_count,1);assert.equal(result.records[0].id,"b");assert.equal(result.edges[0].from,"a");
});
test("does not expand unrelated records",()=>{
 const result=spreadNerveActivation([{record_id:"a",tags:["worker"]},{record_id:"b",tags:["billing"]}],[{id:"a"}]);
 assert.equal(result.expanded_count,0);
});
test("deduplicates neighbors activated by multiple seeds",()=>{
 const records=[{record_id:"a",tags:["workers","runtime"]},{record_id:"b",tags:["workers","runtime"]},{record_id:"c",tags:["workers","runtime"]}];
 const result=spreadNerveActivation(records,[{id:"a"},{id:"b"}]);
 assert.equal(result.records.filter(x=>x.id==="c").length,1);
 assert.equal(result.records.find(x=>x.id==="c").activation_sources.length,2);
});
test("respects neighbor bounds",()=>{
 const records=Array.from({length:10},(_,i)=>({record_id:"r"+i,library_refs:["same"]}));
 const result=spreadNerveActivation(records,[{id:"r0"}],{maxNeighbors:3});
 assert.equal(result.expanded_count,3);
});
