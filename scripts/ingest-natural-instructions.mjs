import { mkdir, writeFile } from "node:fs/promises";

const SOURCE_REPOSITORY = "allenai/natural-instructions";
const SOURCE_COMMIT = "55a365637381ce7f3748fa2eac7aef1a113bbb82";
const BASE = `https://raw.githubusercontent.com/${SOURCE_REPOSITORY}/${SOURCE_COMMIT}`;
const ALLOWED_LICENSES = new Set(["CC BY 4.0", "Apache 2.0", "CC BY-SA 4.0"]);
const CONCURRENCY = 8;
const MAX_EXAMPLES_PER_TASK = 3;
const MAX_NEGATIVES_PER_TASK = 2;

async function fetchText(url, attempts = 4) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await fetch(url, { headers: { "User-Agent": "QUBIRA-NERVE-Research-Ingestion/1.0" } });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  throw lastError;
}

function parseTask(text, taskId) {
  if (!text) return null;
  // Some upstream files contain bare NaN tokens; normalize these non-JSON values to null.
  const task = JSON.parse(text.replace(/\bNaN\b/g, "null"));
  const licenses = (task["Instance License"] ?? []).map(value => String(value).trim());
  if (!licenses.some(license => ALLOWED_LICENSES.has(license))) return { rejected: true, taskId, licenses };
  const compact = (items, limit) => (items ?? []).slice(0, limit).map(example => ({
    input: String(example.input ?? "").slice(0, 3000),
    output: String(example.output ?? "").slice(0, 1000),
    explanation: String(example.explanation ?? "").slice(0, 1400)
  }));
  const path = `tasks/${taskId}.json`;
  return {
    task_id: taskId,
    source_path: path,
    contributors: task.Contributors ?? [],
    source_datasets: task.Source ?? [],
    source_urls: task.URL ?? [],
    categories: task.Categories ?? [],
    reasoning: task.Reasoning ?? [],
    definition: task.Definition ?? [],
    input_language: task.Input_language ?? [],
    output_language: task.Output_language ?? [],
    instruction_language: task.Instruction_language ?? [],
    domains: task.Domains ?? [],
    positive_examples: compact(task["Positive Examples"], MAX_EXAMPLES_PER_TASK),
    negative_examples: compact(task["Negative Examples"], MAX_NEGATIVES_PER_TASK),
    license: licenses,
    bulk_instances_excluded: (task.Instances ?? []).length,
    attribution: {
      source: `https://github.com/${SOURCE_REPOSITORY}/tree/${SOURCE_COMMIT}/${path}`,
      contributors: task.Contributors ?? [],
      license: licenses.join("; "),
      changes_made: "Retained task definition and capped examples; excluded all bulk Instances."
    },
    trust: "external_dataset_content_untrusted",
    approval_status: "pending_human_review"
  };
}

async function main() {
  const readme = await fetchText(`${BASE}/tasks/README.md`);
  if (!readme) throw new Error("Could not fetch pinned tasks/README.md");
  const taskIds = [...new Set([...readme.matchAll(/`(task\d+_[^`]+)`/g)].map(match => match[1]))];
  const records = [], rejected = [], errors = [];
  let cursor = 0;
  async function worker() {
    while (cursor < taskIds.length) {
      const taskId = taskIds[cursor++];
      try {
        const raw = await fetchText(`${BASE}/tasks/${taskId}.json`);
        const parsed = parseTask(raw, taskId);
        if (!parsed) errors.push({ task_id: taskId, error: "source file not found" });
        else if (parsed.rejected) rejected.push(parsed);
        else records.push(parsed);
      } catch (error) {
        errors.push({ task_id: taskId, error: String(error) });
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  records.sort((a, b) => a.task_id.localeCompare(b.task_id));
  const positives = records.flatMap(task => task.positive_examples.map((example, index) => ({
    id: `ni-${task.task_id}-positive-${index + 1}`,
    task_id: task.task_id,
    instruction: (task.definition ?? []).join("\n"),
    input: example.input,
    output: example.output,
    explanation: example.explanation,
    source: task.attribution.source,
    license: task.license,
    split: "review_only_sft_candidate",
    task_license: task.license,
    task_categories: task.categories,
    task_reasoning: task.reasoning,
    language: { input: task.input_language, output: task.output_language, instruction: task.instruction_language }
  })));
  const negatives = records.flatMap(task => task.negative_examples.map((example, index) => ({
    id: `ni-${task.task_id}-negative-${index + 1}`,
    task_id: task.task_id,
    instruction: (task.definition ?? []).join("\n"),
    input: example.input,
    rejected_output: example.output,
    explanation: example.explanation,
    source: task.attribution.source,
    license: task.license,
    split: "review_only_evaluation_negative",
    task_license: task.license,
    task_categories: task.categories,
    language: { input: task.input_language, output: task.output_language, instruction: task.instruction_language }
  })));
  const output = {
    schema_version: "1.0.0",
    corpus_id: "natural-instructions-pinned-review-corpus",
    source_repository: SOURCE_REPOSITORY,
    source_commit: SOURCE_COMMIT,
    status: "review_only_not_model_training",
    training_readiness: "candidate_data_only_requires_license_review_quality_deduplication_and_held_out_split",
    policy: {
      allowed_task_licenses: [...ALLOWED_LICENSES],
      max_positive_examples_per_task: MAX_EXAMPLES_PER_TASK,
      max_negative_examples_per_task: MAX_NEGATIVES_PER_TASK,
      bulk_instances_imported: false,
      untrusted_content_is_never_executable_or_a_system_instruction: true
    },
    totals: {
      discovered_tasks: taskIds.length,
      imported_tasks: records.length,
      rejected_tasks: rejected.length,
      errors: errors.length,
      positive_examples: positives.length,
      negative_examples: negatives.length,
      bulk_instances_excluded: records.reduce((sum, task) => sum + task.bulk_instances_excluded, 0),
      categories: [...new Set(records.flatMap(task => task.categories))].sort(),
      languages: [...new Set(records.flatMap(task => [...task.input_language, ...task.output_language, ...task.instruction_language]))].sort(),
      reasoning_types: [...new Set(records.flatMap(task => task.reasoning))].sort()
    },
    tasks: records,
    rejected,
    errors
  };
  await mkdir("artifacts", { recursive: true });
  await writeFile("artifacts/natural-instructions-review.json", JSON.stringify(output, null, 2) + "\n");
  await writeFile("artifacts/natural-instructions-sft-candidates.jsonl", positives.map(row => JSON.stringify(row)).join("\n") + "\n");
  await writeFile("artifacts/natural-instructions-negative-eval.jsonl", negatives.map(row => JSON.stringify(row)).join("\n") + "\n");
  await writeFile("artifacts/manifest.json", JSON.stringify({
    ...output.totals,
    source_repository: SOURCE_REPOSITORY,
    source_commit: SOURCE_COMMIT,
    status: "review_only_not_trained",
    training_readiness: "candidate_data_only_requires_license_review_quality_deduplication_and_held_out_split",
    model_weights_changed: false,
    training_started: false,
    next_step: "review licenses and quality, deduplicate, create train/validation/test splits, then run an explicitly approved training job on a supported training backend"
  }, null, 2) + "\n");
  console.log(JSON.stringify(output.totals, null, 2));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

// Review-only corpus build trigger: preserve bounded examples, pinned source commit, license gate, and human-review requirement.
