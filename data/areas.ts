export type Zone = "inner" | "outer" | null;

export type Area = { name: string; aliases: string[]; zone: Zone; broad?: boolean };

// The price source names Shah Alam, Kajang and Puchong as outer. Other zones are our own choice.
export const areas: Area[] = [
  { name: "KLCC", aliases: ["klcc"], zone: "inner" },
  { name: "Bukit Bintang", aliases: ["bukit bintang", "武吉免登"], zone: "inner" },
  { name: "Brickfields", aliases: ["brickfields", "kl sentral", "十五碑"], zone: "inner" },
  { name: "Bangsar", aliases: ["bangsar", "孟沙"], zone: "inner" },
  { name: "Mid Valley", aliases: ["mid valley", "midvalley"], zone: "inner" },
  { name: "Section 14, Petaling Jaya", aliases: ["section 14", "seksyen 14"], zone: "inner" },
  { name: "Section 17, Petaling Jaya", aliases: ["section 17", "seksyen 17"], zone: "inner" },
  { name: "Section 19, Petaling Jaya", aliases: ["section 19", "seksyen 19"], zone: "inner" },
  { name: "Shah Alam", aliases: ["shah alam", "莎阿南", "沙亚南"], zone: "outer" },
  { name: "Klang", aliases: ["klang", "巴生"], zone: "outer" },
  { name: "Kajang", aliases: ["kajang", "加影"], zone: "outer" },
  { name: "Puchong", aliases: ["puchong", "蒲种"], zone: "outer" },
  { name: "Cyberjaya", aliases: ["cyberjaya", "赛城"], zone: "outer" },
  { name: "Bangsar South", aliases: ["bangsar south"], zone: null },
  { name: "Cheras", aliases: ["cheras", "蕉赖"], zone: null },
  { name: "Setapak", aliases: ["setapak", "文良港"], zone: null },
  { name: "Wangsa Maju", aliases: ["wangsa maju", "旺沙玛珠"], zone: null },
  { name: "Kepong", aliases: ["kepong", "甲洞"], zone: null },
  { name: "Bukit Jalil", aliases: ["bukit jalil", "武吉加里尔"], zone: null },
  { name: "Sri Petaling", aliases: ["sri petaling", "大城堡"], zone: null },
  { name: "Kelana Jaya", aliases: ["kelana jaya"], zone: null },
  { name: "Kota Damansara", aliases: ["kota damansara"], zone: null },
  { name: "Ara Damansara", aliases: ["ara damansara"], zone: null },
  { name: "Mont Kiara", aliases: ["mont kiara", "mont' kiara", "mont'kiara", "montkiara", "满家乐"], zone: null },
  { name: "Subang Jaya", aliases: ["subang jaya", "subang", "梳邦"], zone: null },
  { name: "Bandar Sunway", aliases: ["bandar sunway", "sunway", "双威"], zone: null },
  { name: "Petaling Jaya", aliases: ["petaling jaya", "pj", "八打灵"], zone: null, broad: true },
  { name: "Kuala Lumpur", aliases: ["kuala lumpur", "kl", "吉隆坡"], zone: null, broad: true },
];
