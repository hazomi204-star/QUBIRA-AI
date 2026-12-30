export function normalizeText(value) {
  return String(value ?? "").toLowerCase().normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s./_-]/gu, " ").replace(/\s+/g, " ").trim();
}
const QUBERA_SCOPE_MARKERS = [
  /\\bqubera\\b/i,
  /\\bqubira(?:-ai)?\\b/i,
  /qubera\\.us\\.ci/i,
  /كيوبيرا|كيوبيرا|كيوبرا|كيوبيرا ملف|كيوبيرا فايل/i,
  /\\bqubera[\\s_-]*file\\b/i,
  /\\bqubera[\\s_-]*(?:sql|developer|dashboard|account|api|runtime|assistant)\\b/i
];

/**
 * Conservative scope gate. It only grants in-scope status when the message
 * explicitly identifies QUBERA or one of its first-party services.
 * "ambiguous" is reserved for empty/unclear input; everything else is out.
 */
export function classifyQuberaScope(query) {
  const value = String(query ?? "").trim();
  if (!value) return "ambiguous";
  return QUBERA_SCOPE_MARKERS.some((marker) => marker.test(value))
    ? "in_scope"
    : "out_of_scope";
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
