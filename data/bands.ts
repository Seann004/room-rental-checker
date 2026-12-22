export type Band = { zone: "inner" | "outer"; roomType: "single" | "master"; low: number; high: number; note: string };

export const bandSource = {
  url: "https://speedhome.com/blog/bilik-sewa-murah/",
  date: "5 Nov 2026",
};

export const bands: Band[] = [
  { zone: "inner", roomType: "single", low: 700, high: 1000, note: "" },
  {
    zone: "inner",
    roomType: "master",
    low: 700,
    high: 1400,
    note: "The source gives RM 900 to 1,400 and also RM 700 to 1,200 for master rooms, so the guide covers both.",
  },
  { zone: "outer", roomType: "single", low: 550, high: 900, note: "" },
  { zone: "outer", roomType: "master", low: 750, high: 1100, note: "" },
];
