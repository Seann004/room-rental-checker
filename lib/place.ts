export type PlaceHints = { link: string | null; stations: string[] };

export const NO_HINTS: PlaceHints = { link: null, stations: [] };

const LINK =
  /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|(?:www\.)?waze\.com)\/?[^\s"'<>)]*/i;
const TRANSIT = /\b(?:LRT|MRT|monorail|station|stesen)\s+(?=[A-Za-z])/gi;

// Reads what the ad itself says about where the room is.
export function findHints(text: string): PlaceHints {
  const link = text.match(LINK)?.[0].replace(/[.,;:!?]+$/, "") ?? null;
  const stations = [...text.matchAll(TRANSIT)]
    .map((match) =>
      text
        .slice(match.index + match[0].length)
        .split(/[\n,.;(]/)[0]
        .slice(0, 40)
        .trim(),
    )
    .slice(0, 3);
  return { link, stations };
}
