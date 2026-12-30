export function normalizeText(value) {
  return String(value ?? "").toLowerCase().normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s./_-]/gu, " ").replace(/\s+/g, " ").trim();
}
const QUBERA_SCOPE_MARKERS = [
  /\bqubera\b/i,
  /\bqubira(?:-ai)?\b/i,
  /qubera\.us\.ci/i,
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
  if (QUBERA_SCOPE_MARKERS.some((marker) => marker.test(value))) return "in_scope";
  const knownRoute = /^\/(?:$|(?:tools|dashboard|reset-password|verify|sql|runtime|docs|licenses)(?:\/.*)?|login\/?$|register\/?$|profile\/?$|settings\/?$|forgot-password\/?$|status\/?$|about\/?$|privacy\/?)$/i.test(String(pathname));
  return knownRoute && (QUBERA_ROUTE_INTENTS.test(value) || QUBERA_OVERVIEW.test(value) || QUBERA_FILE_TASK.test(value)) ? "in_scope" : "out_of_scope";
}

export function tokenize(value) {
  return normalizeText(value).split(/[\s./_-]+/).filter((term) => term.length > 1);
}
export function searchKnowledge(records, query, context = "", limit = 5) {
  const terms = tokenize(query);
  if (!terms.length || !Array.isArray(records)) return [];
  const page = normalizeText(context);
  return records.map((record) => {
    const fields = [record.title, ...(record.keywords ?? []), record.answer].map(normalizeText);
    let score = 0;
    for (const term of terms) fields.forEach((field, index) => {
      if (field === term) score += 5;
      else if (field.includes(term)) score += index === 0 ? 4 : index === 1 ? 3 : 1;
    });
    if ((record.keywords ?? []).some((keyword) => page.includes(normalizeText(keyword)))) score += 1;
    return { record, score };
  }).filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || String(a.record.id).localeCompare(String(b.record.id)))
    .slice(0, Math.max(1, limit));
}
