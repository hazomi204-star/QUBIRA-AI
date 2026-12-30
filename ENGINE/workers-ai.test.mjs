import test from "node:test";
import assert from "node:assert/strict";
import { answerQuberaWithAI, QUBERA_AI_MODEL } from "./workers-ai.js";

const records = [{
  id: "file-help", title: "QUBERA FILE", keywords: ["QUBERA", "ملفات", "رفع ملف", "upload"],
  summary: "أدوات الملفات في QUBERA.",
  answer: "افتح QUBERA FILE من /tools/ ثم اختر الأداة المناسبة.",
  status: "observed", confidence: 0.9,
  sources: [["QUBERA FILE", "https://qubera.us.ci/tools/"]]
}];

test("redirects unrelated requests helpfully without pretending to answer them", async () => {
  let called = false;
  const result = await answerQuberaWithAI({
    AI: { run: async () => { called = true; return { response: "wrong" }; } },
    query: "اكتب قصيدة عن البحر", pathname: "/", records
  });
  assert.equal(result.status, "out_of_scope");
  assert.match(result.answer, /مساعد منصة QUBERA/);
  assert.equal(called, false);
});

test("uses retrieved QUBERA evidence for in-scope requests", async () => {
  let payload;
  const result = await answerQuberaWithAI({
    AI: { run: async (model, input) => { payload = { model, input }; return { response: "افتح QUBERA FILE من صفحة الأدوات." }; } },
    query: "كيف أرفع ملف في QUBERA FILE؟", pathname: "/", records
  });
  assert.equal(result.status, "answered");
  assert.equal(payload.model, QUBERA_AI_MODEL);
  assert.match(payload.input.messages[0].content, /اختصاصك الوحيد هو QUBERA/);
  assert.match(payload.input.messages[1].content, /افتح QUBERA FILE/);
  assert.equal(payload.input.store, false);
  assert.equal(result.sources[0].url, "https://qubera.us.ci/tools/");
  assert.equal(result.nerve, "QUBIRA_NERVE");
  assert.equal(result.knowledge_mode, "runtime_knowledge_activation");
  assert.equal(result.evidence_state, "matched");
  assert.equal(result.reasoning.engine, "QUBIRA_NERVE_REASONER");
  assert.equal(payload.input.messages[1].content.includes("decision_plan"), true);
});

test("attempts generation even when retrieval has no evidence", async () => {
  let called = false;
  const result = await answerQuberaWithAI({
    AI: { run: async () => { called = true; return { response: "لا توجد أدلة موثقة كافية، لكن يمكن فحص صفحة الخدمة ورسالة الخطأ." }; } },
    query: "كيف تعمل ميزة QUBERA غير الموجودة؟", records: []
  });
  assert.equal(called, true);
  assert.equal(result.status, "answered");
});

test("provides a useful fallback when model binding is unavailable", async () => {
  const result = await answerQuberaWithAI({ query: "كيف أستخدم QUBERA FILE؟", records });
  assert.equal(result.status, "model_unavailable");
  assert.match(result.answer, /أفضل خطوة تالية|حدّد اسم الخدمة/);
});

test("handles model errors with a useful fallback and no provider details", async () => {
  const result = await answerQuberaWithAI({
    AI: { run: async () => { throw new Error("private provider details"); } },
    query: "كيف أستخدم QUBERA FILE؟", records
  });
  assert.equal(result.status, "model_error");
  assert.doesNotMatch(result.answer, /private provider details/);
  assert.match(result.answer, /لم أتمكن|تعذر|خطأ/);
});
