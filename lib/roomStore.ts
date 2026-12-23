export const CHECKS = [
  "pressure",
  "hot",
  "signal",
  "wifi",
  "aircond",
  "fan",
  "window",
  "lock",
  "damp",
  "pests",
  "noise",
  "bed",
  "sockets",
  "drain",
  "kitchen",
] as const;
export type Check = (typeof CHECKS)[number];
export type Mark = "ok" | "problem";
export type RoomData = { marks: Partial<Record<Check, Mark>>; notes: Partial<Record<Check, string>>; note: string };
export type PhotoKind = "viewing" | "movein";
export type Photo = { id: string; roomKey: string; kind: PhotoKind; label: string; takenAt: string; blob: Blob };

const MAX_SIDE = 1600;

export const emptyRoom = (): RoomData => ({ marks: {}, notes: {}, note: "" });

export const cycleMark = (mark?: Mark): Mark | undefined =>
  mark === undefined ? "ok" : mark === "ok" ? "problem" : undefined;

export function countMarks(data: RoomData) {
  const marks = CHECKS.map((check) => data.marks[check]);
  return {
    checked: marks.filter(Boolean).length,
    problems: marks.filter((mark) => mark === "problem").length,
    total: CHECKS.length,
  };
}

// Stored data may come from an older version, so keep only what is known.
export function readRoomData(raw: unknown): RoomData {
  const data = emptyRoom();
  if (!raw || typeof raw !== "object") return data;
  const { marks, notes, note } = raw as Record<string, unknown>;
  for (const check of CHECKS) {
    const mark = (marks as Record<string, unknown> | undefined)?.[check];
    if (mark === "ok" || mark === "problem") data.marks[check] = mark;
    const text = (notes as Record<string, unknown> | undefined)?.[check];
    if (typeof text === "string" && text) data.notes[check] = text;
  }
  if (typeof note === "string") data.note = note;
  return data;
}

export function fitSize(width: number, height: number, max = MAX_SIDE): [number, number] {
  const scale = Math.min(1, max / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

const pad = (n: number) => String(n).padStart(2, "0");

export const stampText = (date: Date) =>
  `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;

async function decode(file: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export async function shrinkPhoto(file: Blob, stamp: string): Promise<Blob> {
  const image = await decode(file);
  const [width, height] = fitSize(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  context.drawImage(image, 0, 0, width, height);
  if ("close" in image) image.close();
  const size = Math.max(14, Math.round(Math.max(width, height) * 0.03));
  context.font = `700 ${size}px ui-monospace, Menlo, monospace`;
  context.textAlign = "right";
  context.textBaseline = "bottom";
  context.lineWidth = size / 5;
  context.lineJoin = "round";
  context.strokeStyle = "rgb(0 0 0 / 0.6)";
  context.strokeText(stamp, width - size, height - size);
  context.fillStyle = "#ffb21f";
  context.fillText(stamp, width - size, height - size);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No blob"))), "image/jpeg", 0.8),
  );
}

// Used when IndexedDB is missing or blocked, so the page still works until it closes.
const memory = { notes: new Map<string, RoomData>(), photos: new Map<string, Photo>() };
let opening: Promise<IDBDatabase | null> | undefined;

function open() {
  opening ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open("room-checker", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("notes");
        request.result.createObjectStore("photos", { keyPath: "id" }).createIndex("roomKey", "roomKey");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

export const persistent = async () => (await open()) !== null;

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const committed = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });

export async function getRoomData(roomKey: string) {
  const db = await open();
  if (!db) return readRoomData(memory.notes.get(roomKey));
  return readRoomData(await result(db.transaction("notes").objectStore("notes").get(roomKey)));
}

export async function saveRoomData(roomKey: string, data: RoomData) {
  const db = await open();
  if (!db) return void memory.notes.set(roomKey, data);
  const tx = db.transaction("notes", "readwrite");
  tx.objectStore("notes").put(data, roomKey);
  await committed(tx);
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export async function addPhoto(photo: Omit<Photo, "id" | "takenAt"> & { takenAt?: string }) {
  const saved: Photo = { ...photo, id: newId(), takenAt: photo.takenAt ?? new Date().toISOString() };
  const db = await open();
  if (!db) {
    memory.photos.set(saved.id, saved);
    return saved;
  }
  const tx = db.transaction("photos", "readwrite");
  tx.objectStore("photos").put(saved);
  await committed(tx);
  return saved;
}

export async function listPhotos(roomKey: string, kind: PhotoKind) {
  const db = await open();
  const all = db
    ? await result<Photo[]>(db.transaction("photos").objectStore("photos").index("roomKey").getAll(roomKey))
    : [...memory.photos.values()].filter((photo) => photo.roomKey === roomKey);
  return all.filter((photo) => photo.kind === kind).sort((a, b) => a.takenAt.localeCompare(b.takenAt));
}

export async function deletePhoto(id: string) {
  const db = await open();
  if (!db) return void memory.photos.delete(id);
  const tx = db.transaction("photos", "readwrite");
  tx.objectStore("photos").delete(id);
  await committed(tx);
}

// Removes the notes and both kinds of photos for one room.
export async function clearRoom(roomKey: string) {
  const db = await open();
  if (!db) {
    memory.notes.delete(roomKey);
    for (const photo of memory.photos.values()) if (photo.roomKey === roomKey) memory.photos.delete(photo.id);
    return;
  }
  const tx = db.transaction(["notes", "photos"], "readwrite");
  tx.objectStore("notes").delete(roomKey);
  const photos = tx.objectStore("photos");
  const keys = photos.index("roomKey").getAllKeys(roomKey);
  keys.onsuccess = () => keys.result.forEach((key) => photos.delete(key));
  await committed(tx);
}
