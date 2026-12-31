import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("homepage assistant launcher renders seven accessible QUBIRA orbs", async () => {
  const source = await readFile(new URL("../INTEGRATION/qubira-assistant-widget.js", import.meta.url), "utf8");
  assert.match(source, /class="launcher-cluster"/);
  assert.equal((source.match(/class="orb(?: orb-main)?"/g) || []).length, 7);
  assert.match(source, /aria-label="افتح مساعد QUBIRA"/);
  assert.match(source, /launcherCluster\.querySelectorAll\("\.orb"\)/);
  assert.match(source, /panel\.classList\.add\("open"\)/);
});

test("orb launcher is restricted to the homepage and has responsive styling", async () => {
  const source = await readFile(new URL("../INTEGRATION/qubira-assistant-widget.js", import.meta.url), "utf8");
  assert.ok(source.includes('location.pathname!=="/"&&location.pathname!=="/index.html"'));
  assert.match(source, /@media\(max-width:520px\)/);
  assert.match(source, /@keyframes orb-float/);
});
