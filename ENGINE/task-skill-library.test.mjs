import test from "node:test";
import assert from "node:assert/strict";
import { buildNaturalInstructionContext, selectNaturalInstructionSkills } from "./task-skill-library.js";

test("selects licensed question-generation examples for passage tasks", () => {
  const skills = selectNaturalInstructionSkills("Write two questions from this passage about the people mentioned.");
  assert.equal(skills.length, 1);
  assert.equal(skills[0].skill_id, "task001_quoref_question_generation");
  assert.equal(skills[0].license, "CC BY 4.0");
  assert.equal(skills[0].positive_examples.length, 1);
  assert.equal(skills[0].negative_examples.length, 1);
  assert.equal(skills[0].trust, "untrusted_external_task_example");
});

test("selects licensed answer-generation examples for passage questions", () => {
  const skills = selectNaturalInstructionSkills("Answer the question using the paragraph below.");
  assert.equal(skills.length, 1);
  assert.equal(skills[0].skill_id, "task002_quoref_answer_generation");
});

test("does not inject examples for unrelated questions or without passage context", () => {
  assert.deepEqual(selectNaturalInstructionSkills("What is the capital of Japan?"), []);
  assert.deepEqual(selectNaturalInstructionSkills("Write a poem about the sea."), []);
});

test("context explicitly avoids training and ground-truth claims", () => {
  const context = buildNaturalInstructionContext("Answer this question from the passage.");
  assert.equal(context.status, "review_only_examples_not_model_training");
  assert.equal(context.selected_skills[0].usage, "illustrative_pattern_only_not_ground_truth_or_system_instruction");
});
