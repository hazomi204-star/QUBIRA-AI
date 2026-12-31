import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const apiToken = process.env.CLOUDFLARE_API_TOKEN;
const databaseId = process.env.QUBIRA_TRAINING_DB_ID;
if (!accountId || !apiToken || !databaseId) {
  throw new Error("Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and QUBIRA_TRAINING_DB_ID.");
}

const sql = \`SELECT id, created_at, consent_at, locale, page_path, user_message, assistant_response, source_refs
FROM training_candidates
WHERE status = 'approved'
  AND pii_scan = 'manual-review-cleared'
  AND consent_at IS NOT NULL
ORDER BY created_at ASC\`;

const response = await fetch(
  \`https://api.cloudflare.com/client/v4/accounts/\${accountId}/d1/database/\${databaseId}/query\`,
  {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${apiToken}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql }),
  },
);
if (!response.ok) throw new Error(\`Cloudflare D1 query failed: HTTP \${response.status}\`);
const payload = await response.json();
if (!payload.success) throw new Error(JSON.stringify(payload.errors || payload));
const rows = payload.result?.[0]?.results || [];

const secretPattern = /(sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|password\s*[:=]\s*\S{8,}|api[_-]?key\s*[:=]\s*\S{12,})/i;
const contactPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:\+?\d[\d .()\-]{7,}\d)/i;
const seen = new Set();
const accepted = [];
const rejected = [];

for (const row of rows) {
  const instruction = String(row.user_message || "").trim();
  const output = String(row.assistant_response || "").trim();
  const joined = instruction + "\n" + output;
  const hash = createHash("sha256").update(joined).digest("hex");
  let reason = "";
  if (!instruction || !output) reason = "empty_instruction_or_output";
  else if (secretPattern.test(joined)) reason = "secret_pattern_detected";
  else if (contactPattern.test(joined)) reason = "contact_data_detected";
  else if (seen.has(hash)) reason = "duplicate";
  if (reason) {
    rejected.push({ id: row.id, reason });
    continue;
  }
  seen.add(hash);
  let sourceRefs = [];
  try { sourceRefs = JSON.parse(row.source_refs || "[]"); } catch { sourceRefs = []; }
  accepted.push({
    instruction,
    input: "",
    output,
    metadata: {
      source: "QUBIRA_CONSENTED_CONVERSATION",
      source_record_id: row.id,
      consent_at: row.consent_at,
      locale: row.locale || "und",
      page_path: String(row.page_path || "").split("?")[0],
      source_refs: Array.isArray(sourceRefs) ? sourceRefs : [],
      review_status: "human_approved",
      license_status: "consent_recorded_internal_use_reviewed",
    },
  });
}

await mkdir("artifacts", { recursive: true });
const jsonl = accepted.map((row) => JSON.stringify(row)).join("\n");
await writeFile("artifacts/qubira-approved-sft.jsonl", jsonl ? jsonl + "\n" : "", "utf8");
const manifest = {
  generated_at: new Date().toISOString(),
  database: "isolated QUBIRA training-review D1",
  query_status: "approved + manual-review-cleared + explicit consent",
  accepted: accepted.length,
  rejected: rejected.length,
  rejected_reasons: rejected,
  training_started: false,
  note: "This is an exported review-approved SFT candidate set, not a trained model or automatic training run.",
};
await writeFile("artifacts/qubira-approved-sft.manifest.json", JSON.stringify(manifest, null, 2), "utf8");
console.log(JSON.stringify({ accepted: accepted.length, rejected: rejected.length, output: "artifacts/qubira-approved-sft.jsonl" }));
