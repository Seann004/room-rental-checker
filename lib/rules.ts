export type Rule = { label: string; phrase: string };

const RULES: [string, RegExp][] = [
  ["Female only", /\b(?:female|ladies|lady|girls?|women)(?: tenants?)? (?:only|sahaja)\b|\bfor (?:female|ladies|girls?)\b|\bperempuan (?:sahaja|shj)\b|(?:只限|限)女|女生优先/i],
  ["Male only", /\b(?<!fe)(?:male|men|guys?|boys?)(?: tenants?)? (?:only|sahaja)\b|\bfor (?<!fe)(?:male|guys?|boys?)\b|\blelaki (?:sahaja|shj)\b|(?:只限|限)男/i],
  // The ad's own words, such as "Chinese only", say more than a general label.
  ["", /\b(?:chinese|malay|melayu|indian|india)(?: tenants?)? (?:only|sahaja|preferred|prefer)\b|\bprefer(?:red)? (?:chinese|malay|indian)\b|限华人|华人优先/i],
  ["No cooking", /\bno cooking\b|\bcooking (?:is )?not allowed\b|\btidak boleh masak\b|不可煮|不能煮/i],
  ["Light cooking", /\blight cooking\b|\bmasak ringan\b|简单煮/i],
  ["No pets", /\bno pets?\b|\bpets? (?:are )?not allowed\b|\btiada haiwan\b|不可养宠物|禁止宠物/i],
  ["No smoking", /\bno smok(?:ing|ers?)\b|\bnon[- ]?smokers?(?: only)?\b|\bdilarang merokok\b|不抽烟|禁止吸烟/i],
  ["No visitors", /\bno (?:overnight )?(?:visitors?|guests?)\b|\bvisitors? not allowed\b|不可带朋友|禁止访客/i],
  ["No couples", /\bno couples?\b|\bcouples? not allowed\b|\bsingle occupancy\b|\b1 pax only\b|不收情侣/i],
  ["Students only", /\bstudents? only\b|\bpelajar (?:sahaja|shj)\b|只限学生/i],
  ["For working adults", /\bworking (?:adults?|professionals?|people)(?: only)?\b|\bpekerja (?:sahaja|shj)\b|只限上班族/i],
];

const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
const ownWords = (phrase: string) =>
  capital(phrase.toLowerCase().replace(/\b(?:chinese|malay|melayu|indian|india)\b/, capital));

export function getRules(text: string): Rule[] {
  return RULES.flatMap(([label, pattern]) => {
    const match = text.match(pattern);
    if (!match) return [];
    const phrase = match[0].trim();
    return [{ label: label || ownWords(phrase), phrase }];
  });
}
