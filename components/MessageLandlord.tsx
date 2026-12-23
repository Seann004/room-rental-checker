import { useId, useState } from "react";
import { buildMessage, detectLanguage, findPhone, showPhone, waLink, type Lang } from "@/lib/whatsapp";

const LANGS: [Lang, string][] = [
  ["en", "EN"],
  ["ms", "BM"],
  ["zh", "中文"],
];

function Bubble() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-6 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path strokeLinejoin="round" d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.2A8.5 8.5 0 1 0 12 3.5Z" />
      <path strokeLinecap="round" d="M8.5 10.5h7M8.5 13.5h4.5" />
    </svg>
  );
}

export function MessageLandlord({ adText, questions }: { adText: string; questions: string[] }) {
  const [chosen, setChosen] = useState<Lang | null>(null);
  const lang = chosen ?? detectLanguage(adText);
  const phone = findPhone(adText);
  const name = useId();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <a
        className="primary press inline-flex items-center justify-center gap-3"
        href={waLink(phone, buildMessage(questions, lang))}
        target="_blank"
        rel="noreferrer"
      >
        <Bubble />
        <span className="tabular-nums">{phone ? `Message ${showPhone(phone)}` : "Message landlord"}</span>
      </a>
      <fieldset className="flex gap-1.5">
        <legend className="sr-only">Message language</legend>
        {LANGS.map(([value, label]) => (
          <label
            key={value}
            className="press flex min-h-11 min-w-11 items-center justify-center rounded-md border border-line bg-paper px-3 font-semibold text-accent has-checked:bg-sand has-checked:text-ink"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={lang === value}
              onChange={() => setChosen(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
    </div>
  );
}
