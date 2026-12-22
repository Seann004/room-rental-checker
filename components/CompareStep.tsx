import { useRef } from "react";
import { bandSource } from "@/data/bands";
import { getCheaper, getMoveIn, getYearCost, walkHours, type Range, type YearCost } from "@/lib/compare";
import { getRoomChecks, type Room } from "./Checker";
import { gsap, useReveal } from "./motion";
import { rm } from "./ReportStep";
import { Scene } from "./Scene";
import { Title } from "./Title";

const NAMES = ["Room A", "Room B"] as const;
const VERDICTS = {
  a: "Room A costs less",
  b: "Room B costs less",
  close: "Too close to call",
  unknown: "Ask landlord",
};

const span = ({ low, high }: Range) => (low === high ? rm(low) : `${rm(low)} to ${rm(high)}`);

// Both rooms on one scale. An overlap means too close to call.
function CostBars({ costs }: { costs: YearCost[] }) {
  const bars = useRef<HTMLDivElement>(null);
  useReveal(bars, () => {
    gsap.from(".bar", { scaleX: 0, duration: 0.5, stagger: 0.1, ease: "power2.out" });
  });
  const start = Math.min(...costs.map((cost) => cost.low));
  const size = Math.max(...costs.map((cost) => cost.high)) - start || 1;
  return (
    <div ref={bars} aria-hidden="true" className="my-5 space-y-3">
      {costs.map((cost, index) => (
        <div key={index} className="flex items-center gap-3">
          <span className="sign w-4 text-lg leading-5">{"AB"[index]}</span>
          <div className="relative h-5 flex-1 rounded-sm bg-[#e6dccd] shadow-[inset_0_2px_3px_rgb(75_58_42/0.25)]">
            <div
              className={`bar absolute -top-1 h-5 min-w-2 origin-left ${index ? "bg-accent shadow-[0_5px_0_#16303a]" : "bg-oak shadow-[0_5px_0_#a5835c]"}`}
              style={{
                left: `${2 + ((cost.low - start) / size) * 94}%`,
                width: `${((cost.high - cost.low) / size) * 94}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function Row({
  title,
  note,
  live,
  children,
}: {
  title: string;
  note?: React.ReactNode;
  live?: boolean;
  children: [React.ReactNode, React.ReactNode];
}) {
  return (
    <tbody className="border-t border-edge">
      <tr>
        <th scope="rowgroup" colSpan={2} className="px-4 pt-6 text-left font-normal sm:px-8">
          <h2 className="text-2xl leading-7">{title}</h2>
          {note}
        </th>
      </tr>
      <tr aria-live={live ? "polite" : undefined}>
        {children.map((child, index) => (
          <td key={index} className="px-4 pt-2 pb-6 align-top sm:px-8">
            {child}
          </td>
        ))}
      </tr>
    </tbody>
  );
}

const Big = ({ children }: { children: React.ReactNode }) => (
  <p className="sign text-[26px] leading-7 text-balance tabular-nums sm:text-[34px] sm:leading-9">{children}</p>
);

function Cost({ room, cost }: { room: Room; cost: YearCost | null }) {
  if (!cost) return <Big>Ask landlord</Big>;
  const { utilities } = room.details;
  return (
    <>
      <Big>{span(cost)}</Big>
      <ul className="mt-2">
        <li>Rent {rm(cost.rent)}</li>
        <li>
          {utilities === "yes" ? "Utilities included" : `Utilities ${span(cost.utilities)}`}
          {utilities === "unknown" && ", ask landlord"}
        </li>
        <li>Stamp duty {rm(cost.stampDuty)} (estimate)</li>
      </ul>
    </>
  );
}

function MoveIn({ room }: { room: Room }) {
  const moveIn = getMoveIn(room.details);
  if (!moveIn) return <Big>Ask landlord</Big>;
  return (
    <>
      <Big>
        {moveIn.partial && "At least "}
        {rm(moveIn.total)}
      </Big>
      <p className="mt-2">Refundable deposits: {moveIn.deposits === null ? "ask landlord" : rm(moveIn.deposits)}</p>
    </>
  );
}

function WalkTime({ room, onRetry }: { room: Room; onRetry: () => void }) {
  const { walk } = room;
  if (walk.state === "none") return <Big>Ask landlord</Big>;
  if (walk.state === "loading") return <p>Finding the walk...</p>;
  if (walk.state === "error") {
    return (
      <>
        <p>{walk.message}</p>
        {walk.retry && (
          <button type="button" className="secondary press mt-3" onClick={onRetry}>
            Try again
          </button>
        )}
      </>
    );
  }
  return (
    <>
      <Big>About {walk.walk.minutes} min</Big>
      <p className="mt-2 font-semibold">
        {walk.walk.station}, {walk.walk.line}
      </p>
      <p>About {walkHours(walk.walk.minutes)} hours a year</p>
    </>
  );
}

type Props = {
  rooms: [Room, Room];
  onReport: (slot: 0 | 1) => void;
  onReplace: (slot: 0 | 1) => void;
  onRetryWalk: (room: Room) => void;
  onBack: () => void;
  onReset: () => void;
};

export function CompareStep({ rooms, onReport, onReplace, onRetryWalk, onBack, onReset }: Props) {
  const warnings = rooms.map((room) => getRoomChecks(room).warnings.length);
  const costs = rooms.map((room) => getYearCost(room.details));
  const known = costs.filter((cost) => cost !== null);
  const hasWalk = rooms.some((room) => room.walk.state === "done");

  return (
    <div className="pb-14">
      <div className="grid gap-1.5 bg-paper sm:grid-cols-2">
        {rooms.map((room, slot) => (
          <div key={slot} className={`${slot ? "h-[232px]" : "h-[200px]"} sm:h-[380px] *:size-full`}>
            <Scene
              type={room.details.roomType}
              utilities={room.details.utilities}
              warnings={warnings[slot]}
              step={slot + 1}
              name={NAMES[slot]}
            />
          </div>
        ))}
      </div>
      <div className="relative z-10 mx-auto -mt-8 max-w-[1040px] px-3 sm:px-6">
        <div className="sheet">
          <div className="p-4 pt-6 sm:p-8">
            <p className="sign mb-4 text-xl">Room Rental Checker</p>
            <Title>Room A or room B?</Title>
          </div>
          <table className="w-full table-fixed">
            <thead className="border-t border-edge">
              <tr>
                {rooms.map(({ details }, slot) => (
                  <th key={slot} scope="col" className="px-4 py-5 text-left align-top font-normal break-words sm:px-8">
                    <span className="sign block text-2xl leading-7">{NAMES[slot]}</span>
                    {rm(details.rent ?? 0)} a month{details.area && ` in ${details.area}`}
                  </th>
                ))}
              </tr>
            </thead>
            <Row
              title="12 month cost"
              note={
                <>
                  <p className="sign mt-1 text-[34px] leading-9">{VERDICTS[getCheaper(costs[0], costs[1])]}</p>
                  {known.length === 2 && <CostBars costs={known} />}
                </>
              }
            >
              {[
                <Cost key="a" room={rooms[0]} cost={costs[0]} />,
                <Cost key="b" room={rooms[1]} cost={costs[1]} />,
              ]}
            </Row>
            <Row title="Cash needed to move in" note={<p>Separate from the 12 month cost</p>}>
              {[<MoveIn key="a" room={rooms[0]} />, <MoveIn key="b" room={rooms[1]} />]}
            </Row>
            <Row
              title="Walk to the train"
              live
              note={hasWalk && <p>Yearly hours: 44 weeks x 5 days x 2 trips</p>}
            >
              {[
                <WalkTime key="a" room={rooms[0]} onRetry={() => onRetryWalk(rooms[0])} />,
                <WalkTime key="b" room={rooms[1]} onRetry={() => onRetryWalk(rooms[1])} />,
              ]}
            </Row>
            <Row title="Warning signs">
              {[
                <Big key="a">{warnings[0] || "None found"}</Big>,
                <Big key="b">{warnings[1] || "None found"}</Big>,
              ]}
            </Row>
          </table>
          <div className="grid grid-cols-2 border-t border-edge">
            {([0, 1] as const).map((slot) => (
              <div key={slot} className="flex flex-col items-start gap-3 px-4 py-6 sm:flex-row sm:px-8">
                <button type="button" className="secondary press" onClick={() => onReport(slot)}>
                  Room {"AB"[slot]} report
                </button>
                <button type="button" className="secondary press" onClick={() => onReplace(slot)}>
                  Replace {"AB"[slot]}
                </button>
              </div>
            ))}
          </div>
          <div className="space-y-1 border-t border-edge p-4 text-sm text-muted sm:px-8">
            <p>Only the ads were checked. The pictures are example rooms. View both before you pay.</p>
            <p>
              Utilities: RM 100 to 250 a month,{" "}
              <a className="link" href={bandSource.url} target="_blank" rel="noreferrer">
                SPEEDHOME
              </a>
              , {bandSource.date}
            </p>
            {hasWalk && <p>© openrouteservice.org by HeiGIT | Map data © OpenStreetMap contributors</p>}
          </div>
          <div className="flex flex-col gap-3 border-t border-edge p-4 sm:flex-row sm:px-8 sm:py-6">
            <button type="button" className="secondary press" onClick={onBack}>
              Back
            </button>
            <button type="button" className="secondary press" onClick={onReset}>
              Start again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
