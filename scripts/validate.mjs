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
const workerConfig = readFileSync("wrangler.toml", "utf8");
for (const required of ['main = "WORKER/index.js"','[ai]','binding = "AI"','name = "RATE_LIMITER"','limit = 20','period = 60']) if (!workerConfig.includes(required)) errors.push(`Worker config missing required setting: ${required}`);
if (!/namespace_id = "\\d+"/.test(workerConfig)) errors.push("Worker rate limiter namespace_id must be numeric");
const libraryRegistry = readJson("LIBRARIES/registry.json");
if (libraryRegistry.schema_version !== "1.0.0") errors.push("Unsupported library registry schema_version");
const libraryIds = new Set();
for (const library of libraryRegistry.libraries ?? []) {
  if (!library.id || libraryIds.has(library.id)) errors.push(`Missing or duplicate library id: ${library.id}`);
  libraryIds.add(library.id);
  if (!String(library.repository ?? "").startsWith("https://")) errors.push(`Invalid repository URL: ${library.id}`);
  if (library.status === "integrated_and_tested" && !library.integration_commit) errors.push(`Integrated library missing integration_commit: ${library.id}`);
  if (library.status !== "integrated_and_tested" && library.integration_commit) errors.push(`Non-integrated library has integration_commit: ${library.id}`);
}
const agentTeam = readJson("BRAIN/agent-team.json");
if (agentTeam.agents?.length !== 100) errors.push("Agent team must define exactly 100 specialist agents");
const agentIds = new Set();
for (const agent of agentTeam.agents ?? []) {
  if (!agent.id || agentIds.has(agent.id)) errors.push(`Missing or duplicate agent id: ${agent.id}`);
  agentIds.add(agent.id);
  if (!agent.department || !Array.isArray(agent.tasks) || !agent.tasks.length) errors.push(`Incomplete agent definition: ${agent.id}`);
  if (agent.autonomous_execution !== false) errors.push(`Agent execution must remain disabled until a runner is deployed: ${agent.id}`);
}
if (agentTeam.departments?.length !== 10) errors.push("Agent team must define exactly 10 departments");
const departmentIds = new Set((agentTeam.departments ?? []).map(item => item.id));
if (departmentIds.size !== 10) errors.push("Agent team department IDs must be unique");
for (const department of agentTeam.departments ?? []) {
  const members = (agentTeam.agents ?? []).filter(agent => agent.department === department.id);
  if (members.length !== 10) errors.push(`Department ${department.id} must define exactly 10 agents`);
  for (const agentId of department.agent_ids ?? []) if (!agentIds.has(agentId)) errors.push(`Unknown agent ${agentId} in department ${department.id}`);
}
const agentWorkflow = readJson("BRAIN/agent-workflow.json");
if (agentWorkflow.agent_count !== 100 || agentWorkflow.agent_team !== "BRAIN/agent-team.json") errors.push("Agent workflow is not connected to the 100-agent team");
if (!agentWorkflow.steps?.some(step => step.module === "ENGINE/agent-orchestrator.js")) errors.push("Agent workflow does not reference the specialist orchestrator");
if (!agentWorkflow.steps?.some(step => step.runner === "ENGINE/agent-runner.js")) errors.push("Agent workflow does not reference the bounded task runner");
if (!agentWorkflow.steps?.some(step => step.module === "ENGINE/reasoning-engine.js")) errors.push("Agent workflow does not reference the NERVE reasoning engine");
if (!agentWorkflow.steps?.some(step => step.module === "ENGINE/associative-memory.js")) errors.push("Agent workflow does not reference associative memory");
if (!agentWorkflow.steps?.some(step => step.module === "ENGINE/model-router.js")) errors.push("Agent workflow does not reference the model router");
const benchmark = readJson("EVALUATION/qubira-grounded-benchmark.json");
if (benchmark.cases?.length !== 24) errors.push("Grounded evaluation benchmark must contain exactly 24 cases");
const benchmarkIds = new Set();
for (const item of benchmark.cases ?? []) {
  if (!item.id || benchmarkIds.has(item.id)) errors.push(`Missing or duplicate benchmark case ID: ${item.id}`);
  benchmarkIds.add(item.id);
  if (!item.query || !item.expected_record || !item.criterion) errors.push(`Incomplete benchmark case: ${item.id}`);
  if (!seenRecordIds.has(item.expected_record)) errors.push(`Unknown expected knowledge record in benchmark case: ${item.id}`);
}


const identity = readJson("KNOWLEDGE/identity/qubera-ai.json");
if (identity.identity?.developer_name_ar !== "حازم العمري") errors.push("QUBIRA AI developer identity is missing or incorrect");
if (!index.records?.some(item => item.record_id === identity.record_id && item.path === "KNOWLEDGE/identity/qubera-ai.json")) errors.push("QUBIRA AI identity record is not indexed");
const datasetCatalog = readJson("DATASETS/catalog.json");
if (datasetCatalog.schema_version !== "1.0.0") errors.push("Unsupported dataset catalog schema_version");
for (const track of datasetCatalog.dataset_tracks ?? []) {
  if (!track.id || !track.name || !track.source) errors.push(`Incomplete dataset track: ${track.id}`);
  if (track.status === "ingested_and_verified" && !track.ingestion_commit) errors.push(`Verified dataset track missing ingestion_commit: ${track.id}`);
}
for (const dir of ["BRAIN","MANIFEST","SOURCES","KNOWLEDGE","LIBRARIES","DATASETS","EVALUATION"]) walkJson(dir);
if (errors.length) {
  console.error("QUBIRA-AI validation FAILED");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`QUBIRA-AI validation passed: ${index.records.length} indexed record(s), ${registry.sources.length} source(s).`);
