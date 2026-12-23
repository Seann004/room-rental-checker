import { describe, expect, it } from "vitest";
import rows from "@/data/stations.json";
import type { Station } from "@/lib/stations";
import { plan, trainTrip } from "@/lib/transit";
import type { Walk } from "@/lib/types";

const at = (name: string, line = "") =>
  (rows as Station[]).find((row) => row.name === name && row.line.includes(line))!;

const walk = (station: string, minutes: number): Walk => ({ station, line: "", minutes, metres: 0, from: "" });

describe("trainTrip", () => {
  it("rides one line with the wait in the first leg", () => {
    expect(trainTrip(at("KLCC"), at("Pasar Seni", "Kelana"))).toEqual([
      { kind: "train", minutes: 14, label: "KLCC to Pasar Seni", line: "LRT Kelana Jaya Line" },
    ]);
  });

  it("changes lines at the quickest interchange", () => {
    expect(trainTrip(at("Bank Rakyat-Bangsar"), at("Bukit Bintang", "Kajang"))).toEqual([
      { kind: "train", minutes: 9, label: "Bank Rakyat-Bangsar to Pasar Seni", line: "LRT Kelana Jaya Line" },
      { kind: "train", minutes: 10, label: "Pasar Seni to Bukit Bintang", line: "MRT Kajang Line" },
    ]);
  });

  it("starts on any line at an interchange without a transfer", () => {
    const [leg, ...rest] = trainTrip(at("Masjid Jamek", "Kelana"), at("Plaza Rakyat", "Ampang"))!;
    expect(rest).toEqual([]);
    expect(leg).toMatchObject({ minutes: 7, label: "Masjid Jamek to Plaza Rakyat" });
  });

  it("uses the new station names", () => {
    const wtc = { ...at("PWTC", "Ampang"), name: "WTC KL" };
    expect(trainTrip(at("Sentul", "Ampang"), wtc)?.[0].label).toBe("Sentul to WTC KL");
  });

  it("returns null for the same station and throws for an unknown one", () => {
    expect(trainTrip(at("Masjid Jamek", "Kelana"), at("Masjid Jamek", "Ampang"))).toBeNull();
    expect(() => trainTrip({ name: "Nowhere", line: "", lat: 0, lon: 0 }, at("KLCC"))).toThrow();
  });
});

describe("plan", () => {
  const ride = trainTrip(at("KLCC"), at("Pasar Seni", "Kelana"));

  it("adds the walks at both ends", () => {
    expect(plan(walk("KLCC", 5), ride, walk("Pasar Seni", 6), 50, "Office")).toEqual({
      minutes: 25,
      legs: [
        { kind: "walk", minutes: 5, label: "Walk to KLCC" },
        ride![0],
        { kind: "walk", minutes: 6, label: "Walk to Office" },
      ],
    });
  });

  it("walks when that is as quick", () => {
    const direct = { minutes: 25, legs: [{ kind: "walk", minutes: 25, label: "Walk to Office" }] };
    expect(plan(walk("KLCC", 5), ride, walk("Pasar Seni", 6), 25, "Office")).toEqual(direct);
    expect(plan(walk("KLCC", 5), null, walk("KLCC", 6), 25, "Office")).toEqual(direct);
    expect(plan(null, null, null, 25, "Office")).toEqual(direct);
  });

  it("gives up without a train or a walk", () => {
    expect(plan(null, null, null, null, "Office")).toBeNull();
    expect(plan(walk("KLCC", 5), ride, null, null, "Office")).toBeNull();
  });
});
