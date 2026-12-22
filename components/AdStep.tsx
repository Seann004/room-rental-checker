import Image from "next/image";
import { Banner } from "./Banner";

export type Screenshot = { file: File; url: string };

const MAX_IMAGE = 4 * 1024 * 1024;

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
    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > MAX_IMAGE) {
      return onError("Use a PNG or JPG under 4 MB.");
    }
    onChange(text, { file, url: URL.createObjectURL(file) });
  }

  return (
    <form
      noValidate
      className="border border-ink bg-paper"
      onSubmit={(event) => {
        event.preventDefault();
        onRead();
        if (!text.trim() && !screenshot) document.getElementById("ad-text")?.focus();
      }}
    >
      <Banner>Is this room worth it?</Banner>
      <div className="grid gap-6 p-4 sm:p-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <label htmlFor="ad-text" className="mb-2 block font-semibold">
            Ad text
          </label>
          <textarea
            id="ad-text"
            className="field block h-64 resize-y placeholder:text-muted read-only:opacity-60"
            placeholder="Paste the ad here"
            maxLength={5000}
            value={text}
            readOnly={reading || !!screenshot}
            aria-invalid={!!error}
            aria-describedby="ad-error"
            onChange={(event) => onChange(event.target.value, screenshot)}
          />
        </div>

        <div className="lg:col-span-5">
          <p className="mb-2 font-semibold">Screenshot</p>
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
              <button type="button" className="secondary mt-3 w-full" disabled={reading} onClick={() => onChange(text, null)}>
                Remove
              </button>
            </div>
          ) : (
            <label className="flex h-32 items-center justify-center rounded-md border border-dashed border-line font-semibold text-blue hover:border-blue lg:h-64">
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

        <div className="space-y-3 lg:col-span-12">
          <p id="ad-error" role="alert" className="font-semibold text-red empty:hidden">
            {error}
          </p>
          {aiReading && (
            <p className="text-sm text-muted">Google reads your ad and may use it to improve its products.</p>
          )}
          <button type="submit" className="primary" aria-disabled={reading}>
            {reading ? "Reading the ad..." : "Read the ad"}
          </button>
        </div>
      </div>
    </form>
  );
}
