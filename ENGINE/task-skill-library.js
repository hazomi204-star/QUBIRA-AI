import pilot from "../KNOWLEDGE/external/natural-instructions-pilot.json" with { type: "json" };

const TASK_HINTS = {
  task001_quoref_question_generation: /(?:(?:write|generate|create|formulate|draft|اكتب|أنشئ|صغ).{0,140}(?:question|questions|سؤال|أسئلة).{0,100}(?:coreference|co-reference|pronoun|entity reference|same entity|referential link|الضمائر|مرجع الضمير|الإحالة|إحالة الكيانات)|(?:write|generate|create|formulate|draft|اكتب|أنشئ|صغ).{0,100}(?:coreference|co-reference|pronoun|entity reference|same entity|referential link|الضمائر|مرجع الضمير|الإحالة|إحالة الكيانات).{0,100}(?:question|questions|سؤال|أسئلة))/i,
  task002_quoref_answer_generation: /(?:\banswer\b|\brespond\b|\bsolve\b|أجب|اجب|جاوب|حل|ما جواب|اعطني الاجابة|أعطني الإجابة).{0,100}(?:coreference|pronoun|entity reference|الضمير|الإحالة)|(?:coreference|pronoun|entity reference|الضمير|الإحالة).{0,100}(?:\banswer\b|أجب|اجب|جاوب|حل)/i,
  task023_cosmosqa_question_generation: /(?:(?:generate|write|create|craft|formulate|اكتب|أنشئ|صغ).{0,100}(?:commonsense|common[- ]sense|معرفة عامة).{0,60}(?:question|questions|سؤال|أسئلة)|(?:commonsense|common[- ]sense|معرفة عامة).{0,100}(?:generate|write|create|craft|اكتب|أنشئ|صغ).{0,60}(?:question|questions|سؤال|أسئلة))/i,
  task026_drop_question_generation: /(?:(?:generate|write|create|craft).{0,100}(?:question|questions).{0,100}(?:multi[- ]step|numerical reasoning|complex reasoning|استدلال متعدد)|(?:generate|write|create|craft).{0,100}(?:multi[- ]step|numerical reasoning|complex reasoning|استدلال متعدد).{0,100}(?:question|questions)|(?:multi[- ]step|numerical reasoning|complex reasoning|استدلال متعدد).{0,100}(?:generate|write|create).{0,100}(?:question|questions))/i,
  task040_qasc_question_generation: /(?:science fact|scientific fact|given fact|fact to question|حقيقة علمية|معلومة علمية|حوّل.*حقيقة.*سؤال|حول.*حقيقة.*سؤال)/i,
  task024_cosmosqa_answer_generation: /(?:answer|respond|solve|أجب|اجب|جاوب|حل).{0,100}(?:commonsense|common sense|everyday reasoning|معرفة عامة|منطق الحياة اليومية)|(?:commonsense|common sense|everyday reasoning|معرفة عامة).{0,100}(?:answer|أجب|اجب|جاوب)/i,
  task027_drop_answer_type_generation: /(?:answer type|type of answer|numeric answer|date answer|span type|نوع الإجابة|نوع الجواب|تصنيف الإجابة)/i,
  task028_drop_answer_generation: /(?:answer|solve|أجب|اجب|حل).{0,100}(?:multi[- ]step|complex reasoning|passage|paragraph|استدلال متعدد|نص|فقرة)|(?:multi[- ]step|complex reasoning|استدلال متعدد).{0,100}(?:answer|solve|أجب|حل)/i,
  task033_winogrande_answer_generation: /(?:fill in the blank|choose the referent|pronoun reference|coreference resolution|املأ الفراغ|مرجع الضمير|حل الإحالة)/i,
  task034_winogrande_question_modification_object: /(?:rewrite|modify|rephrase).{0,80}(?:fill[- ]in[- ]the[- ]blank|object question)|(?:عدّل|أعد صياغة|أعد كتابة).{0,80}(?:سؤال|فراغ)/i,
  task036_qasc_topic_word_to_generate_related_fact: /(?:topic word|keyword).{0,80}(?:fact|sentence)|(?:extract|identify).{0,80}(?:topic word|keyword)|(?:كلمة مفتاحية|موضوع).{0,80}(?:حقيقة|معلومة)/i,
  task037_qasc_generate_related_fact: /(?:generate|write|construct).{0,80}(?:related fact|supporting fact)|(?:أنشئ|اكتب|كوّن).{0,80}(?:حقيقة مرتبطة|معلومة داعمة)/i,
  task062_bigbench_repeat_copy_logic: /(?:repeat|copy).{0,60}(?:before|after|twice|sequence)|(?:كرر|انسخ).{0,60}(?:قبل|بعد|مرتين|تسلسل)/i,
  task074_squad_question_generation: /(?:squad|reading comprehension).{0,80}(?:generate|write|create).{0,60}(?:question|questions)|(?:generate|write|create).{0,60}(?:squad|reading comprehension).{0,80}(?:question|questions)/i,
  task075_squad_answer_generation: /(?:squad|reading comprehension).{0,80}(?:answer|respond)|(?:answer|respond).{0,80}(?:squad|reading comprehension)/i,
  task076_splash_correcting_sql_mistake: /(?:fix|correct|debug).{0,80}(?:sql|query).{0,80}(?:error|mistake|feedback)|(?:صحح|أصلح|اصلح).{0,80}(?:sql|استعلام)/i,
  task077_splash_explanation_to_sql: /(?:description|explanation).{0,80}(?:sql statement|sql query)|(?:convert|translate).{0,80}(?:description|explanation).{0,80}sql|(?:حوّل|حول|ترجم).{0,80}(?:وصف|شرح).{0,80}sql/i,
  task107_splash_question_to_sql: /(?:natural language|plain english|question).{0,80}(?:sql query|sql statement)|(?:sql query|sql statement).{0,80}(?:question|natural language)|(?:حوّل|حول).{0,80}(?:سؤال|لغة طبيعية).{0,80}sql/i
};
const PASSAGE_HINT = /(?:passage|paragraph|context|provided text|given text|science fact|given fact|fact|commonsense|common sense|answer type|fill in the blank|fill-in-the-blank|referent|blank|topic word|keyword|related fact|repeat|copy|squad|reading comprehension|sql|استعلام|حقيقة|معلومة علمية|النص|الفقرة|المقطع|السياق|المحتوى التالي|معرفة عامة|املأ الفراغ|كلمة مفتاحية|كرر|انسخ)/i;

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
    if (!(task.license ?? []).some(value => ["CC BY 4.0", "APACHE 2.0", "CC BY-SA 4.0"].includes(String(value).toUpperCase()))) continue;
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
      license: (task.license ?? []).join("; "),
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
