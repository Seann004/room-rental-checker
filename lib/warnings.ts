import { normalise, removePhones } from "./parse";
import type { Details, PriceResult, Quote, Warning } from "./types";
import {
  ABROAD,
  ABROAD_ZH,
  AGENT,
  AGENT_NUMBER,
  AWAY,
  BALANCE,
  KEYS_LEFT,
  KEYS_POSTED,
  KEY_WORD,
  LOCAL,
  MONEY_WORD,
  MOVING_OUT,
  NEGATED,
  NOT_NEEDED,
  NO_MONEY,
  NO_VIEWING,
  OVERSEAS,
  PAST,
  PAY_FIRST,
  PAY_NOW,
  RESERVE,
  SIGNED,
  TENANT,
  URGENT,
  VIEWED,
  any,
} from "./warningPatterns";

// Our own cutoff for a rent that looks too low.
const LOW_RENT = 0.6;

const TEXTS = {
  "pay-first": ["Asks for money before viewing", "See the room before you pay anything."],
  reserve: ["Asks for money to hold the room", "Scammers often call it refundable. See the room first."],
  "no-viewing": ["No viewing in person", "You cannot confirm the room exists."],
  overseas: ["Owner or payment overseas", "Money sent abroad is hard to get back."],
  "keys-remote": ["Keys without meeting the owner", "Meet the owner at the room before you pay."],
  "agent-no-number": ["Agent without a number", "Ask for the REN, REA or PEA number and look it up."],
  "low-rent": ["Rent is unusually low", "Very cheap rooms can be bait."],
  urgent: ["Pushes you to hurry", "Take time to check first."],
} as const;
type Id = keyof typeof TEXTS;
type QuoteId = Exclude<Id, "low-rent">;

const viewedFirst = (text: string) => VIEWED.test(text.replace(/refund\w*[^\n.;!]{0,40}view\w*/gi, ""));

const signedFirst = (sentence: string) => SIGNED.test(sentence) && !BALANCE.test(sentence);

const before = (text: string, at: number) => text.slice(0, at).split(/[\n.,;!?。]/).at(-1)!;
const after = (text: string, at: number) => text.slice(at).split(/[\n.,;!?。]/)[0];
const isNegated = (text: string, start: number, end: number) => NEGATED.test(before(text, start)) || NOT_NEEDED.test(text.slice(end));

function sentence(text: string, start: number, end: number): string {
  const stop = /[\n;!?。]|\.(?!\d)/;
  return text.slice(0, start).split(stop).at(-1)! + text.slice(start, end) + text.slice(end).split(stop)[0];
}

type Skip = (text: string, start: number, end: number) => boolean;
const whenSigned: Skip = (text, start, end) => signedFirst(sentence(text, start, end));
const atHandover: Skip = (text, start, end) => whenSigned(text, start, end) || MOVING_OUT.test(sentence(text, start, end));
const forTenant: Skip = (text, start, end) => TENANT.test(before(text, start) + text.slice(start, end) + after(text, end).slice(0, 12));
const fromTenantOrPast: Skip = (text, start, end) => forTenant(text, start, end) || PAST.test(before(text, start));

function findPhrase(text: string, patterns: RegExp[], skip?: Skip): string | null {
  for (const pattern of patterns) {
    for (const match of text.matchAll(new RegExp(pattern, pattern.flags + "g"))) {
      const end = match.index + match[0].length;
      if (!isNegated(text, match.index, end) && !skip?.(text, match.index, end)) return match[0].trim();
    }
  }
  return null;
}

const MAX_QUOTES = 10;
const MAX_PHRASE = 200;

// A quote must say what its warning claims, so a wrong label or a harmless line is dropped.
const NEEDS: Record<QuoteId, RegExp[]> = {
  "pay-first": [MONEY_WORD, /\b(?:first|before|prior|once|after|until|unless|upon|to|for|then|now|today|immediately|dulu|dahulu|sebelum|baru|lepas|selepas|untuk|sekarang)\b|[先前后後才]|马上|立刻/i],
  reserve: [MONEY_WORD, /reserv|secur|hold|lock|book|confirm|guarantee|slot|refund|tempah|simpan|sahkan|\bcop\b|留|订|訂|锁|定金/i],
  "no-viewing": [
    /view|visit|\bsee|show|meet|inspect|tour|in person|tengok|lihat|jumpa|看|参观|见面/i,
    /\b(?:no|not|never|cannot|can't|won't|unable|only|without|instead|tak|tidak|tiada|takde|belum|hanya|online|video|virtual|photos?|pictures?)\b|[不无無没]|只能|视频|照片/i,
  ],
  overseas: [any(`\\b${ABROAD}`, ABROAD_ZH, "\\bnot .*(?:malaysia|country)|不在|\\biban\\b|western union|moneygram|swift|remit|crypto|bitcoin|usdt|\\bcountry\\b", `\\b(?:${AWAY}|kerja|bekerja|tinggal) (?:\\w+ )?(?:in|at|di) \\w{3,}`, "在[^\\n。,]{2,6}(?:工作|上班|居住|定居)")],
  "keys-remote": [
    KEY_WORD,
    /\b(?:post|pos|mail|courier|kurier|ship|deliver|send|sent|leave|left|collect|pick|get|take|pass|give|hand|bring|drop|kept|with|ambil|hantar|titip|tinggal|bagi|serah)|[寄放留拿取领交给]|快递/i,
  ],
  "agent-no-number": [/\b(?:agent|negotiator|ejen)\b|中介|经纪/i],
  urgent: [
    /urgent|\blast\b|fast|quick|hurry|today|tonight|tomorrow|\bnow\b|soon|immediate|interested|asking|others?\b|first come|slots?\b|cepat|segera|hari ini|ramai|sekarang|[快急]|今天|最后|马上|立[即刻]|先到|很多人/i,
  ],
};

const HARMLESS: Record<QuoteId, Skip> = {
  "pay-first": (text, start, end) =>
    NO_MONEY.test(text.slice(start, end)) || /\bfirst month/i.test(text.slice(start, end)) || viewedFirst(sentence(text, start, end)) || whenSigned(text, start, end),
  reserve: (text, start, end) => NO_MONEY.test(text.slice(start, end)) || whenSigned(text, start, end),
  "no-viewing": (text, start, end) =>
    /\bfees?\b|appointment|\b(?:after|before|at|on|during) (?:\d|(?:sun|mon|tues|wednes|thurs|fri|satur)day|week|public)|weekend|晚上|周末|看[房屋][费費]/i.test(sentence(text, start, end)),
  overseas: (text, start, end) => {
    const phrase = text.slice(start, end);
    return (
      fromTenantOrPast(text, start, end) ||
      (LOCAL.test(phrase) && !/\b(?:not|outside|left)\b|不在/i.test(phrase) && !any(`\\b${ABROAD}`, ABROAD_ZH).test(phrase)) ||
      any(`\\b(?:not|bukan|tak|tidak)\\b(?: \\w+){0,3} ${ABROAD}`, "不在(?:国外|海外)").test(phrase) ||
      /\b(?:near|nearby|dekat|bus|checkpoint|commut\w*|embassy|style|restaurant)\b|附近/i.test(phrase)
    );
  },
  "keys-remote": (text, start, end) => {
    const said = sentence(text, start, end);
    return !KEYS_POSTED.some((pattern) => pattern.test(said)) && (atHandover(text, start, end) || viewedFirst(said) || /\b(?:meet|show)\b/i.test(said));
  },
  "agent-no-number": (text, start, end) =>
    /\b(?:no|not|bukan|don't|excuse|fee|commission|komisen)\b|中介[费費]|不是|[无無免]/i.test(before(text, start) + text.slice(start, end) + after(text, end)),
  urgent: (text, start, end) => /\b(?:not urgent|no (?:rush|hurry)|take your time)\b|不急/i.test(text.slice(start, end)),
};

const isWord = (char = "") => /[a-z\d]/i.test(char);
// One space between words, with line breaks kept because they end a sentence.
const flatten = (text: string) =>
  removePhones(normalise(text))
    .replace(/ ?, ?(?!\d)/g, ", ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .trim();

// Keeps only quotes the ad really contains. The words shown are cut from the ad, not taken from the model.
export function checkQuotes(value: unknown, adText: string): Quote[] {
  if (!Array.isArray(value)) return [];
  const ad = flatten(adText);
  const search = ad.replace(/\n/g, " ").toLowerCase();
  const quotes: Quote[] = [];
  for (const item of value.slice(0, MAX_QUOTES * 3)) {
    if (quotes.length === MAX_QUOTES) break;
    const { id, phrase } = (item ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || !Object.hasOwn(NEEDS, id) || typeof phrase !== "string" || phrase.length > MAX_PHRASE) continue;
    if (quotes.some((quote) => quote.id === id)) continue;
    const wanted = flatten(phrase).replace(/\n/g, " ").replace(/^[\s"“”'.…,]+|[\s"“”'.…,]+$/g, "").toLowerCase();
    if (wanted.length < (/[\u3400-\u9fff]/.test(wanted) ? 4 : 8)) continue;
    if (!NEEDS[id as QuoteId].every((pattern) => pattern.test(wanted))) continue;

    for (let start = search.indexOf(wanted); start >= 0; start = search.indexOf(wanted, start + 1)) {
      const end = start + wanted.length;
      const cut = (isWord(search[start - 1]) && isWord(search[start])) || (isWord(search[end - 1]) && isWord(search[end]));
      if (cut || isNegated(ad, start, end) || HARMLESS[id as QuoteId](ad, start, end)) continue;
      quotes.push({ id, phrase: ad.slice(start, end).replace(/\n/g, " ") });
      break;
    }
  }
  return quotes;
}

export function findWarnings(input: string, details: Details, price: PriceResult, quotes: Quote[] = []): Warning[] {
  const text = normalise(input);
  const quoted = checkQuotes(quotes, input);
  const quote = (id: QuoteId) => quoted.find((item) => item.id === id)?.phrase ?? null;
  const warnings: Warning[] = [];
  const add = (id: Id, phrase: string | null) => {
    if (phrase) warnings.push({ id, title: TEXTS[id][0], reason: TEXTS[id][1], phrase });
  };

  // One warning about paying is enough. A rule match always beats a quote.
  const viewed = viewedFirst(text);
  const payFirst = findPhrase(text, PAY_FIRST) ?? (viewed ? null : findPhrase(text, PAY_NOW, whenSigned));
  const reserve = payFirst || viewed ? null : findPhrase(text, RESERVE, whenSigned);
  add("pay-first", payFirst ?? (reserve ? null : quote("pay-first")));
  if (!warnings.length) add("reserve", reserve ?? (viewed ? null : quote("reserve")));

  add("no-viewing", findPhrase(text, NO_VIEWING) ?? quote("no-viewing"));
  add("overseas", findPhrase(text, OVERSEAS, fromTenantOrPast) ?? quote("overseas"));
  add("keys-remote", findPhrase(text, KEYS_POSTED) ?? (viewed ? null : findPhrase(text, KEYS_LEFT, atHandover)) ?? quote("keys-remote"));
  if (!AGENT_NUMBER.test(text)) add("agent-no-number", findPhrase(text, AGENT) ?? quote("agent-no-number"));

  const base = price.kind === "listings" ? price.median : price.kind === "guide" ? price.low : null;
  if (base && details.rent && details.rent < base * LOW_RENT) add("low-rent", `RM ${details.rent.toLocaleString("en-MY")}`);

  if (warnings.length) add("urgent", findPhrase(text, URGENT) ?? quote("urgent"));
  return warnings;
}
