import { getCosts, getStampDuty } from "./costs";
import type { Details } from "./types";

// SPEEDHOME range, see data/bands.ts.
const UTILITIES_A_MONTH = [100, 250];
export const WALKS_A_YEAR = 44 * 5 * 2;

export type Range = { low: number; high: number };
export type YearCost = Range & { rent: number; utilities: Range; stampDuty: number };
export type MoveIn = { total: number; partial: boolean; deposits: number | null };

// The first 12 months without deposits. Null when the rent is unknown.
export function getYearCost({ rent, utilities }: Details): YearCost | null {
  const stampDuty = getStampDuty(rent, 12);
  if (!rent || stampDuty === null) return null;
  const [least, most] = UTILITIES_A_MONTH.map((amount) => amount * 12);
  const low = utilities === "no" ? least : 0;
  const high = utilities === "yes" ? 0 : most;
  const fixed = rent * 12 + stampDuty;
  return { low: fixed + low, high: fixed + high, rent: rent * 12, utilities: { low, high }, stampDuty };
}

// Rent plus utilities for one month. A range when utilities are extra or unknown.
export function getMonthly({ rent, utilities }: Details): Range | null {
  if (!rent) return null;
  const [least, most] = UTILITIES_A_MONTH;
  return { low: rent + (utilities === "no" ? least : 0), high: rent + (utilities === "yes" ? 0 : most) };
}

export function getMoveIn(details: Details): MoveIn | null {
  const { security, advance, utilityDeposit, otherDeposit, moveIn, moveInPartial } = getCosts(details);
  const held = [security, utilityDeposit, otherDeposit].filter((part) => part !== null);
  if (!held.length && advance === null) return null;
  const deposits = held.length ? held.reduce((sum, part) => sum + part, 0) : null;
  return { total: moveIn, partial: moveInPartial, deposits };
}

export function getCheaper(a: Range | null, b: Range | null): "a" | "b" | "close" | "unknown" {
  if (!a || !b) return "unknown";
  if (a.high < b.low) return "a";
  if (b.high < a.low) return "b";
  return "close";
}

// Rooms that could still be the cheapest: each starts at or below the lowest top of any range.
export function getCheapest(costs: (Range | null)[]): number[] | null {
  if (!costs.length || costs.some((cost) => cost === null)) return null;
  const known = costs as Range[];
  const top = Math.min(...known.map((cost) => cost.high));
  return known.flatMap((cost, index) => (cost.low <= top ? [index] : []));
}

export const walkHours = (minutes: number) => Math.round((minutes * WALKS_A_YEAR) / 60);
