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

test("answers general questions instead of enforcing a QUBERA-only gate", async () => {
  let payload;
  const result = await answerQuberaWithAI({
    AI: { run: async (model, input) => { payload = { model, input }; return { response: "على شاطئ البحر يهمس الموج..." }; } },
    query: "اكتب قصيدة عن البحر", pathname: "/", records
  });
  assert.equal(result.status, "answered");
  assert.match(payload.input.messages[0].content, /الأسئلة العامة/);
  assert.match(payload.input.messages[1].content, /general_no_platform_retrieval/);
});

test("uses retrieved QUBERA evidence for in-scope requests", async () => {
  let payload;
  const result = await answerQuberaWithAI({
    AI: { run: async (model, input) => { payload = { model, input }; return { response: "افتح QUBERA FILE من صفحة الأدوات." }; } },
    query: "كيف أرفع ملف في QUBERA FILE؟", pathname: "/", records
  });
  assert.equal(result.status, "answered");
  assert.equal(payload.model, QUBERA_AI_MODEL);
  assert.match(payload.input.messages[0].content, /أدلة المنصة المرفقة فقط/);
  assert.match(payload.input.messages[1].content, /افتح QUBERA FILE/);
  assert.equal(payload.input.store, false);
  assert.equal(result.sources[0].url, "https://qubera.us.ci/tools/");
  assert.equal(result.nerve, "QUBIRA_NERVE");
  assert.equal(result.knowledge_mode, "runtime_knowledge_activation");
  assert.equal(result.evidence_state, "matched");
  assert.equal(result.reasoning.engine, "QUBIRA_NERVE_REASONER");
  assert.equal(payload.input.messages[1].content.includes("decision_plan"), true);
});

test("attempts generation even when retrieval has no evidence for a platform question", async () => {
  let called = false;
  const result = await answerQuberaWithAI({
    AI: { run: async () => { called = true; return { response: "لا توجد أدلة موثقة كافية، لكن يمكن فحص صفحة الخدمة ورسالة الخطأ." }; } },
    query: "كيف تعمل ميزة QUBERA غير الموجودة؟", records: []
  });
  assert.equal(called, true);
  assert.equal(result.status, "answered");
});

test("selects licensed Natural Instructions examples for passage-based tasks", async () => {
  let payload;
  const result = await answerQuberaWithAI({
    AI: { run: async (model, input) => { payload = input; return { response: "Here are two questions based on the passage." }; } },
    query: "Write two questions from this passage about pronouns and coreference.", records
  });
  assert.equal(result.status, "answered");
  const context = JSON.parse(payload.messages[1].content).task_skill_examples;
  assert.equal(context.status, "review_only_examples_not_model_training");
  assert.equal(context.selected_skills[0].skill_id, "task001_quoref_question_generation");
  assert.equal(context.selected_skills[0].license, "CC BY 4.0");
  assert.equal(context.selected_skills[0].positive_examples.length, 1);
  assert.equal(context.selected_skills[0].negative_examples.length, 1);
});

test("provides a useful fallback when model binding is unavailable", async () => {
  const result = await answerQuberaWithAI({ query: "كيف أستخدم QUBERA FILE؟", records });
  assert.equal(result.status, "model_unavailable");
  assert.match(result.answer, /للخطوة التالية|سياقاً إضافياً/);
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

test("answers greetings from the authored local pattern dataset without a model call", async () => {
  let called = false;
  const result = await answerQuberaWithAI({
    AI: { run: async () => { called = true; return { response: "unexpected" }; } },
    query: "هلا", records
  });
  assert.equal(result.status, "answered");
  assert.equal(result.intent, "greeting");
  assert.match(result.answer, /أهلاً/);
  assert.equal(called, false);
});

test("does not inject QUBERA records into unrelated general questions", async () => {
  let payload;
  const result = await answerQuberaWithAI({
    AI: { run: async (model, input) => { payload = input; return { response: "العاصمة هي طوكيو." }; } },
    query: "ما عاصمة اليابان؟", records
  });
  assert.equal(result.status, "answered");
  assert.match(payload.messages[0].content, /الأسئلة العامة/);
  assert.match(payload.messages[1].content, /general_no_platform_retrieval/);
  assert.doesNotMatch(payload.messages[1].content, /أدوات الملفات داخل الموقع/);
});


test("does not attach a LoRA unless its declared base model matches the routed model", async () => {
  let options;
  await answerQuberaWithAI({
    AI: { run: async (model, input) => { options = input; return { response: "A grounded answer." }; } },
    query: "ما عاصمة اليابان؟", records,
    model: QUBERA_AI_MODEL, loraId: "test-adapter", loraBaseModel: "@cf/mistral/mistral-7b-instruct-v0.2-lora"
  });
  assert.equal(Object.hasOwn(options, "lora"), false);
});

test("attaches an explicitly configured LoRA only to its matching base model", async () => {
  let options;
  const model = "@cf/mistral/mistral-7b-instruct-v0.2-lora";
  const result = await answerQuberaWithAI({
    AI: { run: async (actualModel, input) => { options = input; return { response: "A grounded answer." }; } },
    query: "ما عاصمة اليابان؟", records, model, loraId: "test-adapter", loraBaseModel: model
  });
  assert.equal(options.lora, "test-adapter");
  assert.equal(result.lora_enabled, true);
});
