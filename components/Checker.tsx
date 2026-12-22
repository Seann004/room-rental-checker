"use client";

import { useEffect, useRef, useState } from "react";
import type { Details, Walk } from "@/lib/types";
import { AdStep, type Screenshot } from "./AdStep";
import { DetailsStep } from "./DetailsStep";
import { ReportStep } from "./ReportStep";

export type WalkStatus =
  | { state: "none" }
  | { state: "loading" }
  | { state: "done"; walk: Walk }
  | { state: "error"; message: string; retry: boolean };

const STEPS = ["ad", "details", "report"] as const;
const NETWORK_ERROR = "Could not finish the check. Try again.";

export function Checker({ aiReading }: { aiReading: boolean }) {
  const [step, setStep] = useState<(typeof STEPS)[number]>("ad");
  const [text, setText] = useState("");
  const [screenshot, setScreenshot] = useState<Screenshot | null>(null);
  const [adText, setAdText] = useState("");
  const [details, setDetails] = useState<Details | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [walk, setWalk] = useState<WalkStatus>({ state: "none" });
  const walkRequest = useRef(0);
  const lastStep = useRef(step);

  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    window.scrollTo(0, 0);
    document.getElementById("step-title")?.focus();
  }, [step]);

  function changeAd(nextText: string, nextScreenshot: Screenshot | null) {
    if (screenshot && screenshot !== nextScreenshot) URL.revokeObjectURL(screenshot.url);
    setText(nextText);
    setScreenshot(nextScreenshot);
    setDetails(null);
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

  const stepNumber = STEPS.indexOf(step) + 1;

  return (
    <div className="mx-auto max-w-[1040px] px-4 pb-12">
      <header className="flex items-center justify-between py-4">
        <p className="sign text-xl">Room Rental Checker</p>
        <p className="font-semibold tabular-nums">
          <span className="sr-only">Step </span>
          {stepNumber}
          <span aria-hidden="true"> / </span>
          <span className="sr-only"> of </span>3
        </p>
      </header>
      <main>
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
            onBack={(edited) => {
              setDetails(edited);
              setStep("ad");
            }}
            onCheck={checkRoom}
          />
        )}
        {step === "report" && details && (
          <ReportStep
            details={details}
            adText={adText}
            walk={walk}
            onRetryWalk={() => findWalk(details.area)}
            onBack={() => setStep("details")}
            onReset={reset}
          />
        )}
      </main>
    </div>
  );
}
