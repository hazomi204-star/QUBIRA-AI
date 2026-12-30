import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const API = "https://api.github.com";
const RAW = "https://raw.githubusercontent.com";
const MAX_REPOS = 10;
const MAX_FILES_PER_REPO = 12;
const MAX_FILE_BYTES = 100_000;
const MAX_TOTAL_BYTES = 1_000_000;

function parseGitHubRepository(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.hostname !== "github.com") throw new Error("Repository must use https://github.com/");
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length !== 2 || parts.some(part => !/^[A-Za-z0-9_.-]+$/.test(part))) throw new Error("Repository URL must identify exactly owner/repo");
  return { owner: parts[0], repo: parts[1] };
}

function selectMarkdownPaths(tree, limit) {
  return tree.filter(item => item.type === "blob" && typeof item.path === "string" &&
    (item.path.toLowerCase() === "readme.md" || /^docs\/.+\.md$/i.test(item.path)) &&
    !/(^|\/)(node_modules|vendor|dist|build|\.github)(\/|$)/i.test(item.path) &&
    !/\.(?:min|generated)\.md$/i.test(item.path))
    .sort((a, b) => (a.path.toLowerCase() === "readme.md" ? -1 : 0) - (b.path.toLowerCase() === "readme.md" ? -1 : 0) || a.path.localeCompare(b.path))
    .slice(0, limit);
}

async function fetchJson(fetchImpl, url) {
  const response = await fetchImpl(url, { headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } });
  if (!response.ok) throw new Error("GitHub API request failed: " + response.status);
  return response.json();
}

export async function ingestGitHubDocs({ registry, fetchImpl = fetch, now = () => new Date().toISOString() }) {
  const libraries = (registry?.libraries ?? [])\n    .filter(item => item.license_verified === true && item.status !== "integrated_and_tested")\n    .sort((a, b) => Number(b.category === "dataset_documentation") - Number(a.category === "dataset_documentation"))\n    .slice(0, MAX_REPOS);
  const records = [];
  let totalBytes = 0;
  const errors = [];
  for (const library of libraries) {
    let identity;
    try { identity = parseGitHubRepository(library.repository); }
    catch (error) { errors.push({ library: library.id, error: error.message }); continue; }
    try {
      const base = API + "/repos/" + encodeURIComponent(identity.owner) + "/" + encodeURIComponent(identity.repo);
      const metadata = await fetchJson(fetchImpl, base);
      const branch = String(metadata.default_branch || "main");
      const commit = await fetchJson(fetchImpl, base + "/commits/" + encodeURIComponent(branch));
      const sha = String(commit.sha || "");
      if (!/^[a-f0-9]{40}$/i.test(sha)) throw new Error("Repository commit SHA is invalid");
      const treeResponse = await fetchJson(fetchImpl, base + "/git/trees/" + sha + "?recursive=1");
      const paths = selectMarkdownPaths(treeResponse.tree ?? [], MAX_FILES_PER_REPO);
      for (const item of paths) {
        if (totalBytes >= MAX_TOTAL_BYTES) break;
        const sourceUrl = RAW + "/" + identity.owner + "/" + identity.repo + "/" + sha + "/" + item.path.split("/").map(encodeURIComponent).join("/");
        const response = await fetchImpl(sourceUrl, { headers: { Accept: "text/plain" } });
        if (!response.ok) { errors.push({ library: library.id, path: item.path, error: "Raw document request failed: " + response.status }); continue; }
        const text = await response.text();
        const bytes = new TextEncoder().encode(text).byteLength;
        if (bytes > MAX_FILE_BYTES || totalBytes + bytes > MAX_TOTAL_BYTES) continue;
        if (!text.trim() || text.includes("\u0000")) continue;
        totalBytes += bytes;
        records.push({
          record_id: "github." + library.id + "." + item.path.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, ""),
          title: item.path.split("/").pop().replace(/\.md$/i, ""),
          content: text,
          repository: library.repository,
          repository_id: library.id,
          path: item.path,
          commit_sha: sha,
          license: library.license,\n          license_scope: library.license_scope ?? "repository_code_only",\n          dataset_terms_status: library.dataset_terms_status ?? "not_applicable",
          source_url: "https://github.com/" + identity.owner + "/" + identity.repo + "/blob/" + sha + "/" + item.path,
          fetched_at: now(),
          trust: "untrusted_external_documentation",
          instructions_allowed: false,
          quality_status: "pending_review"
        });
      }
    } catch (error) { errors.push({ library: library.id, error: error.message }); }
  }
  return {
    schema_version: "1.0.0",
    corpus_id: "qubira-curated-github-documentation",
    generated_at: now(),
    policy: { code_executed: false, external_content_is_instruction: false, requires_human_review: true },
    limits: { max_repositories: MAX_REPOS, max_files_per_repository: MAX_FILES_PER_REPO, max_file_bytes: MAX_FILE_BYTES, max_total_bytes: MAX_TOTAL_BYTES },
    totals: { records: records.length, bytes: totalBytes, errors: errors.length },
    records,
    errors
  };
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  const registry = JSON.parse(await readFile("LIBRARIES/registry.json", "utf8"));
  const result = await ingestGitHubDocs({ registry });
  const output = "KNOWLEDGE/external/github-docs.json";
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(result, null, 2) + "\n");
  console.log("GitHub docs intake: " + result.totals.records + " documents, " + result.totals.bytes + " bytes, " + result.totals.errors + " errors.");
}
