import { describe, expect, it } from "vitest";
import { loadRooms, MAX_ROOMS, readShare, saveRooms, type Saved } from "@/lib/shortlist";
import type { Details } from "@/lib/types";

const details: Details = {
  rent: 650,
  area: "Bangsar",
  roomType: "single",
  utilities: "yes",
  security: { value: 2, unit: "months" },
  advance: null,
  utilityDeposit: { value: 300, unit: "rm" },
  tenancyMonths: 12,
  claimedWalkMin: null,
};
const walk = { station: "Bangsar", line: "LRT Kelana Jaya Line", minutes: 8, metres: 640, from: "Bangsar" };
const room = (key: string): Saved => ({ key, adText: "Room in Bangsar", quotes: [], details, walk: null, pin: null, ticks: [] });

describe("loadRooms", () => {
  it("reads back what was saved", () => {
    const rooms = [room("a"), { ...room("b"), walk }];
    expect(loadRooms(saveRooms(rooms))).toEqual(rooms);
  });

  it("keeps a pin in the Klang Valley and drops a bad one", () => {
    const pinned = { ...room("a"), pin: { lat: 3.13, lon: 101.67 } };
    expect(loadRooms(saveRooms([pinned]))[0].pin).toEqual({ lat: 3.13, lon: 101.67 });
    for (const pin of [{ lat: 5.4, lon: 100.3 }, { lat: "3", lon: 101 }, "here", undefined])
      expect(loadRooms(JSON.stringify([{ ...room("a"), pin }]))[0].pin).toBeNull();
  });

  it("keeps known pay checks and starts older rooms with none", () => {
    const ticked = { ...room("a"), ticks: ["seen", "mule"] };
    expect(loadRooms(saveRooms([ticked]))[0].ticks).toEqual(["seen", "mule"]);
    for (const ticks of [undefined, "seen", ["other", 1]])
      expect(loadRooms(JSON.stringify([{ ...room("a"), ticks }]))[0].ticks).toEqual([]);
    expect(loadRooms(JSON.stringify([{ ...room("a"), ticks: ["seen", "seen"] }]))[0].ticks).toEqual(["seen"]);
  });

  it("keeps good quotes and drops bad ones", () => {
    const quote = { id: "overseas", phrase: "working in London" };
    const quoted = { ...room("a"), adText: "Owner is working in London", quotes: [quote] };
    expect(loadRooms(saveRooms([quoted]))[0].quotes).toEqual([quote]);
    for (const quotes of [undefined, null, "x", [null, 1, {}], [{ id: "overseas", phrase: "working in Paris" }], [{ id: "safe", phrase: "working in London" }]])
      expect(loadRooms(JSON.stringify([{ ...quoted, quotes }]))[0].quotes).toEqual([]);
  });

  it("loads a room saved before quotes existed", () => {
    const { quotes, ...old } = room("a");
    expect(quotes).toEqual([]);
    expect(loadRooms(JSON.stringify([old]))).toEqual([room("a")]);
  });

  it("gives an empty list for nothing, bad JSON or the wrong shape", () => {
    for (const raw of [null, "", "{", "null", "42", '{"rooms":[]}', '"text"']) expect(loadRooms(raw)).toEqual([]);
  });

  it("drops rooms with missing or wrong fields", () => {
    const bad = [
      { adText: "no key", details },
      { key: "", adText: "", details },
      { key: "c", details },
      { key: "d", adText: "", details: { ...details, rent: "650" } },
      { key: "e", adText: "", details: { ...details, roomType: "castle" } },
      { key: "f", adText: "", details: { ...details, security: { value: 2, unit: "weeks" } } },
      { key: "g", adText: "", details: { rent: 650 } },
      "room",
      null,
    ];
    expect(loadRooms(JSON.stringify([...bad, room("ok")]))).toEqual([room("ok")]);
  });

  it("keeps the room but drops a broken walk", () => {
    const raw = JSON.stringify([{ ...room("a"), walk: { station: "Bangsar" } }]);
    expect(loadRooms(raw)).toEqual([room("a")]);
  });

  it("keeps the first five and skips repeated keys", () => {
    const rooms = ["a", "a", "b", "c", "d", "e", "f"].map(room);
    expect(loadRooms(JSON.stringify(rooms)).map((saved) => saved.key)).toEqual(["a", "b", "c", "d", "e"]);
    expect(JSON.parse(saveRooms(rooms))).toHaveLength(MAX_ROOMS);
  });
});

describe("readShare", () => {
  const share = (values: Record<string, string>) => readShare(new URLSearchParams(values));

  it("joins the title and text", () => {
    expect(share({ title: "Room for rent", text: "RM 650 Bangsar" })).toBe("Room for rent\nRM 650 Bangsar");
  });

  it("skips a title the text already has", () => {
    expect(share({ title: "Room for rent", text: "Room for rent RM 650 Bangsar" })).toBe("Room for rent RM 650 Bangsar");
  });

  it("uses the url only when there is no text", () => {
    expect(share({ text: "RM 650", url: "https://example.com/ad" })).toBe("RM 650");
    expect(share({ title: "Room", url: "https://example.com/ad" })).toBe("Room\nhttps://example.com/ad");
  });

  it("gives nothing when nothing was shared", () => {
    expect(share({})).toBe("");
    expect(share({ title: " ", text: "" })).toBe("");
  });
});
