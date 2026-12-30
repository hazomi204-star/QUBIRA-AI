const AR_FALLBACK = "فهمت سؤالك، لكن لا أستطيع تأكيد إجابة كاملة من المعلومات المتاحة الآن. لن أخمّن. للخطوة التالية، أرسل سياقاً إضافياً أو مثالاً أو مصدراً، وسأساعدك في تحليل السؤال خطوة بخطوة.";
const EN_FALLBACK = "I understand your question, but I can't verify a complete answer from the information currently available. I won't guess. For the next step, share more context, an example or a source, and I'll work through it with you.";

export function buildQuberaFallback({ language = "ar", query = "", reason = "insufficient_evidence" } = {}) {
  const english = /^(en|eng)/i.test(String(language));
  const base = english ? EN_FALLBACK : AR_FALLBACK;
  const reasonLabel = ({
    model_unavailable: english ? "The language model is not connected yet." : "محرك النموذج غير متصل حالياً.",
    provider_error: english ? "The model provider returned an error." : "حدث خطأ مؤقت في مزود النموذج.",
    insufficient_evidence: english ? "There is not enough verified evidence for this answer." : "لا تتوفر أدلة موثقة كافية لهذه الإجابة.",
    empty_generation: english ? "The model returned an empty response." : "أعاد النموذج استجابة فارغة."
  })[reason] ?? "";
  return { answer: reasonLabel ? reasonLabel + " " + base : base, status: "assisted_fallback", retryable: true, query_received: Boolean(String(query).trim()) };
}

export function buildOutOfScopeGuidance({ language = "ar" } = {}) {
  return /^(en|eng)/i.test(String(language))
    ? "I can help with general questions as well as QUBERA platform tasks. Tell me what you're trying to understand or accomplish."
    : "أستطيع مساعدتك في الأسئلة العامة ومهام منصة QUBERA. أخبرني ما الذي تريد فهمه أو إنجازه.";
}
