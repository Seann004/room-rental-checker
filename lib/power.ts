import { tariff } from "@/data/tariff";

// A 1.0 hp inverter aircond averages about 0.85 kW over a night; older units draw more.
export const AIRCOND_KW = { low: 0.6, mid: 0.85, high: 1 };
const FAN_KWH = 0.5;
const PERSON_KWH = 2;
const FRIDGE_KWH = 1.2;
const DAYS = 30;

export type PowerInput = { aircondHours: number; housemates: number };
export type PowerCost = { kwh: number; rm: number; low: number; high: number };

function rebate(kwh: number): number {
  const { full, fullUpTo, last, upTo } = tariff.eei;
  if (kwh <= fullUpTo) return full;
  if (kwh > upTo) return 0;
  return full - ((kwh - fullUpTo) / (upTo - fullUpTo)) * (full - last);
}

export function houseBill(kwh: number, afa = 0): number {
  const energy = kwh > 1500 ? tariff.energyAbove1500 : tariff.energy;
  const charges = kwh * (energy + tariff.capacity + tariff.network - rebate(kwh));
  const above = Math.max(0, kwh - tariff.exemptUpTo);
  const retail = above > 0 ? tariff.retail : 0;
  const sst = above * (energy + tariff.capacity + tariff.network + afa) * tariff.sst;
  const kwtbb = kwh > tariff.kwtbbAbove ? charges * tariff.kwtbb : 0;
  return charges + above * afa + retail + sst + kwtbb;
}

function houseKwh(aircondHours: number, housemates: number, kw: number): number {
  return (housemates * (aircondHours * kw + FAN_KWH + PERSON_KWH) + FRIDGE_KWH) * DAYS;
}

// Everyone is assumed to use the room the same way and split the bill evenly.
export function estimatePower({ aircondHours, housemates }: PowerInput): PowerCost {
  const hours = Math.min(12, Math.max(0, aircondHours));
  const people = Math.min(8, Math.max(1, Math.round(housemates)));
  const share = (kw: number, afa = 0) => houseBill(houseKwh(hours, people, kw), afa) / people;
  return {
    kwh: Math.round(houseKwh(hours, people, AIRCOND_KW.mid) / people),
    rm: Math.round(share(AIRCOND_KW.mid)),
    low: Math.round(share(AIRCOND_KW.low)),
    high: Math.round(share(AIRCOND_KW.high, tariff.afaMax)),
  };
}
