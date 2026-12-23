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

  // A medium room sits between single and master. An area with no zone gets the range for both zones.
  const types: string[] = roomType === "medium" ? ["single", "master"] : [roomType];
  const zone = findArea(area)?.zone ?? null;
  const picked = bands.filter((band) => types.includes(band.roomType) && (!zone || band.zone === zone));
  if (!picked.length) return { kind: "none" };
  const low = Math.min(...picked.map((band) => band.low));
  const high = Math.max(...picked.map((band) => band.high));
  const basis = [roomType === "medium" && "single to master rooms", !zone && "all of the Klang Valley"];
  return {
    kind: "guide",
    low,
    high,
    position: rent < low ? "below" : rent > high ? "above" : "within",
    source: bandSource.url,
    date: bandSource.date,
    note: [...new Set(picked.map((band) => band.note).filter(Boolean))].join(" "),
    basis: basis.filter(Boolean).join(", "),
  };
}
