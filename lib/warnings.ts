import { normalise } from "./parse";
import type { Details, PriceResult, Warning } from "./types";

// Our own cutoff for a rent that looks too low.
const LOW_RENT = 0.6;

const PAY_FIRST = [
  /\bpay(?:ment)? first\b(?! month|\s*\d)/i,
  /(?:\bpay\w*|transfer|bank in|deposit|booking fee)[^\n.;!]{0,40}\b(?:before|prior to)\b[^\n.;!,]{0,15}\bview\w*/i,
  /(?:deposit|booking fee|payment) (?:is )?(?:required|needed) (?:to|for) (?:a )?view/i,
  /\bno viewing (?:before|until|without)[^\n.;!]{0,15}(?:pay|deposit|booking)/i,
  /(?:bayar(?:an)?|deposit|booking) (?:dulu|dahulu)\b/i,
  /(?:bayar|deposit)[^\n.;!]{0,25}sebelum (?:tengok|lihat|viewing|melawat)/i,
  /(?:deposit|booking(?: fee)?) first\b(?! month)/i,
  /\bview\w*[^\n.;!,\d]{0,15}\bafter\b[^\n.;!,\d]{0,15}(?:deposit|pay\w*|booking)/i,
  /先(?:付|交|转账|汇款)(?:款|钱|订金|定金|押金)?/,
  /付(?:款|订金|定金|押金)后[^\n。,]{0,4}看房/,
];

// Money to hold a room, often worded politely.
const HOLD = "(?:reserv\\w*|secure|hold|lock|book|tempah|booking)";
const MONEY = "(?:pay\\w*|transfer|bank in|deposit|fee|bayar\\w*)";
const RESERVE = [
  new RegExp(`\\b${MONEY}\\b[^\\n.;!]{0,40}\\b(?:to|for|untuk) (?:\\w+ )?${HOLD}\\b(?! (?:an? )?(?:view|appointment|visit|slot))`, "i"),
  new RegExp(`\\b(?:to|untuk) ${HOLD}\\b(?! (?:an? )?(?:view|appointment|visit|slot))[^\\n.;!]{0,60}\\b${MONEY}\\b`, "i"),
  /\brefundable (?:booking|reservation|holding)\b/i,
  /\b(?:reservation|holding) (?:fee|deposit|payment)\b/i,
  /(?:付|交|转)[^\n。,]{0,10}(?:留房|保留|预留|锁定)|(?:留房|预留|保留)[^\n。,]{0,8}(?:付|交|转|订金|定金)/,
];
// Paying after seeing the room is normal.
const VIEWED = /\b(?:after|once|upon)\b.{0,15}\bview|\bview\w*\b.{0,15}\b(?:first|then|before)\b|\b(?:lepas|selepas)\b.{0,10}(?:tengok|lihat|view)|看房(?:后|後)/i;

const NO_VIEWING = [
  /\bno viewings?\b(?! (?:fee|charge|deposit|before|until|without))/i,
  /(?:cannot|can't|can not|unable to) (?:arrange )?view(?:ing)?\b(?! (?:after|before|at|on|during))/i,
  /viewing (?:is )?(?:not (?:possible|available|allowed)|unavailable)/i,
  /(?:online|video|virtual) (?:viewing|tour)s? only/i,
  /viewing (?:is )?(?:by |via )?(?:online|video) only/i,
  /(?:tak boleh|tidak boleh) (?:tengok|viewing|lihat)|tiada viewing/i,
  /(?:不能|无法|不可以)看房|只能(?:线上|视频)看房/,
];

const OVERSEAS = [
  /(?:\bi am|\bi'm|\bowner|\blandlord|\bcurrently)(?:(?!\bnot\b)[^\n.;!]){0,25}(?:overseas|abroad|outside malaysia|out of (?:the )?country)(?! (?:student|tenant))/i,
  /\boverseas (?:owner|landlord)\b/i,
  /\b(?:based|living|working|staying) (?:in )?(?:overseas|abroad)\b/i,
  /\biban\b|western union|moneygram/i,
  /di luar negara/i,
  /(?:房东|业主|屋主|我|人)[^\n。,]{0,6}(?:国外|海外)/,
];

const AGENT = [
  /\b(?:i am|i'm) (?:an? )?(?:registered |licensed |property |real estate |housing )*(?:agent|negotiator)\b/i,
  /\b(?:registered|licensed|property|real estate) (?:agent|negotiator)\b(?![^\n.;!]{0,15}(?:don't|do not|excuse|skip))/i,
  /\b(?:saya ejen|ejen (?:hartanah|berdaftar))\b/i,
  /(?:房产|地产|房屋)(?:中介|经纪)|我是(?:中介|经纪)/,
];
const AGENT_NUMBER = /\b(?:ren|rea|pea)[^\na-z\d]{0,4}(?:no\.?|number)?[^\na-z\d]{0,4}e?\d{3,}/i;

const URGENT = [
  /\burgent(?:ly)?\b|\blast (?:unit|room)\b|many (?:people )?(?:interested|asking)|act fast|\bhurry\b|today only/i,
  /\b(?:cepat|segera)\b/i,
  /急租|手快|最后一间/,
];

const NEGATED =
  /(?:\b(?:no|not|never|don't|dont|without|tak|tidak|tanpa|jangan|bukan)\b(?: [\w']+){0,3} ?|(?:不|不用|无需|无须|不需|不需要|不必|不是|没有))$/i;

function findPhrase(text: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    for (const match of text.matchAll(new RegExp(pattern, pattern.flags + "g"))) {
      const clause = text.slice(0, match.index).split(/[\n.,;!?。]/).at(-1)!;
      if (!NEGATED.test(clause)) return match[0].trim();
    }
  }
  return null;
}

export function findWarnings(input: string, details: Details, price: PriceResult): Warning[] {
  const text = normalise(input);
  const warnings: Warning[] = [];
  const add = (id: string, title: string, reason: string, phrase: string | null) => {
    if (phrase) warnings.push({ id, title, reason, phrase });
  };

  add("pay-first", "Asks for money before viewing", "See the room before you pay anything.", findPhrase(text, PAY_FIRST));
  if (!warnings.length && !VIEWED.test(text)) {
    add("reserve", "Asks for money to hold the room", "Scammers often call it refundable. See the room first.", findPhrase(text, RESERVE));
  }
  add("no-viewing", "No viewing in person", "You cannot confirm the room exists.", findPhrase(text, NO_VIEWING));
  add("overseas", "Owner or payment overseas", "Money sent abroad is hard to get back.", findPhrase(text, OVERSEAS));
  if (!AGENT_NUMBER.test(text)) {
    add("agent-no-number", "Agent without a number", "Ask for the REN, REA or PEA number and look it up.", findPhrase(text, AGENT));
  }

  const base = price.kind === "listings" ? price.median : price.kind === "guide" ? price.low : null;
  if (base && details.rent && details.rent < base * LOW_RENT) {
    add("low-rent", "Rent is unusually low", "Very cheap rooms can be bait.", `RM ${details.rent.toLocaleString("en-MY")}`);
  }

  if (warnings.length) {
    add("urgent", "Pushes you to hurry", "Take time to check first.", findPhrase(text, URGENT));
  }
  return warnings;
}
