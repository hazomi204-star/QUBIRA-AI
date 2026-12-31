export function normalizeText(value) {
  return String(value ?? "").toLowerCase().normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s./_-]/gu, " ").replace(/\s+/g, " ").trim();
}

const AR_STOP = new Set(["من","في","على","الى","إلى","عن","ما","ماذا","كيف","هل","هو","هي","هذا","هذه","ذلك","التي","الذي","مع","او","أو","ثم","لي","لك","انا","انت","يمكن","اريد","أريد","عندي","عند","داخل","ضمن","حول","شرح","اشرح","وضح","اعطني","اعطيني"]);
const EN_STOP = new Set(["the","a","an","and","or","to","for","of","in","on","is","are","how","what","why","can","could","please","my","your","with","from","into","about"]);
const ALIASES = new Map(Object.entries({
  "ووركر":"worker","ووركرز":"workers","وركر":"worker","وركرز":"workers","عامل":"worker","عمال":"workers",
  "صفحات":"pages","صفحه":"page","كلاودفلير":"cloudflare","كلاود":"cloudflare","فلير":"cloudflare",
  "قاعدة":"database","قواعد":"database","بيانات":"data","مخزن":"storage","تخزين":"storage",
  "مفتاح":"key","مفاتيح":"keys","سري":"secret","اسرار":"secrets","رمز":"token","توكن":"token",
  "نشر":"deploy","اعادة":"again","اعاده":"again","استضافه":"hosting","استضافة":"hosting",
  "بطيء":"slow","بطئ":"slow","خطا":"error","مشكله":"problem","عطل":"outage",
  "دخول":"login","تسجيل":"register","حساب":"account","كلمه":"password","مرور":"password",
  "رفع":"upload","تحميل":"download","تنزيل":"download","ملفات":"file","ملف":"file",
  "حمايه":"security","امان":"security","اختراق":"attack","هجوم":"attack",
  "ذكاء":"ai","اصطناعي":"ai","نموذج":"model","نماذج":"models","تعلم":"learning","تدريب":"training",
  "بحث":"search","استرجاع":"retrieval","معرفه":"knowledge","عصب":"nerve",
  "دومين":"domain","نطاق":"domain","dns":"dns","سجلات":"records","بريد":"email",
  "قاعدةالبيانات":"database","kv":"kv","d1":"d1","r2":"r2","vectorize":"vectorize"
}));
const DOMAIN_SYNONYMS = [
  ["worker","workers","workers runtime","عامل","عمال","ووركر","ووركرز","وركر"],
  ["pages","cloudflare pages","صفحات كلاودفلير","بيجز"],
  ["d1","sqlite","sql database","قاعدة البيانات","قاعدة بيانات","sql"],
  ["kv","key value","مخزن المفاتيح","تخزين سريع"],
  ["r2","object storage","تخزين كائنات","ملفات سحابية"],
  ["vectorize","vector database","embeddings","قاعدة متجهات","متجهات"],
  ["workers ai","ai binding","نماذج الذكاء الاصطناعي","استدلال","inference"],
  ["dns","domain","نطاق","دومين","سجلات dns"],
  ["deployment","deploy","نشر","إصدار","نسخة"],
  ["secret","secrets","مفتاح سري","مفاتيح سرية","متغير سري"],
  ["email","smtp","بريد","إرسال البريد"],
  ["nerve","العصب","تفعيل المعرفة","استرجاع المعرفة"]
];

export function expandQuery(value) {
  const normalized = normalizeText(value);
  const raw = normalized.split(/[\s./_-]+/).filter(Boolean);
  const expanded = new Set();
  for (const term of raw) {
    if (term.length < 2 || AR_STOP.has(term) || EN_STOP.has(term)) continue;
    expanded.add(term);
    expanded.add(ALIASES.get(term) ?? term);
  }
  for (const group of DOMAIN_SYNONYMS) {
    if (group.some(alias => normalized.includes(normalizeText(alias)))) {
      for (const alias of group) {
        const token = normalizeText(alias);
        if (token.length > 1) expanded.add(token);
      }
    }
  }
  return { normalized, terms: [...expanded] };
}

const QUBERA_SCOPE_MARKERS = [
  /\bqubera\b/i,/\bqubira(?:-ai)?\b/i,/qubera\.us\.ci/i,
  /كيوبيرا|كيوبرا|كيوبيرا ملف|كيوبيرا فايل/i,
  /\bqubera[\s_-]*file\b/i,
  /\bqubera[\s_-]*(?:sql|developer|dashboard|account|api|runtime|assistant)\b/i,
  /\b(?:cloudflare|workers?|pages|dns|zero trust|ai|artificial intelligence)\b/i,
  /كلاودفلير|كلاود\s*فلير|ووركرز|وركرز|صفحات\s+كلاودفلير|النطاق|الدومين|الحماية|الذكاء\s+الاصطناعي|المساعد/i
];
const QUBERA_ROUTE_INTENTS = /\b(?:login|sign in|register|account|reset(?: my)? password|password reset|upload|convert|compress|merge|split|pdf|dashboard|developer|api|sql|worker|runtime|file|storage|verification|profile|settings|privacy|license|licenses|terms)\b|تسجيل الدخول|تسجيل|(?:كيف\s+)?(?:أسجل|اسجل|سجل|أدخل|ادخل)\s+الدخول|حساب|استعادة كلمة المرور|رفع الملفات|رفع ملف|تحويل الملفات|ضغط الملفات|دمج الملفات|تقسيم الملفات|ملفات|مستندات|لوحة التحكم|المطورين|قاعدة البيانات|قواعد البيانات|التحقق|الملف الشخصي|الإعدادات|سياسة الخصوصية|الخصوصية|التراخيص|الإسناد|كلاودفلير|كلاود فلير|ووركرز|صفحات كلاودفلير|النطاق|الدومين|الحماية|السحابة|الذكاء الاصطناعي|المساعد|الموقع|المنصة/i;
const QUBERA_GREETING = /^(?:مرحبا|مرحباً|اهلا|أهلاً|اهلا وسهلا|أهلاً وسهلاً|يا هلا|هلا|السلام عليكم(?: ورحمة الله وبركاته)?|وعليكم السلام|صباح الخير|صباح النور|مساء الخير|مساء النور|hi|hello|hey(?: there)?|good morning|good evening)(?:\s+(?:يا\s+(?:مساعد|كيوبيرا)|كيف\s+حالك|كيفك))?[\s!.؟،]*$/i;
const QUBERA_SMALLTALK = /^(?:من\s+أنت|من\s+انت|أنت\s+مين|انت\s+مين|مين\s+أنت|مين\s+انت|ما\s+اسمك|اسمك\s+ايه|من\s+(?:الذي\s+)?طورك|مين\s+طورك|من\s+مطورك|مطورك|من\s+صنعك|مين\s+صنعك|من\s+صممك|من\s+أنشأك|مين\s+عملك|من\s+الشركة\s+المطورة|ما\s+وظيفتك|ما\s+دورك|شو\s+بتعمل|شو\s+بتقدر\s+تعمل|هل\s+أنت\s+(?:ذكاء\s+اصطناعي|روبوت|بشري|حقيقي)|هل\s+انت\s+(?:ذكاء\s+اصطناعي|روبوت|بشري|حقيقي)|كيف\s+حالك|كيفك|شلونك|شو\s+أخبارك|عامل\s+ايه|كيف\s+تعمل|كيف\s+بشتغل|شكرا|شكراً|متشكر|يعطيك\s+العافية|ماذا\s+تستطيع\s+أن\s+تفعل|ماذا\s+تستطيع|ماذا\s+تفعل|ماذا\s+يمكنني\s+أن\s+أسألك|who\s+are\s+you|what(?:'s| is)\s+your\s+name|who\s+(?:made|built|developed)\s+you|how\s+are\s+you|how\s+do\s+you\s+work|are\s+you\s+an?\s+(?:ai|bot|human)|what\s+are\s+you|what\s+can\s+you\s+do|what\s+can\s+i\s+ask|what\s+do\s+you\s+do)(?:\s+(?:يا\s+(?:مساعد|كيوبيرا)|لك|جزيلا|جداً|assistant|QUBERA))?[\s?!؟.،]*$/i;
const QUBERA_OVERVIEW = /ماذا\s+(?:يقدم|تقدم|يوفر)\s+(?:الموقع|المنصة|كيوبيرا)|ما\s+(?:(?:هي|هى)\s+)?(?:خدمات|مميزات|مزايا)\s+(?:الموقع|المنصة|كيوبيرا)|ما\s+هي\s+كيوبيرا|ما\s+الذي\s+تقدمه\s+(?:كيوبيرا|المنصة)|عرفني\s+على\s+(?:كيوبيرا|المنصة)|what\s+(?:does|do)\s+(?:this\s+)?(?:site|platform|qubera)\s+offer|what\s+is\s+(?:this\s+)?(?:site|platform|qubera)|what\s+does\s+qubera\s+do/i;
const QUBERA_FILE_TASK = /\b(?:word|docx|pdf|convert|conversion)\b|وورد|بي\s*دي\s*اف|تحويل\s+(?:ملف|مستند|وورد)/i;

export function classifyQuberaScope(query, pathname = "/") {
  const value = String(query ?? "").trim();
  if (!value) return "ambiguous";
  if (QUBERA_GREETING.test(value)) return "greeting";
  if (QUBERA_SMALLTALK.test(value)) return "conversation";
  if (QUBERA_SCOPE_MARKERS.some(marker => marker.test(value))) return "in_scope";
  const knownRoute = /^\/(?:$|(?:tools|dashboard|reset-password|verify|sql|runtime|docs|licenses)(?:\/.*)?|login\/?$|register\/?$|profile\/?$|settings\/?$|forgot-password\/?$|status\/?$|about\/?$|privacy\/?)$/i.test(String(pathname));
  return knownRoute && (QUBERA_ROUTE_INTENTS.test(value) || QUBERA_OVERVIEW.test(value) || QUBERA_FILE_TASK.test(value)) ? "in_scope" : "general";
}

export function tokenize(value) {
  return expandQuery(value).terms;
}

export function searchKnowledge(records, query, context = "", limit = 5) {
  const { normalized, terms } = expandQuery(query);
  if (!terms.length || !Array.isArray(records)) return [];
  const page = normalizeText(context);
  const forms = value => {
    const token = normalizeText(value);
    const variants = new Set([token]);
    if (token.startsWith("ال") && token.length > 4) variants.add(token.slice(2));
    if (token.endsWith("ات") && token.length > 4) variants.add(token.slice(0, -2));
    if (token.endsWith("ون") || token.endsWith("ين")) variants.add(token.slice(0, -2));
    if (token.endsWith("ة") && token.length > 4) variants.add(token.slice(0, -1) + "ه");
    if (token.endsWith("s") && token.length > 4) variants.add(token.slice(0, -1));
    if (token.endsWith("es") && token.length > 5) variants.add(token.slice(0, -2));
    return [...variants].filter(Boolean);
  };
  const queryForms = new Map(terms.map(term => [term, new Set(forms(term))]));
  const matches = (token, term) => {
    const tokenForms = forms(token);
    const termForms = queryForms.get(term) ?? new Set([term]);
    return tokenForms.some(item => termForms.has(item));
  };
  const docs = records.map(record => {
    const fields = [record.title, ...(record.keywords ?? []), record.summary, record.answer, record.explanation, record.content].map(normalizeText);
    const tokens = fields.map(field => field.split(/[\\s./_-]+/).filter(Boolean));
    return { record, fields, tokens, joined: fields.join(" "), length: Math.max(1, tokens.flat().length) };
  });
  const averageLength = docs.reduce((sum, doc) => sum + doc.length, 0) / Math.max(1, docs.length);
  const documentFrequency = new Map(terms.map(term => [
    term, docs.filter(doc => doc.tokens.some(field => field.some(token => matches(token, term)))).length
  ]));
  const meaningfulTerms = terms.filter(term => term.length > 2);
  return docs.map(doc => {
    let score = 0;
    const matched = [];
    for (const term of terms) {
      const df = documentFrequency.get(term) ?? 0;
      if (!df) continue;
      const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
      const fieldHits = doc.tokens.map(field => field.filter(token => matches(token, term)).length);
      const totalHits = fieldHits.reduce((sum, count) => sum + count, 0);
      if (!totalHits) continue;
      matched.push(term);
      const titleHits = fieldHits[0] ?? 0;
      const keywordHits = fieldHits.slice(1, 1 + (doc.record.keywords ?? []).length).reduce((a,b) => a+b, 0);
      const tf = Math.min(8, totalHits);
      const lengthNorm = tf * 2.2 / (tf + 1.2 * (0.25 + 0.75 * doc.length / Math.max(1, averageLength)));
      score += idf * lengthNorm + titleHits * 3.2 + keywordHits * 2.0;
      if (titleHits && forms(doc.fields[0]).some(item => item === term)) score += 1.5;
    }
    if (normalized && doc.joined.includes(normalized)) score += 4;
    const coverage = meaningfulTerms.length
      ? meaningfulTerms.filter(term => matched.includes(term)).length / meaningfulTerms.length
      : 0;
    score *= 0.55 + 0.45 * coverage;
    if ((doc.record.keywords ?? []).some(keyword => page.includes(normalizeText(keyword)))) score += 0.25;
    return { record: doc.record, score: Number(score.toFixed(4)), matched_terms: matched, coverage };
  }).filter(item => item.score > 0)
    .sort((a,b) => b.score - a.score || String(a.record.record_id ?? a.record.id ?? "").localeCompare(String(b.record.record_id ?? b.record.id ?? "")))
    .slice(0, Math.max(1, Math.min(20, Number(limit) || 5)));
}
