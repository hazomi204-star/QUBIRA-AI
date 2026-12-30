import test from "node:test";
import assert from "node:assert/strict";
import { reasonWithNerve } from "./reasoning-engine.js";

const evidence={activated:[{id:"workers",title:"Workers deployment",score:12,status:"verified",confidence:0.95,sources:[{url:"https://developers.cloudflare.com/workers/"}]},{id:"logs",title:"Deployment logs",score:8,status:"observed",confidence:0.8,sources:[{url:"https://example.org/logs"}]}]};
test("ranks evidence and selects a grounded answer path",()=>{
 const result=reasonWithNerve({query:"Explain Workers deployment",activation:evidence,now:()=>"2026-12-30T00:00:00Z"});
 assert.equal(result.evidence.state,"usable");assert.equal(result.recommended_next_step,"draft_answer_and_run_quality_review");assert.equal(result.safety.external_actions_executed,false);
});
test("blocks production mutations behind explicit approval",()=>{
 const result=reasonWithNerve({query:"deploy this to production",activation:evidence});
 assert.equal(result.intent.kind,"high_risk_mutation");assert.equal(result.intent.execution_allowed,false);assert.equal(result.safety.requires_human_approval,true);assert.equal(result.recommended_next_step,"prepare_dry_run_and_request_explicit_approval");
});
test("asks for more evidence when nerve has no matches",()=>{
 const result=reasonWithNerve({query:"Why did the Worker fail?",activation:{activated:[]}});
 assert.equal(result.evidence.state,"insufficient");assert.equal(result.recommended_next_step,"retrieve_and_cross_check_sources");
});
test("diagnosis selects a low-risk hypothesis test",()=>{
 const result=reasonWithNerve({query:"Diagnose why my worker returns 500",activation:evidence});
 assert.equal(result.intent.kind,"diagnosis");assert.equal(result.recommended_next_step,"compare_failure_hypotheses_and_select_low_risk_test");
});
test("never executes ordinary state changes",()=>{
 const result=reasonWithNerve({query:"change the worker configuration",activation:evidence});
 assert.equal(result.intent.kind,"state_change");assert.equal(result.safety.mutation_executed,false);assert.equal(result.intent.authorization_required,true);
});
test("handles empty and ambiguous requests",()=>{
 const result=reasonWithNerve({query:"",activation:evidence});
 assert.equal(result.recommended_next_step,"request_missing_target_or_constraint");
});
