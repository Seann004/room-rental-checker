import { bandSource } from "@/data/bands";
import { getMonthly } from "@/lib/compare";
import { getCosts } from "@/lib/costs";
import type { Mentions } from "@/lib/mentions";
import { offersZeroDeposit } from "@/lib/parse";
import { PAY_CHECKS } from "@/lib/payChecks";
import { getMissing, getQuestions } from "@/lib/questions";
import type { Rule } from "@/lib/rules";
import type { Details, Warning } from "@/lib/types";
import { getVerdict } from "@/lib/verdict";
import { PayChecks } from "./PayChecks";
import type { WalkStatus } from "./useWalks";
import { MessageLandlord } from "./MessageLandlord";
import { Title } from "./Title";

export const rm = (value: number) =>
  `RM\u00a0${value.toLocaleString("en-MY", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })}`;

export const rentLine = ({ rent, area }: Details) =>
  `${rent ? `${rm(rent)} a month` : "Rent not stated"}${area ? ` in ${area}` : ""}`;

function CostRow({
  label,
  value,
  unknown = "Ask landlord",
  className = "",
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  unknown?: string;
  className?: string;
}) {
  return (
    <div className={`flex justify-between gap-4 py-2 ${className}`}>
      <dt>{label}</dt>
      <dd className="text-right font-semibold tabular-nums">
        {value === null ? unknown : typeof value === "number" ? rm(value) : value}
      </dd>
    </div>
  );
}

function summaryWalk(walk: WalkStatus, claimed: number | null) {
  if (walk.state === "none") return "Add an area";
  if (walk.state === "loading") return "Finding...";
  if (walk.state === "error") return walk.far ? "None nearby" : walk.pathless ? "Path unclear" : "Not available";
  const { unchecked, station, precise, minutes, named } = walk.walk;
  if (unchecked) return `Near ${station}, not checked`;
  const claim = !named && claimed !== null && claimed !== minutes ? `, ad says ${claimed}` : "";
  return `${precise === false ? "Rough " : ""}${minutes} min walk${claim}`;
}

type Props = {
  details: Details;
  adText: string;
  warnings: Warning[];
  walk: WalkStatus;
  mentions: Mentions;
  rules: Rule[];
  roomKey: string;
  ticks: string[];
  onTicks: (ticks: string[]) => void;
  onEdit: () => void;
  onPhotos: () => void;
};

export function ReportStep({
  details,
  adText,
  warnings,
  walk,
  mentions,
  rules,
  roomKey,
  ticks,
  onTicks,
  onEdit,
  onPhotos,
}: Props) {
  const zeroDeposit = offersZeroDeposit(adText);
  const missing = getMissing(details, zeroDeposit).map(({ label }) => label);
  const costs = getCosts(details);
  const noParts = costs.security === null && costs.advance === null && costs.utilityDeposit === null && costs.otherDeposit === null;
  const moveIn = noParts ? "Ask landlord" : `${costs.moveInPartial ? "At least " : ""}${rm(costs.moveIn)}`;
  const monthly = getMonthly(details);
  const rows: [string, string][] = [
    ["To move in", moveIn],
    [
      "Every month",
      !monthly
        ? "Ask landlord"
        : monthly.low === monthly.high
          ? rm(monthly.low)
          : `${rm(monthly.low)} to ${monthly.high.toLocaleString("en-MY")}`,
    ],
    ["Train", summaryWalk(walk, details.claimedWalkMin)],
  ];

  return (
    <>
      <div className="p-4 pt-6 sm:p-8 sm:pb-6">
        <Title>{getVerdict(warnings, PAY_CHECKS.length - ticks.length)}</Title>
        <p className="mt-3 text-lg">
          {rentLine(details)}{" "}
          <button type="button" className="link ml-1 min-h-11" onClick={onEdit}>
            Edit
          </button>
        </p>
        {warnings.length > 0 && (
          <ul className="mt-3 divide-y divide-edge border-t-4 border-red bg-redtint px-4">
            {warnings.map((warning) => (
              <li key={warning.id} className="py-3">
                <h2 className="text-base font-bold text-red">{warning.title}</h2>
                <p>{warning.reason}</p>
                <p className="text-sm font-semibold break-words">&ldquo;{warning.phrase}&rdquo;</p>
              </li>
            ))}
          </ul>
        )}
        {!warnings.length && (
          <p className="mt-1 text-muted">No warning signs found in the text. A scam ad can still look normal.</p>
        )}
        {zeroDeposit && (
          <p className="mt-4">
            <span className="font-semibold">Zero deposit offered.</span> Ask if the rent goes up.
          </p>
        )}
        {missing.length > 0 && (
          <p className="mt-4">
            <span className="font-semibold">The ad does not say:</span> {missing.join(", ")}
          </p>
        )}
        {rules.length > 0 && (
          <ul aria-label="House rules" className="mt-4 flex flex-wrap gap-2">
            {rules.map((rule) => (
              <li key={rule.label} title={`“${rule.phrase}”`} className="rounded-full border border-line px-3 py-1 text-sm font-semibold">
                {rule.label}
              </li>
            ))}
          </ul>
        )}
      </div>
      <section className="border-t border-edge px-4 py-5 sm:px-8">
        <h2 className="text-2xl leading-7">What you will pay</h2>
        <dl className="mt-2 divide-y divide-edge">
          {rows.map(([label, value]) => (
            <div key={label} className="flex min-h-11 items-center justify-between gap-4 py-2">
              <dt className="text-muted">{label}</dt>
              <dd className="text-right font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <details className="mt-2">
          <summary className="font-semibold">How this adds up</summary>
          <dl className="mt-1 divide-y divide-edge">
            <CostRow label="Security deposit" value={costs.security} />
            <CostRow label="Advance rent" value={costs.advance} />
            <CostRow label="Utility deposit" value={costs.utilityDeposit} />
            {costs.otherDeposit !== null && <CostRow label="Card or key deposit" value={costs.otherDeposit} />}
            <CostRow
              label="Stamp duty (estimate, separate)"
              value={costs.stampDuty}
              unknown={details.rent === null ? "Ask landlord" : "Add tenancy length"}
            />
          </dl>
          <p className="text-sm text-muted">
            {details.utilities === "yes" && "Utilities are included in the rent."}
            {details.utilities === "no" && "Utilities add about RM 100 to 250 a month."}
            {details.utilities === "unknown" && "The ad does not say who pays utilities. They can add RM 100 to 250 a month."}
          </p>
        </details>
      </section>
      <PayChecks roomKey={roomKey} ticks={ticks} onTicks={onTicks} onPhotos={onPhotos} />
      <section className="border-t border-edge px-4 py-5 sm:px-8">
        <h2 className="mb-3 text-2xl leading-7">Ask the landlord</h2>
        <MessageLandlord adText={adText} questions={getQuestions(details, mentions, zeroDeposit)} />
      </section>
    </>
  );
}

type FooterProps = {
  comparing: boolean;
  hasWalk: boolean;
  onAgreement: () => void;
  onCompare: () => void;
  onReset: () => void;
};

export function ReportFooter({ comparing, hasWalk, onAgreement, onCompare, onReset }: FooterProps) {
  return (
    <div className="border-t border-edge px-4 py-4 sm:px-8">
      <div className="flex flex-wrap gap-x-5">
        <button type="button" className="link min-h-11" onClick={onCompare}>
          {comparing ? "Back to comparison" : "Compare with another room"}
        </button>
        <button type="button" id="open-agreement" className="link min-h-11" onClick={onAgreement}>
          Check an agreement
        </button>
        {!comparing && (
          <button type="button" className="link min-h-11" onClick={onReset}>
            Start over
          </button>
        )}
      </div>
      <details className="mt-1 text-sm text-muted">
        <summary className="font-semibold">About this check</summary>
        <ul className="mt-2 max-w-[65ch] list-disc space-y-1 pl-5">
          <li>Only the ad was read. No warning signs does not mean the room is safe.</li>
          <li>
            The RM 100 to 250 for utilities comes from{" "}
            <a className="link" href={bandSource.url} target="_blank" rel="noreferrer">
              one rental company
            </a>
            , {bandSource.date}. The warning for a very low rent uses the same source.
          </li>
          <li>KTM and the LRT Shah Alam Line are not covered.</li>
          {hasWalk && <li>Walk: © openrouteservice.org by HeiGIT | Map data © OpenStreetMap contributors</li>}
        </ul>
      </details>
    </div>
  );
}
