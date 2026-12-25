import { readAgreement } from "@/lib/agreement";
import { DEFAULT_MODEL } from "@/lib/gemini";
import { fail } from "@/lib/http";
import { limit, takeGemini } from "@/lib/limit";

const MAX_FILE = 4 * 1024 * 1024;
const TYPES: [string, number[]][] = [
  ["application/pdf", [0x25, 0x50, 0x44, 0x46]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
];

function fileType(bytes: Uint8Array): string | null {
  return TYPES.find(([, magic]) => magic.every((byte, index) => bytes[index] === byte))?.[0] ?? null;
}

export async function POST(request: Request) {
  const badFile = () => fail(400, "bad_file", "Use a PDF, PNG or JPG under 4 MB.");
  if (Number(request.headers.get("content-length")) > MAX_FILE + 100_000) return badFile();
  const busy = limit(request, "agreement", 5);
  if (busy) return busy;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_FILE) return badFile();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mimeType = fileType(bytes);
  if (!mimeType) return badFile();

  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail(422, "no_key", "Agreement checks are not set up here.");
  if (!takeGemini()) return fail(429, "daily_limit", "Agreement checks are used up for today. Try again tomorrow.");
  try {
    const base64 = Buffer.from(bytes).toString("base64");
    const result = await readAgreement({ mimeType, base64 }, key, process.env.GEMINI_MODEL || DEFAULT_MODEL);
    return Response.json(result);
  } catch {
    return fail(502, "unreadable", "We could not read this agreement. Try a clearer copy.");
  }
}
