import { normalise } from "./parse";

export type Lang = "en" | "ms" | "zh";

const MOBILE = /(?<![\d+])(?:\+?6)?[ .-]?\(?0[ .-]?\(?(1\d)\)?[ .-]{0,2}(\d{3,4})[ .-]?(\d{4})(?!\d)/;

export function findPhone(adText: string): string | null {
  const match = normalise(adText).match(MOBILE);
  return match ? `60${match[1]}${match[2]}${match[3]}` : null;
}

export const showPhone = (phone: string) => `0${phone.slice(2, 4)}-${phone.slice(4, -4)} ${phone.slice(-4)}`;

const MALAY =
  /\b(?:bilik|sewa|termasuk|bulan|sebulan|untuk|dan|ada|dengan|berhampiran|rumah|perempuan|lelaki|sahaja)\b/gi;
const ENGLISH = /\b(?:room|rent|rental|included?|month|monthly|for|and|with|near|house|female|male|only|the)\b/gi;

export function detectLanguage(adText: string): Lang {
  const chinese = adText.match(/[\u3400-\u9fff]/g)?.length ?? 0;
  const letters = adText.match(/[a-z]/gi)?.length ?? 0;
  if (chinese >= 6 && chinese * 4 >= letters) return "zh";
  const malay = adText.match(MALAY)?.length ?? 0;
  const english = adText.match(ENGLISH)?.length ?? 0;
  return malay > english ? "ms" : "en";
}

const GREETING: Record<Lang, string> = {
  en: "Hi, I saw your room ad.",
  ms: "Hai, saya nampak iklan bilik anda.",
  zh: "你好，我看到你的房间广告。",
};

const FURNITURE = {
  bed: { ms: "katil", zh: "床" },
  desk: { ms: "meja", zh: "书桌" },
  wardrobe: { ms: "almari", zh: "衣柜" },
};

function furniture(question: string, lang: "ms" | "zh"): string | null {
  const list = question.match(/^Is there a ((?:bed|desk|wardrobe)(?:(?:, | or )(?:bed|desk|wardrobe))*)\?$/)?.[1];
  if (!list) return null;
  const names = list.split(/, | or /).map((item) => FURNITURE[item as keyof typeof FURNITURE][lang]);
  if (lang === "zh") return `有${names.slice(0, -1).join("、")}${names.length > 1 ? "或" : ""}${names.at(-1)}吗？`;
  return `Ada ${names.join(", ").replace(/, (?=\w+$)/, " atau ")}?`;
}

const TRANSLATIONS: Record<"ms" | "zh", Record<string, string>> = {
  ms: {
    "Does the bank account name match the owner's name?": "Nama akaun bank sama dengan nama pemilik ke?",
    "Can I view the room in person, or see recent photos first?":
      "Boleh saya tengok bilik dulu, atau lihat gambar terkini?",
    "Will I get a written tenancy agreement?": "Ada perjanjian sewa bertulis?",
    "Can you show proof that you own the unit or may sublet it?":
      "Boleh tunjuk bukti anda pemilik unit atau dibenarkan sewa semula?",
    "How much is the monthly rent?": "Berapa sewa sebulan?",
    "What is the full address?": "Apa alamat penuh?",
    "Is it a single, medium or master room?": "Bilik single, medium atau master?",
    "Are water, electricity and WiFi included?": "Sewa termasuk air, elektrik dan WiFi?",
    "How much is the security deposit?": "Berapa deposit sekuriti?",
    "With zero deposit, is the rent higher, and what else must I pay?":
      "Kalau zero deposit, sewa lebih mahal ke? Ada bayaran lain?",
    "How much rent do I pay in advance?": "Berapa bulan sewa perlu bayar dahulu?",
    "How much is the utility deposit?": "Berapa deposit utiliti?",
    "How long is the tenancy?": "Tempoh sewa berapa lama?",
    "Does the room have a window?": "Bilik ada tingkap?",
    "Is there a fan or aircond?": "Ada kipas atau aircond?",
  },
  zh: {
    "Does the bank account name match the owner's name?": "银行户口名字和屋主名字一样吗？",
    "Can I view the room in person, or see recent photos first?": "我可以先看房吗？或者先看最近的照片？",
    "Will I get a written tenancy agreement?": "会有书面租约吗？",
    "Can you show proof that you own the unit or may sublet it?": "可以出示你是屋主或可以转租的证明吗？",
    "How much is the monthly rent?": "月租多少？",
    "What is the full address?": "完整地址是什么？",
    "Is it a single, medium or master room?": "是小房、中房还是主人房？",
    "Are water, electricity and WiFi included?": "包水电和WiFi吗？",
    "How much is the security deposit?": "押金多少？",
    "With zero deposit, is the rent higher, and what else must I pay?": "零押金的话，月租会比较贵吗？还要付什么费用？",
    "How much rent do I pay in advance?": "要先付几个月租金？",
    "How much is the utility deposit?": "水电押金多少？",
    "How long is the tenancy?": "租约多长？",
    "Does the room have a window?": "房间有窗吗？",
    "Is there a fan or aircond?": "有风扇或冷气吗？",
  },
};

export function translate(question: string, lang: Lang): string {
  if (lang === "en") return question;
  return TRANSLATIONS[lang][question] ?? furniture(question, lang) ?? question;
}

export function buildMessage(questions: string[], lang: Lang): string {
  return [GREETING[lang], ...questions.map((question, index) => `${index + 1}. ${translate(question, lang)}`)].join(
    "\n",
  );
}

export const waLink = (phone: string | null, text: string) =>
  `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;
