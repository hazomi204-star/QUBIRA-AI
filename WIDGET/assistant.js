(()=>{if(window.__QUBIRA_AI__)return;window.__QUBIRA_AI__=true;
const root=document.createElement('div');root.id='qubira-ai-widget';
if(!document.getElementById('qb-widget-styles')){const style=document.createElement('style');style.id='qb-widget-styles';style.textContent="#qubira-ai-widget{position:fixed;right:24px;bottom:22px;z-index:2147483000;font-family:inherit;direction:rtl}\n#qubira-ai-widget .qb-launch{width:64px;height:64px;border:0;border-radius:50%;background:#151b2d;color:#fff;box-shadow:0 8px 30px #0004;display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;padding:0}\n#qubira-ai-widget .qb-launch .qb-mark{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#7c5cff,#28b7a5);font-size:23px;font-weight:800}\n#qubira-ai-widget .qb-launch-text{display:none}\n#qubira-ai-widget .qb-launch i{position:absolute;width:11px;height:11px;border-radius:50%;background:#32d583;border:2px solid #151b2d;right:3px;top:3px}\n#qubira-ai-widget .qb-panel{position:absolute;right:0;bottom:78px;width:min(390px,calc(100vw - 28px));height:min(590px,calc(100vh - 120px));background:#101827;color:#e5efff;border:1px solid #26364d;border-radius:20px;box-shadow:0 18px 60px #10204030;overflow:hidden;display:flex;flex-direction:column}\n#qubira-ai-widget .qb-panel[hidden]{display:none}\n#qubira-ai-widget .qb-panel header{display:flex;align-items:center;gap:10px;padding:14px;background:#151b2d;color:white}\n#qubira-ai-widget .qb-panel header>span:nth-child(2){display:flex;flex:1;flex-direction:column;gap:3px}\n#qubira-ai-widget .qb-panel header small{font-size:11px;opacity:.75}\n#qubira-ai-widget .qb-panel header button{border:0;background:#ffffff1a;color:white;border-radius:9px;padding:7px 10px;cursor:pointer}\n#qubira-ai-widget .qb-state{font-size:11px;padding:8px 14px;background:#15243a;color:#b8cbe3}\n#qubira-ai-widget .qb-messages{padding:14px;overflow:auto;flex:1}\n#qubira-ai-widget .qb-welcome{text-align:center;padding:24px 8px}\n#qubira-ai-widget .qb-welcome nav{display:grid;gap:8px;margin-top:16px}\n#qubira-ai-widget .qb-welcome nav button{border:1px solid #dce3ed;border-radius:10px;padding:10px;background:#fff;cursor:pointer}\n#qubira-ai-widget .qb-msg{margin:10px 0;padding:10px 12px;border-radius:13px;background:#142a46;color:#dbeafe;border:1px solid #25476b;max-width:92%;white-space:pre-wrap;overflow-wrap:anywhere}\n#qubira-ai-widget .qb-msg.user{margin-right:auto;background:#123b2c;color:#d1fae5;border:1px solid #216447}\n#qubira-ai-widget .qb-msg small{display:block;font-size:10px;color:#9fb5d1;margin-bottom:4px}\n#qubira-ai-widget .qb-msg p{margin:0;font-size:13px;line-height:1.65}\n#qubira-ai-widget .qb-panel form{display:flex;gap:8px;align-items:center;padding:12px;border-top:1px solid #26364d;background:#101827;flex-wrap:wrap}\n#qubira-ai-widget .qb-panel form input{flex:1;min-width:0;border:1px solid #30435c;background:#0b1422;color:#e5efff;border-radius:12px;padding:12px;outline:none}\n#qubira-ai-widget .qb-panel form button{border:0;border-radius:12px;background:#6554d9;color:white;padding:11px 15px;cursor:pointer}\n#qubira-ai-widget .qb-panel form small{width:100%;font-size:10px;color:#7a8798}\n#qubira-ai-widget .qb-sources{display:grid;gap:5px;margin-top:9px;font-size:11px}\n#qubira-ai-widget .qb-sources a{color:#7dd3fc}\n#qubira-ai-widget .qb-diagnostic{margin:8px 0;padding:10px;border:1px solid #e5a000;border-radius:10px;background:#fff9e8;color:#634800;font-size:12px;white-space:pre-wrap}\n@media(max-width:480px){#qubira-ai-widget{right:14px;bottom:14px}#qubira-ai-widget .qb-launch{width:58px;height:58px}#qubira-ai-widget .qb-panel{right:0;bottom:70px;width:calc(100vw - 28px);height:min(72vh,620px)}}";document.head.append(style);}
root.innerHTML='<button class="qb-launch" aria-label="افتح مساعد QUBERA"><span class="qb-mark">Q</span><span class="qb-launch-text"><b>QUBERA AI</b><small>مساعدك داخل QUBERA</small></span><i></i></button><section class="qb-panel" role="dialog" aria-label="مساعد QUBERA" hidden><header><span class="qb-mark">Q</span><span><b>QUBERA AI</b><small>مساعد QUBERA · معرفة وأدوات متعددة</small></span><button class="qb-diagnose" title="فحص أخطاء الصفحة">فحص</button><button class="qb-clear" title="محادثة جديدة">↻</button><button class="qb-close" aria-label="إغلاق">×</button></header><div class="qb-state"><i></i> مساعد QUBERA · استرجاع المعرفة والتحقق</div><main class="qb-messages"><div class="qb-welcome"><div>✦</div><h3>أهلاً بك في QUBERA</h3><p>أنا مساعد QUBERA. أساعدك في خدمات المنصة وأدواتها وحسابك، وأتحقق من المعلومات قبل الإجابة.</p><nav><button>ما هي QUBERA؟</button><button>كيف أستخدم QUBERA FILE؟</button><button>كيف أستعيد حسابي؟</button></nav></div></main><form><input maxlength="1200" autocomplete="off" placeholder="اسأل عن QUBERA وخدماتها..." aria-label="اكتب سؤالك"><button type="submit" aria-label="إرسال">➤</button><small>لا ترسل كلمات مرور أو مفاتيح أو رموز تحقق.</small></form></section>';
document.body.append(root);
const $=s=>root.querySelector(s),launch=$('.qb-launch'),panel=$('.qb-panel'),msgs=$('.qb-messages'),input=$('input');
let data=null,loading=null;
const qbDiagnostics=[];
function recordDiagnostic(kind,message,source=''){
 const clean=String(source||'').split('?')[0].split('#')[0].slice(0,220);
 qbDiagnostics.push({kind,message:String(message||'خطأ غير محدد').slice(0,260),source:clean,at:new Date().toISOString()});
 if(qbDiagnostics.length>40)qbDiagnostics.shift();
}
window.addEventListener('error',e=>recordDiagnostic('JavaScript',e.message||'تعذر تحميل مورد',e.filename||e.target?.src||e.target?.href||''),true);
window.addEventListener('unhandledrejection',e=>recordDiagnostic('Promise',e.reason?.message||String(e.reason||'رفض غير معالج')));
const qbNativeFetch=window.fetch.bind(window);
window.fetch=async(...args)=>{
 const url=typeof args[0]==='string'?args[0]:(args[0]?.url||'');
 try{
  const response=await qbNativeFetch(...args);
  if(!response.ok)recordDiagnostic('HTTP','HTTP '+response.status+' '+(response.statusText||'request failed'),url);
  return response;
 }catch(error){
  recordDiagnostic('Network',error?.message||'تعذر الاتصال بالخادم',url);
  throw error;
 }
};
function runDiagnostics(){
 const issues=[...qbDiagnostics];
 const brokenImages=[...document.images].filter(x=>x.complete&&x.naturalWidth===0&&x.currentSrc).length;
 const brokenLinks=[...document.querySelectorAll('link[rel="stylesheet"]')].filter(x=>x.sheet===null).length;
 if(brokenImages)issues.push({kind:'Images',message:brokenImages+' صورة لم يتم تحميلها'});
 if(brokenLinks)issues.push({kind:'Stylesheets',message:brokenLinks+' ملف تنسيق لم يتم تحميله'});
 const status=issues.length?'تم العثور على '+issues.length+' ملاحظة/خطأ':'لم يتم رصد أخطاء حالية في الصفحة';
 const report=issues.map(x=>'['+x.kind+'] '+x.message+(x.source?' — '+x.source:'')).join('\n');
 const e=bubble(status+(report?'\n'+report:''),'assistant');e.classList.add('qb-diagnostic');
 return {ok:issues.length===0,count:issues.length,issues};
}
$('.qb-diagnose').onclick=()=>runDiagnostics();
const norm=s=>String(s||'').toLowerCase().normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}\s./_-]/gu,' ').replace(/\s+/g,' ').trim();
const words=s=>norm(s).split(/[\s./_-]+/).filter(x=>x.length>1);
const OUT_AR='أنا مساعد QUBERA. أجيب عن أسئلة المنصة وخدماتها وأدواتها فقط، ولا أجيب عن موضوعات خارجها.';
const OUT_EN='I am the QUBERA assistant. I only answer questions about QUBERA and its services.';
const brand=/\bqubera\b|\bqubira(?:-ai)?\b|qubera\.us\.ci|كيوبيرا|كيوبرا|كيوبيرا فايل|كيوبيرا ملف/i;
const domainTerms=/\b(?:login|log in|sign in|register|account|reset(?: my)? password|password reset|upload|convert|compress|merge|split|pdf|dashboard|developer|api|sql|worker|runtime|file|storage|verification|profile|settings|privacy|license|licenses|terms)\b|تسجيل الدخول|تسجيل|حساب|استعادة كلمة المرور|رفع الملفات|رفع ملف|تحويل الملفات|ضغط الملفات|دمج الملفات|تقسيم الملفات|ملفات|مستندات|لوحة التحكم|المطورين|قاعدة البيانات|قواعد البيانات|التحقق|الملف الشخصي|الإعدادات|سياسة الخصوصية|الخصوصية|التراخيص|الإسناد/i;
const weakTechnicalTerms=/\b(?:programming|software|website|web app|frontend|backend|javascript|typescript|python|html|css|http|https|api|database|cloud|server|hosting|security|authentication|authorization|encryption|deployment|automation|artificial intelligence|machine learning|search engine|vector|embedding|workflow|repository|github|cloudflare|sql|json|network|domain|email|storage|cache|queue|worker|function|debug|error|logs?)\b|برمجة|برمجيات|موقع|تطبيق|واجهة|خلفية|جافاسكربت|بايثون|قواعد بيانات|سحابة|خادم|استضافة|أمان|حماية|مصادقة|تشفير|نشر|أتمتة|ذكاء اصطناعي|تعلم آلي|بحث|متجهات|مستودع|جيت هب|كلاودفلير|شبكة|نطاق|بريد|تخزين|ذاكرة مؤقتة|طابور|ووركر|دالة|تصحيح|خطأ|سجلات/i;
function inQuberaScope(q){
 const v=String(q||'').trim();if(!v)return 'ambiguous';
 if(/^(?:مرحبا|مرحباً|اهلا|أهلاً|اهلا وسهلا|أهلاً وسهلاً|يا هلا|هلا|السلام عليكم(?: ورحمة الله وبركاته)?|وعليكم السلام|صباح الخير|صباح النور|مساء الخير|مساء النور|hi|hello|hey(?: there)?|good morning|good evening)(?:\s+(?:يا\s+(?:مساعد|كيوبيرا)|كيف\s+حالك|كيفك))?[\s!.؟،]*$/i.test(v))return 'greeting';
 if(/^(?:من\s+أنت|من\s+انت|أنت\s+مين|انت\s+مين|مين\s+أنت|مين\s+انت|ما\s+اسمك|اسمك\s+ايه|من\s+(?:الذي\s+)?طورك|مين\s+طورك|من\s+مطورك|مطورك|من\s+صنعك|مين\s+صنعك|من\s+صممك|من\s+أنشأك|مين\s+عملك|من\s+الشركة\s+المطورة|ما\s+وظيفتك|ما\s+دورك|شو\s+بتعمل|شو\s+بتقدر\s+تعمل|هل\s+أنت\s+(?:ذكاء\s+اصطناعي|روبوت|بشري|حقيقي)|هل\s+انت\s+(?:ذكاء\s+اصطناعي|روبوت|بشري|حقيقي)|كيف\s+حالك|كيفك|شلونك|شو\s+أخبارك|عامل\s+ايه|كيف\s+تعمل|كيف\s+بشتغل|شكرا|شكراً|متشكر|يعطيك\s+العافية|ماذا\s+تستطيع\s+أن\s+تفعل|ماذا\s+تستطيع|ماذا\s+تفعل|ماذا\s+يمكنني\s+أن\s+أسألك|who\s+are\s+you|what(?:'s| is)\s+your\s+name|who\s+(?:made|built|developed)\s+you|how\s+are\s+you|how\s+do\s+you\s+work|are\s+you\s+an?\s+(?:ai|bot|human)|what\s+are\s+you|what\s+can\s+you\s+do|what\s+can\s+i\s+ask|what\s+do\s+you\s+do)(?:\s+(?:يا\s+(?:مساعد|كيوبيرا)|لك|جزيلا|جداً|assistant|QUBERA))?[\s?!؟.،]*$/i.test(v))return 'conversation';
 if(brand.test(v))return 'in_scope';
 if(weakTechnicalTerms.test(v))return 'in_scope';
 const path=location.pathname.toLowerCase();
 const knownPage=/^\/(?:$|(?:tools|dashboard|reset-password|verify|sql|runtime|docs|licenses)(?:\/.*)?|login\/?$|register\/?$|profile\/?$|settings\/?$|forgot-password\/?$|status\/?$|about\/?$|privacy\/?)$/i.test(path);
 const overview=/ماذا\s+(?:يقدم|تقدم|يوفر)\s+(?:الموقع|المنصة|كيوبيرا)|ما\s+(?:(?:هي|هى)\s+)?(?:خدمات|مميزات|مزايا)\s+(?:الموقع|المنصة|كيوبيرا)|ما\s+هي\s+كيوبيرا|ما\s+الذي\s+تقدمه\s+(?:كيوبيرا|المنصة)|عرفني\s+على\s+(?:كيوبيرا|المنصة)|what\s+(?:does|do)\s+(?:this\s+)?(?:site|platform|qubera)\s+offer|what\s+is\s+(?:this\s+)?(?:site|platform|qubera)|what\s+does\s+qubera\s+do/i.test(v);
 const fileTask=/\b(?:word|docx|pdf|convert|conversion)\b|وورد|بي\s*دي\s*اف|تحويل\s+(?:ملف|مستند|وورد)/i.test(v);
 if(knownPage&&(domainTerms.test(v)||overview||fileTask))return 'in_scope';
 return 'out_of_scope';
}
function conversationReply(q){
 if(/طورك|مطورك|صنعك|صممك|أنشأك|الشركة\s+المطورة|who\s+(?:made|built|developed)\s+you/i.test(q))
  return 'طوّر مشروع QUBIRA AI حازم العمري، وفق تعريف مالك المشروع. أنا المساعد التقني لمنصة QUBERA، ويُبنى عملي على محرك QUBIRA NERVE ومكتبات المعرفة والاسترجاع والأدوات المتاحة. مستودع التطوير: https://github.com/hazomi204-star/QUBIRA-AI';
 if(/من\s+أنت|من\s+انت|أنت\s+مين|انت\s+مين|مين\s+أنت|مين\s+انت|ما\s+اسمك|اسمك\s+ايه|هل\s+أنت\s+(?:ذكاء\s+اصطناعي|روبوت|بشري|حقيقي)|هل\s+انت\s+(?:ذكاء\s+اصطناعي|روبوت|بشري|حقيقي)|who\s+are\s+you|what(?:'s| is)\s+your\s+name|what\s+are\s+you|are\s+you\s+an?\s+(?:ai|bot|human)/i.test(q))
  return 'أنا QUBIRA AI، المساعد التقني المعرفي لمنصة QUBERA. طوّر مشروعي حازم العمري وفق تعريف مالك المشروع. أعمل عبر QUBIRA NERVE لتفعيل المعرفة والشروحات والمراجع والقدرات المناسبة لسؤالك، مع قواعد توجيه ومراجعة. لست إنساناً ولا أملك وعياً أو تجربة شخصية، ولا أدّعي أن لدي نموذجاً توليدياً مفعّلاً قبل ربطه واختباره.';
 if(/كيف\s+تعمل|كيف\s+بشتغل|how\s+do\s+you\s+work/i.test(q))
  return 'أعمل حالياً بنظام استرجاع معلومات موثقة من قاعدة معرفة QUBERA: أبحث عن المعلومات الأقرب لسؤالك ثم أعرض ما تدعمه المصادر. هذه النسخة الحالية تعتمد على استرجاع المعرفة الموثقة؛ ولا أدّعي امتلاك نموذج توليدي حتى يتم ربطه واختباره.';
 if(/كيف\s+حالك|كيفك|شلونك|شو\s+أخبارك|عامل\s+ايه|how\s+are\s+you/i.test(q))
  return 'بخير، شكراً لسؤالك! أنا جاهز لمساعدتك في استخدام QUBERA 😊';
 if(/شكرا|شكراً|متشكر|يعطيك\s+العافية|thanks|thank you/i.test(q))
  return 'على الرحب والسعة! يسعدني مساعدتك في QUBERA.';
 if(/ماذا\s+تستطيع|ماذا\s+تفعل|ماذا\s+يمكنني\s+أن\s+أسألك|شو\s+بتعمل|شو\s+بتقدر\s+تعمل|ما\s+وظيفتك|ما\s+دورك|what\s+can\s+you\s+do|what\s+can\s+i\s+ask|what\s+do\s+you\s+do/i.test(q))
  return 'أفهم وأشرح خدمات QUBERA وصفحاتها وتقنياتها، وأساعد في الملفات وPDF وSQL والحسابات والتحقق والحماية وواجهات API وWorkers وPages وقواعد البيانات والتوثيق. أستطيع شرح المفاهيم، تحليل الأخطاء، إرشادك خطوة بخطوة، ومقارنة الخيارات. أجيب من المعرفة المتاحة، وأوضح ما يحتاج مصدراً أو اختباراً.';
 return 'أهلاً بك! أنا هنا لمساعدتك في QUBERA. اسألني عن أي خدمة أو صفحة داخل المنصة.';
}

function open(){panel.hidden=false;launch.setAttribute('aria-expanded','true');input.focus()}
function close(){panel.hidden=true;launch.setAttribute('aria-expanded','false')}
launch.onclick=()=>panel.hidden?open():close();$('.qb-close').onclick=close;
function welcome(){msgs.innerHTML='<div class="qb-welcome"><div>✦</div><h3>أهلاً بك في QUBERA</h3><p>اسأل عن خدمات المنصة أو اختر سؤالاً مقترحاً.</p><nav><button>ما هي QUBERA؟</button><button>كيف أستخدم QUBERA FILE؟</button><button>كيف أستعيد حسابي؟</button></nav></div>';wire()}
function wire(){msgs.querySelectorAll('nav button').forEach(b=>b.onclick=()=>ask(b.textContent))}
wire();$('.qb-clear').onclick=welcome;
function bubble(t,who){const e=document.createElement('article');e.className='qb-msg '+who;const n=document.createElement('small');n.textContent=who==='user'?'أنت':'QUBERA AI';const p=document.createElement('p');p.textContent=t;e.append(n,p);msgs.append(e);msgs.scrollTop=msgs.scrollHeight;return e}
function links(el,items){if(!items.length)return;const box=document.createElement('div');box.className='qb-sources';const lab=document.createElement('b');lab.textContent='مصادر QUBERA';box.append(lab);items.forEach(s=>{if(!s||!s[1])return;const a=document.createElement('a');a.href=s[1];a.target='_blank';a.rel='noopener noreferrer';a.textContent=s[0]||'المصدر';box.append(a)});el.append(box)}
async function load(){if(data)return data;if(loading)return loading;loading=(async()=>{const r=await fetch('/assistant/knowledge.json',{headers:{Accept:'application/json'},cache:'no-store'});if(!r.ok)throw new Error('knowledge_unavailable');const payload=await r.json();if(!payload||!Array.isArray(payload.records))throw new Error('knowledge_invalid');data=payload;return data})();try{return await loading}catch(e){recordDiagnostic('HTTP','فشل تحميل قاعدة معرفة QUBERA: '+(e?.message||'network error'),'/assistant/knowledge.json');loading=null;throw e}}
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
 const scope=inQuberaScope(q);
 if(scope==='greeting'){bubble('مرحباً بك في QUBERA! 👋 كيف أستطيع مساعدتك في استخدام المنصة أو إحدى خدماتها؟','assistant');return}
 if(scope==='conversation'){bubble(conversationReply(q),'assistant');return}
 if(scope!=='in_scope'){bubble(/[\u0600-\u06FF]/.test(q)?OUT_AR:OUT_EN,'assistant');return}
 const wait=bubble('أتحقق من معرفة QUBERA الموثقة...','assistant');
 let payload;try{payload=await load()}catch(e){wait.remove();bubble('تعذر الوصول إلى قاعدة معرفة QUBERA الآن. حاول مجدداً بعد قليل؛ لن أخمّن إجابة غير موثقة.','assistant');return}
 wait.remove();const ranked=rank(payload.records,q);
 if(!ranked.length||ranked[0].score<3){const e=bubble('هذا السؤال يخص QUBERA، لكنني لم أجد له حالياً معلومات موثقة كافية. حدّد اسم الصفحة أو الخدمة داخل المنصة لأساعدك بدقة.','assistant');links(e,[['موقع QUBERA','https://qubera.us.ci/']]);return}
 const best=ranked.slice(0,2).filter(x=>x.score>=Math.max(3,ranked[0].score*.58));
 const answers=best.map(x=>String(x.r.answer||x.r.summary||'').trim()).filter(Boolean);
 if(!answers.length){bubble('وجدت سجلات ذات صلة، لكن لا تحتوي على إجابة مكتملة. لا أريد اختراع معلومات غير موثقة.','assistant');return}
 const e=bubble(answers.join('\n\n'),'assistant'),src=[];
 best.forEach(x=>(x.r.sources||[]).forEach(s=>{const item=Array.isArray(s)?s:[s.title||s.label,s.url];if(item[1]&&!src.some(z=>z[1]===item[1]))src.push(item)}));
 links(e,src.slice(0,5));
}
$('form').onsubmit=e=>{e.preventDefault();ask(input.value)};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)close()});
})();