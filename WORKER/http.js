export const QUBIRA_ALLOWED_ORIGINS = new Set([
  "https://qubera.us.ci",
  "https://www.qubera.us.ci",
  "https://qubera-assistant-preview.qubera.workers.dev"
]);
export function jsonResponse(value,status=200,headers={}) {
  return new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json; charset=utf-8",...headers}});
}
export async function parseChatRequest(request) {
  const type=request.headers.get("Content-Type")??"";
  if(!type.toLowerCase().includes("application/json"))return {ok:false,status:415,error:"Content-Type must be application/json"};
  const declared=Number(request.headers.get("Content-Length")??0);
  if(declared>8192)return {ok:false,status:413,error:"Request body exceeds 8 KB"};
  let raw;
  try{raw=await request.text();}catch{return {ok:false,status:400,error:"Could not read request body"};}
  if(raw.length>8192)return {ok:false,status:413,error:"Request body exceeds 8 KB"};
  let body;
  try{body=JSON.parse(raw);}catch{return {ok:false,status:400,error:"Invalid JSON"};}
  const query=String(body?.query??"").trim();
  if(!query)return {ok:false,status:400,error:"A non-empty query is required"};
  if(query.length>1200)return {ok:false,status:413,error:"Query exceeds 1200 characters"};
  const pathname=String(body?.pathname??"/").slice(0,300);
  return {ok:true,query,pathname};
}
