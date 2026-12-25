export type Band = { zone: "inner" | "outer"; roomType: "single" | "master"; low: number };

export const bandSource = {
  url: "https://speedhome.com/blog/bilik-sewa-murah/",
  date: "5 Nov 2026",
};

// The lowest usual rent for each kind of room.
export const bands: Band[] = [
  { zone: "inner", roomType: "single", low: 700 },
  { zone: "inner", roomType: "master", low: 700 },
  { zone: "outer", roomType: "single", low: 550 },
  { zone: "outer", roomType: "master", low: 750 },
];
