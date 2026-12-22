import { bands, bandSource } from "@/data/bands";
import { findArea } from "./parse";
import type { Details, Listing, PriceResult } from "./types";

const MIN_LISTINGS = 5;

function areaName(area: string): string {
  return (findArea(area)?.name ?? area.trim()).toLowerCase();
}

export function comparePrice(details: Details, listings: Listing[]): PriceResult {
  const { rent, area, roomType } = details;
  if (!rent || !area?.trim() || roomType === "unknown") return { kind: "none" };

  const matches = listings.filter(
    (listing) => listing.roomType === roomType && areaName(listing.area) === areaName(area),
  );
  if (matches.length >= MIN_LISTINGS) {
    const rents = matches.map((listing) => listing.rent).sort((a, b) => a - b);
    const middle = rents.length / 2;
    const median = (rents[Math.floor(middle)] + rents[Math.ceil(middle) - 1]) / 2;
    return {
      kind: "listings",
      median,
      low: rents[0],
      high: rents[rents.length - 1],
      count: rents.length,
      diff: rent - median,
      updated: matches.map((listing) => listing.seenOn).sort().at(-1)!,
    };
  }

  const zone = findArea(area)?.zone;
  const band = bands.find((item) => item.zone === zone && item.roomType === roomType);
  if (!band) return { kind: "none" };
  return {
    kind: "guide",
    low: band.low,
    high: band.high,
    position: rent < band.low ? "below" : rent > band.high ? "above" : "within",
    source: bandSource.url,
    date: bandSource.date,
    note: band.note,
  };
}
