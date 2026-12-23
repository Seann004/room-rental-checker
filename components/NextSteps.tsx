import { useEffect, useRef } from "react";
import { AgreementCheck } from "./AgreementCheck";
import { MoveInLog } from "./MoveInLog";
import { Viewing } from "./Viewing";

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-edge p-4 py-6 sm:px-8">
      <h2 className="text-2xl leading-7">{title}</h2>
      <p className="mb-4 text-muted">{hint}</p>
      {children}
    </section>
  );
}

export function NextSteps({
  roomKey,
  roomName,
  comparing,
  rent,
  onBack,
}: {
  roomKey: string;
  roomName: string;
  comparing: boolean;
  rent: number | null;
  onBack: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    title.current?.focus();
  }, []);

  return (
    <>
      <div className="px-4 pt-4 pb-6 sm:px-8">
        <button type="button" className="secondary press" onClick={onBack}>
          <span aria-hidden="true">&lt; </span>Back to report
        </button>
        <h1
          ref={title}
          tabIndex={-1}
          className="mt-5 text-[42px] leading-[0.98] text-balance break-words sm:text-[60px]"
        >
          {comparing ? `Next steps for ${roomName}` : "Next steps"}
        </h1>
      </div>
      <Section title="At the viewing" hint="A checklist and photos, in the room.">
        <Viewing roomKey={roomKey} roomName={roomName} />
      </Section>
      <Section title="The agreement" hint="Spot unfair terms before you sign.">
        <AgreementCheck rent={rent} />
      </Section>
      <Section title="Moving in" hint="Photos on day one protect your deposit.">
        <MoveInLog roomKey={roomKey} roomName={roomName} />
      </Section>
    </>
  );
}
