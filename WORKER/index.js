import { answerQuberaWithAI } from "../ENGINE/workers-ai.js";
import { resolveQubiraModel } from "../ENGINE/model-router.js";
import { QUBERA_ALLOWED_ORIGINS, jsonResponse, parseChatRequest } from "./http.js";
import { records } from "./knowledge.js";

function corsHeaders(origin) {
  const headers = {"Vary":"Origin","Cache-Control":"no-store"};
  if (QUBERA_ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS, GET";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Max-Age"] = "600";
  }
  return headers;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") ?? "";
    const headers = corsHeaders(origin);
    if (request.method === "OPTIONS") {
      if (origin && !QUBERA_ALLOWED_ORIGINS.has(origin)) return new Response("Forbidden origin", {status:403});
      return new Response(null,{status:204,headers});
    }
    if (url.pathname === "/health" && request.method === "GET") {
      return jsonResponse({ok:true,service:"QUBERA AI",mode:env.AI?"nerve-plus-generation":"nerve-retrieval-only",generation_enabled:Boolean(env.AI),model:resolveQubiraModel(env).model,records:records.length,external_actions:false},200,headers);
    }
    if (url.pathname !== "/assistant/chat") return new Response("Not found",{status:404,headers});
    if (request.method !== "POST") return new Response("Method not allowed",{status:405,headers:{...headers,"Allow":"POST, OPTIONS"}});
    if (origin && !QUBIRA_ALLOWED_ORIGINS.has(origin)) return new Response("Forbidden origin",{status:403});
    const parsed = await parseChatRequest(request);
    if (!parsed.ok) return jsonResponse({status:"invalid_request",error:parsed.error},parsed.status,headers);
    const model = resolveQubiraModel(env).model;
    const result = await answerQuberaWithAI({AI:env.AI,query:parsed.query,pathname:parsed.pathname,records,model});
    const statusCode = result.status === "model_unavailable" ? 503 : 200;
    return jsonResponse({
      ...result,
      decision_summary: result.reasoning ? {
        intent:result.reasoning.intent.kind,
        evidence_confidence:result.reasoning.evidence.confidence,
        evidence_state:result.reasoning.evidence.state,
        next_step:result.reasoning.recommended_next_step,
        approval_required:result.reasoning.safety.requires_human_approval,
        external_actions_executed:false
      } : null
    },statusCode,headers);
  }
};
