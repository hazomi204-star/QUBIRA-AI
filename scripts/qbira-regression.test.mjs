import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("training export interpolates Cloudflare environment variables", async () => {
  const source = await readFile(new URL("./export-training-candidates.mjs", import.meta.url), "utf8");
  assert.match(source, /accounts\/\$\{accountId\}\/d1\/database\/\$\{databaseId\}\/query/);
  assert.match(source, /Bearer \$\{apiToken\}/);
  assert.doesNotMatch(source, /\\\\\$\{(?:accountId|databaseId|apiToken)\}/);
});

test("Office conversion inserts real line separators into extracted context", async () => {
  const source = await readFile(new URL("../LAB/worker.js", import.meta.url), "utf8");
  assert.match(source, /fileText\+= "\\n\\n\[محتوى الملف "/);
  assert.doesNotMatch(source, /fileText\+= "\\\\n\\\\n\[محتوى الملف "/);
});

test("page companion requires explicit opt-in and excludes sensitive routes", async () => {
  const source = await readFile(new URL("../INTEGRATION/qubira-assistant-widget.js", import.meta.url), "utf8");
  assert.match(source, /if\(!contextToggle\.checked\|\|sensitivePage\(\)\)return ""/);
  assert.match(source, /page_context:pageContext\(\)/);
  assert.match(source, /const currentHeading=\(\)=>/);
});
