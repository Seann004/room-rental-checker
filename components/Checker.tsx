"use client";

import { useEffect, useRef, useState } from "react";
import listings from "@/data/listings.json";
import { getMentions } from "@/lib/mentions";
import { parseAd } from "@/lib/parse";
import { findHints } from "@/lib/place";
import { comparePrice } from "@/lib/price";
import { clearRoom } from "@/lib/roomStore";
import { getRules } from "@/lib/rules";
import { loadRooms, MAX_ROOMS, newKey, readShare, ROOMS_KEY, saveRooms } from "@/lib/shortlist";
import type { Point } from "@/lib/stations";
import type { Details, Listing, Walk } from "@/lib/types";
import { findWarnings } from "@/lib/warnings";
import { AdStep, type Screenshot } from "./AdStep";
import { CompareStep } from "./CompareStep";
import { DetailsStep } from "./DetailsStep";
import { gsap, isStill, useGSAP } from "./motion";
import { NextSteps } from "./NextSteps";
import { ReportFooter, ReportStep } from "./ReportStep";
import { Scene } from "./Scene";

export type WalkStatus =
  | { state: "none" }
  | { state: "loading" }
  | { state: "done"; walk: Walk }
  | { state: "error"; message: string; retry: boolean; far?: boolean; pathless?: boolean; start?: Point };

const STEPS = ["ad", "details", "report"] as const;
const STEP_NAMES = { ad: "Ad", details: "Details", report: "Report" };
const WELCOME = { roomType: "single", utilities: "yes" } as const;

const NETWORK_ERROR = "Could not finish the check. Try again.";

type Step = (typeof STEPS)[number] | "compare";
type Draft = {
  // Set when editing a saved room, so the room keeps its key.
  key: string | null;
  text: string;
  screenshot: Screenshot | null;
  adText: string;
  details: Details | null;
  // Choices made in the details form, shown in the room before they are saved.
  look: Pick<Details, "roomType" | "utilities"> | null;
  // Where the user says the room is, which beats anything read from the ad.
  pin: Point | null;
};
// key is stable for the life of a saved room. id changes on every check and guards walk replies.
export type Room = Draft & { key: string; id: number; details: Details; walk: WalkStatus };

const EMPTY: Draft = { key: null, text: "", screenshot: null, adText: "", details: null, look: null, pin: null };

export const roomName = (index: number) => `Room ${"ABCDE"[index]}`;

const walkKey = (area: string | null, adText: string, pin: Point | null) => {
  const { link, stations } = findHints(adText);
  return [area ?? "", link ?? "", pin ? `${pin.lat},${pin.lon}` : "", ...stations].join("\n").toLowerCase();
};

export function getRoomChecks({ adText, details, pin }: Room) {
  const price = comparePrice(details, listings as Listing[]);
  return { price, warnings: findWarnings(adText, details, price), mentions: getMentions(adText), rules: getRules(adText), hints: { ...findHints(adText), pin } };
}

export function Checker({ aiReading }: { aiReading: boolean }) {
  const [step, setStepOnly] = useState<Step>("ad");
  const [view, setView] = useState<"report" | "next">("report");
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
  const reportScroll = useRef<number | null>(null);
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
    const back = (event: PopStateEvent) => setView(event.state?.next ? "next" : "report");
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  useEffect(() => {
    const top = reportScroll.current;
    if (view !== "report" || top === null) return;
    reportScroll.current = null;
    // Waits a frame so drawers restored from sessionStorage have their height.
    const frame = requestAnimationFrame(() => {
      window.scrollTo(0, top);
      const buttons = sheet.current?.querySelectorAll("button") ?? [];
      Array.from(buttons)
        .find((button) => button.textContent?.trim() === "Open next steps")
        ?.focus({ preventScroll: true });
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
    const restored = saved.map(({ key, adText, details, walk, pin }): Room => {
      if (walk) walks.current.set(walkKey(details.area, adText, pin), { state: "done", walk });
      return {
        ...EMPTY,
        key,
        text: adText,
        adText,
        details,
        pin,
        id: ++lastId.current,
        walk: walk ? { state: "done", walk } : { state: "none" },
      };
    });
    // React runs this twice in development, and the first run clears the address.
    sharedText.current ??= readShare(new URLSearchParams(location.search));
    const shared = sharedText.current;
    const hash = location.hash === "#next" ? "" : location.hash;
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
    const saved = rooms.map(({ key, adText, details, walk, pin }) => ({
      key,
      adText,
      details,
      pin,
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
        setDraft({ key, text, screenshot, adText: body.adText, details: body.details, look: null, pin: draft.pin });
        setStep("details");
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

  function checkRoom(details: Details) {
    const key = draft.key ?? newKey();
    const room: Room = { ...draft, key, details, look: null, id: ++lastId.current, walk: { state: "none" } };
    const index = rooms.findIndex((old) => old.key === active);
    const next = index < 0 ? [...rooms, room].slice(0, MAX_ROOMS) : rooms.map((old, at) => (at === index ? room : old));
    if (index >= 0) dropScreenshot(rooms[index].screenshot, next);
    if (index >= 0 && rooms[index].key !== key) forget(rooms[index].key);
    setRooms(next);
    setActive(key);
    setStep(next.length > 1 ? "compare" : "report");
    findWalk(room);
  }

  function setPin(key: string, pin: Point | null) {
    const room = rooms.find((saved) => saved.key === key);
    if (!room) return;
    const next = { ...room, pin, id: ++lastId.current, walk: { state: "none" } as WalkStatus };
    setRooms(rooms.map((saved) => (saved.key === key ? next : saved)));
    findWalk(next);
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

  function openNext() {
    reportScroll.current = window.scrollY;
    history.pushState({ next: true }, "", "#next");
    setView("next");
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
  const next = view === "next";
  const stepIndex = STEPS.indexOf(step as (typeof STEPS)[number]);
  const { text, screenshot, adText, details } = draft;
  const preview = text.trim().length > 20 ? parseAd(text) : WELCOME;
  const look = room?.details ?? (step === "ad" ? preview : (draft.look ?? details ?? WELCOME));
  const canCancel = !room && rooms.some((saved) => saved.key !== active);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <div className="relative z-10 mx-auto -mt-8 w-full max-w-[680px] px-3 pb-14 sm:px-6 lg:mx-0 lg:mt-0 lg:w-[52vw] lg:max-w-[640px] lg:py-8 xl:ml-[4vw]">
        <main ref={sheet}>
          <div className="sheet">
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-5 sm:px-8 sm:pt-7">
              <p className="sign text-xl whitespace-nowrap">Room Rental Checker</p>
              <p className="sr-only">
                Step {stepIndex + 1} of {STEPS.length}
              </p>
              <ol aria-hidden="true" className="flex items-center gap-1.5 text-sm">
                {STEPS.map((name, index) => (
                  <li
                    key={name}
                    className={`flex items-center gap-1.5 ${index === stepIndex ? "font-bold text-ink" : "text-muted"}`}
                  >
                    {index > 0 && <span className="text-line">›</span>}
                    {STEP_NAMES[name]}
                  </li>
                ))}
              </ol>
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
                onLook={(look) => setDraft({ ...draft, look })}
                onBack={(changed) => {
                  setDraft({ ...draft, details: changed, look: null });
                  setStep("ad");
                }}
                onCheck={checkRoom}
              />
            )}
            {room && next && (
              <NextSteps
                roomKey={room.key}
                roomName={roomName(place)}
                comparing={comparing}
                rent={room.details.rent}
                onBack={() => history.back()}
              />
            )}
            {room && checks && !next && (
              <ReportStep
                key={room.key}
                details={room.details}
                walk={room.walk}
                {...checks}
                onRetryWalk={() => findWalk(room)}
                onPin={(pin) => setPin(room.key, pin)}
              />
            )}
          </div>
          {room && checks && !next && (
            <ReportFooter
              key={room.key}
              details={room.details}
              adText={room.adText}
              roomKey={room.key}
              roomName={roomName(place)}
              price={checks.price}
              mentions={checks.mentions}
              comparing={comparing}
              onBack={() => openDetails()}
              onCompare={() => (comparing ? setStep("compare") : openAd(null))}
              onReset={reset}
              onNext={openNext}
            />
          )}
        </main>
      </div>
      <div
        className={`order-first ${room || step === "details" ? "h-[180px] sm:h-[300px]" : "h-[270px] sm:h-[380px]"} lg:fixed lg:inset-0 lg:h-auto *:size-full`}
      >
        <Scene
          type={look.roomType}
          utilities={look.utilities}
          warnings={checks?.warnings.length ?? 0}
          step={stepIndex}
          mentions={checks?.mentions}
        />
      </div>
    </div>
  );
}
