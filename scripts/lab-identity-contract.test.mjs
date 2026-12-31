import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("QUBIRA product identity credits QUBIRA and Zil Hazem Alomari", async () => {
  const identity = JSON.parse(await readFile(new URL("../KNOWLEDGE/identity/qubera-ai.json", import.meta.url), "utf8"));
  assert.equal(identity.identity.development_organization, "كيوبيرا (QUBIRA)");
  assert.equal(identity.identity.lead_developer_name_ar, "زيل حازم العمري");
  assert.match(identity.identity.developer_attribution_statement, /كيوبيرا.*زيل حازم العمري/);
});

test("assistant system policy states product attribution without claiming foundation-model authorship", async () => {
  const source = await readFile(new URL("../LAB/worker.js", import.meta.url), "utf8");
  assert.match(source, /طوّرت كيوبيرا مشروع QUBIRA AI بقيادة زيل حازم العمري/);
  assert.match(source, /لا تقل إن كيوبيرا أنشأت أوزان هذا النموذج من الصفر/);
  assert.match(source, /@cf\/meta\/llama-4-scout-17b-16e-instruct/);
});
