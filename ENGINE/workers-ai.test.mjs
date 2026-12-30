import test from "node:test";
import assert from "node:assert/strict";
import { answerQuberaWithAI, QUBERA_AI_MODEL } from "./workers-ai.js";

const records = [{
  id: "file-help",
  title: "QUBERA FILE",
  keywords: ["QUBERA", "ملفات", "رفع ملف", "upload"],
  summary: "أدوات الملفات في QUBERA.",
  answer: "افتح QUBERA FILE من /tools/ ثم اختر الأداة المناسبة.",
  status: "observed",
  confidence: 0.9,
  sources: [["QUBERA FILE", "https://qubera.us.ci/tools/"]]
}];

test("blocks unrelated requests before calling the model", async () => {
  let called = false;
  const result = await answerQuberaWithAI({
    AI: { run: async () => { called = true; return { response: "wrong" }; } },
    query: "اكتب قصيدة عن البحر",
    pathname: "/",
    records
  });
  assert.equal(result.status, "out_of_scope");
  assert.equal(called, false);
});

test("uses retrieved QUBERA evidence for in-scope requests", async () => {
  let payload;
  const result = await answerQuberaWithAI({
    AI: { run: async (model, input) => { payload = { model, input }; return { response: "افتح QUBERA FILE من صفحة الأدوات." }; } },
    query: "كيف أرفع ملف في QUBERA FILE؟",
    pathname: "/",
    records
  });
  assert.equal(result.status, "answered");
  assert.equal(payload.model, QUBERA_AI_MODEL);
  assert.match(payload.input.messages[0].content, /اختصاصك الوحيد هو QUBERA/);
  assert.match(payload.input.messages[1].content, /افتح QUBERA FILE/);
  assert.equal(payload.input.store, false);
  assert.equal(result.sources[0].url, "https://qubera.us.ci/tools/");
});

test("does not hallucinate when no platform evidence is retrieved", async () => {
  let called = false;
  const result = await answerQuberaWithAI({
    AI: { run: async () => { called = true; return { response: "invented" }; } },
    query: "كيف تعمل ميزة QUBERA غير الموجودة؟",
    records: []
  });
  assert.equal(result.status, "not_documented");
  assert.equal(called, false);
});

test("handles model errors safely", async () => {
  const result = await answerQuberaWithAI({
    AI: { run: async () => { throw new Error("private provider details"); } },
    query: "كيف أستخدم QUBERA FILE؟",
    records
  });
  assert.equal(result.status, "model_error");
  assert.doesNotMatch(result.answer, /private provider details/);
});
