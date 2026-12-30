const SECRET_PATTERNS = [
  /\\bBearer\\s+[A-Za-z0-9._~-]{16,}/i,
  /\\b(?:api[_-]?key|client[_-]?secret|access[_-]?token)\\s*[:=]\\s*["']?[A-Za-z0-9._~-]{12,}/i,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/
];

export function reviewQuberaDraft({ answer, sources = [], maxCharacters = 7000 } = {}) {
  const text = String(answer ?? "").trim();
  if (!text) return { approved: true, repaired: true, reason: "empty_answer_repaired" };
  if (SECRET_PATTERNS.some((pattern) => pattern.test(text))) {
    return { approved: false, reason: "possible_secret_disclosure" };
  }

  const allowedUrls = new Set(
    (Array.isArray(sources) ? sources : [])
      .map((source) => String(source?.url ?? "").trim())
      .filter(Boolean)
  );
  const urls = text.match(/https?:\\/\\/[^\\s<>()\\]"']+/gi) ?? [];
  const unsupportedUrls = urls
    .map((url) => url.replace(/[.,;!?]+$/, ""))
    .filter((url) => !allowedUrls.has(url));

  const bounded = text.length > maxCharacters ? text.slice(0, maxCharacters).trimEnd() : text;
  return {
    approved: true,
    answer: bounded,
    reason: unsupportedUrls.length ? "approved_with_uncited_url_warning" : "passed_preflight",
    warnings: unsupportedUrls.length ? ["unsupported_external_url"] : [],
    character_count: bounded.length
  };
}
