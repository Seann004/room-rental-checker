"use client";

import { useEffect, useRef, useState } from "react";
import listings from "@/data/listings.json";
import { parseAd } from "@/lib/parse";
import { comparePrice } from "@/lib/price";
import type { Details, Listing, Walk } from "@/lib/types";
import { findWarnings } from "@/lib/warnings";
import { AdStep, type Screenshot } from "./AdStep";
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
type Look = Pick<Details, "roomType" | "utilities">;
const WELCOME: Look = { roomType: "single", utilities: "yes" };

const NETWORK_ERROR = "Could not finish the check. Try again.";

export function Checker({ aiReading }: { aiReading: boolean }) {
  const [step, setStep] = useState<(typeof STEPS)[number]>("ad");
  const [text, setText] = useState("");
  const [screenshot, setScreenshot] = useState<Screenshot | null>(null);
  const [adText, setAdText] = useState("");
  const [details, setDetails] = useState<Details | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [edited, setEdited] = useState<Look | null>(null);
  const [walk, setWalk] = useState<WalkStatus>({ state: "none" });
  const walkRequest = useRef(0);
  const lastStep = useRef(step);
  const drawnStep = useRef(step);
  const sheet = useRef<HTMLElement>(null);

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

  function changeAd(nextText: string, nextScreenshot: Screenshot | null) {
    if (screenshot && screenshot !== nextScreenshot) URL.revokeObjectURL(screenshot.url);
    setText(nextText);
    setScreenshot(nextScreenshot);
    setDetails(null);
    setEdited(null);
    setError("");
  }

  async function readAd() {
    if (reading) return;
    if (details) return setStep("details");
    if (!text.trim() && !screenshot) return setError("Paste the ad or upload a screenshot first.");

    setReading(true);
    setError("");
    try {
      const form = new FormData();
      if (screenshot) form.set("image", screenshot.file);
      else form.set("text", text);
      const response = await fetch("/api/extract", { method: "POST", body: form });
      const body = await response.json();
      if (response.ok) {
        setDetails(body.details);
        setAdText(body.adText);
        setStep("details");
      } else {
        setError(body.error.message);
      }
    } catch {
      setError(NETWORK_ERROR);
    }
    setReading(false);
  }

  async function findWalk(area: string | null) {
    const id = ++walkRequest.current;
    if (!area) return setWalk({ state: "none" });
    setWalk({ state: "loading" });
    let next: WalkStatus;
    try {
      const response = await fetch("/api/walk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ area }),
      });
      const body = await response.json();
      next = response.ok
        ? { state: "done", walk: body }
        : { state: "error", message: body.error.message, retry: response.status >= 500 };
    } catch {
      next = { state: "error", message: "Walking time is unavailable.", retry: true };
    }
    if (id === walkRequest.current) setWalk(next);
  }

  function checkRoom(next: Details) {
    setDetails(next);
    setStep("report");
    findWalk(next.area);
  }

  function reset() {
    walkRequest.current++;
    changeAd("", null);
    setAdText("");
    setWalk({ state: "none" });
    setStep("ad");
  }

  const stepIndex = STEPS.indexOf(step);
  const preview = text.trim().length > 20 ? parseAd(text) : WELCOME;
  const look = { ad: preview, details: edited ?? details ?? WELCOME, report: details ?? WELCOME }[step];
  const price = details && comparePrice(details, listings as Listing[]);
  const warnings = step === "report" && details && price ? findWarnings(adText, details, price) : [];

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
                onLook={setEdited}
                onBack={(changed) => {
                  setDetails(changed);
                  setStep("ad");
                }}
                onCheck={checkRoom}
              />
            )}
            {step === "report" && details && price && (
              <ReportStep
                details={details}
                price={price}
                warnings={warnings}
                walk={walk}
                onRetryWalk={() => findWalk(details.area)}
              />
            )}
          </div>
          {step === "report" && details && (
            <ReportFooter details={details} price={price} onBack={() => setStep("details")} onReset={reset} />
          )}
        </main>
      </div>
      <div className="order-first h-[270px] sm:h-[380px] lg:fixed lg:inset-0 lg:h-auto *:size-full">
        <Scene type={look.roomType} utilities={look.utilities} warnings={warnings.length} step={stepIndex} />
      </div>
    </div>
  );
}
