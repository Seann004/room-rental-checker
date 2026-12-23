import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { stampText, type Photo } from "@/lib/roomStore";
import { Icon, PhotoButton, Ring, Thumb, usePhotos, useSaveState, type IconName } from "./Viewing";

const SHOTS: [id: string, name: string, icon: IconName][] = [
  ["door", "Door", "door"],
  ["wall-1", "Wall 1", "wall"],
  ["wall-2", "Wall 2", "wall"],
  ["wall-3", "Wall 3", "wall"],
  ["wall-4", "Wall 4", "wall"],
  ["floor", "Floor", "floor"],
  ["ceiling", "Ceiling", "ceiling"],
  ["window", "Window", "window"],
  ["bed", "Bed and mattress", "bed"],
  ["wardrobe", "Wardrobe inside", "wardrobe"],
  ["desk", "Desk", "desk"],
  ["aircond", "Aircond and remote", "aircond"],
  ["bathroom", "Bathroom", "shower"],
  ["electric", "Electric meter", "bolt"],
  ["water", "Water meter", "drop"],
  ["keys", "Keys", "key"],
];
const NAMES = new Map(SHOTS.map(([id, name]) => [id, name]));
const EXTRA = "extra";

const time = (photo: Photo) => stampText(new Date(photo.takenAt));

export function MoveInLog({ roomKey, roomName }: { roomKey: string; roomName: string }) {
  const { photos, busy, error, add, remove } = usePhotos(roomKey, "movein");
  const [printing, setPrinting] = useState(0);
  const [open, setOpen] = useState(false);
  const kept = useSaveState();

  useEffect(() => {
    if (!printing) return;
    const root = document.documentElement;
    const done = () => setPrinting(0);
    let live = true;
    root.classList.add("printing");
    window.addEventListener("afterprint", done);
    Promise.all(
      [...document.querySelectorAll<HTMLImageElement>("#move-in-print img")].map((img) => img.decode().catch(() => {})),
    ).then(() => {
      if (live) window.print();
    });
    return () => {
      live = false;
      root.classList.remove("printing");
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  // A retake replaces the old photo of the same shot.
  async function take(file: File, id: string) {
    const old = photos.find((photo) => photo.label === id);
    if ((await add(file, id)) && old) await remove(old.id);
  }

  const latest = (id: string) => photos.findLast((photo) => photo.label === id);
  const extras = photos.filter((photo) => photo.label === EXTRA);
  const done = SHOTS.filter(([id]) => latest(id)).length;
  const ordered = [...SHOTS.flatMap(([id]) => photos.filter((photo) => photo.label === id)), ...extras];
  const ring = (
    <Ring
      parts={[{ value: done, color: "var(--color-accent)" }]}
      total={SHOTS.length}
      label={`${done} of ${SHOTS.length} photos`}
    />
  );

  if (!open && !photos.length) {
    return (
      <div className="flex items-center gap-4">
        {ring}
        <button type="button" className="secondary press" onClick={() => setOpen(true)}>
          Start move-in photos
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-4">
        {ring}
        <button
          type="button"
          className="primary press inline-flex items-center justify-center gap-2"
          aria-disabled={!photos.length}
          onClick={() => photos.length && setPrinting((run) => run + 1)}
        >
          Export PDF
        </button>
      </div>
      <p aria-live="polite" className="mt-2 text-sm font-semibold empty:hidden">
        {error ? <span className="text-red">{error}</span> : kept}
      </p>

      <ul className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {SHOTS.map(([id, name, icon]) => {
          const photo = latest(id);
          return (
            <li key={id} className="relative">
              <PhotoButton
                label={photo ? `Retake ${name}` : `Photo of ${name}`}
                busy={busy === id}
                onFile={(file) => take(file, id)}
                className={`press relative flex aspect-square w-full flex-col justify-between overflow-hidden rounded-md border-2 p-2.5 font-semibold leading-tight ${photo ? "border-accent bg-ink text-white" : "border-dashed border-line bg-paper"}`}
              >
                {photo && (
                  <Thumb blob={photo.blob} alt="" className="absolute inset-0 size-full object-cover opacity-80" />
                )}
                <span className="relative flex items-start justify-between">
                  <Icon name={icon} className="size-8 drop-shadow" />
                  {photo ? (
                    <span className="grid size-7 place-items-center rounded-full bg-accent">
                      <Icon name="check" className="size-4" />
                    </span>
                  ) : (
                    <Icon name="camera" className="size-6 text-muted" />
                  )}
                </span>
                <span className={`relative ${photo ? "rounded-sm bg-ink/70 px-1.5 py-0.5" : ""}`}>{name}</span>
              </PhotoButton>
            </li>
          );
        })}
        {extras.map((photo, index) => (
          <li key={photo.id} className="relative">
            <Thumb
              blob={photo.blob}
              alt={`Extra ${index + 1}`}
              className="aspect-square w-full rounded-md object-cover"
            />
            <button
              type="button"
              aria-label={`Delete extra ${index + 1}`}
              className="absolute -top-2 -right-2 grid size-11 place-items-center"
              onClick={() => remove(photo.id)}
            >
              <span className="grid size-7 place-items-center rounded-full bg-ink text-white">
                <Icon name="cross" className="size-4" />
              </span>
            </button>
          </li>
        ))}
        <li>
          <PhotoButton
            label="Extra photo"
            busy={busy === EXTRA}
            onFile={(file) => add(file, EXTRA)}
            className="press grid aspect-square w-full place-items-center rounded-md border-2 border-dashed border-line bg-paper text-accent"
          >
            <Icon name="plus" className="size-10" />
          </PhotoButton>
        </li>
      </ul>

      {printing > 0 &&
        createPortal(
          <div id="move-in-print" className="hidden bg-white p-8 text-black print:block">
            <style>{`@media print { html.printing body > :not(#move-in-print) { display: none !important; } html.printing, html.printing body { background: #fff; } }`}</style>
            <h1 className="text-3xl">Move-in condition: {roomName}</h1>
            <p className="mt-1">
              {new Date().toLocaleDateString("en-MY", { day: "numeric", month: "long", year: "numeric" })}
            </p>
            <ul className="mt-6 grid grid-cols-2 gap-4">
              {ordered.map((photo) => (
                <li key={photo.id} className="break-inside-avoid">
                  <Thumb
                    blob={photo.blob}
                    alt={NAMES.get(photo.label) ?? "Extra"}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <p className="mt-1 flex justify-between text-sm">
                    <span className="font-semibold">{NAMES.get(photo.label) ?? "Extra"}</span>
                    <span className="tabular-nums">{time(photo)}</span>
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-16 grid break-inside-avoid grid-cols-2 gap-12">
              {["Tenant", "Landlord"].map((role) => (
                <div key={role}>
                  <div className="h-16 border-b border-black" />
                  <p className="mt-1 text-sm">{role}: name, signature and date</p>
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
