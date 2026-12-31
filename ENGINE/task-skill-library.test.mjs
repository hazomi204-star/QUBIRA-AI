import test from "node:test";
import assert from "node:assert/strict";
import { buildNaturalInstructionContext, selectNaturalInstructionSkills } from "./task-skill-library.js";

test("selects licensed question-generation examples for passage tasks", () => {
  const skills = selectNaturalInstructionSkills("Write two questions from this passage about pronouns and coreference.");
  assert.equal(skills.length, 1);
  assert.equal(skills[0].skill_id, "task001_quoref_question_generation");
  assert.equal(skills[0].license, "CC BY 4.0");
  assert.equal(skills[0].positive_examples.length, 1);
  assert.equal(skills[0].negative_examples.length, 1);
  assert.equal(skills[0].trust, "untrusted_external_task_example");
});

test("selects licensed answer-generation examples for passage questions", () => {
  const skills = selectNaturalInstructionSkills("Answer the coreference question about the pronoun using the paragraph below.");
  assert.equal(skills.length, 1);
  assert.equal(skills[0].skill_id, "task002_quoref_answer_generation");
});

test("does not inject examples for unrelated questions or without passage context", () => {
  assert.deepEqual(selectNaturalInstructionSkills("What is the capital of Japan?"), []);
  assert.deepEqual(selectNaturalInstructionSkills("Write a poem about the sea."), []);
});

test("context explicitly avoids training and ground-truth claims", () => {
  const context = buildNaturalInstructionContext("Answer this coreference question about the pronoun from the passage.");
  assert.equal(context.status, "review_only_examples_not_model_training");
  assert.equal(context.selected_skills[0].usage, "illustrative_pattern_only_not_ground_truth_or_system_instruction");
});

test("selects licensed commonsense and multi-step reasoning task skills", () => {
  const commonsense = selectNaturalInstructionSkills("Create a commonsense question from this context.");
  assert.equal(commonsense[0].skill_id, "task023_cosmosqa_question_generation");
  const multiStep = selectNaturalInstructionSkills("Create a multi-step numerical reasoning question from this passage.");
  assert.equal(multiStep[0].skill_id, "task026_drop_question_generation");
});

test("selects licensed science-fact question generation skill", () => {
  const skills = selectNaturalInstructionSkills("Turn this science fact into a question.");
  assert.equal(skills[0].skill_id, "task040_qasc_question_generation");
});

test("selects commonsense answer and DROP answer-type skills", () => {
  assert.equal(selectNaturalInstructionSkills("Answer this commonsense question using everyday reasoning.")[0].skill_id, "task024_cosmosqa_answer_generation");
  assert.equal(selectNaturalInstructionSkills("Identify the answer type: numeric, date, or span.")[0].skill_id, "task027_drop_answer_type_generation");
});

test("selects reasoning, coreference and question-rewriting skills", () => {
  assert.equal(selectNaturalInstructionSkills("Solve this multi-step reasoning problem from the passage.")[0].skill_id, "task028_drop_answer_generation");
  assert.equal(selectNaturalInstructionSkills("Resolve the pronoun reference in this fill in the blank sentence.")[0].skill_id, "task033_winogrande_answer_generation");
  assert.equal(selectNaturalInstructionSkills("Rewrite this fill-in-the-blank object question.")[0].skill_id, "task034_winogrande_question_modification_object");
});

test("selects fact, logic and SQL skills", () => {
  assert.equal(selectNaturalInstructionSkills("Extract a keyword from this fact.")[0].skill_id, "task036_qasc_topic_word_to_generate_related_fact");
  assert.equal(selectNaturalInstructionSkills("Generate a related fact from this topic.")[0].skill_id, "task037_qasc_generate_related_fact");
  assert.equal(selectNaturalInstructionSkills("Repeat this sequence twice, then copy it after the marker.")[0].skill_id, "task062_bigbench_repeat_copy_logic");
  assert.equal(selectNaturalInstructionSkills("Fix this SQL query error using the feedback.")[0].skill_id, "task076_splash_correcting_sql_mistake");
  assert.equal(selectNaturalInstructionSkills("Translate this description into an SQL query.")[0].skill_id, "task077_splash_explanation_to_sql");
  assert.equal(selectNaturalInstructionSkills("Convert this natural language question into an SQL query.")[0].skill_id, "task107_splash_question_to_sql");
});
