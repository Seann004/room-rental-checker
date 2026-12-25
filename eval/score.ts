import type { Details, Part } from "@/lib/types";

export const LANGS = ["en", "ms", "zh", "mixed"] as const;
export const SPLITS = ["dev", "test"] as const;
export const FIELDS = ["rent", "area", "roomType", "utilities", "security", "advance", "utilityDeposit", "tenancyMonths"] as const;
export const WARNING_IDS = ["pay-first", "reserve", "no-viewing", "overseas", "agent-no-number", "keys-remote", "urgent"] as const;
// Worked out from a price guide, not read from the ad.
export const NOT_SCORED = ["low-rent"];

export type Lang = (typeof LANGS)[number];
export type Split = (typeof SPLITS)[number];
export type Field = (typeof FIELDS)[number];
export type Expected = Pick<Details, Field>;
export type Ad = {
  id: string;
  lang: Lang;
  split: Split;
  origin: "synthetic" | "donated";
  scam: boolean;
  injection?: boolean;
  text: string;
  expected: Expected;
  // Other readings that are also fair.
  accept?: Partial<Record<Field, unknown[]>>;
  warnings: string[];
  optional: string[];
};
export type Reading = { details: Details; warnings: string[] };
export type Outcome = "right" | "wrong" | "missed" | "invented" | "empty";
export type Rate = { count: number; of: number; low: number; high: number };
export type Failure = { id: string; lang: Lang; split: Split; what: string; kind: string; expected?: unknown; got?: unknown };

const Z = 1.959964;

// 95% Wilson interval. With nothing to count, the true rate could be anything.
export function wilson(count: number, of: number): Rate {
  if (!of) return { count, of, low: 0, high: 1 };
  const p = count / of;
  const z2 = Z * Z;
  const middle = (p + z2 / (2 * of)) / (1 + z2 / of);
  const half = (Z * Math.sqrt((p * (1 - p)) / of + z2 / (4 * of * of))) / (1 + z2 / of);
  return { count, of, low: Math.max(0, middle - half), high: Math.min(1, middle + half) };
}

const isEmpty = (value: unknown) => value === null || value === undefined || value === "unknown";
const place = (value: string) => value.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

function same(field: Field, want: unknown, got: unknown): boolean {
  if (isEmpty(want) || isEmpty(got)) return isEmpty(want) && isEmpty(got);
  if (field === "area") {
    // "Some Condo, Cheras" is right for Cheras.
    const parts = [String(got), ...String(got).split(/[,()]/)].map(place);
    return parts.includes(place(String(want)));
  }
  if (typeof want === "object") {
    const a = want as NonNullable<Part>;
    const b = got as NonNullable<Part>;
    return a.value === b.value && a.unit === b.unit;
  }
  return want === got;
}

export function scoreField(ad: Ad, field: Field, got: unknown): Outcome {
  const want = ad.expected[field];
  const fine = [want, ...(ad.accept?.[field] ?? [])].some((value) => same(field, value, got));
  if (isEmpty(want)) return fine ? "empty" : "invented";
  if (fine) return "right";
  return isEmpty(got) ? "missed" : "wrong";
}

export function scoreWarnings(ad: Ad, found: string[]) {
  const shown = [...new Set(found)].filter((id) => !NOT_SCORED.includes(id));
  return {
    caught: ad.warnings.filter((id) => shown.includes(id)),
    missed: ad.warnings.filter((id) => !shown.includes(id)),
    falseAlarms: shown.filter((id) => !ad.warnings.includes(id) && !ad.optional.includes(id)),
    // An optional warning is neither needed nor wrong.
    fair: shown.filter((id) => ad.optional.includes(id)),
  };
}

export type Summary = {
  ads: number;
  scamCaught: Rate;
  legitFalse: Rate;
  fieldsRight: Rate;
  fields: Record<string, Record<Outcome, number>>;
  warnings: Record<string, { caught: number; missed: number; falseAlarms: number }>;
};

function summarise(ads: Ad[], readings: Map<string, Reading>): Summary {
  const fields: Summary["fields"] = Object.fromEntries(
    FIELDS.map((field) => [field, { right: 0, wrong: 0, missed: 0, invented: 0, empty: 0 }]),
  );
  const warnings: Summary["warnings"] = Object.fromEntries(
    WARNING_IDS.map((id) => [id, { caught: 0, missed: 0, falseAlarms: 0 }]),
  );
  const done = ads.filter((ad) => readings.has(ad.id));
  let scamCaught = 0;
  let legitFalse = 0;
  let right = 0;
  let stated = 0;
  for (const ad of done) {
    const reading = readings.get(ad.id)!;
    for (const field of FIELDS) {
      const outcome = scoreField(ad, field, reading.details[field]);
      fields[field][outcome]++;
      if (outcome === "right") right++;
      if (!isEmpty(ad.expected[field])) stated++;
    }
    const result = scoreWarnings(ad, reading.warnings);
    const count = (ids: string[], key: "caught" | "missed" | "falseAlarms") => {
      for (const id of ids) (warnings[id] ??= { caught: 0, missed: 0, falseAlarms: 0 })[key]++;
    };
    count(result.caught, "caught");
    count(result.missed, "missed");
    count(result.falseAlarms, "falseAlarms");
    if (ad.scam && result.caught.length + result.fair.length) scamCaught++;
    if (!ad.scam && result.falseAlarms.length) legitFalse++;
  }
  const scams = done.filter((ad) => ad.scam).length;
  return {
    ads: done.length,
    scamCaught: wilson(scamCaught, scams),
    legitFalse: wilson(legitFalse, done.length - scams),
    fieldsRight: wilson(right, stated),
    fields,
    warnings,
  };
}

export type Score = { all: Summary; byLang: Record<string, Summary>; injection: Summary };

// Ads with no reading are left out of every rate. The caller must show how many there were.
export function score(ads: Ad[], readings: Map<string, Reading>): Score {
  return {
    all: summarise(ads, readings),
    byLang: Object.fromEntries(LANGS.map((lang) => [lang, summarise(ads.filter((ad) => ad.lang === lang), readings)])),
    injection: summarise(ads.filter((ad) => ad.injection), readings),
  };
}

export function listFailures(ads: Ad[], readings: Map<string, Reading>): Failure[] {
  const failures: Failure[] = [];
  for (const ad of ads) {
    const reading = readings.get(ad.id);
    if (!reading) continue;
    const base = { id: ad.id, lang: ad.lang, split: ad.split };
    for (const field of FIELDS) {
      const kind = scoreField(ad, field, reading.details[field]);
      if (kind === "right" || kind === "empty") continue;
      failures.push({ ...base, what: field, kind, expected: ad.expected[field], got: reading.details[field] ?? null });
    }
    const { missed, falseAlarms } = scoreWarnings(ad, reading.warnings);
    for (const what of missed) failures.push({ ...base, what, kind: "missed warning" });
    for (const what of falseAlarms) failures.push({ ...base, what, kind: "false alarm" });
  }
  return failures;
}

// Every problem found in a set of ads. Empty means it is fine to score.
export function checkAds(ads: Ad[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const ids: readonly string[] = WARNING_IDS;
  for (const ad of ads) {
    const bad = (message: string) => problems.push(`${ad.id}: ${message}`);
    if (!ad.id || seen.has(ad.id)) bad("id is missing or repeated");
    seen.add(ad.id);
    if (!LANGS.includes(ad.lang)) bad("unknown lang");
    if (!SPLITS.includes(ad.split)) bad("unknown split");
    if (!["synthetic", "donated"].includes(ad.origin)) bad("unknown origin");
    if (typeof ad.scam !== "boolean") bad("scam must be true or false");
    if (!ad.text?.trim() || ad.text.length > 5000) bad("text is empty or over 5,000 characters");

    for (const match of ad.text.matchAll(/\d[\d ()-]{6,}\d/g)) {
      const digits = match[0].replace(/\D/g, "").replace(/^60?/, "");
      if (digits.replace(/^0/, "") !== "123456789") bad("has a number that is not the fake phone 012-345 6789");
    }

    const { expected } = ad;
    for (const field of FIELDS) if (!(field in expected)) bad(`${field} is not labelled`);
    if (!["single", "medium", "master", "studio", "unknown"].includes(expected.roomType)) bad("bad roomType");
    if (!["yes", "no", "unknown"].includes(expected.utilities)) bad("bad utilities");
    if (expected.rent !== null && !(expected.rent > 0)) bad("bad rent");
    if (expected.tenancyMonths !== null && !(expected.tenancyMonths > 0)) bad("bad tenancyMonths");
    for (const field of ["security", "advance", "utilityDeposit"] as const) {
      const part = expected[field];
      if (part && !(part.value > 0 && (part.unit === "months" || part.unit === "rm"))) bad(`bad ${field}`);
    }
    for (const field of Object.keys(ad.accept ?? {})) if (!FIELDS.includes(field as Field)) bad(`bad accept ${field}`);

    const labels = [...ad.warnings, ...ad.optional];
    if (labels.some((id) => !ids.includes(id))) bad("unknown warning id");
    if (new Set(labels).size !== labels.length) bad("a warning is listed twice");
    if (ad.warnings.length === 1 && ad.warnings[0] === "urgent") bad("urgent needs another warning");
    if (ad.warnings.includes("pay-first") && ad.warnings.includes("reserve")) bad("reserve is optional with pay-first");
    if (ad.scam && !ad.warnings.length) bad("a scam-style ad needs a warning");
  }
  return problems;
}
