import { BILLS, findUtilities, normalise } from "./parse";

export const ITEMS = [
  "bed",
  "desk",
  "wardrobe",
  "fan",
  "aircond",
  "window",
  "bathroom",
  "kitchen",
  "utilities",
] as const;
export type Item = (typeof ITEMS)[number];
export type Mention =
  | { state: "stated"; phrase: string }
  | { state: "excluded"; phrase: string; says: string }
  | { state: "not mentioned" };
export type Mentions = Record<Item, Mention>;

const BATH = "(?:bath ?rooms?|toilets?|washrooms?|bath\\b)";
const BILIK_AIR = "(?:bilik air|bilik mandi|tandas)";
const CN_BATH = "(?:卫生间|衛生間|洗手间|洗手間|浴室|厕所|廁所|卫浴|衛浴|冲凉房|沖涼房)";

const STATED: Record<Exclude<Item, "utilities">, RegExp> = {
  bed: /(?:\b(?:single|double|queen|king|bunk)[- ]?(?:size[d]? )?)?\bbeds?(?: ?frame)?\b(?! ?bugs?\b)(?!\s*[,&+/]?\s*\d\s*bath)|\bmattress(?:es)?\b|\bkatil\b|\btilam\b|床/gi,
  desk: /(?<!\b(?:front|help) )\bdesks?\b|(?<!\b(?:dining|coffee|pool|side|bedside|dressing) )\btables?\b|\bmeja\b(?! (?:makan|solek|kopi))|书桌|書桌|(?<!餐)桌子|书台|書台/gi,
  wardrobe: /\bwardrobes?\b|(?<!\bwater )\bclosets?\b|\balmari\b|衣柜|衣櫃|衣橱/gi,
  fan: /(?:\b(?:ceiling|standing|wall|table) )?(?<!\bexhaust )\bfans?\b|\bkipas\b|风扇|風扇|吊扇|电扇|電扇/gi,
  aircond:
    /\bair[- ]?con(?:d(?:itioner|itioning|itioned)?)?s?\b(?! point)|\ba\/?c\b(?! ?(?:no\b|number|[:.]?\s*\d))|penghawa dingin|penyaman udara|冷气|冷氣|空调|空調/gi,
  window: /\bwindows?\b|\btingkap\b|(?<!橱)窗/gi,
  bathroom: new RegExp(
    `\\b(?:private|own|attached|personal|en-? ?suite) (?:and )?(?:private |attached )?${BATH}|\\ben-?suite\\b|${BATH} (?:is )?attached|\\broom (?:with|c\\/w) (?:a )?${BATH}|${BILIK_AIR} (?:sendiri|persendirian|peribadi)|bilik (?:ada|dengan) ${BILIK_AIR}|(?:独立|獨立|私人|自带|自帶|独用|带|帶)(?:独立|獨立|私人)?${CN_BATH}|套房`,
    "gi",
  ),
  kitchen: /\bkitchen(?:ette)?s?\b|\bdapur\b|\bcooking allowed\b|\bcan cook\b|\bboleh (?:me)?masak\b|厨房|廚房|可以?煮/gi,
};

const EXCLUDED: [Item[], string, RegExp][] = [
  [["bed", "desk", "wardrobe"], "unfurnished", /\bun-?furnished\b|\b(?:no|without)(?: any)? furniture\b|(?:tiada|tanpa|tak ada) perabot|(?:没有|沒有|没|无|無)(?:家具|傢俬|家私)/i],
  [["aircond"], "fan only", /\bfans? (?:room )?only\b|\bkipas (?:sahaja|saja|je)\b|(?:只有|仅有|僅有)(?:风扇|風扇|吊扇)/i],
  [["window"], "no window", /\bwindowless\b/i],
  [
    ["bathroom"],
    "shared bathroom",
    new RegExp(
      `(?<!\\b(?:no|not) )\\b(?:shar(?:e|ed|ing)|common) (?:kitchen (?:and|&) )?${BATH}|${BATH} (?:is )?(?:shared|sharing)\\b|${BILIK_AIR} (?:ber|di)?kongsi|(?<!(?:tak|tidak|tanpa|tiada) (?:perlu )?)\\bkongsi ${BILIK_AIR}|(?<!(?:不用|不需|不|无需|無需))(?:共用|公用|合用|共享)${CN_BATH}`,
      "i",
    ),
  ],
  [["kitchen"], "no cooking", /\b(?:no cooking|cannot cook|can't cook|cooking (?:is )?not allowed)\b|(?:tak|tidak) (?:boleh|dibenarkan) (?:me)?masak|(?:不可以?|不能|不准|禁止?)煮/i],
];

const FURNISHED =
  /\b(?:fully |full )?(?<!(?:un-?|semi[- ]?|partially |partly |not ))furnished\b|perabot lengkap|lengkap (?:dengan )?perabot|(?:家私|家具|傢俬)齐全|全家私/i;

const NOUN: Record<Item, string> = {
  bed: "bed",
  desk: "desk",
  wardrobe: "wardrobe",
  fan: "fan",
  aircond: "aircond",
  window: "window",
  bathroom: "private bathroom",
  kitchen: "kitchen",
  utilities: "utilities",
};

const NO_BEFORE =
  /(?:\b(?:no|not|non|(?<!with ?\/ ?)without|w\/o|tanpa|tiada|tak ?ada|tidak ada|takde|xde|x ada|(?:doesn't|does not|don't|do not) have|excluding|(?:not|tak|tidak) (?:included?|provided|termasuk):?)[ -]+|(?:没有|沒有|不带|不帶|不含|不包括?|不提供|没|沒|无|無|❌|✗|✘) ?)(?:(?:an?|any|own|proper|working|study|ceiling|outside|sebarang)\s+|任何)*$/i;
const NO_AFTER =
  /^ ?(?:(?:is|are|[:=-]) ?)*(?:not (?:included|provided|available)|none|no|tiada|tak ?ada|takde|xde|tidak (?:ada|disediakan)|没有|沒有|不包|不提供|❌|✗|✘) ?(?=$|[\n,.;!?。、)])/i;
const GIVEN_AFTER = /^ ?(?:is |are )?(?:included|provided|available|disediakan|ada\b|提供|有)/i;
const EXTRA_AFTER = /^ ?(?:fee|charge|limit|issue|problem|restriction)/i;

const JOIN = /^(?: ?, ?(?:or|nor|and|atau|dan)? ?| ?、 ?| ?[/&+] ?| (?:or|nor|and|atau|dan) |或|和|与)$/i;
const JOIN_OR = /\b(?:or|nor|atau)\b|或/i;

type Match = { item: Item; start: number; end: number };

// Items joined in one list, such as "bed, desk or wardrobe".
function getLists(text: string): Match[][] {
  const matches: Match[] = [];
  for (const [item, pattern] of Object.entries(STATED)) {
    for (const match of text.matchAll(pattern)) {
      matches.push({ item: item as Item, start: match.index, end: match.index + match[0].length });
    }
  }
  matches.sort((a, b) => a.start - b.start);
  const lists: Match[][] = [];
  for (const match of matches) {
    const last = lists.at(-1)?.at(-1);
    if (last && JOIN.test(text.slice(last.end, match.start))) lists.at(-1)!.push(match);
    else lists.push([match]);
  }
  return lists;
}

export function getMentions(adText: string): Mentions {
  const text = normalise(adText);
  const result = Object.fromEntries(ITEMS.map((item) => [item, { state: "not mentioned" }])) as Mentions;
  const state = (item: Item, phrase: string) => {
    if (result[item].state === "not mentioned") result[item] = { state: "stated", phrase: phrase.trim() };
  };
  const exclude = (item: Item, phrase: string, says = `no ${NOUN[item]}`) => {
    if (result[item].state !== "excluded") result[item] = { state: "excluded", phrase: phrase.trim(), says };
  };

  for (const list of getLists(text)) {
    const joins = list.map((match, index) => (index ? text.slice(list[index - 1].end, match.start) : ""));
    const rest = text.slice(list.at(-1)!.end);
    const before = text.slice(0, list[0].start).match(NO_BEFORE);
    const negated = before && !EXTRA_AFTER.test(text.slice(list[0].end));
    const anyOr = joins.some((join) => JOIN_OR.test(join));

    // How far a "no" at either end of the list reaches.
    let first = negated ? 1 : 0;
    while (negated && first < list.length) {
      const join = joins[first];
      if (/^ ?,/.test(join) ? !anyOr : !JOIN_OR.test(join) && GIVEN_AFTER.test(rest)) break;
      first++;
    }
    let last = list.length;
    const after = rest.match(NO_AFTER);
    if (after) {
      last--;
      while (last > first && !/^ ?,/.test(joins[last])) last--;
    }

    list.forEach(({ item, start, end }, index) => {
      if (index < first) exclude(item, text.slice(before!.index, end));
      else if (index >= last) exclude(item, text.slice(start, list.at(-1)!.end) + after![0]);
      else state(item, text.slice(start, end));
    });
  }

  for (const [items, says, pattern] of EXCLUDED) {
    const match = text.match(pattern);
    if (match) items.forEach((item) => exclude(item, match[0], says));
  }

  const furnished = text.match(FURNISHED);
  if (furnished) (["bed", "desk", "wardrobe"] as const).forEach((item) => state(item, furnished[0]));

  const bills = findUtilities(text);
  const named = text.match(new RegExp(`(?<!deposit )${BILLS}(?!\\w| ?(?:deposit|heater|kettle|押金))`, "i"));
  if (bills.value === "no") exclude("utilities", bills.phrase, "utilities not included");
  else if (bills.value === "yes") state("utilities", bills.phrase);
  else if (named) state("utilities", named[0]);
  return result;
}
