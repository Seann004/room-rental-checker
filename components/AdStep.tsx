import Image from "next/image";
import { Box, Face } from "./Solid";
import { Title } from "./Title";

export type Screenshot = { file: File; url: string };

const MAX_IMAGE = 4 * 1024 * 1024;
const SAMPLE = `URGENT! Master room @ Bangsar, RM 950/month
Fully furnished, aircond, private bathroom
Deposit 2+1, utilities not included, 1 year contract
5 mins walk to LRT
Owner overseas, pay booking fee first then can view
WhatsApp me for viewing`;

function Phone() {
  return (
    <svg aria-hidden="true" viewBox="-94 -14 156 106" className="h-20 min-w-0">
      <g opacity={0.2}>
        <Face axis="z" at={[0.3, 0.1, 0]} size={[1.5, 2.6]} fill="#4b3a2a" />
      </g>
      <Box at={[0, 0, 0]} size={[1.5, 2.6, 0.24]} tone={["#6b5d50", "#574a3f", "#463b32"]} />
      <Face axis="z" at={[0.1, 0.12, 0.25]} size={[1.3, 2.3]} fill="#faf6ee" />
      <Face axis="z" at={[0.2, 0.25, 0.26]} size={[1.1, 0.9]} fill="#d3b48e" />
      <Box at={[0.2, 1.3, 0.26]} size={[0.75, 0.22, 0.12]} tone={["#c39a80", "#b18870", "#9d765f"]} />
      <Face axis="z" at={[0.2, 1.7, 0.26]} size={[1.1, 0.12]} fill="#c6b9a7" />
      <Face axis="z" at={[0.2, 1.95, 0.26]} size={[0.8, 0.12]} fill="#c6b9a7" />
    </svg>
  );
}

type Props = {
  text: string;
  screenshot: Screenshot | null;
  reading: boolean;
  error: string;
  aiReading: boolean;
  onChange: (text: string, screenshot: Screenshot | null) => void;
  onError: (message: string) => void;
  onRead: () => void;
};

export function AdStep({ text, screenshot, reading, error, aiReading, onChange, onError, onRead }: Props) {
  function pickFile(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type) || !file.size || file.size > MAX_IMAGE) {
      return onError("Use a PNG or JPG under 4 MB.");
    }
    onChange(text, { file, url: URL.createObjectURL(file) });
  }

  return (
    <form
      noValidate
      className="grid grid-cols-1 gap-6 p-4 pt-6 sm:p-8"
      onSubmit={(event) => {
        event.preventDefault();
        onRead();
        if (!text.trim() && !screenshot) document.getElementById("ad-text")?.focus();
      }}
    >
      <Title>Check a room ad before you pay</Title>
      <div>
        <div className="mb-2 flex items-baseline justify-between gap-4">
          <label htmlFor="ad-text" className="font-semibold">
            Ad text
          </label>
          {!text && !screenshot && (
            <button type="button" className="link -my-2 py-3 text-sm" onClick={() => onChange(SAMPLE, null)}>
              Try a sample ad
            </button>
          )}
        </div>
        <textarea
          id="ad-text"
          className="field block h-40 resize-y sm:h-44 placeholder:text-muted read-only:opacity-60"
          placeholder="Paste the ad here"
          value={text}
          readOnly={reading || !!screenshot}
          aria-invalid={!!error}
          aria-describedby="ad-error"
          onChange={(event) => onChange(event.target.value, screenshot)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
        />
      </div>

      <div>
        <p className="mb-2 font-semibold">Or a screenshot</p>
        {screenshot ? (
          <div className="border border-line p-3">
            <Image
              unoptimized
              src={screenshot.url}
              alt="Your screenshot of the ad"
              width={400}
              height={400}
              className="mx-auto h-48 w-full object-contain"
            />
            <button
              type="button"
              className="secondary press mt-3 w-full"
              disabled={reading}
              onClick={() => onChange(text, null)}
            >
              Remove
            </button>
          </div>
        ) : (
          <label className="press flex h-28 items-center justify-center gap-5 rounded-md border border-line bg-paper font-semibold text-accent">
            <Phone />
            Upload a screenshot
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              disabled={reading}
              aria-describedby="ad-error"
              onChange={(event) => {
                pickFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
        )}
      </div>

      <div className="space-y-3">
        <p id="ad-error" role="alert" className="font-semibold text-red empty:hidden">
          {error}
        </p>
        {aiReading && (
          <p className="text-sm text-muted">Google reads your ad and may use it to improve its products.</p>
        )}
        <button type="submit" className="primary press" aria-disabled={reading}>
          {reading ? "Reading the ad..." : "Check this ad"}
        </button>
      </div>
    </form>
  );
}
