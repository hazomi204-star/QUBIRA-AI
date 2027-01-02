const HTML = "<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>QUBIRA AI Lab</title><style>:root{color-scheme:dark}body{margin:0;background:#07111f;color:#eef6ff;font:16px system-ui}.wrap{max-width:900px;margin:32px auto;padding:16px}.panel{background:#102238;border:1px solid #31516a;border-radius:20px;padding:18px}.chat{height:55vh;min-height:300px;overflow:auto}.msg{padding:12px;margin:10px;border-radius:14px;white-space:pre-wrap;line-height:1.8;overflow-wrap:anywhere}.bot{background:#1b344c}.user{background:#155b60}textarea{width:100%;box-sizing:border-box;background:#091725;color:white;border:1px solid #456;border-radius:12px;padding:12px;font:inherit}button{background:#62e4d1;color:#05202a;border:0;border-radius:12px;padding:12px 20px;font-weight:bold;margin:8px;cursor:pointer}button:disabled{opacity:.55;cursor:wait}small{color:#9ab4c8}a{color:#62e4d1}</style></head><body><main class=\"wrap\"><h1>◈ QUBIRA AI <small>/ LAB</small></h1><p>مختبر مستقل لاختبار النموذج ومحرك المعرفة.</p><section class=\"panel\"><div id=\"status\">جارٍ الاتصال…</div><div id=\"chat\" class=\"chat\"><div class=\"msg bot\">مرحباً! اسألني بالعربية أو الإنجليزية.</div></div><form id=\"form\"><textarea id=\"q\" rows=\"3\" maxlength=\"6000\" placeholder=\"اكتب سؤالك…\" required></textarea><button id=\"send\">إرسال</button><button type=\"button\" id=\"clear\">محادثة جديدة</button></form></section><p><small>هذا المختبر يستخدم الاسترجاع من مصادر المشروع. النموذج الحالي لا يملك أوزاناً مخصصة مدرّبة. <a href=\"https://github.com/hazomi204-star/QUBIRA-AI\">المستودع</a>.</small></p><p id=\"facts\"></p></main><script>\nconst $=s=>document.querySelector(s),chat=$('#chat');\nfunction add(t,c){const d=document.createElement('div');d.className='msg '+c;d.textContent=t;chat.append(d);chat.scrollTop=chat.scrollHeight}\nasync function readJson(r){const raw=await r.text();try{return JSON.parse(raw)}catch{throw new Error('الخادم أعاد استجابة غير JSON (HTTP '+r.status+'): '+raw.slice(0,180))}}\nasync function health(){try{const r=await fetch('/api/health',{cache:'no-store'}),d=await readJson(r);if(!r.ok)throw new Error((d.error||'HTTP '+r.status)+(d.detail?' — '+d.detail:''));$('#status').textContent='متصل بالنموذج ومحرك المعرفة';$('#facts').textContent='Model: '+(d.model||'غير محدد')+' · Knowledge records: '+String(d.knowledge_records??0)+' · Retrieval: '+String(d.retrieval_enabled??'غير محدد')+' · Trained adapter: '+String(d.trained_adapter??'غير محدد')}catch(e){$('#status').textContent='الخدمة غير متاحة: '+e.message}}\n$('#form').onsubmit=async e=>{e.preventDefault();const message=$('#q').value.trim();if(!message)return;add(message,'user');$('#q').value='';$('#send').disabled=true;$('#status').textContent='يسترجع البيانات ويولّد الإجابة…';try{const r=await fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json','accept':'application/json'},body:JSON.stringify({message,images:[],file_text:'',web_results:[],page_path:'/lab'})});const d=await readJson(r);if(!r.ok)throw new Error((d.error||'HTTP '+r.status)+(d.detail?' — '+d.detail:''));const answer=d.answer||d.response;if(typeof answer!=='string'||!answer.trim())throw new Error('الخدمة لم تُرجع نص إجابة.');add(answer,'bot');$('#status').textContent='اكتملت الإجابة · سجلات مسترجعة: '+(d.retrieved??'غير محدد')}catch(x){add('تعذر الحصول على إجابة: '+x.message,'bot');$('#status').textContent='فشل الطلب؛ يمكنك المحاولة مجدداً'}finally{$('#send').disabled=false;$('#q').focus()}};\n$('#clear').onclick=()=>{chat.innerHTML='';add('محادثة جديدة.','bot')};health();\n</script></body></html>";
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(HTML, {headers:{
        "content-type":"text/html; charset=utf-8",
        "cache-control":"no-store",
        "x-content-type-options":"nosniff",
        "content-security-policy":"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"
      }});
    }
    if (url.pathname === "/api/health" && request.method === "GET") return proxy(env.API, "https://qubera-ai-lab/health");
    if (url.pathname === "/api/chat" && request.method === "POST") {
      const body = await request.json().catch(() => null);
      if (!body || typeof body.message !== "string" || !body.message.trim()) return Response.json({error:"message is required"},{status:400});
      const payload = {message:body.message,images:Array.isArray(body.images)?body.images:[],file_text:typeof body.file_text==="string"?body.file_text:"",web_results:Array.isArray(body.web_results)?body.web_results:[],page_path:"/lab"};
      return proxy(env.API, "https://qubera-ai-lab/api/chat", {method:"POST",headers:{"content-type":"application/json","accept":"application/json"},body:JSON.stringify(payload)});
    }
    return new Response("Not found",{status:404});
  }
};
async function proxy(service, target, init = {}) {
  if (!service || typeof service.fetch !== "function") return Response.json({error:"خدمة النموذج غير مربوطة: تحقق من API Service Binding."},{status:503});
  try {
    const upstream = await service.fetch(target, init);
    const raw = await upstream.text();
    let data;
    try { data = JSON.parse(raw); }
    catch {
      return Response.json({error:"خدمة النموذج أعادت استجابة غير JSON.",upstream_status:upstream.status,detail:raw.slice(0,500),hint:raw.includes("1042")?"تم اعتراض اتصال Worker-to-Worker عام؛ يجب أن يمر الاتصال عبر Service Binding.":"راجع سجل Worker الخاص بخدمة النموذج."},{status:502});
    }
    return Response.json(data,{status:upstream.status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
  } catch (error) {
    return Response.json({error:"تعذر الاتصال بخدمة النموذج عبر Service Binding.",detail:String(error?.message||error),error_name:String(error?.name||"Error"),stack:String(error?.stack||"").slice(0,1200)},{status:502});
  }
}
