import { DEFAULT_MODEL, readWithGemini } from "@/lib/gemini";
import { fail } from "@/lib/http";
import { parseAd } from "@/lib/parse";

const MAX_TEXT = 5000;
const MAX_IMAGE = 4 * 1024 * 1024;
const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPG = [0xff, 0xd8, 0xff];

function imageType(bytes: Uint8Array): string | null {
  if (PNG.every((byte, index) => bytes[index] === byte)) return "image/png";
  if (JPG.every((byte, index) => bytes[index] === byte)) return "image/jpeg";
  return null;
}

export async function POST(request: Request) {
  const badFile = () => fail(400, "bad_file", "Use a PNG or JPG under 4 MB.");
  if (Number(request.headers.get("content-length")) > MAX_IMAGE + 100_000) return badFile();

  const form = await request.formData().catch(() => null);
  const image = form?.get("image");
  const field = form?.get("text");
  // Form posts turn line breaks into \\r\\n.
  const text = typeof field === "string" ? field.replace(/\r\n/g, "\n") : "";
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;

  if (image instanceof File && image.size > 0) {
    if (image.size > MAX_IMAGE) return badFile();
    const bytes = new Uint8Array(await image.arrayBuffer());
    const mimeType = imageType(bytes);
    if (!mimeType) return badFile();
    if (!key) return fail(422, "no_key", "Screenshots are not set up here. Paste the ad text instead.");
    try {
      const base64 = Buffer.from(bytes).toString("base64");
      const result = await readWithGemini({ image: { mimeType, base64 } }, key, model);
      return Response.json({ ...result, method: "gemini" });
    } catch {
      return fail(502, "unreadable", "We could not read this screenshot. Try a clearer one or paste the text.");
    }
  }

  if (!text.trim()) {
    return fail(400, "empty", "Paste the ad or upload a screenshot first.");
  }
  if (text.length > MAX_TEXT) return fail(400, "too_long", "Keep the ad under 5,000 characters.");

  if (key) {
    try {
      const result = await readWithGemini({ text }, key, model);
      return Response.json({ ...result, method: "gemini" });
    } catch {
      console.warn("Gemini failed, using rules");
    }
  }
  return Response.json({ details: parseAd(text), adText: text, method: "rules" });
}
