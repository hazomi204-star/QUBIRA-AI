import { answerWithCentralBrain, QUBIRA_CENTRAL_BRAIN } from "../ENGINE/central-brain.js";
import { resolveQubiraModel } from "../ENGINE/model-router.js";
import { QUBIRA_ALLOWED_ORIGINS, jsonResponse, parseChatRequest } from "./http.js";
import { records } from "./knowledge.js";
function corsHeaders(origin) {
 const headers={"Vary":"Origin","Cache-Control":"no-store"};
 if(QUBIRA_ALLOWED_ORIGINS.has(origin)){headers["Access-Control-Allow-Origin"]=origin;headers["Access-Control-Allow-Methods"]="POST, OPTIONS, GET";headers["Access-Control-Allow-Headers"]="Content-Type";headers["Access-Control-Max-Age"]="600";}
 return headers;
}
export default {
 async fetch(request,env) {
  const url=new URL(request.url),origin=request.headers.get("Origin")??"",headers=corsHeaders(origin);
  if(request.method==="OPTIONS"){if(origin&&!QUBIRA_ALLOWED_ORIGINS.has(origin))return new Response("Forbidden origin",{status:403});return new Response(null,{status:204,headers});}
  if(url.pathname==="/health"&&request.method==="GET")return jsonResponse({ok:true,service:"QUBERA AI",mode:env.AI?"central-causal-brain":"causal-retrieval-only",central_brain:QUBIRA_CENTRAL_BRAIN.id,causal_core:"wired",huggingface_sources:"registered_streaming_review_only",generation_enabled:Boolean(env.AI),rate_limiter_enabled:Boolean(env.RATE_LIMITER),model:resolveQubiraModel(env).model,lora_enabled:Boolean(env.QUBIRA_LORA_ID&&env.QUBIRA_LORA_BASE_MODEL===resolveQubiraModel(env).model),records:records.length,external_actions:false},200,headers);
  if(url.pathname!=="/assistant/chat")return new Response("Not found",{status:404,headers});
  if(request.method!=="POST")return new Response("Method not allowed",{status:405,headers:{...headers,"Allow":"POST, OPTIONS"}});
  if(origin&&!QUBIRA_ALLOWED_ORIGINS.has(origin))return new Response("Forbidden origin",{status:403});
  if(!env.RATE_LIMITER||typeof env.RATE_LIMITER.limit!=="function")return jsonResponse({status:"rate_limiter_unavailable",error:"Chat endpoint is disabled until the rate limiter binding is configured."},503,headers);
  let rate;try{const actor=request.headers.get("CF-Connecting-IP")||"anonymous";rate=await env.RATE_LIMITER.limit({key:"qubera-chat:"+actor});}catch{return jsonResponse({status:"rate_limiter_error",error:"Request protection is temporarily unavailable."},503,headers);}
  if(!rate?.success)return jsonResponse({status:"rate_limited",error:"Too many requests. Try again shortly."},429,headers);
  const parsed=await parseChatRequest(request);
  if(!parsed.ok)return jsonResponse({status:"invalid_request",error:parsed.error},parsed.status,headers);
  const model=resolveQubiraModel(env).model;
  const result=await answerWithCentralBrain({AI:env.AI,query:parsed.query,pathname:parsed.pathname,records,model,loraId:env.QUBIRA_LORA_ID??null,loraBaseModel:env.QUBIRA_LORA_BASE_MODEL??null});
  const statusCode=result.status==="model_unavailable"?503:200;
  return jsonResponse({...result,decision_summary:result.reasoning?{intent:result.reasoning.intent.kind,evidence_confidence:result.reasoning.evidence.confidence,evidence_state:result.reasoning.evidence.state,next_step:result.reasoning.recommended_next_step,approval_required:result.reasoning.safety.requires_human_approval,causal_state:result.causal_state??"not_available",causal_conflicts:result.causal_conflicts??0,external_actions_executed:false}:null},statusCode,headers);
 }
};
