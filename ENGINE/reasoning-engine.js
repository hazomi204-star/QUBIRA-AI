const HIGH_RISK = /\b(delete|remove|drop|destroy|overwrite|rotate|revoke|production|deploy|publish|billing|payment|charge|transfer|credential|secret|password)\b|حذف|إزالة|اتلاف|استبدال|إنتاج|نشر|دفع|تحويل|كلمة المرور|سر|مفتاح سري/i;
const MUTATING = /\b(create|update|change|deploy|publish|delete|remove|configure|enable|disable|rotate|restart|migrate)\b|أنشئ|انشاء|عدّل|تعديل|غيّر|نشر|احذف|حذف|اضف|إضافة|فعّل|عطّل|أعد تشغيل|انقل/i;
const DIAGNOSTIC = /\b(error|failed|failure|broken|issue|debug|diagnose|why|not working|500|timeout|logs)\b|خطأ|فشل|مشكلة|عطل|تشخيص|لم يعمل|لا يعمل|سجل|500/i;
const SEARCH = /\b(search|research|find|latest|look up|investigate|compare)\b|ابحث|بحث|تحقق|استقص|قارن|آخر تحديث/i;

const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const clean = (value, max = 1200) => String(value ?? "").trim().slice(0, max);

function evidenceWeight(item) {
  const status = String(item?.status ?? "").toLowerCase();
  const confidence = Number.isFinite(item?.confidence) ? clamp(item.confidence) : 0.45;
  const statusWeight = ({verified:1, observed:0.82, proposed:0.35, inferred:0.4, unknown:0.15})[status] ?? 0.25;
  const sourceCount = Array.isArray(item?.sources) ? item.sources.length : 0;
  return clamp((confidence * 0.65 + statusWeight * 0.35) * (sourceCount ? 1 : 0.78));
}

function classifyAction(query) {
  const mutation = MUTATING.test(query);
  const highRisk = HIGH_RISK.test(query);
  const diagnostic = DIAGNOSTIC.test(query);
  const search = SEARCH.test(query);
  if (highRisk && mutation) return {kind:"high_risk_mutation", reversible:false, authorization_required:true, execution_allowed:false};
  if (mutation) return {kind:"state_change", reversible:true, authorization_required:true, execution_allowed:false};
  if (diagnostic) return {kind:"diagnosis", reversible:true, authorization_required:false, execution_allowed:false};
  if (search) return {kind:"research", reversible:true, authorization_required:false, execution_allowed:false};
  return {kind:"analysis", reversible:true, authorization_required:false, execution_allowed:false};
}

/**
 * Deterministic decision support for QUBIRA NERVE.
 * Produces an inspectable plan, not hidden chain-of-thought or an autonomous
 * agent. It never performs external actions.
 */
export function reasonWithNerve({query, activation, context = {}, now = () => new Date().toISOString()} = {}) {
  const objective = clean(query);
  const records = Array.isArray(activation?.activated) ? activation.activated : [];
  const ranked = records.map(record => ({
    id: clean(record.id, 180),
    title: clean(record.title, 180),
    score: Number.isFinite(record.score) ? record.score : 0,
    evidence_confidence: evidenceWeight(record),
    status: clean(record.status, 40),
    sources: Array.isArray(record.sources) ? record.sources.slice(0,5) : []
  })).sort((a,b) => b.evidence_confidence-a.evidence_confidence || b.score-a.score);
  const top = ranked.slice(0,5);
  const avg = top.length ? top.reduce((sum,item)=>sum+item.evidence_confidence,0)/top.length : 0;
  const evidenceConfidence = clamp(avg * Math.min(1, top.length / 2));
  const action = classifyAction(objective);
  const missingEvidence = top.length === 0 || evidenceConfidence < 0.58;
  const needsClarification = objective.length < 5 || (action.kind === "state_change" && !/\b(?:which|what|where|when|target|environment|branch)\b|أي|ما هو|ما هي|النطاق|الفرع|البيئة/i.test(objective) && !context.target);
  const decisions = [];
  if (missingEvidence) decisions.push({type:"evidence_gap",priority:"high",decision:"retrieve_more_evidence",reason:"Current activated knowledge is absent or below the evidence threshold."});
  if (action.authorization_required) decisions.push({type:"authorization_gate",priority:"critical",decision:"do_not_execute",reason:"A state-changing action requires explicit authorization and a verified target."});
  if (needsClarification) decisions.push({type:"clarification",priority:"high",decision:"ask_one_focused_question",reason:"The target or objective is not sufficiently specific."});
  if (!missingEvidence && !needsClarification && !action.authorization_required) decisions.push({type:"answer",priority:"normal",decision:"answer_from_ranked_evidence",reason:"Relevant activated evidence is available and no mutation authorization is needed."});
  const next = missingEvidence ? "retrieve_and_cross_check_sources"
    : needsClarification ? "request_missing_target_or_constraint"
    : action.authorization_required ? "prepare_dry_run_and_request_explicit_approval"
    : action.kind === "diagnosis" ? "compare_failure_hypotheses_and_select_low_risk_test"
    : action.kind === "research" ? "collect_recent_primary_sources_and_compare"
    : "draft_answer_and_run_quality_review";
  return {
    engine:"QUBIRA_NERVE_REASONER",
    mode:"deterministic_decision_support",
    generated_at:now(),
    objective,
    intent:action,
    evidence:{count:top.length,confidence:Number(evidenceConfidence.toFixed(3)),state:missingEvidence?"insufficient":"usable",ranked:top},
    assumptions:[],
    decisions,
    recommended_next_step:next,
    safety:{external_actions_executed:false,mutation_executed:false,requires_human_approval:action.authorization_required,high_risk:action.kind==="high_risk_mutation"},
    explanation:"This is an inspectable decision plan based on retrieved evidence and explicit rules. It is not a neural language model and does not execute actions."
  };
}
