import { answerQuberaWithAI } from "./workers-ai.js";
import { classifyQuberaScope } from "./retrieval.js";
import { activateNerve, buildNervePromptContext } from "./nerve.js";
export const QUBIRA_CENTRAL_BRAIN=Object.freeze({id:"QUBIRA_CENTRAL_CAUSAL_BRAIN",version:"1.2.0",pipeline:["intent_and_scope","nerve_knowledge_activation","explicit_causal_graph","contradiction_and_cycle_gate","language_model_generation","response_review"],data_policy:"Retrieved records are evidence only with recorded provenance; causal edges must be explicit and conflicts remain review-required."});
export function prepareCentralBrainContext({query,pathname="/",records=[]}={}) {
 const scope=classifyQuberaScope(String(query??""),pathname);
 const nerve=scope==="in_scope"?activateNerve(records,query,pathname,{limit:5}):{engine:"QUBIRA_NERVE",mode:"general_no_platform_retrieval",evidence_state:"not_applicable",activated_count:0,activated:[],causal:{engine:"QUBIRA_CAUSAL_CORE",state:"not_applicable",edge_count:0,conflicts:[],cycles:[]},reasoning:null};
 const causal=nerve.causal??{engine:"QUBIRA_CAUSAL_CORE",state:"no_structured_causal_edges",edge_count:0,conflicts:[],cycles:[]};
 return Object.freeze({brain:QUBIRA_CENTRAL_BRAIN.id,scope,nerve,causal,nerve_context:buildNervePromptContext(nerve),causal_gate:{state:causal.state,blocked:causal.state==="review_required",conflict_count:Array.isArray(causal.conflicts)?causal.conflicts.length:0,cycle_count:Array.isArray(causal.cycles)?causal.cycles.length:0}});
}
export async function answerWithCentralBrain(input) {
 const prepared=prepareCentralBrainContext(input);
 const result=await answerQuberaWithAI({...input,nerveActivation:prepared.scope==="in_scope"?prepared.nerve:null,causalGate:prepared.causal_gate});
 return {...result,central_brain:QUBIRA_CENTRAL_BRAIN.id,causal_state:prepared.causal.state,causal_conflicts:prepared.causal_gate.conflict_count,causal_cycles:prepared.causal_gate.cycle_count,causal_review_required:prepared.causal_gate.blocked};
}
export {activateNerve,buildNervePromptContext};
