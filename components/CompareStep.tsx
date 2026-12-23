import { bandSource } from "@/data/bands";
import { getCheapest, getMoveIn, getYearCost, walkHours, type Range, type YearCost } from "@/lib/compare";
import { MAX_ROOMS } from "@/lib/shortlist";
import { getRoomChecks, roomName, type Room } from "./Checker";
import { rm } from "./ReportStep";
import { Scene } from "./Scene";
import { Title } from "./Title";

const LETTERS = "ABCDE";
const COLUMNS = ["", "", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4", "lg:grid-cols-5"];
const BARS = ["bg-oak shadow-[0_5px_0_#a5835c]", "bg-accent shadow-[0_5px_0_#16303a]"];

const span = ({ low, high }: Range) => (low === high ? rm(low) : `${rm(low)} to ${rm(high)}`);

function getVerdict(costs: (YearCost | null)[]) {
  const cheapest = getCheapest(costs);
  if (!cheapest) return "Ask landlord";
  if (cheapest.length === costs.length) return "Too close to call";
  if (cheapest.length > 1) return `Rooms ${cheapest.map((index) => LETTERS[index]).join(" and ")} cost least`;
  return `${roomName(cheapest[0])} costs ${costs.length > 2 ? "least" : "less"}`;
}

// The cheapest rooms get the dark bar.
function CostBars({ costs }: { costs: YearCost[] }) {
  const most = Math.max(...costs.map((cost) => cost.high)) || 1;
  const cheapest = getCheapest(costs) ?? [];
  const lead = cheapest.length < costs.length ? cheapest : [];
  return (
    <div aria-hidden="true" className="my-5 space-y-3">
      {costs.map((cost, index) => (
        <div key={index} className="flex items-center gap-3">
          <span className="sign w-4 text-lg leading-5">{LETTERS[index]}</span>
          <div className="relative h-5 flex-1 rounded-sm bg-[#e6dccd] shadow-[inset_0_2px_3px_rgb(75_58_42/0.25)]">
            <div
              className={`absolute -top-1 left-0 flex h-5 ${BARS[lead.includes(index) ? 1 : 0]}`}
              style={{ width: `${(cost.high / most) * 100}%` }}
            >
              <span className="ml-auto h-full bg-paper/55" style={{ width: `${(1 - cost.low / cost.high) * 100}%` }} />
            </div>
          </div>
        </div>
      ))}
      {costs.some((cost) => cost.low !== cost.high) && (
        <p className="text-sm text-muted">The light end is the utilities range.</p>
      )}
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
  children: React.ReactNode[];
}) {
  const tagged = children.length > 2;
  return (
    <tbody className="border-t border-edge">
      <tr>
        <th scope="rowgroup" colSpan={children.length} className="pt-6 text-left font-normal">
          {/* Stays in view while the columns scroll sideways on phones. */}
          <div className="sticky left-0 max-w-[calc(100vw-1.5rem)] px-4 sm:max-w-[calc(100vw-3rem)] sm:px-8">
            <h2 className="text-2xl leading-7">{title}</h2>
            {note}
          </div>
        </th>
      </tr>
      <tr aria-live={live ? "polite" : undefined}>
        {children.map((child, index) => (
          <td key={index} className="px-4 pt-2 pb-6 align-top sm:px-8">
            {tagged && (
              <span aria-hidden="true" className="sign mb-1 block text-lg leading-5 text-muted">
                {LETTERS[index]}
              </span>
            )}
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
  const claimed = room.details.claimedWalkMin;
  return (
    <>
      <Walked room={room} onRetry={onRetry} />
      {claimed !== null && <p className="mt-2">Ad says {claimed} min</p>}
    </>
  );
}

function Walked({ room, onRetry }: { room: Room; onRetry: () => void }) {
  const { walk } = room;
  if (walk.state === "none") return <Big>Ask landlord</Big>;
  if (walk.state === "loading") return <p className="animate-pulse motion-reduce:animate-none">Finding the walk...</p>;
  if (walk.state === "error") {
    return (
      <>
        {walk.pathless || walk.far ? (
          <Big>{walk.pathless ? "Path unclear" : "None nearby"}</Big>
        ) : (
          <p>{walk.message}</p>
        )}
        {walk.retry && (
          <button type="button" className="secondary press mt-3" onClick={onRetry}>
            Try again
          </button>
        )}
      </>
    );
  }
  if (walk.walk.unchecked)
    return (
      <>
        <Big>Not checked</Big>
        <p className="mt-2 font-semibold">Ad names {walk.walk.station}</p>
      </>
    );
  return (
    <>
      <Big>About {walk.walk.minutes} min</Big>
      <p className="mt-2 font-semibold">
        {walk.walk.station}, {walk.walk.line}
      </p>
      <p>About {walkHours(walk.walk.minutes)} hours a year</p>
      {walk.walk.precise === false && <p className="text-sm text-muted">Rough: from the middle of the area</p>}
    </>
  );
}

type Props = {
  rooms: Room[];
  onReport: (key: string) => void;
  onReplace: (key: string) => void;
  onRetryWalk: (room: Room) => void;
  onEdit: (key: string) => void;
  onRemove: (key: string) => void;
  onAdd: () => void;
  onReset: () => void;
};

export function CompareStep({ rooms, onReport, onReplace, onRetryWalk, onEdit, onRemove, onAdd, onReset }: Props) {
  const checks = rooms.map(getRoomChecks);
  const warnings = checks.map((check) => check.warnings.length);
  const ruled = checks.some((check) => check.rules.length);
  const costs = rooms.map((room) => getYearCost(room.details));
  const known = costs.filter((cost) => cost !== null);
  const hasWalk = rooms.some((room) => room.walk.state === "done");
  const many = rooms.length > 2;

  return (
    <div className="pb-14">
      {/* Below sm, three or more scenes would cost a full screen of scrolling. */}
      <div
        className={
          many
            ? `hidden snap-x snap-mandatory gap-1.5 overflow-x-auto bg-paper sm:flex lg:grid ${COLUMNS[rooms.length]}`
            : "grid grid-cols-2 gap-1.5 bg-paper"
        }
      >
        {rooms.map((room, index) => (
          <div
            key={room.key}
            className={`${many ? "w-[46vw] shrink-0 snap-start lg:w-auto" : "h-[120px]"} sm:h-[380px] *:size-full`}
          >
            <Scene
              type={room.details.roomType}
              utilities={room.details.utilities}
              warnings={warnings[index]}
              step={(index % 2) + 1}
              name={roomName(index)}
            />
          </div>
        ))}
      </div>
      <div className={`relative z-10 mx-auto max-w-[1040px] px-3 sm:-mt-8 sm:px-6 ${many ? "mt-3" : "-mt-8"}`}>
        <div className="sheet">
          <div className="p-4 pt-6 sm:p-8">
            <p className="sign mb-4 text-xl">Room Rental Checker</p>
            <Title>{many ? "Which room?" : "Room A or room B?"}</Title>
            {many && <p className="mt-2 text-muted sm:hidden">Swipe to see all {rooms.length} rooms →</p>}
          </div>
          <div className={many ? "snap-x snap-mandatory overflow-x-auto overscroll-x-contain" : undefined}>
            <table className="w-full table-fixed" style={many ? { minWidth: `${rooms.length * 10.5}rem` } : undefined}>
              <thead className="border-t border-edge">
                <tr>
                  {rooms.map((room, index) => (
                    <th
                      key={room.key}
                      scope="col"
                      className="snap-start py-5 pr-1 pl-4 text-left align-top font-normal break-words sm:pl-8"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="sign block text-2xl leading-7">{roomName(index)}</span>
                        <button
                          type="button"
                          className="-mt-2.5 grid size-11 shrink-0 place-items-center rounded-full text-2xl leading-none text-muted hover:bg-sand hover:text-red"
                          aria-label={`Remove ${roomName(index)}`}
                          onClick={() => onRemove(room.key)}
                        >
                          <span aria-hidden="true">×</span>
                        </button>
                      </div>
                      {rm(room.details.rent ?? 0)} a month{room.details.area && ` in ${room.details.area}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <Row
                title="12 month cost"
                note={
                  <>
                    <p className="sign mt-1 text-[34px] leading-9">{getVerdict(costs)}</p>
                    {known.length === rooms.length && <CostBars costs={known} />}
                  </>
                }
              >
                {rooms.map((room, index) => (
                  <Cost key={room.key} room={room} cost={costs[index]} />
                ))}
              </Row>
              <Row title="Cash needed to move in" note={<p>Separate from the 12 month cost</p>}>
                {rooms.map((room) => (
                  <MoveIn key={room.key} room={room} />
                ))}
              </Row>
              <Row
                title="Walk to the train"
                live
                note={hasWalk && <p>Yearly hours: 44 weeks x 5 days x 2 trips</p>}
              >
                {rooms.map((room) => (
                  <WalkTime key={room.key} room={room} onRetry={() => onRetryWalk(room)} />
                ))}
              </Row>
              <Row title="Warning signs">
                {rooms.map((room, index) => (
                  <Big key={room.key}>{warnings[index] || "None found"}</Big>
                ))}
              </Row>
              {ruled && (
                <Row title="House rules">
                  {rooms.map((room, index) => (
                    <p key={room.key} className="font-semibold">
                      {checks[index].rules.map((rule) => rule.label).join(", ") || "None stated"}
                    </p>
                  ))}
                </Row>
              )}
              <tbody className="border-t border-edge">
                <tr>
                  {rooms.map((room, index) => (
                    <td key={room.key} className="px-4 py-6 align-top sm:px-8">
                      <button type="button" className="secondary press" onClick={() => onReport(room.key)}>
                        Report {LETTERS[index]}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
                        <button type="button" className="link min-h-11" onClick={() => onEdit(room.key)}>
                          Edit {LETTERS[index]}
                        </button>
                        <span aria-hidden="true" className="text-muted">
                          ·
                        </span>
                        <button type="button" className="link min-h-11" onClick={() => onReplace(room.key)}>
                          Replace {LETTERS[index]}
                        </button>
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <details className="border-t border-edge p-4 text-sm text-muted sm:px-8">
            <summary className="font-semibold">About these numbers</summary>
            <p className="mt-2">Only the ads were checked. The pictures are example rooms. View every room before you pay.</p>
            <p>
              Utilities: RM 100 to 250 a month,{" "}
              <a className="link" href={bandSource.url} target="_blank" rel="noreferrer">
                SPEEDHOME
              </a>
              , {bandSource.date}
            </p>
            {hasWalk && <p>© openrouteservice.org by HeiGIT | Map data © OpenStreetMap contributors</p>}
          </details>
          <div className="flex flex-col gap-3 border-t border-edge p-4 sm:flex-row sm:px-8 sm:py-6">
            {rooms.length < MAX_ROOMS ? (
              <button type="button" className="primary press" onClick={onAdd}>
                Add room {LETTERS[rooms.length]}
              </button>
            ) : (
              <p className="text-muted sm:self-center">{MAX_ROOMS} rooms is the most. Remove one to add another.</p>
            )}
            <button type="button" className="secondary press" onClick={onReset}>
              Start again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
