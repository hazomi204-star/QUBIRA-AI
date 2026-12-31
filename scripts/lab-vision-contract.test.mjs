import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateImageDataUrls, buildVisionContent } from "../LAB/vision.mjs";

const png = "data:image/png;base64,iVBORw0KGgo=";
const jpeg = "data:image/jpeg;base64,/9j/4AAQ";
const webp = "data:image/webp;base64,UklGRg==";

test("accepts supported image data URLs and reports the count", () => {
  assert.deepEqual(validateImageDataUrls([png, jpeg]), { ok: true, count: 2 });
  assert.deepEqual(validateImageDataUrls([webp]), { ok: true, count: 1 });
  assert.deepEqual(validateImageDataUrls([]), { ok: true, count: 0 });
});

test("rejects remote URLs, SVG, malformed base64 and more than two images", () => {
  assert.equal(validateImageDataUrls(["https://example.com/image.png"]).ok, false);
  assert.equal(validateImageDataUrls(["data:image/svg+xml;base64,PHN2Zz4="]).ok, false);
  assert.equal(validateImageDataUrls(["data:image/png;base64,%%%"]).ok, false);
  assert.equal(validateImageDataUrls([png, jpeg, webp]).ok, false);
});

test("enforces the encoded image size bound", () => {
  assert.equal(validateImageDataUrls(["data:image/png;base64," + "A".repeat(2_500_001)]).ok, false);
});

test("builds the Workers AI multimodal chat content shape", () => {
  const content = buildVisionContent("حلل الصورة", [png, jpeg]);
  assert.equal(content[0].type, "text");
  assert.equal(content[0].text, "حلل الصورة");
  assert.deepEqual(content[1], { type: "image_url", image_url: { url: png } });
  assert.deepEqual(content[2], { type: "image_url", image_url: { url: jpeg } });
  assert.throws(() => buildVisionContent("bad", ["https://example.com/a.png"]), /غير مدعومة/);
});

test("Worker uses the tested validator and multimodal content builder", async () => {
  const source = await readFile(new URL("../LAB/worker.js", import.meta.url), "utf8");
  assert.match(source, /import \{ validateImageDataUrls, buildVisionContent \} from "\.\/vision\.mjs"/);
  assert.match(source, /const imageValidation=validateImageDataUrls\(images\)/);
  assert.match(source, /const userContent=buildVisionContent\(userText,images\)/);
  assert.match(source, /images_received:images\.length/);
  assert.match(source, /تميّز بوضوح بين ما تراه فعلاً وما تستنتجه/);
});

test("QUBIRA embedded assistant exposes an image picker and sends selected image data", async () => {
  const source = await readFile(new URL("../INTEGRATION/qubira-assistant-widget.js", import.meta.url), "utf8");
  assert.match(source, /accept="image\/png,image\/jpeg,image\/webp/);
  assert.match(source, /images\.map\(x=>x\.data\)/);
  assert.match(source, /f\.size>1800000/);
  assert.match(source, /images\.length>=2/);
});
