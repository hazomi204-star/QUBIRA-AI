const AR_FALLBACK = "فهمت سؤالك، لكن لم أتمكن من الوصول إلى إجابة مؤكدة من المعلومات المتاحة الآن. لن أخمّن. أستطيع مساعدتك بالخطوة التالية: حدّد اسم الخدمة أو الصفحة، أو أرسل رسالة الخطأ بعد إزالة أي بيانات سرية، وسأحللها معك خطوة بخطوة.";
const EN_FALLBACK = "I understand what you're trying to do, but I couldn't verify a complete answer from the available information. I won't guess. Tell me the QUBERA page or service involved, or share the error message with secrets removed, and I'll work through the next step with you.";

export function buildQuberaFallback({ language = "ar", query = "", reason = "insufficient_evidence" } = {}) {
  const english = /^(en|eng)/i.test(String(language));
  const base = english ? EN_FALLBACK : AR_FALLBACK;
  const reasonLabel = ({
    model_unavailable: english ? "The language model is not connected yet." : "محرك النموذج غير متصل حالياً.",
    provider_error: english ? "The model provider returned an error." : "حدث خطأ مؤقت في مزود النموذج.",
    insufficient_evidence: english ? "The knowledge base did not contain enough verified evidence." : "لم تتوفر أدلة موثقة كافية في قاعدة المعرفة.",
    empty_generation: english ? "The model returned an empty response." : "أعاد النموذج استجابة فارغة."
  })[reason] ?? "";
  return { answer: reasonLabel ? reasonLabel + " " + base : base, status: "assisted_fallback", retryable: true, query_received: Boolean(String(query).trim()) };
}

export function buildOutOfScopeGuidance({ language = "ar" } = {}) {
  return /^(en|eng)/i.test(String(language))
    ? "I’m QUBERA’s platform assistant. I can still help you find the right QUBERA tool or explain how to use its services. If you meant a QUBERA-related task, tell me which service or page it concerns."
    : "أنا مساعد منصة QUBERA. بدلاً من إيقاف المحادثة، أستطيع مساعدتك في الوصول إلى الأداة المناسبة أو توضيح خدمات المنصة. إذا كان قصدك مهمة مرتبطة بـQUBERA، اذكر اسم الخدمة أو الصفحة وسأتابع معك.";
}
