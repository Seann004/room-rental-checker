import { describe, expect, it } from "vitest";
import {
  addPhoto,
  clearRoom,
  deletePhoto,
  fitSize,
  listPhotos,
  persistent,
  stampText,
} from "@/lib/roomStore";

describe("fitSize", () => {
  it("shrinks the long side to 1600", () => {
    expect(fitSize(4000, 3000)).toEqual([1600, 1200]);
    expect(fitSize(3024, 4032)).toEqual([1200, 1600]);
  });

  it("leaves small photos alone", () => {
    expect(fitSize(1200, 800)).toEqual([1200, 800]);
    expect(fitSize(1600, 1600)).toEqual([1600, 1600]);
  });

  it("never returns zero", () => {
    expect(fitSize(10000, 2)).toEqual([1600, 1]);
  });
});

it("stamps the local date and time like a camera", () => {
  expect(stampText(new Date(2026, 0, 5, 9, 7))).toBe("05/01/2026 09:07");
});

// Node has no IndexedDB, so this runs on the in-memory fallback.
describe("without IndexedDB", () => {
  const blob = new Blob(["x"], { type: "image/jpeg" });

  it("says photos will not be kept", async () => {
    expect(await persistent()).toBe(false);
  });

  it("lists photos by room and kind in time order", async () => {
    const late = await addPhoto({ roomKey: "a", kind: "movein", label: "door", blob, takenAt: "2026-12-23T10:00:00Z" });
    await addPhoto({ roomKey: "a", kind: "movein", label: "keys", blob, takenAt: "2026-12-23T09:00:00Z" });
    await addPhoto({ roomKey: "a", kind: "viewing", label: "hot", blob });
    await addPhoto({ roomKey: "b", kind: "movein", label: "door", blob });
    expect((await listPhotos("a", "movein")).map((photo) => photo.label)).toEqual(["keys", "door"]);
    await deletePhoto(late.id);
    expect(await listPhotos("a", "movein")).toHaveLength(1);
  });

  it("clears one room only", async () => {
    await clearRoom("a");
    expect(await listPhotos("a", "movein")).toEqual([]);
    expect(await listPhotos("a", "viewing")).toEqual([]);
    expect(await listPhotos("b", "movein")).toHaveLength(1);
  });
});
