// Whether the ad says anything about each item, even that it is missing, so we only ask about the rest.
const MENTIONED = {
  bed: /(?:\b(?:single|double|queen|king|bunk)[- ]?(?:size[d]? )?)?\bbeds?(?: ?frame)?\b(?! ?bugs?\b)(?!\s*[,&+/]?\s*\d\s*bath)|\bmattress(?:es)?\b|\bkatil\b|\btilam\b|床/i,
  desk: /(?<!\b(?:front|help) )\bdesks?\b|(?<!\b(?:dining|coffee|pool|side|bedside|dressing) )\btables?\b|\bmeja\b(?! (?:makan|solek|kopi))|书桌|書桌|(?<!餐)桌子|书台|書台/i,
  wardrobe: /\bwardrobes?\b|(?<!\bwater )\bclosets?\b|\balmari\b|衣柜|衣櫃|衣橱/i,
  fan: /(?:\b(?:ceiling|standing|wall|table) )?(?<!\bexhaust )\bfans?\b|\bkipas\b|风扇|風扇|吊扇|电扇|電扇/i,
  aircond: /\bair[- ]?con(?:d(?:itioner|itioning|itioned)?)?s?\b(?! point)|\ba\/?c\b(?! ?(?:no\b|number|[:.]?\s*\d))|penghawa dingin|penyaman udara|冷气|冷氣|空调|空調/i,
  window: /\bwindows?\b|\btingkap\b|(?<!橱)窗|\bwindowless\b/i,
};
export type Item = keyof typeof MENTIONED;

// Both cover the bed, desk and wardrobe at once.
const UNFURNISHED = /\bun-?furnished\b|\b(?:no|without)(?: any)? furniture\b|(?:tiada|tanpa|tak ada) perabot|(?:没有|沒有|没|无|無)(?:家具|傢俬|家私)/i;
const FURNISHED = /\b(?:fully |full )?(?<!(?:un-?|semi[- ]?|partially |partly |not ))furnished\b|perabot lengkap|lengkap (?:dengan )?perabot|(?:家私|家具|傢俬)齐全|全家私/i;

export function isMentioned(item: Item, ad: string): boolean {
  const furniture = item === "bed" || item === "desk" || item === "wardrobe";
  return MENTIONED[item].test(ad) || (furniture && (UNFURNISHED.test(ad) || FURNISHED.test(ad)));
}
