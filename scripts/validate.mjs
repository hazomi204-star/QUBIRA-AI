import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const errors = [];
const registry = readJson("SOURCES/registry.json");
const index = readJson("MANIFEST/index.json");
const schema = readJson("MANIFEST/knowledge-record.schema.json");

if (registry.schema_version !== "1.0.0") errors.push("Unsupported source registry schema_version");
if (index.schema_version !== "1.0.0") errors.push("Unsupported manifest schema_version");
if (schema.$schema !== "https://json-schema.org/draft/2020-12/schema") errors.push("Unexpected JSON Schema dialect");

const sourceIds = new Set();
for (const source of registry.sources ?? []) {
  if (!source.source_id || sourceIds.has(source.source_id)) errors.push(`Missing or duplicate source_id: ${source.source_id}`);
  sourceIds.add(source.source_id);
  if (!source.url || !/^https:\/\//.test(source.url)) errors.push(`Invalid source URL: ${source.source_id}`);
  if (!source.observed_at || Number.isNaN(Date.parse(source.observed_at))) errors.push(`Invalid observed_at: ${source.source_id}`);
}

const seenRecordIds = new Set();
for (const item of index.records ?? []) {
  if (!item.record_id || seenRecordIds.has(item.record_id)) errors.push(`Missing or duplicate record_id: ${item.record_id}`);
  seenRecordIds.add(item.record_id);
  for (const sourceId of item.source_ids ?? []) if (!sourceIds.has(sourceId)) errors.push(`Unknown source reference ${sourceId} in ${item.record_id}`);
  try {
    const record = readJson(item.path);
    for (const field of ["schema_version","record_id","record_type","title","status","summary","owner_scope","confidence","observed_at","source_ids","tags"]) {
      if (!(field in record)) errors.push(`Missing ${field} in ${item.path}`);
    }
    if (record.schema_version !== "1.0.0") errors.push(`Unsupported record schema in ${item.path}`);
    if (record.record_id !== item.record_id) errors.push(`Index/record ID mismatch in ${item.path}`);
    if (!["verified","observed","proposed","inferred","unknown"].includes(record.status)) errors.push(`Invalid status in ${item.path}`);
    if (typeof record.confidence !== "number" || record.confidence < 0 || record.confidence > 1) errors.push(`Invalid confidence in ${item.path}`);
    if (Number.isNaN(Date.parse(record.observed_at))) errors.push(`Invalid observed_at in ${item.path}`);
    for (const sourceId of record.source_ids ?? []) if (!sourceIds.has(sourceId)) errors.push(`Unknown source reference ${sourceId} in ${item.path}`);
  } catch (error) { errors.push(`Could not parse/read ${item.path}: ${error.message}`); }
}
function walkJson(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walkJson(path);
    else if (path.endsWith(".json")) {
      try { readJson(path); } catch (error) { errors.push(`Invalid JSON in ${path}: ${error.message}`); }
    }
  }
}
for (const dir of ["BRAIN","MANIFEST","SOURCES","KNOWLEDGE"]) walkJson(dir);
if (errors.length) {
  console.error("QUBIRA-AI validation FAILED");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`QUBIRA-AI validation passed: ${index.records.length} indexed record(s), ${registry.sources.length} source(s).`);
