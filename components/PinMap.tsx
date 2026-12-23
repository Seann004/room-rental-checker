import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, CircleMarker } from "leaflet";
import { inBox } from "@/lib/place";
import type { Point } from "@/lib/stations";
import { Icon } from "./Viewing";

const KL = { lat: 3.139, lon: 101.687 };

type Props = {
  pin: Point | null;
  start?: Point;
  urgent: boolean;
  onPin: (pin: Point | null) => void;
};

export function PinMap({ pin, start, urgent, onPin }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [spot, setSpot] = useState<Point | null>(pin);
  const [note, setNote] = useState("");
  const placeAt = useRef<(point: Point) => void>(() => {});

  useEffect(() => {
    if (!open || !box.current) return;
    let map: LeafletMap | undefined;
    let cancelled = false;
    // Leaflet needs the window, so it loads only when the map opens.
    import("leaflet").then((L) => {
      if (cancelled || !box.current) return;
      const centre = pin ?? start ?? KL;
      map = L.map(box.current, { zoomControl: true }).setView([centre.lat, centre.lon], pin || start ? 16 : 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      let dot: CircleMarker | undefined;
      const place = ({ lat, lon }: Point) => {
        dot?.remove();
        dot = L.circleMarker([lat, lon], { radius: 10, color: "#fff", weight: 3, fillColor: "#2f5563", fillOpacity: 1 });
        dot.addTo(map!);
      };
      if (pin) place(pin);
      placeAt.current = (next) => {
        place(next);
        setSpot(next);
        map?.setView([next.lat, next.lon], Math.max(map.getZoom(), 17));
      };
      map.on("click", (event) => {
        const next = { lat: event.latlng.lat, lon: event.latlng.lng };
        place(next);
        setSpot(next);
      });
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [open, pin, start]);

  function here() {
    if (!navigator.geolocation) return setNote("Location is not available here. Tap the map instead.");
    setNote("Finding you...");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const next = { lat: coords.latitude, lon: coords.longitude };
        if (!inBox(next)) return setNote("You are outside the Klang Valley.");
        setNote("");
        placeAt.current(next);
      },
      () => setNote("Location is off. Tap the map instead."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  function show() {
    setNote("");
    setSpot(pin);
    setOpen(true);
    dialog.current?.showModal();
  }

  function finish(next?: Point | null) {
    dialog.current?.close();
    if (next !== undefined) onPin(next);
  }

  return (
    <>
      <button type="button" className={urgent ? "secondary press mt-4" : "link mt-3 text-sm"} onClick={show}>
        {pin ? "Move the pin" : urgent ? "Pin the room on a map" : "Wrong spot? Pin the room"}
      </button>
      <dialog
        ref={dialog}
        aria-label="Pin the room"
        className="m-0 h-dvh max-h-none w-full max-w-none bg-paper text-ink backdrop:bg-ink/60 sm:m-auto sm:h-[min(100dvh,48rem)] sm:max-w-2xl sm:rounded-lg"
        onClose={() => setOpen(false)}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-3 border-b border-edge p-3">
            <p className="sign flex-1 text-xl">Tap where the room is</p>
            <button
              type="button"
              aria-label="Close"
              className="secondary press grid size-12 place-items-center p-0"
              onClick={() => finish()}
            >
              <Icon name="cross" />
            </button>
          </div>
          <div ref={box} className="min-h-0 flex-1 bg-sand" />
          <div className="flex flex-wrap gap-3 border-t border-edge p-3">
            <button type="button" className="primary press" disabled={!spot} onClick={() => finish(spot)}>
              Use this spot
            </button>
            <button type="button" className="secondary press" onClick={here}>
              I&apos;m here
            </button>
            {pin && (
              <button type="button" className="secondary press" onClick={() => finish(null)}>
                Remove pin
              </button>
            )}
            <p aria-live="polite" className="basis-full text-sm text-muted empty:hidden">
              {note}
            </p>
          </div>
        </div>
      </dialog>
    </>
  );
}
