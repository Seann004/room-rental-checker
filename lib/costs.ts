import type { Costs, Details, Part } from "./types";

function toRm(part: Part, rent: number | null): number | null {
  if (!part) return null;
  if (part.unit === "rm") return part.value;
  return rent === null ? null : part.value * rent;
}

export function getStampDuty(rent: number | null, months: number | null): number | null {
  if (!rent || !months) return null;
  const rate = months <= 12 ? 1 : months <= 36 ? 3 : months <= 60 ? 5 : 7;
  return Math.max(10, Math.ceil((rent * 12) / 250) * rate);
}

export function getCosts(details: Details): Costs {
  const security = toRm(details.security, details.rent);
  const advance = toRm(details.advance, details.rent);
  const utilityDeposit = toRm(details.utilityDeposit, details.rent);
  const otherDeposit = toRm(details.otherDeposit ?? null, details.rent);
  const parts = [security, advance, utilityDeposit];
  return {
    security,
    advance,
    utilityDeposit,
    otherDeposit,
    moveIn: parts.reduce<number>((sum, part) => sum + (part ?? 0), otherDeposit ?? 0),
    stampDuty: getStampDuty(details.rent, details.tenancyMonths),
    moveInPartial: parts.includes(null),
  };
}
