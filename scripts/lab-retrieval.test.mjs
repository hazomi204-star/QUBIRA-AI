import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRetrievalText, rankKnowledge } from "../LAB/retrieval.mjs";

const records = [
  {
    id:"worker", title:"Cloudflare Workers runtime and edge execution",
    keywords:["workers","worker","ووركر","عامل","runtime","edge","request","response"],
    summary:"Workers run server-side JavaScript and TypeScript in isolates and handle APIs at the edge.",
    text:"A Worker can validate requests, call bindings and return a Response."
  },
  {
    id:"pages", title:"Cloudflare Pages static delivery",
    keywords:["pages","بيجز","static","assets","html","css","javascript","build","domain"],
    summary:"Pages serves static assets and can connect to Functions or a separate Worker.",
    text:"Verify build output, routes, redirects and custom domains after deployment."
  },
  {
    id:"d1", title:"Cloudflare D1 relational database",
    keywords:["d1","database","sql","sqlite","قاعدة","البيانات","migrations","prepared","statements"],
    summary:"D1 is a serverless SQLite-compatible relational database with prepared statements and migrations.",
    text:"Use explicit schemas, bound parameters and indexes for common filters."
  },
  {
    id:"ai", title:"AI inference, RAG and model training architecture",
    keywords:["ai","model","inference","generation","llm","retrieval","rag","embeddings","weights","training","fine-tuning"],
    summary:"Retrieval finds relevant source records; the generative model turns evidence into language. RAG does not change model weights.",
    text:"Fine-tuning requires a separate training pipeline and evaluated adapter weights."
  },
  {
    id:"nerve", title:"QUBIRA NERVE knowledge retrieval and activation",
    keywords:["nerve","العصب","knowledge","retrieval","استرجاع","query expansion","synonyms","provenance","confidence"],
    summary:"NERVE normalizes and expands queries, retrieves records, attaches provenance and passes bounded evidence to a generator.",
    text:"Knowledge activation is separate from changing neural model weights."
  },
  {
    id:"security", title:"Worker application security and secret protection",
    keywords:["security","protection","حماية","authentication","authorization","cors","csrf","xss","secrets","token","api keys"],
    summary:"Validate and bound requests; enforce authorization; keep credentials in secrets; use prepared SQL and rate limits.",
    text:"Redact credentials, narrow CORS and avoid leaking stack traces."
  },
  {
    id:"storage", title:"KV and R2 storage selection",
    keywords:["kv","key","value","r2","object","storage","ملفات","كائنات","cache","d1"],
    summary:"KV suits distributed key-value configuration; R2 stores files and large objects; D1 stores relational records.",
    text:"Choose storage based on data shape and consistency needs."
  },
  {
    id:"deploy", title:"Deployment and incident diagnosis",
    keywords:["deploy","deployment","نشر","release","build","github","actions","ci","cd","worker","version","rollback","health","500","error","logs"],
    summary:"Separate source commit, build result, uploaded Worker script and deployed version. A CI pass does not prove deployment.",
    text:"For incidents capture status, request ID, logs and rollback target."
  }
];

const cases = [
  ["كيف يعمل ووركر Cloudflare في runtime؟","worker"],
  ["اشرح قاعدة بيانات D1 وSQLite","d1"],
  ["ما الفرق بين RAG وAI والتدريب وتغيير model weights؟","ai"],
  ["كيف يعمل NERVE واسترجاع المعرفة؟","nerve"],
  ["كيف أنشر Cloudflare Pages static assets؟","pages"],
  ["كيف أحمي API keys وsecrets؟","security"],
  ["اختيار KV وR2 لتخزين الملفات","storage"],
  ["ما سبب خطأ 500 بعد النشر وكيف أراجع build logs؟","deploy"]
];

test("normalizes Arabic hamza, diacritics and definite-article prefixes", () => {
  assert.equal(normalizeRetrievalText("أداة الملفات"), normalizeRetrievalText("اداة الملفات"));
  assert.deepEqual(rankKnowledge(records, "الووركر").slice(0,1).map(x=>x.id), ["worker"]);
});

test("BM25F-style ranking returns the relevant domain record first across Arabic and English", () => {
  const outcomes = cases.map(([query, expected]) => {
    const ranked = rankKnowledge(records, query, "", 4);
    return { query, expected, actual: ranked[0]?.id, rank: ranked.findIndex(x=>x.id===expected)+1 };
  });
  const correctAt1 = outcomes.filter(x=>x.actual===x.expected).length;
  const mrr = outcomes.reduce((sum,x)=>sum+(x.rank>0?1/x.rank:0),0)/outcomes.length;
  assert.equal(correctAt1, cases.length, JSON.stringify(outcomes));
  assert.ok(mrr >= 0.95, JSON.stringify({mrr,outcomes}));
});

test("question terms dominate long attachment context", () => {
  const ranked = rankKnowledge(records, "Cloudflare D1 database", "worker runtime worker runtime worker runtime", 4);
  assert.equal(ranked[0].id, "d1");
});

test("returns stable ranking metadata and respects result limits", () => {
  const first = rankKnowledge(records, "Cloudflare Worker API", "", 3);
  const second = rankKnowledge(records, "Cloudflare Worker API", "", 3);
  assert.deepEqual(first.map(x=>x.id), second.map(x=>x.id));
  assert.equal(first.length, 3);
  assert.ok(first[0].score > 0);
  assert.ok(Array.isArray(first[0].matched_terms));
  assert.ok(first[0].coverage >= 0 && first[0].coverage <= 1);
});

test("handles empty input and empty knowledge safely", () => {
  assert.deepEqual(rankKnowledge(records, "   "), []);
  assert.deepEqual(rankKnowledge([], "workers"), []);
  assert.deepEqual(rankKnowledge(null, "workers"), []);
});

test("prefers verified evidence over proposed or unknown records", () => {
  const candidates = [
    {id:"proposed",status:"proposed",title:"Cloudflare D1 database",keywords:["d1","database","sql"],summary:"D1 SQLite database."},
    {id:"unknown",status:"unknown",title:"Cloudflare D1 database",keywords:["d1","database","sql"],summary:"D1 SQLite database."},
    {id:"observed",status:"observed",title:"Cloudflare D1 database",keywords:["d1","database","sql"],summary:"D1 SQLite database.",confidence:0.9},
    {id:"verified",status:"verified",title:"Cloudflare D1 database",keywords:["d1","database","sql"],summary:"D1 SQLite database.",confidence:0.95}
  ];
  const ranked = rankKnowledge(candidates, "Cloudflare D1 database", "", 4);
  assert.equal(ranked[0].id, "verified");
  assert.ok(ranked[0].evidence_weight > ranked.find(x=>x.id==="observed").evidence_weight);
  assert.ok(ranked.find(x=>x.id==="observed").score > ranked.find(x=>x.id==="proposed").score);
  assert.ok(ranked.find(x=>x.id==="proposed").score > ranked.find(x=>x.id==="unknown").score);
});

test("does not return documents supported only by broad synonym or page context", () => {
  const unrelated = [{id:"worker",title:"Cloudflare Workers runtime",keywords:["worker","runtime"],summary:"Edge request execution."}];
  assert.deepEqual(rankKnowledge(unrelated, "ماذا عن الطقس في باريس؟", "worker runtime", 4), []);
});


test("counts direct Arabic-to-English aliases as query evidence for coverage", () => {
  const ranked = rankKnowledge(records, "كيف احمي مفاتيح API السرية؟", "", 4);
  assert.equal(ranked[0]?.id, "security");
  assert.ok(ranked[0].coverage > 0);
  assert.ok(ranked[0].matched_terms.includes("مفاتيح"));
});

test("Arabic product vocabulary retrieves its mapped technical record", () => {
  const cases = [
    ["ما هو عامل Cloudflare؟", "worker"],
    ["كيف أستخدم صفحات الاستضافة الثابتة؟", "pages"],
    ["اشرح قواعد البيانات SQL", "d1"],
    ["كيف أحمي مفاتيح API؟", "security"]
  ];
  for (const [query, expected] of cases) {
    assert.equal(rankKnowledge(records, query, "", 4)[0]?.id, expected, query);
  }
});
