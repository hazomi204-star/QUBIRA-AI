import test from "node:test";
import assert from "node:assert/strict";
import {prepareCentralBrainContext,QUBIRA_CENTRAL_BRAIN} from "../ENGINE/central-brain.js";
test("request flows through NERVE into central brain and explicit causal graph",()=>{
 const p=prepareCentralBrainContext({query:"QUBIRA cause effect relation",pathname:"/",records:[{id:"cause-evidence",title:"Cause evidence",keywords:["QUBIRA","cause","effect","relation"],summary:"A verified causal record",explanation:"Evidence record for a causal relation.",answer:"The first event causes the second event.",status:"verified",confidence:0.96,sources:[{title:"Evidence",url:"https://example.org/evidence"}],causal_relations:[{from:"event-a",target_id:"event-b",relation:"causes",confidence:0.9}]}]});
 assert.equal(p.brain,QUBIRA_CENTRAL_BRAIN.id);assert.equal(p.nerve.engine,"QUBIRA_NERVE");assert.equal(p.nerve.activated_count,1);assert.equal(p.causal.engine,"QUBIRA_CAUSAL_CORE");assert.equal(p.causal.edge_count,1);assert.equal(p.causal.edges[0].from,"event-a");assert.equal(p.causal.edges[0].to,"event-b");assert.equal(p.causal_gate.blocked,false);assert.match(p.nerve_context,/causal_graph/);
});
test("contradictory causal evidence is surfaced for review",()=>{
 const p=prepareCentralBrainContext({query:"QUBIRA cause effect contradiction",records:[{id:"r1",title:"Cause",keywords:["QUBIRA","cause","effect","contradiction"],status:"verified",sources:[{url:"https://example.org/1"}],causal_relations:[{from:"a",target_id:"b",relation:"causes"}]},{id:"r2",title:"Inhibit",keywords:["QUBIRA","cause","effect","contradiction"],status:"verified",sources:[{url:"https://example.org/2"}],causal_relations:[{from:"a",target_id:"b",relation:"inhibits"}]}]});
 assert.equal(p.causal.state,"review_required");assert.equal(p.causal_gate.blocked,true);assert.ok(p.causal_gate.conflict_count>0);
});
