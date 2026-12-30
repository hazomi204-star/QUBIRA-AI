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
  /\bqubera[\s_-]*(?:sql|developer|dashboard|account|api|runtime|assistant)\b/i
];
const QUBERA_ROUTE_INTENTS = /\b(?:login|sign in|register|account|reset(?: my)? password|password reset|upload|convert|compress|merge|split|pdf|dashboard|developer|api|sql|worker|runtime|file|storage|verification|profile|settings)\b|تسجيل الدخول|تسجيل|(?:كيف\s+)?(?:أسجل|اسجل|سجل|أدخل|ادخل)\s+الدخول|حساب|استعادة كلمة المرور|رفع الملفات|رفع ملف|تحويل الملفات|ضغط الملفات|دمج الملفات|تقسيم الملفات|ملفات|مستندات|لوحة التحكم|المطورين|قاعدة البيانات|قواعد البيانات|التحقق|الملف الشخصي|الإعدادات/i;

export function classifyQuberaScope(query, pathname = "/") {
  const value = String(query ?? "").trim();
  if (!value) return "ambiguous";
  if (/^(?:مرحبا|مرحباً|اهلا|أهلاً|السلام عليكم|صباح الخير|مساء الخير|hi|hello|hey|good morning|good evening)[!.؟\\s]*$/i.test(value)) return "greeting";
  if (QUBERA_SCOPE_MARKERS.some((marker) => marker.test(value))) return "in_scope";
  const knownRoute = /^\/(?:$|tools(?:\/|$)|login\/?$|register\/?$|dashboard(?:\/|$)|profile\/?$|settings\/?$|forgot-password\/?$|reset-password(?:\/|$)|verify(?:\/|$)|sql(?:\/|$)|runtime(?:\/|$)|docs(?:\/|$)|status\/?$|about\/?$|privacy\/?)$/i.test(String(pathname));
  const overview = /ماذا\\s+(?:يقدم|تقدم|يوفر)\\s+(?:الموقع|المنصة|كيوبيرا)|ما\\s+(?:هي|هى)\\s+(?:خدمات|مميزات)\\s+(?:الموقع|المنصة)|what\\s+(?:does|do)\\s+(?:this\\s+)?(?:site|platform)\\s+offer|what\\s+is\\s+qubera/i.test(value);
  const fileTask = /\\b(?:word|docx|pdf|convert|conversion)\\b|وورد|بي\\s*دي\\s*اف|تحويل\\s+(?:ملف|مستند|وورد)/i.test(value);
  return knownRoute && (QUBERA_ROUTE_INTENTS.test(value) || overview || fileTask) ? "in_scope" : "out_of_scope";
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
