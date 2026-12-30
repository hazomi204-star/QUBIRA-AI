(()=>{if(window.__QUBIRA_AI__)return;window.__QUBIRA_AI__=true;
const root=document.createElement('div');root.id='qubira-ai-widget';
root.innerHTML='<button class="qb-launch" aria-label="افتح مساعد QUBERA"><span class="qb-mark">Q</span><span class="qb-launch-text"><b>QUBERA AI</b><small>مساعدك داخل QUBERA</small></span><i></i></button><section class="qb-panel" role="dialog" aria-label="مساعد QUBERA" hidden><header><span class="qb-mark">Q</span><span><b>QUBERA AI</b><small>مساعد المنصة · اختصاص QUBERA فقط</small></span><button class="qb-clear" title="محادثة جديدة">↻</button><button class="qb-close" aria-label="إغلاق">×</button></header><div class="qb-state"><i></i> معرفة موثقة من منصة QUBERA</div><main class="qb-messages"><div class="qb-welcome"><div>✦</div><h3>أهلاً بك في QUBERA</h3><p>أنا مساعد QUBERA. أساعدك في خدمات المنصة وأدواتها وحسابك، وأتحقق من المعلومات قبل الإجابة.</p><nav><button>ما هي QUBERA؟</button><button>كيف أستخدم QUBERA FILE؟</button><button>كيف أستعيد حسابي؟</button></nav></div></main><form><input maxlength="1200" autocomplete="off" placeholder="اسأل عن QUBERA وخدماتها..." aria-label="اكتب سؤالك"><button type="submit" aria-label="إرسال">➤</button><small>لا ترسل كلمات مرور أو مفاتيح أو رموز تحقق.</small></form></section>';
document.body.append(root);
const $=s=>root.querySelector(s),launch=$('.qb-launch'),panel=$('.qb-panel'),msgs=$('.qb-messages'),input=$('input');
let data=null,loading=null;
const norm=s=>String(s||'').toLowerCase().normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}\s./_-]/gu,' ').replace(/\s+/g,' ').trim();
const words=s=>norm(s).split(/[\s./_-]+/).filter(x=>x.length>1);
const OUT_AR='أنا مساعد QUBERA، ومهمتي محصورة في منصة QUBERA وخدماتها. أستطيع مساعدتك في استخدام الموقع وأدواته وحسابك وميزاته وحل المشكلات المتعلقة به، لكنني لا أجيب عن موضوعات خارج نطاق المنصة.';
const OUT_EN='I am the QUBERA assistant. I only help with the QUBERA platform and its services, including site features, tools, accounts, and platform troubleshooting. I do not answer questions outside QUBERA.';
const brand=/\bqubera\b|\bqubira(?:-ai)?\b|qubera\.us\.ci|كيوبيرا|كيوبرا|كيوبيرا فايل|كيوبيرا ملف/i;
const domainTerms=/\b(?:login|log in|sign in|register|account|reset(?: my)? password|password reset|upload|convert|compress|merge|split|pdf|dashboard|developer|api|sql|worker|runtime|file|storage|verification|profile|settings)\b|تسجيل الدخول|تسجيل|حساب|استعادة كلمة المرور|رفع الملفات|رفع ملف|تحويل الملفات|ضغط الملفات|دمج الملفات|تقسيم الملفات|ملفات|مستندات|لوحة التحكم|المطورين|قاعدة البيانات|قواعد البيانات|التحقق|الملف الشخصي|الإعدادات/i;
function inQuberaScope(q){
 const v=String(q||'').trim();if(!v)return 'ambiguous';
 if(brand.test(v))return 'in_scope';
 const path=location.pathname.toLowerCase();
 const knownPage=/^\/(?:$|tools(?:\/|$)|login\/?$|register\/?$|dashboard(?:\/|$)|profile\/?$|settings\/?$|forgot-password\/?$|reset-password(?:\/|$)|verify(?:\/|$)|sql(?:\/|$)|runtime(?:\/|$)|docs(?:\/|$)|status\/?$|about\/?$|privacy\/?$)/.test(path);
 if(knownPage&&domainTerms.test(v))return 'in_scope';
 return 'out_of_scope';
}
function open(){panel.hidden=false;launch.setAttribute('aria-expanded','true');input.focus()}
function close(){panel.hidden=true;launch.setAttribute('aria-expanded','false')}
launch.onclick=()=>panel.hidden?open():close();$('.qb-close').onclick=close;
function welcome(){msgs.innerHTML='<div class="qb-welcome"><div>✦</div><h3>أهلاً بك في QUBERA</h3><p>اسأل عن خدمات المنصة أو اختر سؤالاً مقترحاً.</p><nav><button>ما هي QUBERA؟</button><button>كيف أستخدم QUBERA FILE؟</button><button>كيف أستعيد حسابي؟</button></nav></div>';wire()}
function wire(){msgs.querySelectorAll('nav button').forEach(b=>b.onclick=()=>ask(b.textContent))}
wire();$('.qb-clear').onclick=welcome;
function bubble(t,who){const e=document.createElement('article');e.className='qb-msg '+who;const n=document.createElement('small');n.textContent=who==='user'?'أنت':'QUBERA AI';const p=document.createElement('p');p.textContent=t;e.append(n,p);msgs.append(e);msgs.scrollTop=msgs.scrollHeight;return e}
function links(el,items){if(!items.length)return;const box=document.createElement('div');box.className='qb-sources';const lab=document.createElement('b');lab.textContent='مصادر QUBERA';box.append(lab);items.forEach(s=>{if(!s||!s[1])return;const a=document.createElement('a');a.href=s[1];a.target='_blank';a.rel='noopener noreferrer';a.textContent=s[0]||'المصدر';box.append(a)});el.append(box)}
async function load(){if(data)return data;if(loading)return loading;loading=(async()=>{const r=await fetch('/assistant/knowledge.json',{headers:{Accept:'application/json'},cache:'no-store'});if(!r.ok)throw new Error('knowledge_unavailable');const payload=await r.json();if(!payload||!Array.isArray(payload.records))throw new Error('knowledge_invalid');data=payload;return data})();try{return await loading}catch(e){loading=null;throw e}}
function rank(records,q){
 const ts=words(q);if(!ts.length)return [];
 return records.map(r=>{const fields=[r.title,...(r.keywords||[]),r.answer,r.summary].map(norm);let score=0,matched=0;
 for(const t of ts){let best=0;for(let i=0;i<fields.length;i++){const f=fields[i];if(f===t)best=Math.max(best,7);else if(f.includes(t))best=Math.max(best,i===0?5:i<=1?4:2)}if(best){score+=best;matched++}}
 return {r,score:score*(.7+.3*matched/ts.length)};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||String(a.r.id||a.r.record_id||'').localeCompare(String(b.r.id||b.r.record_id||'')));
}
async function ask(q){
 q=String(q||'').trim();if(!q)return;
 msgs.querySelector('.qb-welcome')?.remove();bubble(q,'user');input.value='';
 if(inQuberaScope(q)!=='in_scope'){bubble(/[\u0600-\u06FF]/.test(q)?OUT_AR:OUT_EN,'assistant');return}
 const wait=bubble('أتحقق من معرفة QUBERA الموثقة...','assistant');
 let payload;try{payload=await load()}catch(e){wait.remove();bubble('تعذر الوصول إلى قاعدة معرفة QUBERA الآن. حاول مجدداً بعد قليل؛ لن أخمّن إجابة غير موثقة.','assistant');return}
 wait.remove();const ranked=rank(payload.records,q);
 if(!ranked.length||ranked[0].score<3){const e=bubble('هذا السؤال يخص QUBERA، لكنني لم أجد له حالياً معلومات موثقة كافية. حدّد اسم الصفحة أو الخدمة داخل المنصة لأساعدك بدقة.','assistant');links(e,[['موقع QUBERA','https://qubera.us.ci/']]);return}
 const best=ranked.slice(0,3).filter(x=>x.score>=Math.max(3,ranked[0].score*.58));
 const answers=best.map(x=>String(x.r.answer||x.r.summary||'').trim()).filter(Boolean);
 if(!answers.length){bubble('وجدت سجلات ذات صلة، لكن لا تحتوي على إجابة مكتملة. لا أريد اختراع معلومات غير موثقة.','assistant');return}
 const e=bubble(answers.join('\n\n'),'assistant'),src=[];
 best.forEach(x=>(x.r.sources||[]).forEach(s=>{const item=Array.isArray(s)?s:[s.title||s.label,s.url];if(item[1]&&!src.some(z=>z[1]===item[1]))src.push(item)}));
 links(e,src.slice(0,5));
}
$('form').onsubmit=e=>{e.preventDefault();ask(input.value)};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)close()});
})();