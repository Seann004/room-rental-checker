import { useCallback, useEffect, useState } from "react";
import {
  addPhoto,
  deletePhoto,
  listPhotos,
  persistent,
  shrinkPhoto,
  stampText,
  type Photo,
  type PhotoKind,
} from "@/lib/roomStore";

const ICONS = {
  aircond: "M3 5h18v7H3zM7 9h10M8 16l-1 3M12 16v4M16 16l1 3",
  window: "M4 3h16v18H4zM12 3v18M4 12h16",
  drop: "M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z",
  bed: "M3 19V6M3 13h18v6M21 13a3 3 0 0 0-3-3h-8v3M6 10h2",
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
