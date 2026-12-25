import { useEffect, useRef } from "react";
import { AgreementCheck } from "./AgreementCheck";
import { MoveInLog } from "./MoveInLog";

const PAGES = {
  photos: { title: "Move-in photos", hint: "Photos on day one protect your deposit." },
  agreement: { title: "Check an agreement", hint: "Spot unfair terms before you sign." },
};

export type Page = keyof typeof PAGES;

type Props = {
  page: Page;
  roomKey: string;
  roomName: string;
  comparing: boolean;
  rent: number | null;
  onBack: () => void;
};

export function NextSteps({ page, roomKey, roomName, comparing, rent, onBack }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { title, hint } = PAGES[page];

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div className="p-4 pb-8 sm:px-8">
      <button type="button" className="secondary press" onClick={onBack}>
        <span aria-hidden="true">&lt; </span>Back to result
      </button>
      <h1
        ref={heading}
        tabIndex={-1}
        className="mt-5 text-[42px] leading-[0.98] text-balance break-words sm:text-[60px]"
      >
        {title}
        {comparing && ` for ${roomName}`}
      </h1>
      <p className="mt-2 mb-5 text-muted">{hint}</p>
      {page === "photos" ? <MoveInLog roomKey={roomKey} roomName={roomName} /> : <AgreementCheck rent={rent} />}
    </div>
  );
}
