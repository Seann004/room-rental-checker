import { normalise, removePhones } from "./parse";
import type { Details, PriceResult, Quote, Warning } from "./types";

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

const any = (...parts: string[]) => new RegExp(parts.join("|"), "i");
// Up to max characters of one sentence, without the blocked words.
const gap = (max: number, blocked = "") => `(?:${blocked && `(?!${blocked})`}(?:[^\\n.;!。]|\\.(?=\\d))){0,${max}}`;

const SEE = "(?:view|see\\b|seeing|visit|inspect|tour\\b|tengok|lihat|melawat)";
const PAID = "(?:\\bpay|transfer|bank in|deposit|\\bfee\\b|booking|bayar)";
const CONTACT = "whatsapp|wasap|\\bcall\\b|contact|\\bpm\\b|message|hubungi";

const PAY_FIRST = [
  /\bpay(?:ment)? first\b(?! month|\s*\d)/i,
  any(`(?:\\bpay\\w*|transfer|bank in|deposit|booking fee)${gap(40)}\\b(?:before|prior to)\\b[^\\n.;!,]{0,15}\\b${SEE}\\w*`),
  /(?:deposit|booking fee|payment) (?:is )?(?:required|needed) (?:to|for) (?:a )?view/i,
  any(`\\b(?:pay|transfer|bayar)\\b${gap(20, `${CONTACT}|${SEE}`)}\\b(?:to|for|untuk) (?:an? |the )?${SEE}\\w*`),
  /\bviewing (?:fee|deposit|charge)s?\b/i,
  any(`\\b(?:no|cannot|can't) (?:arrange )?view(?:ing)?s? (?:before|until|unless|without)${gap(15)}(?:pay|deposit|booking|transfer)`),
  any(`(?:bayar\\w*|transfer|bank in|deposit|booking)${gap(30, `${SEE}|datang`)}\\b(?:dulu|dahulu)\\b`),
  any(`(?:bayar\\w*|transfer|bank in|deposit|booking)${gap(30, SEE)}\\bbaru (?:boleh |dapat |leh )?(?:${SEE}|datang|bagi alamat)\\w*`),
  /(?:bayar|deposit)[^\n.;!]{0,25}sebelum (?:tengok|lihat|viewing|melawat)/i,
  /(?:deposit|booking(?: fee)?) first\b(?! month)/i,
  /\bview\w*[^\n.;!,\d]{0,15}\bafter\b[^\n.;!,\d]{0,15}(?:deposit|pay\w*|booking)/i,
  any(`\\b(?:once|after|upon|lepas|selepas)\\b${gap(15, SEE)}${PAID}${gap(30, SEE)}\\b(?:view(?:ing)?|see the|visit|address|alamat|location|lokasi|tengok|lihat)\\b`),
  any(`\\b(?:address|alamat|unit number)\\b[^\\n.;!,\\d]{0,25}\\b(?:once|after|upon|lepas|selepas)\\b${gap(15, SEE)}${PAID}\\w*`),
  any(`(?:\\bpay\\w*|transfer|deposit|booking)${gap(30, SEE)}\\bthen${gap(20, SEE)}\\b(?:address|location)\\b`),
  /(?<!首)先(?:(?!看)[^\n。,]){0,4}(?:付|交(?!通)|[转轉][账帐帳]|[转轉汇匯][^\n。,看]{0,8}(?:押|[订訂]|定|[钱錢]|款|租)|[汇匯]款|打款)(?:款|[钱錢]|[订訂]金|定金|押金)?/,
  /(?:付|交(?!通)|[转轉]|[汇匯])[^\n。,看]{0,10}(?:后|後|才)[^\n。,]{0,6}(?:看房|看屋|参观|地址)/,
  /看[房屋]前[^\n。,不无無免]{0,6}(?:付|交(?!通)|[转轉])/,
];
// Paying at once, with no mention of seeing the room.
const PAY_NOW = [
  any(`\\b(?:pay|transfer|bank in|bayar)\\b${gap(15, "nothing")}(?:deposit|rm ?\\d|\\bfee\\b|booking)${gap(15)}\\b(?:today|tonight|now|immediately|hari ini|sekarang)\\b`),
];

// Money to hold a room, often worded politely.
const HOLD = "(?:reserv\\w*|secure|hold|lock|book|tempah|booking)";
const CONFIRM = "(?:confirm|guarantee|sahkan|simpan|cop)";
const MONEY = "(?:pay\\w*|transfer|bank in|deposit|fee|bayar\\w*)";
const NOT_VISIT = "(?! (?:an? |your |the )?(?:view|appointment|visit|facilit))";
const RESERVE = [
  any(`\\b${MONEY}\\b${gap(40, CONTACT)}\\b(?:to|for|untuk) (?:\\w+ )?(?:${HOLD}|${CONFIRM})\\b${NOT_VISIT}`),
  any(`\\brm ?\\d[\\d,.]*(?: (?:refundable|only|je|sahaja|now))? (?:to|untuk) (?:${HOLD}|${CONFIRM})\\b${NOT_VISIT}`),
  any(`\\b(?:to|untuk) ${HOLD}\\b${NOT_VISIT}(?! slot)${gap(60, CONTACT)}\\b${MONEY}\\b`),
  any(`\\b(?:to|untuk) ${CONFIRM}\\b${NOT_VISIT}${gap(25, CONTACT)}\\b(?:pay|transfer|bank in|bayar)\\b`),
  /\brefundable (?:booking|reservation|holding)\b/i,
  any(`\\brefundable (?:if|when)\\b${gap(25)}\\b(?:like|satisf\\w*|cancel|change|proceed)\\b`),
  /\b(?:reservation|holding) (?:fee|deposit|payment)\b/i,
  /(?:付|交(?!通)|[转轉])[^\n。,]{0,10}(?:留房|保留|[预預]留|[锁鎖]定)|(?:留房|[预預]留|保留)[^\n。,]{0,8}(?:付|交(?!通)|[转轉]|[订訂]金|定金)/,
  /(?:[订訂]金|定金|押金|诚意金)[^\n。,]{0,10}(?:留房|保留|[预預]留|[锁鎖]定|[锁鎖]房)/,
];

// Paying after seeing the room is normal.
const VIEWED = any(
  `\\b(?:after|once|upon|lepas|selepas)\\b(?:(?!${PAID}).){0,15}\\b(?:view|tengok|lihat)`,
  "(?<!\\b(?:no|not|cannot|can't|without) )\\bview\\w*\\b(?:(?!\\b(?:only|not|no|cannot)\\b).){0,15}\\b(?:first|then|before)\\b",
  "看[房屋](?:后|後)|先看[房屋]|满意(?:后|後|才|再)",
);
const viewedFirst = (text: string) => VIEWED.test(text.replace(/refund\w*[^\n.;!]{0,40}view\w*/gi, ""));

// So is paying when the agreement is signed, unless only the balance waits for it.
const SIGNED =
  /\b(?:after|once|upon|when|on|during|lepas|selepas|semasa|masa)\b.{0,20}(?:\bsign|agreement|tandatangan|perjanjian)|[签簽](?:约|約|合同|合约)/i;
const BALANCE = /balance|remaining|\bbaki\b|余款|尾款/i;
const signedFirst = (sentence: string) => SIGNED.test(sentence) && !BALANCE.test(sentence);

const LIMITED = "(?! (?:you )?(?:after|before|at|on|during|until|unless|without|weekdays?|weekends?|today|tonight|malam|lepas|selepas|sebelum|hujung)\\b)";
const NO_VIEWING = [
  /\bno viewings?\b(?! (?:fee|charge|deposit|before|until|unless|without))/i,
  any(`(?:cannot|can't|can not|unable to|not able to) (?:arrange |do |allow )?(?:an? |any )?(?:view(?:ing)?s?|show|meet)\\b(?! (?:you )?(?:the )?(?:room |unit )?(?:after|before|at|on|during|until|unless|without|weekdays?|weekends?|today|tonight)\\b)`),
  /viewings? (?:is |are )?(?:currently |now )?(?:not (?:possible|available|allowed)|unavailable|impossible)/i,
  /\bno need (?:to|for) (?:an? )?(?:view|visit)(?:ing)?\b(?! fee)/i,
  /(?:online|video|virtual)(?: call)? (?:viewing|tour|call)s? only/i,
  /\bonly (?:\w+ ){0,2}(?:online|video|virtual) (?:viewing|tour)/i,
  /viewing (?:is )?(?:by |via )?(?:online|video)(?: call)? only/i,
  any(`(?:\\btak|\\btidak|\\bx|\\bbelum) (?:boleh|dapat) (?:nak |datang |buat )?(?:tengok|viewing|view|lihat|jumpa)(?: bilik| rumah)?\\b${LIMITED}`),
  /\b(?:tiada|tak ada|takde) viewing\b/i,
  /(?<!(?:晚上|周末|周日|早上|平日|点后))(?:不能|[无無]法|不可以?|没办法|不方便|不提供|不安排)[^\n。,]{0,4}(?:看[房屋]|[带帶]看|参观|见面)/,
  /(?:[无無]需|不用|不必)(?:来|亲自)?看[房屋](?![费費])/,
  /只能(?:线上|在线|视频)看[房屋]/,
];

const ABROAD =
  "(?:overseas?|abroad|outside malaysia|out of (?:the )?country|luar negara|" +
  "(?:the )?(?:singapore|singapura|s'pore|sg(?! ?[a-z])|sg(?= (?:now|currently))|london|uk|united kingdom|england|scotland|ireland|dublin|" +
  "australia|sydney|melbourne|perth|brisbane|new zealand|auckland|usa|united states|america|amerika|new york|canada|toronto|vancouver|" +
  "dubai|uae|qatar|doha|saudi|hong ?kong|hk|china|shanghai|beijing|guangzhou|shenzhen|taiwan|taipei|japan|jepun|tokyo|korea|seoul|" +
  "india|indonesia|jakarta|bali|thailand|bangkok|vietnam|philippines|manila|brunei|" +
  "europe|germany|france|paris|italy|spain|netherlands|switzerland|turkey|africa|nigeria))\\b";
const ABROAD_ZH = "(?:国外|海外|外国|新加坡|狮城|英国|伦敦|澳洲|澳大利亚|墨尔本|悉尼|新西兰|纽西兰|美国|加拿大|日本|东京|韩国|香港|台湾|中国|上海|北京|迪拜|泰国|曼谷|印尼|文莱|欧洲|德国|法国)";
const OWNER = "(?:\\bi am|\\bi'm|\\bwe are|\\bwe're|\\bowners?|\\blandlord|\\blandlady|\\btuan rumah|\\bcurrently)";
const AWAY = "(?:working|living|staying|based|residing|stationed|studying|works|lives|stays)";
const MY_ZH = "(?:房东|房東|业主|業主|屋主|我|人)";

const OVERSEAS = [
  /(?:\bi am|\bi'm|\bowner|\blandlord|\bcurrently)(?:(?!\bnot\b)[^\n.;!]){0,25}(?:overseas|abroad|outside malaysia|out of (?:the )?country)(?! (?:student|tenant))/i,
  /\boversea(?:s)? (?:owner|landlord)\b/i,
  any(`\\b${AWAY} (?:and \\w+ |now |currently |permanently )?(?:(?:in|at) )?${ABROAD}(?! (?:student|tenant))`),
  any(`\\b(?:relocated|moved|transferred|posted) (?:\\w+ )?(?:to |in )?${ABROAD}`),
  any(`${OWNER}${gap(25, "\\b(?:not|from|back|studied|worked|previously|looking|moving|brand|company|operator)\\b|,")}\\b(?:in|at) ${ABROAD}`),
  /\bnot (?:\w+ )?(?:in|around in) (?:malaysia|the country)\b/i,
  any(`\\b(?:saya|owner|tuan rumah|kami)\\b${gap(20, "\\b(?:dari|bukan|pernah|cari)\\b|,")}\\b(?:di|kat|dekat) ${ABROAD}`),
  any(`\\b(?:kerja|bekerja|tinggal|berada|duduk|menetap) (?:\\w+ )?(?:(?:di|dekat|kat) )?${ABROAD}`),
  /\biban\b|western union|moneygram|\bswift code\b|\b(?:bitcoin|usdt)\b/i,
  any(`\\b(?:transfer|pay|bank in)\\b${gap(25)}\\b${ABROAD} (?:bank|account)`),
  /di luar negara/i,
  any(`${MY_ZH}[^\\n。,不]{0,6}(?:国外|海外)`),
  any(`${MY_ZH}[^\\n。,不]{0,6}(?:在|去了|搬到)${ABROAD_ZH}`),
  any(`(?:在|去了|搬到)${ABROAD_ZH}[^\\n。,]{0,3}(?:工作|上班|居住|定居|生活|出差|住)(?!的)`),
  /不在(?:马来西亚|大马|马来|国内|本地)/,
];
// These describe who the room is for, not the owner.
const TENANT =
  /\b(?:(?:sub)?tenants?|students?|housemates?|roommates?|expats?|foreigners?|applicants?|suitable|ideal|perfect|those|people|anyone|someone|if you|penyewa|pelajar|sesuai|untuk)\b|租客|房客|学生|留学|室友|适合|欢迎/i;

const KEY = "\\b(?:(?:room |house )?keys?|access cards?|kunci|kad akses)\\b";
const KEY_ZH = "(?:钥匙|鑰匙|门卡)";
const KEYS_POSTED = [
  any(`\\b(?:post(?:ed|ing)?|mail(?:ed|ing)?(?! ?box)|courier(?:ed|ing)?|ship(?:ped|ping)?|deliver(?:ed|ing)?|poskan|pos|kurier)(?: \\w+){0,3} ${KEY}`),
  any(`\\b(?:send|sent|hantar|kirim)(?: \\w+){0,3} ${KEY}${gap(15)}\\b(?:by|via|through|guna|melalui) (?:post|pos|courier|kurier|mail|grab|lalamove|runner)`),
  any(`${KEY}${gap(25, ",")}\\b(?:mailed|couriered|shipped|posted|delivered|sent (?:to you|by|via|through)|dihantar|dipos\\w*|by (?:post|courier|mail)|via (?:post|courier|mail|pos|grab|lalamove))\\b`),
  /(?:钥匙|鑰匙|门卡)[^\n。,不]{0,10}(?:寄|快[递遞])|(?:寄|快[递遞])[^\n。,]{0,6}(?:钥匙|鑰匙|门卡)/,
];
const KEEPER = "(?:guard|security|concierge|neighbou?r|pengawal|jaga|jiran|lockbox|lock box|mail ?box|letter ?box|locker|doormat)";
const HELPER = "(?:cousin|friend|brother|sister|nephew|niece|uncle|aunt|colleague|assistant|runner|kawan|sepupu|adik|abang|kakak|saudara|pekerja)";
const KEYS_LEFT = [
  any(`\\b(?:collect|get|take|pick ?up|grab|ambil|amik)${gap(20, ",")}${KEY}${gap(12, ",")}\\b(?:from|at|with|in|dari\\w*|dekat|kat|di|pada|dengan)\\b${gap(12, ",")}\\b${KEEPER}`),
  any(`\\b(?:leave|left|put|pass(?:ed)?|hide|tinggal\\w*|titip\\w*|letak)${gap(15, ",")}${KEY}${gap(8, ",")}\\b(?:with|at|to|in|under|dekat|kat|di|dengan|pada)\\b${gap(12, ",")}\\b${KEEPER}`),
  any(`${KEY}${gap(12, ",")}\\b(?:left|(?:picked up|collected) (?:at|from)|(?:is|are|be) (?:with|at|in|under)|kept|placed|hidden|ada (?:dengan|dekat|kat|pada|di)|ditinggalkan)\\b${gap(15, ",")}\\b${KEEPER}`),
  any(`\\b${HELPER}\\b${gap(25, "show|view|meet|tunjuk|,")}\\b(?:pass|give|hand|bring|send|bagi|beri|serah\\w*|hantar)${gap(15, ",")}${KEY}`),
  any(`(?:保安|警卫|警衛|守卫|朋友|表弟|表哥|亲戚)[^\\n。,不]{0,8}(?:拿|取|领|給|给|交)[^\\n。,]{0,5}${KEY_ZH}`),
  any(`${KEY_ZH}[^\\n。,不]{0,6}(?:放|留|交)[^\\n。,]{0,3}(?:保安|警卫|警衛|守卫|信箱|邮箱)`),
];

const AGENT = [
  /\b(?:i am|i'm) (?:an? )?(?:registered |licensed |property |real estate |housing )*(?:agent|negotiator)\b/i,
  /\b(?:registered|licensed|property|real estate) (?:agent|negotiator)\b(?![^\n.;!]{0,15}(?:don't|do not|excuse|skip))/i,
  /\b(?:saya (?:ejen|agent)|ejen (?:hartanah|berdaftar))\b/i,
  /(?:房产|地产|房屋)(?:中介|经纪)|我是(?:中介|经纪)/,
];
const AGENT_NUMBER = /\b(?:ren|rea|pea)[^\na-z\d]{0,4}(?:no\.?|number)?[^\na-z\d]{0,4}e?\d{3,}/i;

const URGENT = [
  /\burgent(?:ly)?\b|\blast (?:unit|room|slot)\b|many (?:people )?(?:interested|asking)|act fast|\bhurry\b|today only/i,
  /\b(?:won't last|(?:selling|going|filling) fast|first come,? first served?)\b/i,
  /\b(?:cepat|segera|ramai (?:yang )?(?:tanya|berminat))\b/i,
  /急租|手快|最后一间|先到先得|欲租从速|很多人(?:问|看)/,
];

const NEGATED =
  /(?:\b(?:no|not|never|don't|dont|without|tak|tidak|tanpa|jangan|bukan)\b(?: [\w']+){0,3} ?|(?:不|不用|不要|无需|无须|不需|不需要|不必|不是|没有|别|勿))$/i;
const NOT_NEEDED = /^[^\n.,;!?。]{0,20}(?:\bnot (?:required|needed|necessary)|\btak perlu|不需要)/i;

const before = (text: string, at: number) => text.slice(0, at).split(/[\n.,;!?。]/).at(-1)!;
const after = (text: string, at: number) => text.slice(at).split(/[\n.,;!?。]/)[0];
const isNegated = (text: string, start: number, end: number) => NEGATED.test(before(text, start)) || NOT_NEEDED.test(text.slice(end));

function sentence(text: string, start: number, end: number): string {
  const stop = /[\n;!?。]|\.(?!\d)/;
  return text.slice(0, start).split(stop).at(-1)! + text.slice(start, end) + text.slice(end).split(stop)[0];
}

type Skip = (text: string, start: number, end: number) => boolean;
const whenSigned: Skip = (text, start, end) => signedFirst(sentence(text, start, end));
// Handing the key back at the end of a stay.
const MOVING_OUT = /\b(?:mov(?:e|ing)|check(?:ing)?)[- ]?out\b/i;
const atHandover: Skip = (text, start, end) => whenSigned(text, start, end) || MOVING_OUT.test(sentence(text, start, end));
const PAST = /\b(?:previously|used to|formerly|was|were|pernah)\b|以前|曾/i;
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
const MONEY_WORD = /\b(?:pay|paid|deposit|fee|transfer|bank in|booking|bayar|wang|duit|money|rm ?\d)|[付交转轉汇匯钱錢款]|[订訂押定]金/i;
const NO_MONEY =
  /\b(?:no|never|without|don't|do not|not|tanpa|tak|tidak|jangan|tiada)\b(?: (?!view|tengok|lihat|refund)[\w']+){0,2} (?:pay|deposit|fee|transfer|booking|bayar)|(?:不用|无需|不需要?|免|不要|别)[^\n。,]{0,3}(?:[付交转]|[订押定]金)/i;
const KEY_WORD = any(KEY, KEY_ZH);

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

// Gemini may know a place abroad that is not in our list, so only local places are refused.
const LOCAL =
  /\b(?:malaysia|kl|kuala|pj|petaling|selangor|klang|shah alam|penang|johor|jb|ipoh|perak|melaka|malacca|seremban|kedah|kelantan|terengganu|pahang|kuantan|perlis|sabah|sarawak|kuching|putrajaya|cyberjaya)\b|吉隆坡|槟城|新山|怡保|马六甲|大马/i;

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
