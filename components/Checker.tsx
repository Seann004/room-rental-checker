"use client";

import { useEffect, useRef, useState } from "react";
import listings from "@/data/listings.json";
import { getMentions } from "@/lib/mentions";
import { parseAd } from "@/lib/parse";
import { comparePrice } from "@/lib/price";
import type { Details, Listing, Walk } from "@/lib/types";
import { findWarnings } from "@/lib/warnings";
import { AdStep, type Screenshot } from "./AdStep";
import { CompareStep } from "./CompareStep";
import { DetailsStep } from "./DetailsStep";
import { gsap, isStill, useGSAP } from "./motion";
import { ReportFooter, ReportStep } from "./ReportStep";
import { Scene } from "./Scene";

export type WalkStatus =
  | { state: "none" }
  | { state: "loading" }
  | { state: "done"; walk: Walk }
  | { state: "error"; message: string; retry: boolean };

const STEPS = ["ad", "details", "report"] as const;
const NAMES = ["Room A", "Room B"] as const;
const WELCOME = { roomType: "single", utilities: "yes" } as const;

const NETWORK_ERROR = "Could not finish the check. Try again.";

type Slot = 0 | 1;
type Draft = {
  text: string;
  screenshot: Screenshot | null;
  adText: string;
  details: Details | null;
  // Choices made in the details form, shown in the room before they are saved.
  look: Pick<Details, "roomType" | "utilities"> | null;
};
export type Room = Draft & { id: number; details: Details; walk: WalkStatus };

const EMPTY: Draft = { text: "", screenshot: null, adText: "", details: null, look: null };

export function getRoomChecks({ adText, details }: Room) {
  const price = comparePrice(details, listings as Listing[]);
  return { price, warnings: findWarnings(adText, details, price), mentions: getMentions(adText) };
}

export function Checker({ aiReading }: { aiReading: boolean }) {
  const [step, setStep] = useState<(typeof STEPS)[number] | "compare">("ad");
  const [rooms, setRooms] = useState<(Room | null)[]>([null, null]);
  const [slot, setSlot] = useState<Slot>(0);
  const [draft, setDraft] = useState(EMPTY);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const lastId = useRef(0);
  const readRequest = useRef(0);
  const lastStep = useRef(step);
  const drawnStep = useRef(step);
  const sheet = useRef<HTMLElement>(null);
  const comparing = !!rooms[0] && !!rooms[1];

  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    window.scrollTo(0, 0);
    document.getElementById("step-title")?.focus();
  }, [step]);

  useGSAP(
    () => {
      if (drawnStep.current === step) return;
      drawnStep.current = step;
      if (isStill()) return;
      gsap.from(sheet.current, {
        y: 18,
        rotationX: 8,
        transformPerspective: 1200,
        transformOrigin: "50% 0",
        duration: 0.4,
        ease: "power2.out",
        clearProps: "all",
      });
    },
    { dependencies: [step], revertOnUpdate: true },
  );

  // Keeps a screenshot that a finished room still uses.
  function dropScreenshot(screenshot: Screenshot | null, kept: (Room | null)[]) {
    if (screenshot && !kept.some((room) => room?.screenshot === screenshot)) URL.revokeObjectURL(screenshot.url);
  }

  function changeAd(text: string, screenshot: Screenshot | null) {
    if (draft.screenshot !== screenshot) dropScreenshot(draft.screenshot, rooms);
    setDraft({ ...EMPTY, text, screenshot });
    setError("");
  }

  async function readAd() {
    if (reading) return;
    const { text, screenshot, details } = draft;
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
        setDraft({ text, screenshot, adText: body.adText, details: body.details, look: null });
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

  async function findWalk(id: number, area: string | null) {
    const save = (walk: WalkStatus) =>
      setRooms((current) => current.map((room) => (room?.id === id ? { ...room, walk } : room)));
    if (!area) return save({ state: "none" });
    save({ state: "loading" });
    try {
      const response = await fetch("/api/walk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ area }),
      });
      const body = await response.json();
      save(
        response.ok
          ? { state: "done", walk: body }
          : { state: "error", message: body.error.message, retry: response.status >= 500 },
      );
    } catch {
      save({ state: "error", message: "Walking time is unavailable.", retry: true });
    }
  }

  function checkRoom(details: Details) {
    const room: Room = { ...draft, details, look: null, id: ++lastId.current, walk: { state: "none" } };
    const next = rooms.map((old, index) => (index === slot ? room : old));
    dropScreenshot(rooms[slot]?.screenshot ?? null, next);
    setRooms(next);
    setStep(next[0] && next[1] ? "compare" : "report");
    findWalk(room.id, details.area);
  }

  function openAd(nextSlot: Slot) {
    readRequest.current++;
    setReading(false);
    setError("");
    setSlot(nextSlot);
    setDraft(EMPTY);
    setStep("ad");
  }

  function openDetails() {
    setDraft(rooms[slot]!);
    setStep("details");
  }

  function openReport(nextSlot: Slot) {
    setSlot(nextSlot);
    setStep("report");
  }

  // Leaves an unfinished room and keeps the finished ones.
  function cancel() {
    dropScreenshot(draft.screenshot, rooms);
    openAd(comparing ? slot : 0);
    setStep(comparing ? "compare" : "report");
  }

  function reset() {
    rooms.forEach((room) => dropScreenshot(room?.screenshot ?? null, []));
    setRooms([null, null]);
    openAd(0);
  }

  if (step === "compare" && rooms[0] && rooms[1]) {
    return (
      <div className="overflow-x-clip">
        <main ref={sheet}>
          <CompareStep
            rooms={[rooms[0], rooms[1]]}
            onReport={openReport}
            onReplace={openAd}
            onRetryWalk={(room) => findWalk(room.id, room.details.area)}
            onBack={openDetails}
            onReset={reset}
          />
        </main>
      </div>
    );
  }

  const room = step === "report" ? rooms[slot] : null;
  const checks = room && getRoomChecks(room);
  const stepIndex = STEPS.indexOf(step as (typeof STEPS)[number]);
  const { text, screenshot, adText, details } = draft;
  const preview = text.trim().length > 20 ? parseAd(text) : WELCOME;
  const look = room?.details ?? (step === "ad" ? preview : (draft.look ?? details ?? WELCOME));
  const canCancel = !room && (comparing || slot === 1);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <div className="relative z-10 mx-auto -mt-8 w-full max-w-[680px] px-3 pb-14 sm:px-6 lg:mx-0 lg:mt-0 lg:w-[52vw] lg:max-w-[640px] lg:py-8 xl:ml-[4vw]">
        <main ref={sheet}>
          <div className="sheet">
            <header className="flex items-center justify-between gap-4 px-4 pt-5 sm:px-8 sm:pt-7">
              <p className="sign text-xl">Room Rental Checker</p>
              <p className="sr-only">
                Step {stepIndex + 1} of {STEPS.length}
              </p>
              <div aria-hidden="true" className="flex gap-1.5">
                {STEPS.map((name, index) => (
                  <span
                    key={name}
                    className={`sign grid size-7 place-items-center rounded-full ${index === stepIndex ? "bg-ink text-white" : index < stepIndex ? "bg-edge" : "border border-line"}`}
                  >
                    {index + 1}
                  </span>
                ))}
              </div>
            </header>
            {(slot === 1 || comparing) && (
              <div className="mx-4 mt-4 flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-edge py-2 sm:mx-8">
                <p className="sign text-xl">{NAMES[slot]}</p>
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
            {room && checks && (
              <ReportStep
                details={room.details}
                walk={room.walk}
                {...checks}
                onRetryWalk={() => findWalk(room.id, room.details.area)}
              />
            )}
          </div>
          {room && checks && (
            <ReportFooter
              details={room.details}
              price={checks.price}
              mentions={checks.mentions}
              comparing={comparing}
              onBack={openDetails}
              onCompare={() => (comparing ? setStep("compare") : openAd(1))}
              onReset={reset}
            />
          )}
        </main>
      </div>
      <div className="order-first h-[270px] sm:h-[380px] lg:fixed lg:inset-0 lg:h-auto *:size-full">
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
