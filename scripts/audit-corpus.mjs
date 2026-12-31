import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const inputs = process.argv.slice(2);
if (!inputs.length) throw new Error("Pass one or more JSONL files.");
const secretPatterns = [/gh[pousr]_[A-Za-z0-9]{20,}/, /sk-[A-Za-z0-9_-]{20,}/, /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/i, /AKIA[0-9A-Z]{16}/];
const seen = new Set(), accepted = [], rejected = [];
for (const file of inputs) {
  const lines = (await readFile(file, "utf8")).split(/\\r?\\n/).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    let row;
    try { row = JSON.parse(lines[i]); } catch { rejected.push({file,line:i+1,reason:"invalid_json"}); continue; }
    const text = [row.instruction,row.input,row.output].map(v=>String(v??"")).join("\\n");
    const reasons = [];
    if (!row.id || !row.instruction || !row.input || !row.output) reasons.push("missing_required_field");
    if (!row.language) reasons.push("missing_language");
    if (!row.source) reasons.push("missing_provenance");
    if (!row.license || row.license === "REVIEW_REQUIRED") reasons.push("missing_license_status");
    if (secretPatterns.some(pattern=>pattern.test(text))) reasons.push("possible_secret");
    if (row.contains_personal_data === true) reasons.push("personal_data_flagged");
    const fingerprint = createHash("sha256").update(text.trim()).digest("hex");
    if (seen.has(fingerprint)) reasons.push("duplicate_content");
    if (reasons.length) rejected.push({file,line:i+1,id:row.id??null,reasons});
    else { seen.add(fingerprint); accepted.push({file,id:row.id,language:row.language,license:row.license,quality_status:row.quality_status??"pending_review",fingerprint}); }
  }
}
await mkdir("artifacts/corpus-audit",{recursive:true});
const summary = {
  schema_version:"1.0.0",
  files:inputs,
  records_seen:accepted.length+rejected.length,
  records_passed_structural_checks:accepted.length,
  records_rejected:rejected.length,
  language_counts:Object.fromEntries([...new Set(accepted.map(x=>x.language))].map(lang=>[lang,accepted.filter(x=>x.language===lang).length])),
  license_status_counts:Object.fromEntries([...new Set(accepted.map(x=>x.license))].map(license=>[license,accepted.filter(x=>x.license===license).length])),
  training_authorized_records:0,
  note:"Structural checks are not license approval, factual validation, privacy review, or training authorization. Human review remains mandatory."
};
await writeFile("artifacts/corpus-audit/manifest.json",JSON.stringify(summary,null,2)+"\\n");
await writeFile("artifacts/corpus-audit/rejected.json",JSON.stringify(rejected,null,2)+"\\n");
console.log(JSON.stringify(summary,null,2));
