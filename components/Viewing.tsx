import { useCallback, useEffect, useRef, useState } from "react";
import {
  addPhoto,
  CHECKS,
  countMarks,
  cycleMark,
  deletePhoto,
  emptyRoom,
  getRoomData,
  listPhotos,
  persistent,
  saveRoomData,
  shrinkPhoto,
  stampText,
  type Check,
  type Mark,
  type Photo,
  type PhotoKind,
  type RoomData,
} from "@/lib/roomStore";
import { gsap, isStill } from "./motion";

const ICONS = {
  tap: "M3 7h10a4 4 0 0 1 4 4v2M8 4v3M17 17v1M17 21v.01M14 19v.01M20 19v.01",
  flame: "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3 0-5 1-8z",
  signal: "M5 20v-3M10 20v-7M15 20V9M20 20V4",
  wifi: "M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 20h.01",
  aircond: "M3 5h18v7H3zM7 9h10M8 16l-1 3M12 16v4M16 16l1 3",
  fan: "M12 12m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M12 10.5C11 6 12 3 15 3s1 5-3 7.5M13.3 12.8c4.4 1.4 6.4 3.8 4.9 6.4s-4.7-1.4-4.9-6.4M10.7 12.8C7.3 16 4.2 16.6 2.7 14s3.1-3.6 8-1.2",
  window: "M4 3h16v18H4zM12 3v18M4 12h16",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2",
  drop: "M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z",
  bug: "M8 9h8v6a4 4 0 0 1-8 0zM12 9v10M9 9a3 3 0 0 1 6 0M4 13h4M16 13h4M5 19l3-2M19 19l-3-2M5 7l3 2M19 7l-3 2",
  noise: "M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6M20 6a8 8 0 0 1 0 12",
  bed: "M3 19V6M3 13h18v6M21 13a3 3 0 0 0-3-3h-8v3M6 10h2",
  socket: "M5 4h14v16H5zM10 9v3M14 9v3M10 16h4",
  drain: "M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M8 9h8M6 12h12M8 15h8",
  pot: "M4 10h16v4a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM2 10h20M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3",
  door: "M6 21V3h12v18M3 21h18M14 12h.01",
  wall: "M3 4h18v16H3zM3 9h18M3 15h18M9 4v5M15 9v6M9 15v5",
  floor: "M3 15l9-5 9 5-9 5zM7.5 17.5l9-5M7.5 12.5l9 5",
  ceiling: "M3 4h18M12 4v6M7 15a5 5 0 0 1 10 0zM12 18v2",
  wardrobe: "M5 3h14v18H5zM12 3v18M10 11v2M14 11v2",
  desk: "M3 8h18M5 8v12M19 8v12M13 8v6h6M13 11h6",
  shower: "M5 21V7a3 3 0 0 1 6 0M8 10h6M9 14v.01M13 14v.01M9 17v.01M13 17v.01M11 20v.01",
  bolt: "M13 2L5 14h6l-1 8 8-12h-6z",
  key: "M8 15m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M11 12l9-9M17 6l3 3M14 9l2 2",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM12 13m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
  plus: "M12 5v14M5 12h14",
  check: "M5 12l5 5L20 7",
  cross: "M6 6l12 12M18 6L6 18",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
};
export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "size-7" }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

const RADIUS = 20;
const ROUND = 2 * Math.PI * RADIUS;

export function Ring({
  parts,
  total,
  label,
}: {
  parts: { value: number; color: string }[];
  total: number;
  label: string;
}) {
  const done = parts.reduce((sum, part) => sum + part.value, 0);
  return (
    <div role="img" aria-label={label} className="relative size-16 shrink-0">
      <svg viewBox="0 0 48 48" className="size-full -rotate-90">
        <circle cx={24} cy={24} r={RADIUS} fill="none" stroke="#e6dccd" strokeWidth={6} />
        {parts.map(({ value, color }, index) => {
          const length = (value / total) * ROUND;
          const start = parts.slice(0, index).reduce((sum, part) => sum + part.value, 0);
          return (
            <circle
              key={color}
              cx={24}
              cy={24}
              r={RADIUS}
              fill="none"
              stroke={color}
              strokeWidth={6}
              strokeDasharray={`${length} ${ROUND}`}
              strokeDashoffset={(-start / total) * ROUND}
              className="transition-all duration-500"
            />
          );
        })}
      </svg>
      <span className="sign absolute inset-0 grid place-items-center text-xl tabular-nums">
        <span>
          {done}
          <span className="text-xs text-muted">/{total}</span>
        </span>
      </span>
    </div>
  );
}

export function Thumb({ blob, alt, className }: { blob: Blob; alt: string; className?: string }) {
  const attach = useCallback(
    (img: HTMLImageElement | null) => {
      if (!img) return;
      const url = URL.createObjectURL(blob);
      img.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [blob],
  );
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={attach} alt={alt} className={className} />;
}

export function PhotoButton({
  label,
  busy,
  onFile,
  className,
  children,
}: {
  label: string;
  busy: boolean;
  onFile: (file: File) => void;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <label aria-busy={busy} className={`${className} ${busy ? "animate-pulse motion-reduce:animate-none" : ""}`}>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        aria-label={label}
        className="sr-only"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      {children}
    </label>
  );
}

export function usePhotos(roomKey: string, kind: PhotoKind) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    listPhotos(roomKey, kind)
      .then((list) => {
        if (live) setPhotos(list);
      })
      .catch(() => setError("Could not load photos."));
    return () => {
      live = false;
    };
  }, [roomKey, kind]);

  async function add(file: File, label: string) {
    setBusy(label);
    setError("");
    try {
      const at = new Date(file.lastModified || Date.now());
      const blob = await shrinkPhoto(file, stampText(at));
      const photo = await addPhoto({ roomKey, kind, label, blob, takenAt: at.toISOString() });
      setPhotos((list) => [...list, photo]);
      return photo;
    } catch {
      setError("Photo not saved. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    try {
      await deletePhoto(id);
      setPhotos((list) => list.filter((photo) => photo.id !== id));
    } catch {
      setError("Could not delete the photo.");
    }
  }

  return { photos, busy, error, add, remove };
}

export function useSaveState() {
  const [kept, setKept] = useState(true);
  useEffect(() => {
    persistent().then(setKept);
  }, []);
  return kept ? null : "Kept until you close this page";
}

const CHECK_INFO: Record<Check, [name: string, icon: IconName]> = {
  pressure: ["Water pressure", "tap"],
  hot: ["Hot water", "flame"],
  signal: ["Phone signal", "signal"],
  wifi: ["WiFi speed", "wifi"],
  aircond: ["Aircond", "aircond"],
  fan: ["Fan", "fan"],
  window: ["Window opens", "window"],
  lock: ["Door lock", "lock"],
  damp: ["Damp or mould", "drop"],
  pests: ["Pests", "bug"],
  noise: ["Noise", "noise"],
  bed: ["Bed and mattress", "bed"],
  sockets: ["Power sockets", "socket"],
  drain: ["Bathroom drain", "drain"],
  kitchen: ["Kitchen", "pot"],
};

const TILES: Record<Mark | "none", string> = {
  none: "border-dashed border-line bg-paper",
  ok: "border-accent bg-[#e3ecee] text-accentdark [--side:#9fb6bd]",
  problem: "border-red bg-redtint text-red [--side:#d9a99f]",
};

function Badge({ mark }: { mark?: Mark }) {
  if (!mark) return <span aria-hidden="true" className="size-7 rounded-full border-2 border-dotted border-line" />;
  return (
    <span
      aria-hidden="true"
      className={`grid size-7 place-items-center rounded-full text-white ${mark === "ok" ? "bg-accent" : "bg-red"}`}
    >
      {mark === "ok" ? (
        <Icon name="check" className="size-4" />
      ) : (
        <span className="text-lg leading-none font-black">!</span>
      )}
    </span>
  );
}

const STATE_TEXT: Record<Mark | "none", string> = { none: "not checked", ok: "OK", problem: "problem" };

export function useViewingLine(roomKey: string) {
  const [line, setLine] = useState<{ roomKey: string; text?: string }>();

  useEffect(() => {
    let live = true;
    getRoomData(roomKey)
      .then((saved) => {
        const { checked, problems, total } = countMarks(saved);
        const text = checked
          ? `${checked}/${total} checked${problems ? `, ${problems} ${problems === 1 ? "problem" : "problems"}` : ""}`
          : undefined;
        if (live) setLine({ roomKey, text });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [roomKey]);

  return line?.roomKey === roomKey ? line.text : undefined;
}

export function Viewing({ roomKey, roomName }: { roomKey: string; roomName: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<RoomData>(emptyRoom);
  const [failed, setFailed] = useState(false);
  const { photos, busy, error, add, remove } = usePhotos(roomKey, "viewing");
  const kept = useSaveState();

  useEffect(() => {
    let live = true;
    getRoomData(roomKey)
      .then((saved) => {
        if (live) setData(saved);
      })
      .catch(() => setFailed(true));
    return () => {
      live = false;
    };
  }, [roomKey]);

  function update(next: RoomData) {
    setData(next);
    saveRoomData(roomKey, next).then(
      () => setFailed(false),
      () => setFailed(true),
    );
  }

  function open() {
    dialog.current?.showModal();
    if (!isStill()) gsap.from(dialog.current, { y: 40, opacity: 0, duration: 0.3, ease: "power2.out" });
  }

  function tap(check: Check, tile: HTMLElement) {
    update({ ...data, marks: { ...data.marks, [check]: cycleMark(data.marks[check]) } });
    if (!isStill())
      gsap.fromTo(tile, { scale: 0.93 }, { scale: 1, duration: 0.3, ease: "back.out(3)", clearProps: "transform" });
  }

  const { checked, problems, total } = countMarks(data);
  const problemChecks = CHECKS.filter((check) => data.marks[check] === "problem");

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="primary press inline-flex items-center justify-center gap-2" onClick={open}>
          <Icon name="eye" />
          Viewing mode
        </button>
        {checked > 0 && (
          <span className="sign rounded-sm bg-ink px-2.5 py-0.5 text-lg text-white tabular-nums">
            {checked}/{total}
          </span>
        )}
        {problems > 0 && (
          <span className="sign rounded-sm bg-red px-2.5 py-0.5 text-lg text-white">
            {problems} {problems === 1 ? "problem" : "problems"}
          </span>
        )}
      </div>
      {problemChecks.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {problemChecks.map((check) => (
            <li
              key={check}
              className="flex items-center gap-1.5 rounded-sm bg-redtint px-2 py-1 text-sm font-semibold text-red"
            >
              <Icon name={CHECK_INFO[check][1]} className="size-4" />
              {CHECK_INFO[check][0]}
              {data.notes[check] && <span className="font-normal text-ink">: {data.notes[check]}</span>}
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialog}
        aria-label={`Viewing ${roomName}`}
        className="m-0 h-dvh max-h-none w-full max-w-none overscroll-contain bg-paper text-ink backdrop:bg-ink/60 sm:m-auto sm:h-[min(100dvh,56rem)] sm:max-w-2xl sm:rounded-lg"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-edge bg-paper/95 p-3 backdrop-blur-sm">
          <Ring
            parts={[
              { value: checked - problems, color: "var(--color-accent)" },
              { value: problems, color: "var(--color-red)" },
            ]}
            total={total}
            label={`${checked} of ${total} checked, ${problems} ${problems === 1 ? "problem" : "problems"}`}
          />
          <div className="min-w-0 flex-1">
            <p className="sign truncate text-2xl leading-7">{roomName}</p>
            <p className="flex items-center gap-1.5 text-sm text-muted" aria-hidden="true">
              Tap once <Badge mark="ok" /> OK, twice <Badge mark="problem" /> problem
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            className="secondary press grid size-12 place-items-center p-0"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="cross" />
          </button>
        </div>

        <div className="p-3 pb-8">
          <p aria-live="polite" className="text-sm font-semibold empty:hidden">
            {failed ? <span className="text-red">Not saved</span> : kept}
          </p>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {CHECKS.map((check) => {
              const [name, icon] = CHECK_INFO[check];
              const mark = data.marks[check];
              return (
                <li key={check} className="relative">
                  <button
                    type="button"
                    aria-label={`${name}: ${STATE_TEXT[mark ?? "none"]}`}
                    className={`press flex min-h-26 w-full flex-col justify-between gap-2 rounded-md border-2 p-3 text-left font-semibold leading-tight ${TILES[mark ?? "none"]}`}
                    onClick={(event) => tap(check, event.currentTarget)}
                  >
                    <span className="flex w-full items-start justify-between">
                      <Icon name={icon} className="size-8" />
                      <Badge mark={mark} />
                    </span>
                    {name}
                  </button>
                  {check === "wifi" && (
                    <a
                      href="https://fast.com"
                      target="_blank"
                      rel="noreferrer"
                      className="absolute top-1/2 right-1 grid min-h-11 -translate-y-1/2 place-items-center px-2 text-sm font-semibold text-accent underline"
                    >
                      fast.com
                    </a>
                  )}
                </li>
              );
            })}
          </ul>

          {problemChecks.length > 0 && (
            <ul className="mt-6 space-y-3">
              {problemChecks.map((check) => {
                const [name, icon] = CHECK_INFO[check];
                const shots = photos.filter((photo) => photo.label === check);
                return (
                  <li key={check} className="border-t-4 border-red bg-redtint p-3">
                    <p className="flex items-center gap-2 font-bold text-red">
                      <Icon name={icon} className="size-5" />
                      {name}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {shots.map((photo) => (
                        <div key={photo.id} className="relative">
                          <Thumb blob={photo.blob} alt={name} className="size-20 rounded-md object-cover" />
                          <button
                            type="button"
                            aria-label="Delete photo"
                            className="absolute -top-3 -right-3 grid size-11 place-items-center"
                            onClick={() => remove(photo.id)}
                          >
                            <span className="grid size-7 place-items-center rounded-full bg-ink text-white">
                              <Icon name="cross" className="size-4" />
                            </span>
                          </button>
                        </div>
                      ))}
                      <PhotoButton
                        label={`Photo of ${name}`}
                        busy={busy === check}
                        onFile={(file) => add(file, check)}
                        className="grid size-20 place-items-center rounded-md border-2 border-dashed border-red text-red"
                      >
                        <Icon name="camera" />
                      </PhotoButton>
                    </div>
                    <input
                      className="field mt-2"
                      aria-label={`${name} note`}
                      placeholder="What is wrong?"
                      maxLength={200}
                      value={data.notes[check] ?? ""}
                      onChange={(event) => update({ ...data, notes: { ...data.notes, [check]: event.target.value } })}
                    />
                  </li>
                );
              })}
            </ul>
          )}
          <p aria-live="polite" className="mt-2 font-semibold text-red empty:hidden">
            {error}
          </p>

          <textarea
            className="field mt-6 min-h-24"
            aria-label="Notes"
            placeholder="Notes"
            value={data.note}
            onChange={(event) => update({ ...data, note: event.target.value })}
          />
          <button type="button" className="primary press mt-4" onClick={() => dialog.current?.close()}>
            Done
          </button>
        </div>
      </dialog>
    </>
  );
}
