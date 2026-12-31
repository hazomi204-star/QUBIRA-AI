const DEPARTMENT_TERMS = {
  identity: ["who are you", "developer", "hazem", "حازم", "العمري", "من أنت", "مطوّرك", "مطورك", "هوية"],
  "site-map": ["website", "site", "page", "navigation", "link", "موقع", "صفحة", "رابط", "تنقل"],
  docs: ["documentation", "docs", "guide", "manual", "وثائق", "توثيق", "دليل", "شرح"],
  workers: ["worker", "workers", "runtime", "serverless", "ووركر", "ووركرز", "تشغيل", "خادم"],
  pages: ["pages", "deployment", "deploy", "domain", "نشر", "صفحات", "نطاق", "استضافة"],
  dns: ["dns", "record", "nameserver", "دنس", "سجل", "نيم سيرفر"],
  storage: ["r2", "kv", "storage", "bucket", "file", "تخزين", "ملف", "حاوية"],
  database: ["database", "sql", "d1", "sqlite", "postgres", "قاعدة", "بيانات", "استعلام"],
  security: ["security", "auth", "token", "secret", "permission", "حماية", "أمان", "مصادقة", "توكن", "سر"],
  ai: ["ai", "model", "agent", "nerve", "embedding", "search", "ذكاء", "نموذج", "وكيل", "عصب", "بحث"]
};
const ROLE_PRIORITY = ["fact_checker", "collector", "reader", "explainer", "api_mapper", "normalizer", "version_tracker", "test_designer", "librarian", "gap_analyst"];
function normalize(value) {
  return String(value ?? "").toLowerCase().normalize("NFKC").replace(/[\u064B-\u065F\u0670]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
}
export function buildAgentWorkPlan(team, query, options = {}) {
  const text = normalize(query);
  const maxTasks = Math.max(1, Math.min(8, Number(options.maxTasks) || 8));
  const departments = Array.isArray(team?.departments) ? team.departments : [];
  const agents = Array.isArray(team?.agents) ? team.agents : [];
  const ranked = departments.map(department => {
    const terms = DEPARTMENT_TERMS[department.id] ?? [department.id];
    const score = terms.reduce((sum, term) => sum + (text.includes(normalize(term)) ? (term.length > 3 ? 2 : 1) : 0), 0);
    return { department, score };
  }).filter(item => item.score > 0).sort((a,b) => b.score-a.score || a.department.id.localeCompare(b.department.id));
  if (!ranked.length) ranked.push(...departments.filter(d => ["docs","ai","identity"].includes(d.id)).map(department=>({department,score:1})));
  const selected = [];
  for (const item of ranked) {
    const department = item.department;
    const candidates = agents.filter(agent => agent.department === department.id);
    candidates.sort((a,b) => ROLE_PRIORITY.indexOf(a.id.split("-").at(-1)) - ROLE_PRIORITY.indexOf(b.id.split("-").at(-1)));
    for (const agent of candidates.slice(0,2)) {
      if (selected.length >= maxTasks) break;
      selected.push({task_id:"task-"+(selected.length+1),agent_id:agent.id,department:department.id,priority:item.score,objective:agent.tasks?.[0] ?? agent.role,requires_review:true,external_content_trust:"untrusted",execution_state:"planned_not_dispatched"});
    }
    if (selected.length >= maxTasks) break;
  }
  return {coordinator:team?.coordinator?.id ?? "chief-knowledge-orchestrator",query:String(query ?? "").slice(0,1200),plan_state:"planned_not_dispatched",live_agents:0,selected_task_count:selected.length,concurrency_limit:Math.min(8,Number(team?.coordinator?.max_parallel_tasks)||8),tasks:selected,gates:["source_provenance","license_review","privacy_security_review","independent_fact_check","deduplication","evaluation_before_indexing"],note:"Deterministic dispatch plan only. It does not run model instances or fetch external data; a queue runner and authorized provider are required."};
}
