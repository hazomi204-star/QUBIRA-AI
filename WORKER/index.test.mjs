import test from "node:test";
import assert from "node:assert/strict";
import worker from "./index.js";

const post=(body,origin="https://qubera.us.ci")=>new Request("https://preview.example/assistant/chat",{method:"POST",headers:{"Content-Type":"application/json","Origin":origin},body:JSON.stringify(body)});
test("health reports model availability without exposing secrets",async()=>{
 const response=await worker.fetch(new Request("https://preview.example/health"),{AI:{run:async()=>({response:"ok"})}});
 const data=await response.json();assert.equal(data.generation_enabled,true);assert.equal(data.external_actions,false);assert.ok(data.records>0);
});
test("chat route uses NERVE and configured AI binding",async()=>{
 let called=false;
 const response=await worker.fetch(post({query:"ما هي خدمات منصة QUBERA؟"}),{AI:{run:async(model,input)=>{called=true;assert.equal(model,"@cf/zai-org/glm-4.7-flash");assert.match(input.messages[1].content,/decision_plan/);return {response:"تقدم QUBERA خدمات وأدوات للمنصة."};}}});
 const data=await response.json();assert.equal(response.status,200);assert.equal(called,true);assert.equal(data.status,"answered");assert.equal(data.decision_summary.external_actions_executed,false);
});
test("does not pretend generation works without AI binding",async()=>{
 const response=await worker.fetch(post({query:"ما هي خدمات QUBERA؟"}),{});
 assert.equal(response.status,503);const data=await response.json();assert.equal(data.status,"model_unavailable");
});
test("rejects untrusted origins",async()=>{
 const response=await worker.fetch(post({query:"QUBERA services"},"https://attacker.example"),{AI:{run:async()=>({response:"no"})}});
 assert.equal(response.status,403);
});
test("validates request size, content type and query",async()=>{
 const wrong=await worker.fetch(new Request("https://preview.example/assistant/chat",{method:"POST",headers:{"Content-Type":"text/plain"},body:"hi"}),{AI:{}});
 assert.equal(wrong.status,415);
 const empty=await worker.fetch(post({query:""}),{AI:{}});
 assert.equal(empty.status,400);
});
test("does not expose other routes",async()=>{
 const response=await worker.fetch(new Request("https://preview.example/private"),{});
 assert.equal(response.status,404);
});
