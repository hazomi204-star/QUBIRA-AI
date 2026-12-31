const ACCESS_MODES = new Set(["public","public_read_only","authorized_read","authorized_read_only"]);
const SECRET_QUERY_KEY = /(?:token|secret|password|api[_-]?key|authorization|access[_-]?key|signature|session|jwt|credential)/i;

export function canonicalizeSourceUrl(value) {
  const url = new URL(String(value || ""));
  if (url.protocol !== "https:") throw new Error("source URL must use HTTPS");
  if (url.username || url.password) throw new Error("source URL must not embed credentials");
  for (const key of url.searchParams.keys()) {
    if (SECRET_QUERY_KEY.test(key)) throw new Error("source URL contains a credential-like query parameter");
  }
  url.hash = "";
  url.hostname = url.hostname.toLowerCase();
  url.searchParams.sort();
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
  return url.toString();
}

export function auditSourceRegistry(registry) {
  const errors = [];
  const sources = Array.isArray(registry?.sources) ? registry.sources : [];
  const ids = new Set();
  const byUrl = new Map();
  const reportRows = [];

  for (const source of sources) {
    const id = String(source?.source_id || "");
    if (!id || ids.has(id)) errors.push({ source_id: id || "(missing)", code: "duplicate_or_missing_id" });
    ids.add(id);
    if (!ACCESS_MODES.has(source?.access_mode)) {
      errors.push({ source_id: id, code: "unknown_access_mode" });
    }
    let canonicalUrl = null;
    try {
      canonicalUrl = canonicalizeSourceUrl(source?.url);
      const group = byUrl.get(canonicalUrl) || [];
      group.push(id);
      byUrl.set(canonicalUrl, group);
    } catch (error) {
      errors.push({ source_id: id, code: "unsafe_or_invalid_url", reason: error.message });
    }

    const authenticated = source?.access_mode === "authorized_read" || source?.access_mode === "authorized_read_only";
    const licenseScope = String(source?.license_scope || "").trim();
    const notes = String(source?.notes || "");
    const licenseReviewRequired = !licenseScope ||
      /not verified|no blanket license|inspect per[- ]dataset|terms remain separate/i.test(licenseScope + " " + notes);

    reportRows.push({
      source_id: id,
      access_class: authenticated ? "authenticated_read_only" : "public_read_only",
      license_scope_recorded: Boolean(licenseScope),
      license_review_required: licenseReviewRequired,
      has_canonical_url: Boolean(canonicalUrl)
    });
  }

  const duplicates = [...byUrl.entries()]
    .filter(([, group]) => group.length > 1)
    .map(([url, source_ids]) => ({ source_ids }));

  return {
    source_count: sources.length,
    public_read_only: reportRows.filter(x => x.access_class === "public_read_only").length,
    authenticated_read_only: reportRows.filter(x => x.access_class === "authenticated_read_only").length,
    license_scope_recorded: reportRows.filter(x => x.license_scope_recorded).length,
    license_review_required: reportRows.filter(x => x.license_review_required).length,
    duplicate_url_groups: duplicates,
    errors,
    rows: reportRows
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { readFile } = await import("node:fs/promises");
  const registry = JSON.parse(await readFile(new URL("../SOURCES/registry.json", import.meta.url), "utf8"));
  const report = auditSourceRegistry(registry);
  console.log(JSON.stringify({
    source_count: report.source_count,
    public_read_only: report.public_read_only,
    authenticated_read_only: report.authenticated_read_only,
    license_scope_recorded: report.license_scope_recorded,
    license_review_required: report.license_review_required,
    duplicate_url_groups: report.duplicate_url_groups.map(x => x.source_ids),
    errors: report.errors
  }, null, 2));
  if (report.errors.length) process.exitCode = 1;
}
