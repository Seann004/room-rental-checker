import { areas, type Area } from "@/data/areas";
import type { Details, Part, RoomType, Utilities } from "./types";

export function normalise(text: string): string {
  return text
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "")
    .replace(/，/g, ", ")
    .replace(/(\d)½/g, "$1.5")
    .replace(/½/g, "0.5")
    .normalize("NFKC")
    .replace(/\+\s*1\/2(?!\d)/g, "+0.5")
    .replace(/(rm ?)(\d{1,2}(?:\.\d{1,2})?)k\b/gi, (_, unit, value) => unit + Math.round(Number(value) * 1000))
    // "1.1k" is nearly always money. "1k" needs a month or a rent word beside it.
    .replace(/(?<![\d.]|rm ?|myr ?)(\d{1,2}\.\d{1,2})k\b(?! ?(?:sq|sf\b|km\b|m\b|step|people|view|follow|like))/gi, (_, value) => "RM" + Math.round(Number(value) * 1000))
    .replace(/(?<![\d.])(\d{1,2})k(?= ?(?:\/|per |a |nett? )? ?(?:months?|mth|sebulan|bulan|monthly|月))/gi, "$1000")
    .replace(/((?:\brent(?:al)?|\bsewa|\bprice|\bharga|月租|租金)[ :=-]*)(\d{1,2})k\b/gi, "$1$2000")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[ \t\u00a0]+/g, " ");
}

const PHONES = [
  /(?<!\d)\+\d[\d .()–—-]{7,14}\d/g,
  /(?<!\d)\(?(?:6[ .–—-]?)?\(?01\d\)?[ .–—-]{0,2}\d{3,4}[ .–—-]?\d{3,4}(?!\d)/g,
  /(?<!\d)\(?(?:6[ .–—-]?)?\(?0[3-9]\d?\)?[ .–—-]{0,2}\d{3,4}[ .–—-]?\d{3,4}(?!\d)/g,
];

export function removePhones(text: string): string {
  return PHONES.reduce((result, pattern) => result.replace(pattern, " "), text);
}

// "1000令吉" and "马币1000" read the same as "RM1000".
const toRm = (text: string) =>
  text.replace(/马币 ?(?=\d)/g, "RM").replace(/(rm ?\d) (?=\d{3}(?!\d))/gi, "$1").replace(/(?<![\d.,]|rm ?)(\d{1,2},\d{3}|\d{2,5})(\.\d{1,2})? ?(?:令吉|马币|ringgit\b)/gi, "RM$1$2");

const NUM = "\\d+(?:\\.\\d+)?|half|setengah|one|two|three|satu|dua|tiga|半|一|二|两|三";
const WORD_NUMBERS: Record<string, number> = {
  half: 0.5, setengah: 0.5, 半: 0.5,
  one: 1, satu: 1, 一: 1,
  two: 2, dua: 2, 二: 2, 两: 2,
  three: 3, tiga: 3, 三: 3,
};

function toNumber(word: string): number {
  return WORD_NUMBERS[word.toLowerCase()] ?? Number(word);
}

const RENT_WORD = /rental|\brent\b|\bsewa\b|\bprice\b|\bharga\b|monthly|bulanan|月租|租金|房租/gi;
const OTHER_WORD =
  /deposit|\bdepo?\b|cagaran|utilit|\bbil\b|\bbills?\b|water|electric|elektrik|wifi|booking|parking|parkir|agent fee|agreement|move[- ]?in|total|upfront|advance|pendahuluan|上期|押金|订金|定金|水电|停车/gi;
const OTHER_AFTER =
  /^[\s(]*(?:for |as |untuk )?(?:refundable )?(?:security |utility |booking )?(?:deposit|depo?\b|cagaran|utilit|\bbills?\b|booking|parking|agent fee|advance|押金|订金|定金|水电|停车)(?!\w*[\s:]*(?:\d|rm|incl|free|termasuk))/i;
const PER_MONTH =
  /^\s*(?:(?:je|jer|jek|sahaja|saja|shj|only|nett?)\b)?\s*(?:\/|per |a |each |se|一个|每)?\s*(?:months?\b|mth\b|mo\b|bulan\b|bln\b|monthly\b|pm\b|月)/i;

function lastIndex(pattern: RegExp, text: string): number {
  return [...text.matchAll(pattern)].at(-1)?.index ?? -1;
}

function parseRent(input: string): number | null {
  // Copied pages often put "/ month" on its own line.
  const text = input.replace(/\n\s*(?=\/ ?(?:month|mth|bulan)\b)/gi, " ");
  const strong = new Set<number>();
  const weak = new Set<number>();
  const clauses = removePhones(text).split(/[\n;|。!?]|,(?!\d{3}(?!\d))|\.(?!\d)/);

  for (const clause of clauses) {
    const amounts = clause.matchAll(
      /(?<![\d.+])(rm ?|myr ?)?(\d{1,2},\d{3}|\d{3,5})(\.\d{1,2})?(?![\d+])/gi,
    );
    for (const match of amounts) {
      const value = Number(match[2].replace(",", "") + (match[3] ?? ""));
      if (value < 200 || value > 10000) continue;

      const before = clause.slice(0, match.index);
      const after = clause.slice(match.index + match[0].length);
      if (/(?:\bbefore|\bwas|\basal|原价)\s*$/i.test(before)) continue;
      if (new RegExp(`${ACCESS_CARD}\\s*[:=-]?\\s*$`, "i").test(before)) continue;
      const rentAt = lastIndex(RENT_WORD, before);
      const otherAt = lastIndex(OTHER_WORD, before);
      const billsIncluded =
        /(?:incl|termasuk|包)/i.test(before) && !/(?:excl|not incl|(?:tak|tidak|\bx) ?termasuk|不包)/i.test(before);
      // "Deposit 2+1 RM850/month" still states the rent.
      const monthly = PER_MONTH.test(after) && /^(?:depo|wifi|押金)/i.test(before.slice(otherAt));
      if (otherAt > rentAt && !billsIncluded && !monthly) continue;

      const besideRent =
        rentAt >= 0 && /^\S+[\s:=-]*(?:is|only|from|dari|是|为)?[\s:=-]*$/i.test(before.slice(rentAt));
      const range = /^\s*(?:-|–|to|hingga)\s*(?:rm ?)?\d{3}/i.test(after);
      if (!besideRent && OTHER_AFTER.test(after)) continue;
      if (range) return null;

      if (besideRent || PER_MONTH.test(after) || (match[1] && rentAt >= 0)) {
        strong.add(value);
      } else if (match[1]) {
        weak.add(value);
      }
    }
  }

  const found = strong.size ? strong : weak;
  return found.size === 1 ? [...found][0] : null;
}

const DEPOSIT = "(?:deposit|depo\\b|\\bdep\\b\\.?|cagaran|押金)";
const MONTH = "(?:months?|mths?|bulan|bln|个月)";

function months(value: string | undefined): Part {
  if (!value) return null;
  const number = toNumber(value);
  return number <= 12 ? { value: number, unit: "months" } : null;
}

function parsePart(text: string, label: string): Part {
  const month = `(?:${NUM})\\s*${MONTH}`;
  // In "deposit 2 months advance 1 month" the 2 belongs to the deposit.
  const taken = `(?<=(?<!${MONTH}\\s*(?:of |for )?(?:\\w+ )?)(?:${DEPOSIT}|advance|pendahuluan|上期)[\\s:=-]*)${month}\\s*${label}[\\s:=-]*${month}`;
  const inMonths =
    text.match(new RegExp(`(?<![\\d.+])(?!${taken})(${NUM})\\s*${MONTH}\\s*(?:of |for )?(?:rental |rent )?${label}`, "i")) ??
    text.match(new RegExp(`${label}[\\s:=-]*(?:is )?(${NUM})\\s*${MONTH}`, "i"));
  if (inMonths) return months(inMonths[1]);

  const inRm =
    text.match(new RegExp(`${label}[\\s:=-]*(?:is )?rm ?(\\d{1,2},\\d{3}|\\d{2,5})(?!\\d)`, "i")) ??
    text.match(new RegExp(`rm ?(\\d{1,2},\\d{3}|\\d{2,5})\\s*${label}(?!\\s*:?\\s*(?:\\d|rm))`, "i"));
  return inRm ? { value: Number(inRm[1].replace(",", "")), unit: "rm" } : null;
}

const RM_AMOUNT = "rm ?(\\d{1,2},\\d{3}|\\d{2,5})(?:\\.\\d{1,2})?(?!\\d)";
const CARD = "(?:access ?card|card|key|kunci|kad(?: akses)?|remote)";
const ACCESS_CARD = "(?:access ?card|kad akses|门禁?卡)";
const OTHER_DEPOSITS = [
  `(?:${CARD}|\\bother) ?dep(?:osit)?\\b\\s*[:=-]?\\s*${RM_AMOUNT}`,
  `deposit ${CARD}\\s*[:=-]?\\s*${RM_AMOUNT}`,
  `(?<!(?:lost|lose|replace|replacement|hilang|ganti) )${ACCESS_CARD}\\s*[:=-]?\\s*${RM_AMOUNT}(?! ?(?:\\/|per |se|a month))`,
  `${RM_AMOUNT} *(?:for |as |untuk )?(?:${CARD} ?deposit|deposit ${CARD})(?!\\s*[:=])`,
];

// Takes these amounts out of the text, so they are not read as the security deposit.
function parseOtherDeposit(text: string): { otherDeposit?: Part; rest: string } {
  let total = 0;
  let rest = text;
  for (const pattern of OTHER_DEPOSITS) {
    rest = rest.replace(new RegExp(pattern, "gi"), (_, amount: string) => {
      total += Number(amount.replace(",", ""));
      return " ";
    });
  }
  return total ? { otherDeposit: { value: total, unit: "rm" }, rest } : { rest };
}

export const offersZeroDeposit = (text: string) =>
  /(?:(?<![a-z])(?:zer[o0]|free)|(?<![\d.,])0)[ -]*(?:rental |security )?deposit\b|\bno deposit (?:needed|required)|\btanpa deposit|[免零]押金/i.test(
    normalise(text),
  );

function parseDeposits(text: string): Pick<Details, "security" | "advance" | "utilityDeposit"> {
  const unit = "\\s*(?:months?\\b|mths?\\b|bulan\\b|bln\\b|个月)?";
  const count = "(\\d(?:\\.\\d+)?)";
  const plus = new RegExp(`(?<![\\d+.])${count}${unit}\\s*\\+\\s*${count}(?!\\d|\\.\\d)${unit}(?:\\s*\\+\\s*${count}${unit})?(?![\\d+])`, "gi");
  for (const match of text.matchAll(plus)) {
    const start = Math.max(0, match.index - 25);
    const nearby = text.slice(start, match.index + match[0].length + 25);
    const next = text.slice(match.index + match[0].length);
    if (!/deposit|\bdepo?\b|cagaran|押|move[- ]?in|upfront|month|bulan/i.test(nearby)) continue;
    if (/^\s*(?:(?:bed)?(?:rooms?|bilik|房)|utilit\w* deposit|contract|tenancy|free)/i.test(next)) continue;
    return { security: months(match[1]), advance: months(match[2]), utilityDeposit: months(match[3]) };
  }

  const chinese = text.match(/押([\d一二两三半])\s*付([\d一二两三半])/);
  if (chinese) {
    return { security: months(chinese[1]), advance: months(chinese[2]), utilityDeposit: null };
  }

  return {
    security: parsePart(text, `(?<!(?:utility|utilities|utiliti|booking) )(?:security |rental )?${DEPOSIT}(?! utilit)`) ??
      months(text.match(new RegExp(`(${NUM})\\s*${MONTH}\\s*(?:of )?security\\b`, "i"))?.[1]) ??
      (/\b(?:deposit|cagaran)[\s:]*sebulan\b/i.test(text) ? { value: 1, unit: "months" } : null),
    advance:
      parsePart(text, "(?:advance(?: rental| rent)?|pendahuluan|上期)") ??
      (/\b(?:advance|pendahuluan)[\s:]*sebulan\b/i.test(text) ? { value: 1, unit: "months" } : null) ??
      months(text.match(new RegExp(`\\+\\s*(${NUM})\\s*${MONTH}\\s*(?:of )?(?:rental|rent|sewa)\\b`, "i"))?.[1]),
    utilityDeposit: parsePart(text, "(?:(?:utility|utilities|utiliti) dep(?:osit)?\\b|deposit utilit(?:i|y|ies)|水电押金)"),
  };
}

const BILLS = "(?:utilit\\w*|water|electric\\w*|elektrik|letrik|air,? ?(?:dan |& ?)?api|api air|电费|水费|bills?\\b|\\bbil\\b|水电)";

function firstMatch(text: string, patterns: string[]): string | null {
  for (const pattern of patterns) {
    const match = text.match(new RegExp(`(?:${pattern})[a-z]*`, "i"));
    if (match) return match[0];
  }
  return null;
}

const POWER = "(?:electric\\w*|elektrik|letrik|air[- ]?con\\w*|电费|冷气)";

// Ads often say "utilities included" when the room's own electricity is metered or only shared areas are covered.
function findRoomPower(text: string): { value: "no" | "unknown"; phrase: string } | null {
  const metered = firstMatch(text, [
    `(?:except|kecuali|除了)[^\\n.;。]{0,15}${POWER}`,
    "(?<!\\bno )\\b(?:sub|separate|individual|own)[- ]?meter|meter (?:asing|sendiri)|独立电表",
    `${POWER}[^\\n.;。\\d]{0,25}(?:separate|by usage|per usage|pay per use|(?:per|by) meter|ikut (?:guna|penggunaan|meter)|按表)`,
    `${POWER}[^\\n;。\\d]{0,15}(?:rm ?)?\\d*\\.?\\d+ ?(?:sen)? ?(?:/|per|se) ?(?:unit|kwh|hour|jam)`,
  ]);
  if (metered) return { value: "no", phrase: metered };
  const shared = firstMatch(text, [`${BILLS}[^\\n.;。]{0,20}common area`, `common area[^\\n.;。]{0,10}${BILLS}`]);
  return shared ? { value: "unknown", phrase: shared } : null;
}

export function findUtilities(text: string): { value: Utilities; phrase: string } {
  const no = [
    `(?:exclud\\w*|\\bexcl\\b\\.?|not inclu[ds]\\w*|not incl\\b\\.?|(?:tak|tidak|\\bx) ?termasuk|不包括?|不含)[^\\n.;。\\d]{0,25}${BILLS}`,
    `${BILLS}[^,\\n.;。\\d]{0,20}(?:exclud|\\bexcl\\b|not incl|(?:tak|tidak|\\bx) ?termasuk|asing|不包|另计|另算|自付)`,
  ];
  const excluded = firstMatch(text, no);
  if (excluded) return { value: "no", phrase: excluded };
  const power = findRoomPower(text);
  if (power) return power;

  const yes = [
    `(?<!not )(?<!(?:tak|tidak) )(?:\\binclu[ds]\\w*|\\bincl?\\b\\.?|termasuk|(?<!不)包括?|(?<!不)含)[^\\n.;。\\d]{0,30}${BILLS}`,
    `${BILLS}[^\\n.;。\\d]{0,30}(?<!not )(?<!(?:tak|tidak) )(?:\\binclud|\\bincl?\\b|termasuk|(?<!不)包)`,
    "\\ball[ -]in\\b(?! one)|全包",
  ];
  const included = firstMatch(text, yes);
  return included ? { value: "yes", phrase: included } : { value: "unknown", phrase: "" };
}

const ROOM_TYPES: [RoomType, RegExp][] = [
  ["single", /\bsingle\b(?! (?:bed|storey|female|male|lady|ladies|person|tenant))|\bsmall room|bilik (?:kecil|bujang|single)|单人房|单房|小房/i],
  ["medium", /\bmedium\b|\bmiddle room|\bqueen room|bilik (?:sederhana|tengah)|中房/i],
  ["master", /\bmaster\b|bilik utama|主人房|大房|套房/i],
  ["studio", /\bstudio\b/i],
];

function parseRoomType(text: string): RoomType {
  const found = ROOM_TYPES.filter(([, pattern]) => pattern.test(text));
  return found.length === 1 ? found[0][0] : "unknown";
}

function parseTenancy(text: string): number | null {
  const period = `(${NUM})[ -]*(months?|mths?|bulan|years?|yrs?|tahun|个月|年)`;
  if (/\b(?:minimum|min|kontrak|contract|sewa(?:an)?|tempoh)[^\n\d.;,]{0,15}\bsetahun\b(?! (?:setengah|sekali))|\bsetahun (?:minimum|kontrak|contract)\b/i.test(text)) return 12;
  const match =
    text.match(new RegExp(`(?:minimum|\\bmin\\b|tenancy|contract|kontrak|lease|租期|合约|最少)[^\\n\\d.;,]{0,15}?${period}`, "i")) ??
    text.match(new RegExp(`(?<![\\d.+])${period}\\s*(?:minimum|\\bmin\\b|tenancy|contract|kontrak|lease|合约|起租)`, "i"));
  if (!match) return null;
  const total = toNumber(match[1]) * (/^(?:y|tahun|年)/i.test(match[2]) ? 12 : 1);
  return Number.isInteger(total) && total >= 1 && total <= 120 ? total : null;
}

function parseWalk(text: string): number | null {
  const match =
    text.match(/(?<!\d)(\d{1,2})[ -]*(?:minutes?|mins?|minit)\b[ -]*(?:by )?(?:walk|on foot|(?:ber)?jalan kaki)/i) ??
    text.match(/(?:\bwalk(?:ing)?(?: distance)?|jalan kaki|步行|走路)[\s:(]*(?:about |around |only |lebih kurang |约|大约|只需)?(\d{1,2})\s*(?:min|分钟)/i);
  const value = match ? Number(match[1]) : 0;
  return value > 0 ? value : null;
}

const NOT_HERE = /(?:\b(?:near|nearby|to|dekat|dengan|ke|lrt|mrt|old|station|stesen)|近|靠近|到)\s*$/i;

export function findArea(text: string): Area | null {
  const matches: { area: Area; start: number; end: number }[] = [];
  for (const area of areas) {
    if (area.name.startsWith("Section") && (!/\bpj\b|petaling jaya|八打灵/i.test(text) || /shah alam/i.test(text))) {
      continue;
    }
    for (const alias of area.aliases) {
      const pattern = /^[a-z]/.test(alias) ? `(?<![a-z\\d])${alias}(?![a-z\\d])(?! (?:valley|lama|road))` : alias;
      for (const match of text.matchAll(new RegExp(pattern, "gi"))) {
        matches.push({ area, start: match.index, end: match.index + match[0].length });
      }
    }
  }
  matches.sort((a, b) => a.start - b.start || b.end - a.end);

  const here: typeof matches = [];
  let skippedEnd = -1;
  let lastEnd = -1;
  for (const match of matches) {
    if (match.start < lastEnd) continue;
    lastEnd = match.end;
    const inSkippedList =
      skippedEnd >= 0 && /^\s*(?:,|\/|&|、|and|dan|和)\s*$/i.test(text.slice(skippedEnd, match.start));
    if (NOT_HERE.test(text.slice(0, match.start)) || inSkippedList) skippedEnd = match.end;
    else here.push(match);
  }

  here.sort((a, b) => Number(!!a.area.broad) - Number(!!b.area.broad) || b.end - b.start - (a.end - a.start));
  return here[0]?.area ?? null;
}

// Corrects an AI reading with the two things it tends to miss.
export function refine(details: Details, adText: string): Details {
  const power = findRoomPower(normalise(adText));
  const { otherDeposit } = parseAd(adText);
  const utilities = power && (power.value === "no" || details.utilities === "yes") ? power.value : details.utilities;
  return { ...details, utilities, ...(otherDeposit ? { otherDeposit } : {}) };
}

export function parseAd(input: string): Details {
  const text = toRm(normalise(input));
  const noPhones = removePhones(text);
  const { rest, ...other } = parseOtherDeposit(noPhones);
  return {
    rent: parseRent(text),
    area: findArea(text)?.name ?? null,
    roomType: parseRoomType(text),
    utilities: findUtilities(text).value,
    ...parseDeposits(rest),
    ...other,
    tenancyMonths: parseTenancy(noPhones),
    claimedWalkMin: parseWalk(noPhones),
  };
}
