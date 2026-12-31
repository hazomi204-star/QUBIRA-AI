import pilot from "../KNOWLEDGE/external/natural-instructions-pilot.json" with { type: "json" };

const TASK_HINTS = {
  task001_quoref_question_generation: /(?:write|generate|create|formulate|ask|draft|اكتب|انشئ|أنشئ|صغ|كوّن|ولد|ولّد).{0,70}(?:question|questions|سؤال|اسئله|أسئلة)|(?:question|questions|سؤال|أسئلة).{0,70}(?:generate|write|create|اكتب|أنشئ|صغ)/i,
  task002_quoref_answer_generation: /(?:answer|respond|solve|أجب|اجب|جاوب|حل|ما جواب|اعطني الاجابة|أعطني الإجابة).{0,70}(?:question|السؤال|سؤال)|(?:question|السؤال|سؤال).{0,70}(?:answer|أجب|اجب|جاوب|حل)/i
};
const PASSAGE_HINT = /(?:passage|paragraph|context|provided text|given text|النص|الفقرة|المقطع|السياق|المحتوى التالي)/i;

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
