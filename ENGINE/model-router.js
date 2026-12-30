export const DEFAULT_QUBIRA_MODEL = "@cf/zai-org/glm-4.7-flash";
export const QUBIRA_MODEL_CATALOG = Object.freeze({
  [DEFAULT_QUBIRA_MODEL]: {tier:"balanced",reasoning:true,tool_calling:true,context_tokens:131072,plan_note:"listed as available on Workers Free and Paid"},
  "@cf/zai-org/glm-5.2": {tier:"advanced",reasoning:true,tool_calling:true,context_tokens:262144,plan_note:"requires Workers Paid according to Cloudflare's published plan notice"},
  "@cf/moonshotai/kimi-k2.7-code": {tier:"coding_specialist",reasoning:true,tool_calling:true,context_tokens:262144,plan_note:"requires Workers Paid according to Cloudflare's published plan notice"},
  "@cf/openai/gpt-oss-120b": {tier:"advanced_general",reasoning:true,tool_calling:true,context_tokens:null,plan_note:"check current account availability and pricing"}
});

/** Select only an explicitly configured, catalogued model; never silently upgrade spend. */
export function resolveQubiraModel(env = {}) {
  const requested = String(env.QUBIRA_AI_MODEL ?? "").trim();
  if (!requested) return {model:DEFAULT_QUBIRA_MODEL,...QUBIRA_MODEL_CATALOG[DEFAULT_QUBIRA_MODEL],source:"safe_default"};
  const profile = QUBIRA_MODEL_CATALOG[requested];
  if (!profile) return {model:DEFAULT_QUBIRA_MODEL,...QUBIRA_MODEL_CATALOG[DEFAULT_QUBIRA_MODEL],source:"fallback_unrecognized_config",warning:"Unrecognized model configuration; safe default selected."};
  return {model:requested,...profile,source:"explicit_environment_configuration"};
}
