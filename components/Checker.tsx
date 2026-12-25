"use client";

import { useEffect, useRef, useState } from "react";
import listings from "@/data/listings.json";
import { getMentions } from "@/lib/mentions";
import { findHints } from "@/lib/place";
import { comparePrice } from "@/lib/price";
import { clearRoom } from "@/lib/roomStore";
import { getRules } from "@/lib/rules";
import { loadRooms, MAX_ROOMS, newKey, readShare, ROOMS_KEY, saveRooms } from "@/lib/shortlist";
import type { Point } from "@/lib/stations";
import type { Details, Listing, Quote, Walk } from "@/lib/types";
import { findWarnings } from "@/lib/warnings";
import { AdStep, type Screenshot } from "./AdStep";
import { CompareStep } from "./CompareStep";
import { DetailsStep } from "./DetailsStep";
import { gsap, isStill, useGSAP } from "./motion";
import { NextSteps, type Page } from "./NextSteps";
import { ReportFooter, ReportStep } from "./ReportStep";

export type WalkStatus =
  | { state: "none" }
  | { state: "loading" }
  | { state: "done"; walk: Walk }
  | { state: "error"; message: string; retry: boolean; far?: boolean; pathless?: boolean; start?: Point };

const NETWORK_ERROR = "Could not finish the check. Try again.";

type Step = "ad" | "details" | "report" | "compare";
type Draft = {
  // Set when editing a saved room, so the room keeps its key.
  key: string | null;
  text: string;
  screenshot: Screenshot | null;
  adText: string;
  quotes: Quote[];
  details: Details | null;
  // Where the user says the room is, which beats anything read from the ad.
  pin: Point | null;
  // Pay checks the user has ticked for this room.
  ticks: string[];
};
// key is stable for the life of a saved room. id changes on every check and guards walk replies.
export type Room = Draft & { key: string; id: number; details: Details; walk: WalkStatus };

const EMPTY: Draft = { key: null, text: "", screenshot: null, adText: "", quotes: [], details: null, pin: null, ticks: [] };

export const roomName = (index: number) => `Room ${"ABCDE"[index]}`;

const walkKey = (area: string | null, adText: string, pin: Point | null) => {
  const { link, stations } = findHints(adText);
  return [area ?? "", link ?? "", pin ? `${pin.lat},${pin.lon}` : "", ...stations].join("\n").toLowerCase();
};

export function getRoomChecks({ adText, quotes, details, pin }: Room) {
  const price = comparePrice(details, listings as Listing[]);
  return { price, warnings: findWarnings(adText, details, price, quotes), mentions: getMentions(adText), rules: getRules(adText), hints: { ...findHints(adText), pin } };
}

export function Checker({ aiReading }: { aiReading: boolean }) {
  const [step, setStepOnly] = useState<Step>("ad");
  const [view, setView] = useState<"report" | Page>("report");
  const [rooms, setRooms] = useState<Room[]>([]);
  // The saved room being viewed, edited or replaced. Null for a new room.
  const [active, setActive] = useState<string | null>(null);
  const [draft, setDraft] = useState(EMPTY);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const lastId = useRef(0);
  const readRequest = useRef(0);
  const walks = useRef(new Map<string, WalkStatus>());
  const lastStep = useRef(step);
  const drawnStep = useRef(step);
  const sheet = useRef<HTMLElement>(null);
  const reportScroll = useRef<{ top: number; page: Page } | null>(null);
  const sharedText = useRef<string | null>(null);
  const comparing = rooms.length > 1;

  function setStep(next: Step) {
    setView("report");
    setStepOnly(next);
  }

  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    document.getElementById("step-title")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);

  useEffect(() => {
    const back = (event: PopStateEvent) => setView(event.state?.page ?? "report");
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  useEffect(() => {
    const from = reportScroll.current;
    if (view !== "report" || !from) return;
    reportScroll.current = null;
    const frame = requestAnimationFrame(() => {
      window.scrollTo(0, from.top);
      document.getElementById(`open-${from.page}`)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [view]);

  useGSAP(
    () => {
      if (drawnStep.current === step) return;
      drawnStep.current = step;
      if (isStill()) return;
      gsap.from(sheet.current, { opacity: 0, duration: 0.15, ease: "none", clearProps: "opacity" });
    },
    { dependencies: [step], revertOnUpdate: true },
  );

  useEffect(() => {
    let saved: ReturnType<typeof loadRooms> = [];
    try {
      saved = loadRooms(localStorage.getItem(ROOMS_KEY));
    } catch {}
    const restored = saved.map(({ key, adText, quotes, details, walk, pin, ticks }): Room => {
      if (walk) walks.current.set(walkKey(details.area, adText, pin), { state: "done", walk });
      return {
        ...EMPTY,
        key,
        text: adText,
        adText,
        quotes,
        details,
        pin,
        ticks,
        id: ++lastId.current,
        walk: walk ? { state: "done", walk } : { state: "none" },
      };
    });
    // React runs this twice in development, and the first run clears the address.
    sharedText.current ??= readShare(new URLSearchParams(location.search));
    const shared = sharedText.current;
    const hash = ["#photos", "#agreement"].includes(location.hash) ? "" : location.hash;
    if (shared) history.replaceState(history.state, "", location.pathname + hash);
    else if (hash !== location.hash) history.replaceState(null, "", location.pathname + location.search);
    const next: Step = shared ? "ad" : restored.length > 1 ? "compare" : restored.length ? "report" : "ad";
    // A shared ad on a full shortlist replaces the last room, as Replace would.
    const keep = shared ? restored.length === MAX_ROOMS : restored.length === 1;
    lastStep.current = next;
    // localStorage only exists in the browser, so saved rooms load after hydration.
    setRooms(restored);
    setActive(keep ? restored[restored.length - 1].key : null);
    if (shared) setDraft({ ...EMPTY, text: shared });
    setStep(next);
    setLoaded(true);
    restored.forEach((room) => {
      if (room.walk.state !== "done") findWalk(room);
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const saved = rooms.map(({ key, adText, quotes, details, walk, pin, ticks }) => ({
      key,
      adText,
      quotes,
      details,
      pin,
      ticks,
      walk: walk.state === "done" ? walk.walk : null,
    }));
    try {
      localStorage.setItem(ROOMS_KEY, saveRooms(saved));
    } catch {}
  }, [rooms, loaded]);

  // Keeps a screenshot that a finished room still uses.
  function dropScreenshot(screenshot: Screenshot | null, kept: Room[]) {
    if (screenshot && !kept.some((room) => room.screenshot === screenshot)) URL.revokeObjectURL(screenshot.url);
  }

  function changeAd(text: string, screenshot: Screenshot | null) {
    if (draft.screenshot !== screenshot) dropScreenshot(draft.screenshot, rooms);
    setDraft({ ...EMPTY, key: draft.key, text, screenshot, pin: draft.pin });
    setError("");
  }

  async function readAd() {
    if (reading) return;
    const { key, text, screenshot, details } = draft;
    if (details) return setStep("details");
    if (!text.trim() && !screenshot) return setError("Paste the ad or upload a screenshot first.");

    const id = ++readRequest.current;
    setReading(true);
    setError("");
    let problem = "";
    try {
      const form = new FormData();
      if (screenshot) form.set("image", screenshot.file);
      else form.set("text", text);
      const response = await fetch("/api/extract", { method: "POST", body: form });
      const body = await response.json();
      if (id !== readRequest.current) return;
      if (response.ok) {
        const read: Draft = { key, text, screenshot, adText: body.adText, quotes: body.quotes, details: body.details, pin: draft.pin, ticks: [] };
        setDraft(read);
        // With no rent and no area there is nothing to check yet, so ask for them.
        if (body.details.rent === null && !body.details.area) setStep("details");
        else checkRoom(body.details, read);
      } else {
        problem = body.error.message;
      }
    } catch {
      problem = NETWORK_ERROR;
    }
    if (id !== readRequest.current) return;
    setError(problem);
    setReading(false);
  }

  async function findWalk({ id, details, adText, pin }: Pick<Room, "id" | "details" | "adText" | "pin">) {
    const area = details.area;
    const save = (walk: WalkStatus) =>
      setRooms((current) => current.map((room) => (room.id === id ? { ...room, walk } : room)));
    const { link, stations } = findHints(adText);
    if (!area && !link && !pin) return save({ state: "none" });
    const key = walkKey(area, adText, pin);
    const known = walks.current.get(key);
    if (known) return save(known);
    save({ state: "loading" });
    try {
      const response = await fetch("/api/walk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ area: area ?? "", link, stations, pin }),
      });
      const body = await response.json();
      const retry = response.status >= 500 && body.error?.code !== "no_key";
      const walk: WalkStatus = response.ok
        ? { state: "done", walk: body }
        : { state: "error", message: body.error.message, retry, far: body.error.code === "no_station", pathless: body.error.code === "no_path", start: body.error.start };
      if (!retry) walks.current.set(key, walk);
      save(walk);
    } catch {
      save({ state: "error", message: "Walking time is unavailable.", retry: true });
    }
  }

  function checkRoom(details: Details, source = draft) {
    const key = source.key ?? newKey();
    const room: Room = { ...source, key, details, id: ++lastId.current, walk: { state: "none" } };
    const index = rooms.findIndex((old) => old.key === active);
    // Runs on the latest rooms, because a walk can arrive while the ad is being read.
    const place = (list: Room[]) =>
      index < 0 ? [...list, room].slice(0, MAX_ROOMS) : list.map((old) => (old.key === active ? room : old));
    const next = place(rooms);
    if (index >= 0) dropScreenshot(rooms[index].screenshot, next);
    if (index >= 0 && rooms[index].key !== key) forget(rooms[index].key);
    setRooms(place);
    setActive(key);
    setStep(next.length > 1 ? "compare" : "report");
    findWalk(room);
  }

  function setTicks(key: string, ticks: string[]) {
    setRooms((current) => current.map((room) => (room.key === key ? { ...room, ticks } : room)));
  }

  function openAd(key: string | null) {
    readRequest.current++;
    setReading(false);
    setError("");
    setActive(key);
    setDraft(EMPTY);
    setStep("ad");
  }

  function openDetails(key = active) {
    const room = rooms.find((saved) => saved.key === key);
    if (!room) return;
    setActive(room.key);
    setDraft(room);
    setStep("details");
  }

  function openReport(key: string) {
    setActive(key);
    setStep("report");
  }

  function openPage(page: Page) {
    reportScroll.current = { top: window.scrollY, page };
    history.pushState({ page }, "", `#${page}`);
    setView(page);
    window.scrollTo(0, 0);
  }

  function forget(key: string) {
    clearRoom(key).catch(() => {});
  }

  function remove(key: string) {
    forget(key);
    const next = rooms.filter((room) => room.key !== key);
    dropScreenshot(rooms.find((room) => room.key === key)?.screenshot ?? null, next);
    setRooms(next);
    if (next.length === 1) return openReport(next[0].key);
    document.getElementById("step-title")?.focus();
  }

  // Leaves an unfinished room and keeps the finished ones.
  function cancel() {
    dropScreenshot(draft.screenshot, rooms);
    openAd(null);
    if (comparing) return setStep("compare");
    setActive(rooms[0].key);
    setStep("report");
  }

  function reset() {
    rooms.forEach((room) => {
      dropScreenshot(room.screenshot, []);
      forget(room.key);
    });
    setRooms([]);
    openAd(null);
  }

  if (step === "compare" && comparing) {
    return (
      <div className="overflow-x-clip">
        <main ref={sheet}>
          <CompareStep
            rooms={rooms}
            onReport={openReport}
            onReplace={openAd}
            onRetryWalk={findWalk}
            onEdit={openDetails}
            onRemove={remove}
            onAdd={() => openAd(null)}
            onReset={reset}
          />
        </main>
      </div>
    );
  }

  const index = active === null ? -1 : rooms.findIndex((saved) => saved.key === active);
  const place = index < 0 ? rooms.length : index;
  const room = step === "report" ? rooms[index] : undefined;
  const checks = room && getRoomChecks(room);
  const { text, screenshot, adText, details } = draft;
  const canCancel = !room && rooms.some((saved) => saved.key !== active);

  return (
    <div className="min-h-dvh overflow-x-clip">
      <div className="mx-auto w-full max-w-[680px] px-3 pt-3 pb-14 sm:px-6 sm:pt-8">
        <main ref={sheet}>
          <div className="sheet">
            <header className="px-4 pt-5 sm:px-8 sm:pt-7">
              <p className="sign text-xl">Room Rental Checker</p>
            </header>
            {(place > 0 || comparing) && (
              <div className="mx-4 mt-4 flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-edge py-2 sm:mx-8">
                <p className="sign text-xl">{roomName(place)}</p>
                {canCancel && (
                  <button type="button" className="secondary press" onClick={cancel}>
                    {comparing ? "Back to comparison" : "Back to room A"}
                  </button>
                )}
              </div>
            )}
            {step === "ad" && (
              <AdStep
                text={text}
                screenshot={screenshot}
                reading={reading}
                error={error}
                aiReading={aiReading}
                onChange={changeAd}
                onError={setError}
                onRead={readAd}
              />
            )}
            {step === "details" && details && (
              <DetailsStep
                details={details}
                adText={adText}
                onBack={(changed) => {
                  setDraft({ ...draft, details: changed });
                  setStep("ad");
                }}
                onCheck={checkRoom}
              />
            )}
            {room && view !== "report" && (
              <NextSteps
                page={view}
                roomKey={room.key}
                roomName={roomName(place)}
                comparing={comparing}
                rent={room.details.rent}
                onBack={() => history.back()}
              />
            )}
            {room && checks && view === "report" && (
              <ReportStep
                key={room.key}
                details={room.details}
                adText={room.adText}
                walk={room.walk}
                warnings={checks.warnings}
                mentions={checks.mentions}
                rules={checks.rules}
                roomKey={room.key}
                ticks={room.ticks}
                onTicks={(ticks) => setTicks(room.key, ticks)}
                onEdit={() => openDetails()}
                onPhotos={() => openPage("photos")}
              />
            )}
            {room && view === "report" && (
              <ReportFooter
                comparing={comparing}
                hasWalk={room.walk.state === "done"}
                onAgreement={() => openPage("agreement")}
                onCompare={() => (comparing ? setStep("compare") : openAd(null))}
                onReset={reset}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
