import test from "node:test";
import assert from "node:assert/strict";
import { runAgentWorkPlan } from "./agent-runner.js";

const plan={coordinator:"chief-knowledge-orchestrator",tasks:Array.from({length:12},(_,i)=>({task_id:"t"+i,agent_id:"agent-"+i}))};
test("runs tasks with bounded concurrency and preserves output order",async()=>{
 let active=0,peak=0;
 const result=await runAgentWorkPlan(plan,{concurrency:3,executeTask:async task=>{active++;peak=Math.max(peak,active);await new Promise(resolve=>setTimeout(resolve,2));active--;return {summary:task.task_id,evidence:[{source_url:"https://example.org/doc",observed_at:"2026-12-30T00:00:00Z"}]};}});
 assert.equal(peak,3);assert.equal(result.planned_tasks,12);assert.equal(result.counts.completed_pending_review,12);assert.equal(result.results[0].task_id,"t0");
});
test("does not promote output without valid evidence",async()=>{
 const result=await runAgentWorkPlan({tasks:[{task_id:"t1",agent_id:"a1"}]},{executeTask:async()=>({summary:"unverified"})});
 assert.equal(result.results[0].state,"completed_needs_evidence");assert.equal(result.results[0].trust,"untrusted_until_review");
});
test("isolates handler failures",async()=>{
 const result=await runAgentWorkPlan({tasks:[{task_id:"t1",agent_id:"a1"},{task_id:"t2",agent_id:"a2"}]},{executeTask:async task=>{if(task.task_id==="t1")throw new Error("temporary failure");return {summary:"ok"};}});
 assert.equal(result.counts.failed,1);assert.equal(result.counts.completed_needs_evidence,1);
});
test("rejects missing task executor",async()=>{
 await assert.rejects(()=>runAgentWorkPlan(plan),/executeTask handler/);
});
test("caps concurrency and task count",async()=>{
 const result=await runAgentWorkPlan({tasks:Array.from({length:40},(_,i)=>({task_id:"t"+i,agent_id:"a"}))},{concurrency:99,executeTask:async()=>({summary:"x"})});
 assert.equal(result.concurrency,8);assert.equal(result.planned_tasks,32);
});
