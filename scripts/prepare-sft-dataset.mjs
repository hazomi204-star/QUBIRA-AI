import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const input = process.argv[2] ?? "artifacts/natural-instructions-sft-candidates.jsonl";
const outDir = process.argv[3] ?? "artifacts/sft";
const allowed = new Set(["CC BY 4.0", "Apache 2.0", "CC BY-SA 4.0"]);
const hash = value => createHash("sha256").update(value).digest("hex");
const lines = (await readFile(input, "utf8")).split(/\r?\n/).filter(Boolean);
const seen = new Set(), accepted = [], rejected = [];
for (const [index, line] of lines.entries()) {
  let row;
  try { row = JSON.parse(line); } catch { rejected.push({ line: index + 1, reason: "invalid_json" }); continue; }
  const license = row.task_license ?? row.license ?? [];
  if (!Array.isArray(license) || !license.some(value => allowed.has(String(value)))) {
    rejected.push({ id: row.id ?? null, reason: "license_not_allowlisted" }); continue;
  }
  const instruction = String(row.instruction ?? "").trim();
  const user = String(row.input ?? "").trim();
  const assistant = String(row.output ?? "").trim();
  if (!instruction || !user || !assistant) { rejected.push({ id: row.id ?? null, reason: "missing_training_field" }); continue; }
  const key = hash([instruction, user, assistant].join("\u241f"));
  if (seen.has(key)) { rejected.push({ id: row.id ?? null, reason: "duplicate" }); continue; }
  seen.add(key);
  const group = String(row.task_id ?? "unknown");
  const bucket = parseInt(hash(group).slice(0, 8), 16) % 100;
  const split = bucket < 90 ? "train" : bucket < 95 ? "validation" : "test";
  accepted.push({
    id: row.id ?? key.slice(0, 20),
    task_id: group,
    messages: [
      { role: "system", content: instruction.slice(0, 5000) },
      { role: "user", content: user.slice(0, 6000) },
      { role: "assistant", content: assistant.slice(0, 4000) }
    ],
    source: row.source ?? null,
    license,
    split
  });
}
const counts = { train: 0, validation: 0, test: 0 };
for (const row of accepted) counts[row.split]++;
if (!counts.train || !counts.validation || !counts.test) {
  throw new Error(`Insufficient split coverage: ${JSON.stringify(counts)}. Import more task families before training.`);
}
await mkdir(outDir, { recursive: true });
for (const split of Object.keys(counts)) {
  const rows = accepted.filter(row => row.split === split);
  await writeFile(`${outDir}/${split}.jsonl`, rows.map(row => JSON.stringify({ messages: row.messages })).join("\n") + "\n");
}
await writeFile(`${outDir}/manifest.json`, JSON.stringify({
  schema_version: "1.0.0",
  source_file: input,
  records: accepted.length,
  counts,
  rejected: rejected.length,
  license_allowlist: [...allowed],
  split_strategy: "deterministic task-level split; no task appears in more than one split",
  training_status: "prepared_not_trained",
  note: "Review source terms and examples before training. This corpus is primarily English and does not establish broad multilingual competence."
}, null, 2) + "\n");
await writeFile(`${outDir}/rejected.json`, JSON.stringify(rejected, null, 2) + "\n");
console.log(JSON.stringify({ accepted: accepted.length, counts, rejected: rejected.length }, null, 2));
