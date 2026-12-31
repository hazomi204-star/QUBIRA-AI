const AR_STOP = new Set([
  "من","في","على","الى","عن","ما","ماذا","كيف","هل","هو","هي","هذا","هذه","ذلك","التي","الذي","مع","او","ثم","لي","لك","انا","انت","يمكن","اريد","عندي","عند","داخل","ضمن","حول","اشرح","شرح","وضح","اعطني","اعطيني","ماهي","ايش","شو","the","a","an","and","or","to","for","of","in","on","is","are","how","what","why","can","could","please","my","your","with","from","into","about"
]);

const ALIASES = new Map(Object.entries({
  "ووركر":["worker","workers"], "ووركرز":["workers","worker"], "وركر":["worker","workers"], "وركرز":["workers","worker"],
  "عامل":["worker"], "عمال":["workers"], "كلاودفلير":["cloudflare"], "كلاود":["cloudflare"], "فلير":["cloudflare"],
  "بيجز":["pages"], "صفحات":["pages","page"], "استضافه":["hosting"], "استضافة":["hosting"],
  "قاعده":["database"], "قواعد":["database"], "بيانات":["data"], "مخزن":["storage"], "تخزين":["storage"],
  "مفاتيح":["keys","key"], "مفتاح":["key"], "سري":["secret"], "اسرار":["secrets"], "توكن":["token"],
  "نشر":["deploy","deployment"], "اعاده":["again"], "اعادة":["again"], "استضافه":["hosting"],
  "بطيء":["slow"], "بطئ":["slow"], "خطا":["error"], "مشكله":["problem","issue"], "عطل":["outage"],
  "دخول":["login"], "تسجيل":["register","login"], "حساب":["account"], "كلمه":["password"], "مرور":["password"],
  "رفع":["upload"], "تحميل":["download"], "تنزيل":["download"], "ملفات":["files","file"], "ملف":["file"],
  "حمايه":["security"], "امان":["security"], "اختراق":["attack"], "هجوم":["attack"],
  "ذكاء":["ai"], "اصطناعي":["ai"], "نموذج":["model"], "نماذج":["models"], "تدريب":["training","fine-tuning"],
  "تعلم":["learning"], "بحث":["search"], "استرجاع":["retrieval"], "معرفه":["knowledge"], "عصب":["nerve"],
  "نطاق":["domain"], "دومين":["domain"], "سجلات":["records"], "بريد":["email"]
}));

const SYNONYM_GROUPS = [
  ["worker","workers","runtime","edge","عامل","عمال"],
  ["pages","page","static","assets","صفحات","استضافة"],
  ["d1","database","sqlite","sql","قاعدة","بيانات"],
  ["kv","key","value","مفاتيح"],
  ["r2","object","storage","ملفات","كائنات"],
  ["workers ai","inference","model","llm","ai","استدلال","نموذج"],
  ["retrieval","rag","knowledge","nerve","استرجاع","معرفة","عصب"],
  ["security","authentication","authorization","secrets","حماية","أمان","توكن"],
  ["deploy","deployment","release","rollback","نشر","إصدار"]
];

export function normalizeRetrievalText(value) {
  return String(value ?? "").toLowerCase().normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

function splitTokens(value) {
  return normalizeRetrievalText(value).split(" ").filter(Boolean).map(token => token.replace(/^(?:و|ف|ب|ل)?ال(?=[\u0600-\u06FF]{3,})/u, ""));
}

function frequencies(value) {
  const counts = new Map();
  for (const token of splitTokens(value)) counts.set(token, (counts.get(token) || 0) + 1);
  return counts;
}

function queryWeights(query) {
  const normalized = normalizeRetrievalText(query);
  const base = [...new Set(splitTokens(normalized).filter(token => token.length > 1 && !AR_STOP.has(token)))];
  const weights = new Map(base.map(token => [token, 1]));
  for (const token of base) {
    for (const alias of ALIASES.get(token) || []) {
      if (!AR_STOP.has(alias)) weights.set(alias, Math.max(weights.get(alias) || 0, 0.82));
    }
  }
  for (const group of SYNONYM_GROUPS) {
    const normalizedGroup = group.map(normalizeRetrievalText);
    if (normalizedGroup.some(alias => alias && normalized.includes(alias))) {
      for (const alias of group) {
        for (const token of splitTokens(alias)) {
          if (token.length > 1 && !AR_STOP.has(token)) {
            weights.set(token, Math.max(weights.get(token) || 0, 0.58));
          }
        }
      }
    }
  }
  return { normalized, base, weights };
}

function getFields(record) {
  const title = String(record?.title || "");
  const keywords = Array.isArray(record?.keywords) ? record.keywords.join(" ") : String(record?.keywords || "");
  const summary = String(record?.summary || "");
  const body = [
    record?.answer, record?.explanation, record?.content, record?.description, record?.text
  ].filter(Boolean).join(" ");
  return { title, keywords, summary, body };
}

/**
 * BM25F-style ranking for small/medium QUBIRA knowledge indexes.
 * Title and keywords receive stronger weights than descriptive body text.
 * User-provided file context is deliberately low-weight and cannot overwhelm
 * the actual question.
 */
export function rankKnowledge(records, query, context = "", limit = 4) {
  if (!Array.isArray(records) || !records.length) return [];
  const { normalized, base, weights } = queryWeights(query);
  if (!base.length) return [];

  const docs = records.map(record => {
    const fields = getFields(record);
    const title = frequencies(fields.title);
    const keywords = frequencies(fields.keywords);
    const summary = frequencies(fields.summary);
    const body = frequencies(fields.body);
    const bodyLength = splitTokens([fields.summary, fields.body].join(" ")).length;
    const allTerms = new Set([...title.keys(), ...keywords.keys(), ...summary.keys(), ...body.keys()]);
    const joined = normalizeRetrievalText(Object.values(fields).join(" "));
    return { record, fields, title, keywords, summary, body, bodyLength, allTerms, joined };
  });

  const averageLength = Math.max(1, docs.reduce((sum, doc) => sum + doc.bodyLength, 0) / docs.length);
  const N = docs.length;
  const k1 = 1.2;
  const b = 0.72;
  const contextTokens = [...new Set(splitTokens(context).filter(token => token.length > 2 && !AR_STOP.has(token)))].slice(0, 24);

  return docs.map(doc => {
    let score = 0;
    const matched = new Set();
    for (const [term, queryWeight] of weights) {
      const tTitle = doc.title.get(term) || 0;
      const tKeywords = doc.keywords.get(term) || 0;
      const tSummary = doc.summary.get(term) || 0;
      const tBody = doc.body.get(term) || 0;
      const weightedTf = tTitle * 3.2 + tKeywords * 2.4 + tSummary * 1.35 + tBody;
      if (!weightedTf) continue;
      const df = docs.reduce((count, item) => count + (item.allTerms.has(term) ? 1 : 0), 0);
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const lengthNorm = 1 - b + b * (doc.bodyLength / averageLength);
      const saturation = (weightedTf * (k1 + 1)) / (weightedTf + k1 * lengthNorm);
      score += idf * saturation * queryWeight;
      for (const queryTerm of base) {
        if (term === queryTerm || (ALIASES.get(queryTerm) || []).includes(term)) {
          matched.add(queryTerm);
        }
      }
    }

    if (normalized.length >= 5 && doc.joined.includes(normalized)) score += 4.2;
    const apiKeyIntent = base.includes("api") && base.some(queryTerm =>
      (ALIASES.get(queryTerm) || []).some(alias => alias === "key" || alias === "keys"));
    if (apiKeyIntent && doc.joined.includes("api keys")) {
      score += 3.2;
      for (const queryTerm of base) {
        if ((ALIASES.get(queryTerm) || []).some(alias => alias === "key" || alias === "keys")) {
          matched.add(queryTerm);
        }
      }
    }
    const titlePhrase = normalizeRetrievalText(doc.fields.title);
    if (normalized.length >= 5 && titlePhrase.includes(normalized)) score += 3.4;

    let contextScore = 0;
    for (const token of contextTokens) {
      if (weights.has(token)) continue;
      if (doc.allTerms.has(token)) contextScore += 0.08;
    }
    score += Math.min(0.7, contextScore);

    const coverage = matched.size / Math.max(1, base.length);
    const evidenceStatus = String(doc.record.status || "unknown").toLowerCase();
    const statusWeight = ({ verified: 1.15, observed: 1, inferred: 0.78, proposed: 0.55, unknown: 0.35 })[evidenceStatus] ?? 0.35;
    const confidence = Number.isFinite(Number(doc.record.confidence)) ? Math.max(0, Math.min(1, Number(doc.record.confidence))) : 0.75;
    const confidenceWeight = 0.85 + 0.15 * confidence;
    score *= (0.7 + 0.3 * coverage) * statusWeight * confidenceWeight;
    return {
      ...doc.record,
      score: Number(score.toFixed(5)),
      evidence_weight: Number((statusWeight * confidenceWeight).toFixed(4)),
      matched_terms: [...matched],
      coverage: Number(coverage.toFixed(4))
    };
  }).filter(item => item.score > 0 && item.coverage > 0)
    .sort((a, b) => b.score - a.score ||
      String(a.record_id || a.id || "").localeCompare(String(b.record_id || b.id || "")))
    .slice(0, Math.max(1, Math.min(10, Number(limit) || 4)));
}
