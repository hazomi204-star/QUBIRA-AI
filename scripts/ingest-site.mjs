import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_ORIGIN = "https://qubera.us.ci";
const MAX_PAGES = 80;
const MAX_PAGE_BYTES = 700_000;
const ALLOWED_HOSTS = new Set(["qubera.us.ci", "www.qubera.us.ci"]);

function safeUrl(value, origin) {
  try {
    const url = new URL(value, origin);
    if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.hostname)) return null;
    url.hash = "";
    url.search = "";
    return url;
  } catch { return null; }
}

function cleanText(html) {
  return String(html)
    .replace(/<!--[\\s\\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template)[^>]*>[\\s\\S]*?<\\/\\1>/gi, " ")
    .replace(/<(nav|footer|header)[^>]*>[\\s\\S]*?<\\/\\1>/gi, " ")
    .replace(/<br\\s*\\/?>|<\\/(?:p|div|section|article|h[1-6]|li|tr)>/gi, "\\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/[\\t\\r ]+/g, " ").replace(/\\n\\s*/g, "\\n")
    .split("\\n").map(x => x.trim()).filter(Boolean).join("\\n")
    .slice(0, 24_000);
}

function pageTitle(html, fallback) {
  const match = String(html).match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i);
  return match ? cleanText(match[1]).slice(0, 180) : fallback;
}

export async function crawlSiteKnowledge({
  origin = DEFAULT_ORIGIN,
  fetchImpl = fetch,
  maxPages = MAX_PAGES,
} = {}) {
  const base = new URL(origin);
  if (base.protocol !== "https:" || !ALLOWED_HOSTS.has(base.hostname)) {
    throw new Error("site_origin_not_allowed");
  }
  const sitemapUrl = new URL("/sitemap.xml", base);
  const sitemapResponse = await fetchImpl(sitemapUrl, { headers: { accept: "application/xml,text/xml" } });
  let urls;
  if (sitemapResponse.status === 404) {
    // A missing sitemap is not fatal: fall back to the explicitly allowed homepage only.
    urls = [base];
  } else {
    if (!sitemapResponse.ok) throw new Error("sitemap_fetch_failed_" + sitemapResponse.status);
    const sitemap = await sitemapResponse.text();
    urls = [...sitemap.matchAll(/<loc>\\s*([^<]+?)\\s*<\\/loc>/gi)]
      .map(match => safeUrl(match[1].trim(), base))
      .filter(Boolean);
  }
  const unique = [...new Map(urls.map(url => [url.href, url])).values()].slice(0, Math.min(MAX_PAGES, Math.max(1, maxPages)));
  const entries = [];
  for (const url of unique) {
    try {
      const response = await fetchImpl(url, { headers: { accept: "text/html" } });
      if (!response.ok) continue;
      const declaredLength = Number(response.headers?.get?.("content-length") || 0);
      if (declaredLength > MAX_PAGE_BYTES) continue;
      const html = await response.text();
      if (new TextEncoder().encode(html).byteLength > MAX_PAGE_BYTES) continue;
      const text = cleanText(html);
      if (text.length < 80) continue;
      entries.push({
        id: "site-" + url.pathname.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 90),
        title: pageTitle(html, url.pathname || "QUBERA"),
        url: url.href,
        text,
        trust: "untrusted_public_content",
        instructions_allowed: false,
        fetched_at: new Date().toISOString(),
      });
    } catch { /* one unavailable page must not abort the corpus refresh */ }
  }
  return {
    schema_version: "1.0.0",
    record_id: "qubira.site.crawl." + new Date().toISOString().slice(0, 10),
    record_type: "crawled_site_knowledge",
    title: "QUBERA public website crawl",
    status: "observed",
    trust: "untrusted_public_content",
    instructions_allowed: false,
    origin: base.origin,
    fetched_at: new Date().toISOString(),
    page_count: entries.length,
    entries,
  };
}

async function main() {
  const requestedPages = Number(process.env.MAX_PAGES || MAX_PAGES);
  const result = await crawlSiteKnowledge({ maxPages: Number.isFinite(requestedPages) ? requestedPages : MAX_PAGES });
  const output = resolve(process.argv[2] || "KNOWLEDGE/site/crawled-pages.json");
  await writeFile(output, JSON.stringify(result, null, 2) + "\\n", "utf8");
  process.stdout.write("Crawled " + result.page_count + " QUBERA pages into " + output + "\\n");
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}