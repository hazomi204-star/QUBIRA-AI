const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/i;

/**
 * Validate the deliberately narrow image contract used by QUBIRA's
 * multimodal Worker endpoint. Remote URLs and active formats are rejected.
 */
export function validateImageDataUrls(images, options = {}) {
  const maxImages = Number.isInteger(options.maxImages) ? options.maxImages : 2;
  const maxChars = Number.isInteger(options.maxChars) ? options.maxChars : 2_500_000;
  if (!Array.isArray(images)) return { ok: false, error: "قائمة الصور غير صالحة." };
  if (images.length > maxImages) return { ok: false, error: "يسمح بإرفاق صورتين كحد أقصى." };
  for (const [index, value] of images.entries()) {
    if (typeof value !== "string" || value.length > maxChars || !IMAGE_DATA_URL.test(value)) {
      return { ok: false, error: "الصورة رقم " + (index + 1) + " غير مدعومة أو أكبر من الحد." };
    }
  }
  return { ok: true, count: images.length };
}

/** Build the documented Workers AI chat-completions multimodal content shape. */
export function buildVisionContent(text, images = []) {
  const validation = validateImageDataUrls(images);
  if (!validation.ok) throw new TypeError(validation.error);
  return [
    { type: "text", text: String(text ?? "") },
    ...images.map(url => ({ type: "image_url", image_url: { url } }))
  ];
}
