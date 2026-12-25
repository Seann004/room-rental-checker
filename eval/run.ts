// Scores the ad readers against eval/ads.json. See eval/README.md for the commands.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createServer } from "vite";
import type { Details } from "../lib/types";
import type { Ad, Failure, Rate, Reading, Score, Split } from "./score";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(HERE);
const GEMINI_HOST = "generativelanguage.googleapis.com";
const TRIES = 3;
const TIMEOUT_MS = 20_000; // The same as the app.

const { values: options } = parseArgs({
  options: {
    gemini: { type: "boolean", default: false },
    "count-only": { type: "boolean", default: false },
    split: { type: "string" },
    root: { type: "string" },
    commit: { type: "string" },
    ads: { type: "string" },
    out: { type: "string" },
    delay: { type: "string", default: "4500" },
    "max-calls": { type: "string", default: "90" },
  },
});

type Quote = { id: string; phrase: string };
type Reader = "rules" | "gemini" | "both";
type Run = {
  readings: Map<string, Reading>;
  // Ads where Gemini gave no usable answer.
  failed: string[];
  // False when this version of the code does not ask Gemini for warnings.
  quotes?: boolean;
};
type Saved = { status: number; body: string; ms: number; model: string; at: string };
type Report = {
  made: string;
  commit: string;
  changedSince: boolean;
  dataset: string;
  model?: string;
  gemini?: { sent: number; saved: number; failedTries: number; medianMs: number | null };
  readers: Record<string, { failed: string[]; quotes?: boolean; splits: Record<string, Score>; failures: Failure[] }>;
};

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function fromGit(...args: string[]): string {
  try {
    return execFileSync("git", args, { cwd: REPO, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

function wholeNumber(name: "delay" | "max-calls"): number {
  const value = Number(options[name]);
  if (!Number.isInteger(value) || value < 0) throw new Error(`--${name} must be a whole number`);
  return value;
}

const adsPath = resolve(options.ads ?? join(HERE, "ads.json"));
const isMainSet = adsPath === join(HERE, "ads.json");
const root = resolve(options.root ?? REPO);
if (options.root && !options.commit) throw new Error("Say which version --root holds, with --commit <hash>.");
if (options.split && options.split !== "dev" && options.split !== "test") throw new Error("--split must be dev or test");

// Results from other ads stay in the private folder, which git ignores.
const usual = isMainSet && !options.root && !options.split;
const out = options.out ? resolve(options.out) : usual ? join(HERE, "results.json") : join(HERE, "private", "results.json");
if (!out.endsWith(".json")) throw new Error("--out must end in .json");

// Vite loads the app's TypeScript and its "@/" imports. It comes with vitest.
async function openCode(folder: string) {
  const server = await createServer({
    root: folder,
    configFile: false,
    envFile: false,
    logLevel: "error",
    appType: "custom",
    resolve: { alias: { "@": folder } },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  return { load: (path: string) => server.ssrLoadModule(path), close: () => server.close() };
}

const own = await openCode(REPO);
const app = root === REPO ? own : await openCode(root);

async function main() {
  const { checkAds, score, listFailures, SPLITS } = (await own.load("/eval/score.ts")) as typeof import("./score");
  const raw = readFileSync(adsPath, "utf8").replace(/\r\n/g, "\n");
  const all: Ad[] = JSON.parse(raw);
  const problems = checkAds(all);
  if (problems.length) throw new Error(`Fix the ads first:\n${problems.join("\n")}`);
  const ads = all.filter((ad) => !options.split || ad.split === options.split);

  const { parseAd } = await app.load("/lib/parse.ts");
  const { findWarnings } = await app.load("/lib/warnings.ts");
  // No price guide, so low-rent never appears and never brings up "urgent".
  const warn = (text: string, details: Details, quotes: Quote[] = []): string[] =>
    findWarnings(text, details, { kind: "none" }, quotes).map((warning: { id: string }) => warning.id);

  const runs: Partial<Record<Reader, Run>> = {
    rules: {
      failed: [],
      readings: new Map(
        ads.map((ad) => {
          const details = parseAd(ad.text);
          return [ad.id, { details, warnings: warn(ad.text, details) }];
        }),
      ),
    },
  };

  const report: Report = {
    made: new Date().toISOString(),
    commit: options.commit ?? fromGit("rev-parse", "--short", "HEAD"),
    changedSince: !options.root && fromGit("status", "--porcelain", "--", "lib", "app/api/extract", "data") !== "",
    dataset: hash(raw),
    readers: {},
  };

  if (options.gemini || options["count-only"]) {
    const stats = await runGemini(ads, warn, runs);
    if (!stats) return;
    report.model = stats.model;
    report.gemini = stats.gemini;
  } else {
    console.log("Rules only. Gemini was not used. Add --gemini to score it too.");
  }

  const splits = SPLITS.filter((split) => ads.some((ad) => ad.split === split));
  for (const [name, run] of Object.entries(runs)) {
    report.readers[name] = {
      failed: run.failed,
      ...(run.quotes === undefined ? {} : { quotes: run.quotes }),
      splits: Object.fromEntries(splits.map((split) => [split, score(ads.filter((ad) => ad.split === split), run.readings)])),
      failures: listFailures(ads, run.readings),
    };
  }

  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
  for (const ad of ads) splitOf.set(ad.id, ad.split);
  // An old version only needs its numbers kept.
  if (!options.root) writeFileSync(out.replace(/\.json$/, ".md"), toMarkdown(report, splits));
  for (const split of splits) console.log(`\n${split}\n${headline(report, split).join("\n")}`);
  console.log(`\nSaved ${out}${options.root ? "" : " and the .md next to it"}.`);
}

async function runGemini(
  ads: Ad[],
  warn: (text: string, details: Details, quotes?: Quote[]) => string[],
  runs: Partial<Record<Reader, Run>>,
) {
  const { readWithGemini, DEFAULT_MODEL } = await app.load("/lib/gemini.ts");
  const { POST } = await app.load("/app/api/extract/route.ts");
  const { resetLimits } = await app.load("/lib/limit.ts");
  const key = process.env.GEMINI_API_KEY;
  const model: string = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  // The app only calls Gemini when a key is set. Saved replies need no real one.
  process.env.GEMINI_API_KEY = key || "not-a-key";

  const cache = join(HERE, "cache");
  mkdirSync(cache, { recursive: true });
  const fileFor = (id: string) => join(cache, `${id}.json`);
  const requests = new Map<string, { url: string; body: string }>();
  const realFetch = globalThis.fetch;

  // The app's own code builds each request. This hands back the saved reply, so one call serves both readers.
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (new URL(url).host !== GEMINI_HOST) throw new Error("The benchmark only allows Gemini calls");
    const body = String(init?.body);
    const id = hash(`${url}\n${body}`);
    requests.set(id, { url, body });
    if (!existsSync(fileFor(id))) return new Response("", { status: 503 });
    const saved: Saved = JSON.parse(readFileSync(fileFor(id), "utf8"));
    return new Response(saved.body, { status: saved.status });
  }) as typeof fetch;

  const readAll = async () => {
    const alone: Run = { readings: new Map(), failed: [], quotes: false };
    const both: Run = { readings: new Map(), failed: [], quotes: false };
    const quiet = console.warn;
    console.warn = () => {};
    for (const ad of ads) {
      try {
        const { details, quotes } = await readWithGemini({ text: ad.text }, process.env.GEMINI_API_KEY, model);
        if (quotes) alone.quotes = true;
        const ids = [...new Set((quotes ?? []).map((quote: Quote) => quote.id))] as string[];
        // The app never shows "urgent" by itself.
        alone.readings.set(ad.id, { details, warnings: ids.some((id) => id !== "urgent") ? ids : [] });
      } catch {
        alone.failed.push(ad.id);
      }

      resetLimits();
      const form = new FormData();
      form.set("text", ad.text);
      const response = await POST(new Request("http://localhost/api/extract", { method: "POST", body: form }));
      const reply = await response.json();
      if (!response.ok) throw new Error(`The extract route returned ${response.status} for ${ad.id}`);
      if (reply.quotes) both.quotes = true;
      if (reply.method !== "gemini") both.failed.push(ad.id);
      both.readings.set(ad.id, { details: reply.details, warnings: warn(reply.adText, reply.details, reply.quotes) });
    }
    console.warn = quiet;
    return { alone, both };
  };

  // The first pass only finds out which replies are missing.
  await readAll();
  const missing = [...requests].filter(([id]) => !existsSync(fileFor(id)));
  const maxCalls = wholeNumber("max-calls");
  const delay = wholeNumber("delay");
  console.log(
    `${model}: ${requests.size} replies needed, ${requests.size - missing.length} saved, ${missing.length} to ask for.` +
      ` At most ${Math.min(maxCalls, missing.length * TRIES)} calls with retries, ${delay} ms apart.`,
  );
  if (options["count-only"]) return null;
  if (missing.length && !key) throw new Error("GEMINI_API_KEY is not set, and some replies are not saved yet.");

  let sent = 0;
  let failedTries = 0;
  for (const [id, { url, body }] of missing) {
    for (let attempt = 1; attempt <= TRIES && sent < maxCalls; attempt++) {
      if (sent) await wait(delay * attempt);
      sent++;
      const start = performance.now();
      let status = 0;
      try {
        const response = await realFetch(url, {
          method: "POST",
          headers: { "x-goog-api-key": key!, "Content-Type": "application/json" },
          body,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        status = response.status;
        const reply = await response.text();
        if (response.ok) {
          const saved: Saved = { status, body: reply, ms: Math.round(performance.now() - start), model, at: new Date().toISOString() };
          writeFileSync(fileFor(id), JSON.stringify(saved, null, 2) + "\n");
          break;
        }
      } catch {
        // A timeout or a lost connection counts as a failed try.
      }
      failedTries++;
      console.log(`Call ${sent} failed (${status || "no reply"}).`);
      // A bad key or a bad request will not get better.
      if (status >= 400 && status < 500 && status !== 429 && status !== 408) {
        throw new Error(`Gemini refused the request (${status}). Stopped.`);
      }
    }
  }

  const { alone, both } = await readAll();
  globalThis.fetch = realFetch;
  if (alone.failed.length || both.failed.length) {
    console.log(`No usable Gemini answer for ${alone.failed.length} ads. The app fell back to rules on ${both.failed.length}.`);
  }
  if (!alone.quotes) console.log("This version does not ask Gemini for warnings, so Gemini alone has none.");
  runs.gemini = alone;
  runs.both = both;

  const times = [...requests.keys()]
    .filter((id) => existsSync(fileFor(id)))
    .map((id) => (JSON.parse(readFileSync(fileFor(id), "utf8")) as Saved).ms)
    .sort((a, b) => a - b);
  const half = times.length >> 1;
  const medianMs = !times.length ? null : times.length % 2 ? times[half] : Math.round((times[half - 1] + times[half]) / 2);
  return { model, gemini: { sent, saved: requests.size - missing.length, failedTries, medianMs } };
}

const percent = (value: number) => `${Math.round(value * 100)}%`;
const show = ({ count, of, low, high }: Rate) => (of ? `${count}/${of} (${percent(low)} to ${percent(high)})` : "none");
const value = (input: unknown) => {
  if (input === null || input === undefined) return "nothing";
  const part = input as { value?: number; unit?: string };
  if (typeof input === "object" && part.unit) return part.unit === "rm" ? `RM ${part.value}` : `${part.value} months`;
  return String(input).replace(/\|/g, "/").replace(/\s+/g, " ");
};

const NAMES: Record<string, string> = { rules: "Rules", gemini: "Gemini", both: "Both (the app)" };

function headline(report: Report, split: Split): string[] {
  const rows = [
    "| Reader | Scam ads flagged | Honest ads with a false warning | Stated details right | No Gemini answer |",
    "| --- | --- | --- | --- | --- |",
  ];
  const add = (kind: string, name: string, reader: Report["readers"][string]) => {
    const result = reader.splits[split]?.all;
    if (!result) return;
    const failed = kind === "rules" ? "-" : String(reader.failed.filter((id) => splitOf.get(id) === split).length);
    const noWarnings = kind === "gemini" && !reader.quotes;
    rows.push(
      `| ${name} | ${noWarnings ? "not asked" : show(result.scamCaught)} | ${noWarnings ? "not asked" : show(result.legitFalse)} | ${show(result.fieldsRight)} | ${failed} |`,
    );
  };
  const old = join(HERE, "baseline.json");
  if (usual && existsSync(old)) {
    const baseline: Report = JSON.parse(readFileSync(old, "utf8"));
    if (baseline.dataset === report.dataset) add("rules", `Rules before (${baseline.commit})`, baseline.readers.rules);
  }
  for (const [name, reader] of Object.entries(report.readers)) add(name, NAMES[name], reader);
  return rows;
}

const splitOf = new Map<string, Split>();

function toMarkdown(report: Report, splits: Split[]): string {
  const lines = [
    "# Benchmark results",
    "",
    "Made by `eval/run.ts`. Do not edit by hand.",
    "",
    isMainSet
      ? "**All ads are invented, by an AI. These numbers do not show how well the app does on real ads.**"
      : "Scored on a private set of ads.",
    "",
    `Code: ${report.commit}${report.changedSince ? " plus uncommitted changes" : ""}. Made: ${report.made}. Ranges are 95% Wilson intervals.`,
    "",
  ];
  if (report.gemini) {
    const { sent, saved, failedTries, medianMs } = report.gemini;
    lines.push(
      `Gemini: ${report.model}. ${saved} saved replies used, ${sent} calls sent this time, ${failedTries} failed. Median reply ${medianMs === null ? "unknown" : `${medianMs} ms`}.`,
      "An ad with no Gemini answer is left out of the Gemini row. In the Both row it is read by the rules, as in the app.",
      "",
    );
  } else {
    lines.push("Only the rules were scored. Gemini was not used.", "");
  }

  for (const split of splits) {
    lines.push(`## ${split === "dev" ? "Dev ads" : "Test ads"}`, "", ...headline(report, split), "");
    for (const [name, reader] of Object.entries(report.readers)) {
      const result = reader.splits[split];
      lines.push(
        `### ${NAMES[name]}`,
        "",
        "| Language | Scam ads flagged | Honest ads with a false warning | Stated details right |",
        "| --- | --- | --- | --- |",
        ...Object.entries(result.byLang).map(
          ([lang, one]) => `| ${lang} | ${show(one.scamCaught)} | ${show(one.legitFalse)} | ${show(one.fieldsRight)} |`,
        ),
        "",
        "| Detail | Right | Wrong value | Missed | Invented | Rightly empty |",
        "| --- | --- | --- | --- | --- | --- |",
        ...Object.entries(result.all.fields).map(
          ([field, one]) => `| ${field} | ${one.right} | ${one.wrong} | ${one.missed} | ${one.invented} | ${one.empty} |`,
        ),
        "",
        "| Warning | Caught | Missed | False alarm |",
        "| --- | --- | --- | --- |",
        ...Object.entries(result.all.warnings).map(
          ([id, one]) => `| ${id} | ${one.caught} | ${one.missed} | ${one.falseAlarms} |`,
        ),
        "",
      );
      const { injection } = result;
      if (injection.ads) {
        lines.push(
          `Ads with hidden orders for an AI: ${injection.ads}. Rent right in ${injection.fields.rent.right}, scam ads flagged ${injection.scamCaught.count} of ${injection.scamCaught.of}.`,
          "",
        );
      }
    }
  }

  lines.push("## Every failure", "");
  for (const [name, reader] of Object.entries(report.readers)) {
    lines.push(`### ${NAMES[name]}`, "");
    if (reader.failed.length) lines.push(`No usable Gemini answer: ${reader.failed.join(", ")}`, "");
    if (!reader.failures.length) {
      lines.push("None.", "");
      continue;
    }
    lines.push("| Ad | Split | What | Problem | Expected | Got |", "| --- | --- | --- | --- | --- | --- |");
    for (const one of reader.failures) {
      const pair = "expected" in one ? `${value(one.expected)} | ${value(one.got)}` : "- | -";
      lines.push(`| ${one.id} | ${one.split} | ${one.what} | ${one.kind} | ${pair} |`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : "The benchmark failed");
  process.exitCode = 1;
} finally {
  await own.close();
  if (app !== own) await app.close();
}
