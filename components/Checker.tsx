"use client";

import { useEffect, useRef, useState } from "react";
import { comparePrice } from "@/lib/price";
import { clearRoom } from "@/lib/roomStore";
import { getRules } from "@/lib/rules";
import { loadRooms, MAX_ROOMS, newKey, readShare, ROOMS_KEY, saveRooms } from "@/lib/shortlist";
import type { Details, Quote } from "@/lib/types";
import { findWarnings } from "@/lib/warnings";
import { AdStep, type Screenshot } from "./AdStep";
import { CompareStep } from "./CompareStep";
import { DetailsStep } from "./DetailsStep";
import { NextSteps, type Page } from "./NextSteps";
import { ReportFooter, ReportStep } from "./ReportStep";
import { useWalks, type WalkStatus } from "./useWalks";

const NETWORK_ERROR = "Could not finish the check. Try again.";

type Step = "ad" | "details" | "report" | "compare";
// One screen, kept in the browser history so Back works.
type Place = { step: Step; key: string | null; page?: Page };
type Draft = {
  // Set when editing a saved room, so the room keeps its key.
  key: string | null;
  text: string;
  screenshot: Screenshot | null;
  adText: string;
  quotes: Quote[];
  details: Details | null;
  // Pay checks the user has ticked for this room.
  ticks: string[];
};
// key is stable for the life of a saved room. id changes on every check and guards walk replies.
export type Room = Draft & { key: string; id: number; details: Details; walk: WalkStatus };

const EMPTY: Draft = { key: null, text: "", screenshot: null, adText: "", quotes: [], details: null, ticks: [] };

export const roomName = (index: number) => `Room ${"ABCDE"[index]}`;

export function getRoomChecks({ adText, quotes, details }: Room) {
  const price = comparePrice(details);
  return { warnings: findWarnings(adText, details, price, quotes), rules: getRules(adText) };
}

const home = (rooms: { key: string }[]): Place =>
  rooms.length > 1 ? { step: "compare", key: null } : rooms.length ? { step: "report", key: rooms[0].key } : { step: "ad", key: null };

export function Checker({ aiReading }: { aiReading: boolean }) {
  const [step, setStep] = useState<Step>("ad");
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
  const lastStep = useRef(step);
  const reportScroll = useRef<{ top: number; page: Page } | null>(null);
  const sharedText = useRef<string | null>(null);
  const comparing = rooms.length > 1;
  const { findWalk, remember } = useWalks((id, walk) =>
    setRooms((current) => current.map((room) => (room.id === id ? { ...room, walk } : room))),
  );

  function show({ step, key, page }: Place) {
    readRequest.current++;
    setReading(false);
    setError("");
    setActive(key);
    setStep(step);
    setView(page ?? "report");
  }

  function go(place: Place) {
    history.pushState({ ...history.state, place }, "");
    show(place);
  }

  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    document.getElementById("step-title")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);

  useEffect(() => {
    const back = (event: PopStateEvent) => {
      const place: Place = event.state?.place ?? home(rooms);
      const room = rooms.find((saved) => saved.key === place.key);
      const newRoom = place.step === "ad" && !place.key && rooms.length < MAX_ROOMS;
      if (room && place.step !== "report") setDraft(room);
      else if (newRoom && draft.key) setDraft(EMPTY);
      // The room may be gone by now.
      show(room || newRoom ? place : home(rooms));
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  });

  // Another tab changed the saved rooms.
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== ROOMS_KEY) return;
      const next = openRooms(event.newValue);
      if (step === "compare" ? next.length < 2 : step === "report" && !next.some((room) => room.key === active)) show(home(next));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  });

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

  function openRooms(saved: string | null): Room[] {
    const opened = loadRooms(saved).map(({ key, adText, quotes, details, walk, ticks }): Room => {
      if (walk) remember({ details, adText }, walk);
      return {
        ...EMPTY,
        key,
        text: adText,
        adText,
        quotes,
        details,
        ticks,
        id: ++lastId.current,
        walk: walk ? { state: "done", walk } : { state: "none" },
      };
    });
    setRooms(opened);
    opened.forEach((room) => {
      if (room.walk.state !== "done") findWalk(room);
    });
    return opened;
  }

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(ROOMS_KEY);
    } catch {}
    // localStorage only exists in the browser, so saved rooms load after hydration.
    const restored = openRooms(saved);
    // React runs this twice in development, and the first run clears the address.
    sharedText.current ??= readShare(new URLSearchParams(location.search));
    const shared = sharedText.current;
    // A shared ad on a full shortlist replaces the last room, as Replace would.
    const last = restored.length === MAX_ROOMS ? restored[MAX_ROOMS - 1].key : null;
    const place: Place = shared ? { step: "ad", key: last } : home(restored);
    lastStep.current = place.step;
    history.replaceState({ ...history.state, place }, "", location.pathname);
    if (shared) setDraft({ ...EMPTY, text: shared });
    show(place);
    setLoaded(true);
    // Saved rooms load once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const saved = rooms.map(({ key, adText, quotes, details, walk, ticks }) => ({
      key,
      adText,
      quotes,
      details,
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
    setDraft({ ...EMPTY, key: draft.key, text, screenshot });
    setError("");
  }

  async function readAd() {
    if (reading) return;
    const { key, text, screenshot, details } = draft;
    if (details) return openRead(details, draft);
    if (!text.trim() && !screenshot) return setError("Paste the ad or upload a screenshot first.");

    const id = ++readRequest.current;
    setReading(true);
    setError("");
    let problem = "";
    try {
      const form = new FormData();
      if (screenshot) form.set("image", screenshot.file);
      else form.set("text", text);
      const response = await fetch("/api/extract", { method: "POST", body: form, signal: AbortSignal.timeout(45_000) });
      const body = await response.json();
      if (id !== readRequest.current) return;
      if (response.ok) {
        const read: Draft = { key, text, screenshot, adText: body.adText, quotes: body.quotes, details: body.details, ticks: [] };
        setDraft(read);
        openRead(body.details, read);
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

  // With no rent and no area there is nothing to check yet, so ask for them.
  function openRead(details: Details, read: Draft) {
    if (details.rent === null && !details.area) go({ step: "details", key: active });
    else checkRoom(details, read);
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
    // Back from the result opens this room again, not a blank one.
    history.replaceState({ ...history.state, place: { step, key } }, "");
    go(home(next));
    findWalk(room);
  }

  function setTicks(key: string, ticks: string[]) {
    setRooms((current) => current.map((room) => (room.key === key ? { ...room, ticks } : room)));
  }

  function openAd(key: string | null) {
    setDraft(EMPTY);
    go({ step: "ad", key });
  }

  function openDetails(key = active) {
    const room = rooms.find((saved) => saved.key === key);
    if (!room) return;
    setDraft(room);
    go({ step: "details", key: room.key });
  }

  function openReport(key: string) {
    go({ step: "report", key });
  }

  function openPage(page: Page) {
    reportScroll.current = { top: window.scrollY, page };
    go({ step: "report", key: active, page });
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
    go(home(rooms));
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
        <main>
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
  const canCancel = room ? comparing && view === "report" : rooms.some((saved) => saved.key !== active);
  const replacing = step === "ad" && index >= 0 && !draft.key;

  return (
    <div className="min-h-dvh overflow-x-clip">
      <div className="mx-auto w-full max-w-[680px] px-3 pt-3 pb-14 sm:px-6 sm:pt-8">
        <main>
          <div className="sheet">
            <header className="px-4 pt-5 sm:px-8 sm:pt-7">
              <p className="sign text-xl">Room Rental Checker</p>
            </header>
            {(place > 0 || comparing) && (
              <div className="mx-4 mt-4 flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-edge py-2 sm:mx-8">
                <p className="sign text-xl">{replacing ? `This replaces ${roomName(place)} and its photos` : roomName(place)}</p>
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
                saved={!!draft.key}
                onBack={(changed) => {
                  if (draft.key) return history.back();
                  setDraft({ ...draft, details: changed });
                  go({ step: "ad", key: active });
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
                onCompare={() => (comparing ? go(home(rooms)) : openAd(null))}
                onReset={reset}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
