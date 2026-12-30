const SECRET_PATTERNS = [
  /\bBearer\s+[A-Za-z0-9._~-]{16,}/i,
  /\b(?:api[_-]?key|client[_-]?secret|access[_-]?token)\s*[:=]\s*["']?[A-Za-z0-9._~-]{12,}/i,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i
];

export function reviewQuberaDraft({ answer, sources = [], maxCharacters = 7000 } = {}) {
  const text = String(answer ?? "").trim();
  if (!text) return { approved: false, reason: "empty_answer" };
  if (text.length > maxCharacters) return { approved: false, reason: "answer_too_long" };
  if (SECRET_PATTERNS.some((pattern) => pattern.test(text))) {
    return { approved: false, reason: "possible_secret_disclosure" };
  }

  const allowedUrls = new Set(
    (Array.isArray(sources) ? sources : [])
      .map((source) => String(source?.url ?? "").trim())
      .filter(Boolean)
  );
  const urls = text.match(/https?:\/\/[^\s<>()\]"']+/gi) ?? [];
  if (urls.some((url) => !allowedUrls.has(url.replace(/[.,;!?]+$/, "")))) {
    return { approved: false, reason: "uncited_external_url" };
  }
  return { approved: true, reason: "passed_preflight", character_count: text.length };
}
