import { Checker } from "@/components/Checker";

// Reads the key at request time, not at build time.
export const dynamic = "force-dynamic";

export default function Page() {
  return <Checker aiReading={Boolean(process.env.GEMINI_API_KEY)} />;
}
