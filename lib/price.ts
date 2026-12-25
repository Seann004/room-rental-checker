import { bands } from "@/data/bands";
import { findArea } from "./parse";
import type { Details, PriceResult } from "./types";

// The lowest usual rent for this kind of room, used to spot rents that look too low.
export function comparePrice({ rent, area, roomType }: Details): PriceResult {
  if (!rent || !area?.trim()) return { kind: "none" };
  // A medium room sits between single and master. An area with no zone gets the range for both zones.
  const types: string[] = roomType === "medium" ? ["single", "master"] : [roomType];
  const zone = findArea(area)?.zone;
  const picked = bands.filter((band) => types.includes(band.roomType) && (!zone || band.zone === zone));
  return picked.length ? { kind: "guide", low: Math.min(...picked.map((band) => band.low)) } : { kind: "none" };
}
