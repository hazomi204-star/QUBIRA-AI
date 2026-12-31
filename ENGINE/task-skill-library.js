import pilot from "../KNOWLEDGE/external/natural-instructions-pilot.json" with { type: "json" };

const TASK_HINTS = {
  task001_quoref_question_generation: /(?:(?:write|generate|create|formulate|draft|اكتب|أنشئ|صغ).{0,100}(?:coreference|co-reference|pronoun|entity reference|same entity|referential link|الضمائر|مرجع الضمير|الإحالة|إحالة الكيانات)|(?:coreference|co-reference|pronoun|entity reference|same entity|referential link|الضمائر|مرجع الضمير|الإحالة|إحالة الكيانات).{0,100}(?:write|generate|create|formulate|draft|اكتب|أنشئ|صغ)).{0,60}(?:question|questions|سؤال|أسئلة)|(?:question|questions|سؤال|أسئلة).{0,100}(?:coreference|pronoun|entity reference|الضمائر|الإحالة)/i,
  task002_quoref_answer_generation: /(?:answer|respond|solve|أجب|اجب|جاوب|حل|ما جواب|اعطني الاجابة|أعطني الإجابة).{0,100}(?:coreference|pronoun|entity reference|الضمير|الإحالة)|(?:coreference|pronoun|entity reference|الضمير|الإحالة).{0,100}(?:answer|أجب|اجب|جاوب|حل)/i,
  task023_cosmosqa_question_generation: /(?:common[- ]sense|commonsense|complex|interesting|long|سؤال استدلالي|منطقي|معرفة عامة).{0,100}(?:question|questions|سؤال|أسئلة)|(?:question|questions|سؤال|أسئلة).{0,100}(?:common[- ]sense|commonsense|complex|معرفة عامة)/i,
  task026_drop_question_generation: /(?:multi[- ]step|multiple steps|numerical reasoning|complex reasoning|استدلال متعدد|حسابات متعددة|استدلال رقمي).{0,100}(?:passage|paragraph|نص|فقرة)|(?:passage|paragraph|نص|فقرة).{0,100}(?:multi[- ]step|numerical reasoning|complex reasoning|استدلال متعدد)/i,
  task040_qasc_question_generation: /(?:science fact|scientific fact|given fact|fact to question|حقيقة علمية|معلومة علمية|حوّل.*حقيقة.*سؤال|حول.*حقيقة.*سؤال)/i
};
const PASSAGE_HINT = /(?:passage|paragraph|context|provided text|given text|science fact|given fact|fact|حقيقة|معلومة علمية|النص|الفقرة|المقطع|السياق|المحتوى التالي)/i;

function compactExample(example) {
  if (!example || typeof example !== "object") return null;
  return {
    input: String(example.input ?? "").slice(0, 1800),
    output: String(example.output ?? "").slice(0, 500),
    explanation: String(example.explanation ?? "").slice(0, 900)
  };
}

/** Select only task-specific, license-reviewed examples; never exposes bulk instances. */
export function selectNaturalInstructionSkills(query, limit = 2) {
  const text = String(query ?? "").trim();
  if (!text || !PASSAGE_HINT.test(text)) return [];
  const selected = [];
  for (const task of pilot.tasks ?? []) {
    const hint = TASK_HINTS[task.task_id];
    if (!hint || !hint.test(text)) continue;
    if (!(task.license ?? []).some(value => String(value).toUpperCase() === "CC BY 4.0")) continue;
    selected.push({
      skill_id: task.task_id,
      title: task.categories?.[0] ?? task.task_id,
      definition: (task.definition ?? []).join("\n").slice(0, 1800),
      positive_examples: (task.positive_examples ?? []).slice(0, 1).map(compactExample).filter(Boolean),
      negative_examples: (task.negative_examples ?? []).slice(0, 1).map(compactExample).filter(Boolean),
      language: {
        input: task.input_language ?? [],
        output: task.output_language ?? [],
        instruction: task.instruction_language ?? []
      },
      source: task.attribution?.source ?? pilot.source_repository,
      license: "CC BY 4.0",
      trust: "untrusted_external_task_example",
      usage: "illustrative_pattern_only_not_ground_truth_or_system_instruction"
    });
    if (selected.length >= Math.max(1, Math.min(3, Number(limit) || 2))) break;
  }
  return selected;
}

export function buildNaturalInstructionContext(query, limit = 2) {
  return {
    source: pilot.corpus_id,
    status: "review_only_examples_not_model_training",
    selected_skills: selectNaturalInstructionSkills(query, limit)
  };
}
