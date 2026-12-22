"use client";

import { createContext, useContext, useRef } from "react";
import type { Item as Mentioned, Mentions } from "@/lib/mentions";
import type { RoomType, Utilities } from "@/lib/types";
import { gsap, isStill, useGSAP } from "./motion";
import { Block, Ghost, Plane, Shadow, type Tone } from "./Plane";

const OAK: Tone = ["#d3b48e", "#bf9d75", "#a98861"];
const LINEN: Tone = ["#faf6ee", "#ece4d7", "#ddd2c2"];
const OAT: Tone = ["#e6dac7", "#d8c9b3", "#c7b69e"];
const CLAY: Tone = ["#c39a80", "#b18870", "#9d765f"];
const STONE: Tone = ["#efe9df", "#dcd3c6", "#c8bdad"];

const MAX_TURN = 24;

// Moves the camera so each layout fills the frame.
const VIEW: Record<RoomType, { x: number; y: number; scale: number }> = {
  single: { x: 1.3, y: 1.15, scale: 1 },
  medium: { x: 1.5, y: 1.15, scale: 0.95 },
  master: { x: 1.95, y: 1, scale: 0.8 },
  studio: { x: 1.65, y: 1.1, scale: 0.86 },
  unknown: { x: 1.4, y: 1.2, scale: 1 },
};

// Set only inside the "In the ad" copy of the room.
const Ad = createContext<Mentions | null>(null);

function Item({
  name,
  outline,
  children,
}: {
  name?: Mentioned;
  outline?: React.ReactNode;
  children: React.ReactNode;
}) {
  const ad = useContext(Ad);
  const state = ad && (name ? ad[name].state : "excluded");
  if (state === "excluded") return null;
  return <div className="item">{state === "not mentioned" ? outline : children}</div>;
}

function Bed({ x, y, w, pillows = 1 }: { x: number; y: number; w: number; pillows?: number }) {
  const each = (w - 0.16) / pillows;
  return (
    <Item
      name="bed"
      outline={
        <>
          <Ghost at={[x, y, 0]} size={[w, 0.05, 0.95]} />
          <Ghost at={[x, y + 0.05, 0]} size={[w, 1.97, 0.5]} />
        </>
      }
    >
      <Shadow at={[x - 0.02, y]} size={[w + 0.14, 2.12]} />
      <Block at={[x, y, 0]} size={[w, 0.05, 0.95]} tone={OAK} />
      <Block at={[x, y + 0.05, 0.08]} size={[w, 1.97, 0.2]} tone={OAK} />
      <Block at={[x + 0.03, y + 0.06, 0.28]} size={[w - 0.06, 1.93, 0.2]} tone={LINEN} soft={0.05} />
      {Array.from({ length: pillows }, (_, index) => (
        <Block
          key={index}
          at={[x + 0.08 + index * each + 0.03, y + 0.1, 0.48]}
          size={[each - 0.06, 0.36, 0.1]}
          tone={LINEN}
          soft={0.09}
        />
      ))}
      <Block at={[x - 0.01, y + 0.62, 0.3]} size={[w + 0.02, 1.4, 0.21]} tone={OAT} soft={0.05} />
      <Plane
        facing="up"
        at={[x - 0.01, y + 0.62, 0.514]}
        size={[w + 0.02, 0.2]}
        fill="#f3ecdf"
        style={{ borderRadius: "0.05em" }}
      />
      <Block at={[x - 0.02, y + 1.5, 0.36]} size={[w + 0.04, 0.38, 0.175]} tone={CLAY} soft={0.03} />
    </Item>
  );
}

function Nightstand({ x, children }: { x: number; children?: React.ReactNode }) {
  return (
    <Item>
      <Shadow at={[x, 0.05]} size={[0.44, 0.44]} />
      <Block at={[x, 0.04, 0.12]} size={[0.38, 0.36, 0.34]} tone={OAK} />
      <Plane facing="left" at={[x + 0.02, 0.404, 0.3]} size={[0.34, 0.008]} fill="#8d6f4c" />
      {children}
    </Item>
  );
}

function Books({ x, z }: { x: number; z: number }) {
  return (
    <>
      <Block at={[x, 0.1, z]} size={[0.24, 0.17, 0.035]} tone={CLAY} />
      <Block at={[x + 0.02, 0.11, z + 0.035]} size={[0.2, 0.15, 0.03]} tone={STONE} />
    </>
  );
}

function Desk({ x }: { x: number }) {
  return (
    <>
      <Item name="desk" outline={<Ghost at={[x, 0.04, 0]} size={[1.08, 0.54, 0.74]} />}>
        <Shadow at={[x, 0.1]} size={[1.14, 0.56]} />
        <Block at={[x + 0.02, 0.06, 0]} size={[0.04, 0.04, 0.71]} tone={OAK} />
        <Block at={[x + 1.02, 0.06, 0]} size={[0.04, 0.04, 0.71]} tone={OAK} />
        <Block at={[x + 0.02, 0.52, 0]} size={[0.04, 0.04, 0.71]} tone={OAK} />
        <Block at={[x + 1.02, 0.52, 0]} size={[0.04, 0.04, 0.71]} tone={OAK} />
        <Block at={[x, 0.04, 0.71]} size={[1.08, 0.54, 0.03]} tone={OAK} />
        <Books x={x + 0.08} z={0.74} />
        <Block at={[x + 0.46, 0.2, 0.74]} size={[0.34, 0.24, 0.012]} tone={STONE} />
        <Plane
          facing="left"
          at={[x + 0.46, 0.2, 0.97]}
          size={[0.34, 0.22]}
          fill="#4b4037"
          style={{ borderRadius: "0.012em" }}
        />
      </Item>
      <Item name="desk" outline={<Ghost at={[x + 0.34, 0.68, 0]} size={[0.43, 0.41, 0.475]} />}>
        <Shadow at={[x + 0.36, 0.72]} size={[0.44, 0.42]} />
        {[
          [0.36, 0.7],
          [0.72, 0.7],
          [0.36, 1.04],
          [0.72, 1.04],
        ].map(([left, near]) => (
          <Block key={`${left} ${near}`} at={[x + left, near, 0]} size={[0.03, 0.03, 0.43]} tone={OAK} />
        ))}
        <Block at={[x + 0.34, 0.68, 0.43]} size={[0.43, 0.41, 0.045]} tone={LINEN} soft={0.04} />
      </Item>
    </>
  );
}

function Wardrobe({ x }: { x: number }) {
  return (
    <Item name="wardrobe" outline={<Ghost at={[x, 0.02, 0]} size={[1, 0.56, 2.01]} />}>
      <Shadow at={[x, 0.08]} size={[1.06, 0.6]} />
      <Block at={[x, 0.02, 0.06]} size={[1, 0.56, 1.95]} tone={["#e2d3bd", "#d3c1a7", "#bca98d"]} />
      <Plane facing="left" at={[x + 0.497, 0.584, 1.98]} size={[0.006, 1.88]} fill="#a08a6b" />
      <Plane facing="left" at={[x + 0.44, 0.584, 1.15]} size={[0.014, 0.18]} fill="#6b5d50" />
      <Plane facing="left" at={[x + 0.546, 0.584, 1.15]} size={[0.014, 0.18]} fill="#6b5d50" />
    </Item>
  );
}

function Bathroom({ x }: { x: number }) {
  return (
    <Item
      name="bathroom"
      outline={<Plane facing="left" at={[x, 0.01, 2.05]} size={[0.8, 2.05]} className="ghost" />}
    >
      <Plane facing="left" at={[x - 0.07, 0.006, 2.12]} size={[0.94, 2.12]} fill="#f7f1e6" />
      <Plane facing="left" at={[x, 0.01, 2.05]} size={[0.8, 2.05]} fill="#d6d3c9">
        <svg viewBox="0 0 80 205" className="size-full">
          <path
            d="M0 26H80M0 52H80M0 78H80M0 104H80M0 130H80M20 0V156M40 0V156M60 0V156"
            stroke="#c4c0b4"
            strokeWidth="0.8"
          />
          <path d="M0 156H80V205H0Z" fill="#b9b2a4" />
          <rect x="19" y="42" width="34" height="42" rx="17" fill="#eef0ea" stroke="#a98861" strokeWidth="2.5" />
          <path d="M31 118H41V178H31Z" fill="#e6e0d5" />
          <path d="M12 104H60Q58 122 36 122T12 104Z" fill="#fbf8f2" />
          <path d="M36 104V94Q36 91 40 91" fill="none" stroke="#857868" strokeWidth="2" />
          <path d="M66 96H78V142H66Z" fill="#c39a80" />
          <path d="M66 130H78" stroke="#f3ecdf" strokeWidth="2" />
        </svg>
      </Plane>
      <Plane facing="right" at={[x + 0.01, 0.01, 2.05]} size={[0.78, 2.05]} fill="#d9c4a6">
        <svg viewBox="0 0 78 205" className="size-full">
          <path d="M12 14H66V88H12ZM12 104H66V190H12Z" fill="none" stroke="#bfa581" strokeWidth="1.5" />
          <circle cx="70" cy="104" r="2.6" fill="#6b5d50" />
        </svg>
      </Plane>
    </Item>
  );
}

function Kitchen({ x }: { x: number }) {
  return (
    <>
      <Item name="kitchen" outline={<Ghost at={[x, 0.03, 0]} size={[0.56, 0.58, 1.53]} />}>
        <Shadow at={[x, 0.1]} size={[0.62, 0.62]} />
        <Block at={[x, 0.03, 0.03]} size={[0.56, 0.58, 1.5]} tone={STONE} />
        <Plane facing="left" at={[x, 0.614, 1.06]} size={[0.56, 0.01]} fill="#a99d8c" />
        <Plane facing="left" at={[x + 0.05, 0.616, 1.4]} size={[0.018, 0.26]} fill="#857868" />
        <Plane facing="left" at={[x + 0.05, 0.616, 0.98]} size={[0.018, 0.26]} fill="#857868" />
      </Item>
      <Item name="kitchen" outline={<Ghost at={[x + 0.6, 0.02, 0]} size={[1.74, 0.6, 0.895]} />}>
        <Shadow at={[x + 0.62, 0.1]} size={[1.74, 0.58]} />
        <Block at={[x + 0.62, 0.02, 0.08]} size={[1.7, 0.56, 0.78]} tone={OAK} />
        <Block at={[x + 0.6, 0.02, 0.86]} size={[1.74, 0.6, 0.035]} tone={LINEN} />
        {[1.18, 1.75].map((seam) => (
          <Plane key={seam} facing="left" at={[x + seam, 0.584, 0.84]} size={[0.006, 0.74]} fill="#8d6f4c" />
        ))}
        <Plane
          facing="up"
          at={[x + 0.74, 0.14, 0.899]}
          size={[0.52, 0.34]}
          fill="#463b32"
          style={{ borderRadius: "0.02em" }}
        />
        <Plane
          facing="up"
          at={[x + 1.6, 0.14, 0.899]}
          size={[0.5, 0.34]}
          fill="#a99d8c"
          style={{ borderRadius: "0.04em" }}
        />
        <Plane facing="camera" at={[x + 0.9, 0.3, 1.13]} size={[0.27, 0.24]}>
          <svg viewBox="0 0 54 48" className="size-full">
            <path d="M12 16H38L42 46H8Z" fill="#b18870" />
            <path d="M38 16L42 46H30L30 16Z" fill="#9d765f" />
            <path d="M40 24L51 17" stroke="#9d765f" strokeWidth="4" />
            <path d="M15 14Q25 -4 36 14" fill="none" stroke="#574a3f" strokeWidth="2.5" />
          </svg>
        </Plane>
        <Block at={[x + 0.62, 0.02, 1.55]} size={[1.7, 0.22, 0.03]} tone={OAK} />
        {[0.72, 0.86, 1].map((at) => (
          <Block key={at} at={[x + at, 0.07, 1.58]} size={[0.1, 0.1, 0.15]} tone={at === 0.86 ? CLAY : LINEN} />
        ))}
      </Item>
    </>
  );
}

function Plant({ at: [x, y] }: { at: [number, number] }) {
  const leaf = "M50 92C44 70 45 38 50 6C56 38 57 70 50 92Z";
  return (
    <Item>
      <Shadow at={[x - 0.18, y - 0.18]} size={[0.34, 0.34]} />
      <Plane facing="camera" at={[x, y, 1.12]} size={[0.8, 1.12]}>
        <svg viewBox="0 0 100 140" className="size-full overflow-visible">
          {[-62, -38, 44, 66].map((turn) => (
            <path key={turn} d={leaf} fill="#7d8468" transform={`rotate(${turn} 50 98) translate(0 8)`} />
          ))}
          {[-22, 24, 2].map((turn) => (
            <path key={turn} d={leaf} fill="#949a7c" transform={`rotate(${turn} 50 98)`} />
          ))}
          <path d="M34 98H66L62 139H38Z" fill="#e9dfd0" />
          <path d="M54 98H66L62 139H53Z" fill="#d3c6b3" />
        </svg>
      </Plane>
    </Item>
  );
}

function Fan({ at: [x, y] }: { at: [number, number] }) {
  return (
    <Item
      name="fan"
      outline={
        <Plane facing="camera" at={[x, y, 1.22]} size={[0.5, 1.22]}>
          <svg viewBox="0 0 50 122" className="ghost-lines size-full">
            <circle cx="25" cy="25" r="22" />
            <path d="M25 47V113" />
            <ellipse cx="25" cy="117" rx="15" ry="4" />
          </svg>
        </Plane>
      }
    >
      <Shadow at={[x - 0.2, y - 0.2]} size={[0.36, 0.36]} />
      <Plane facing="camera" at={[x, y, 1.22]} size={[0.5, 1.22]}>
        <svg viewBox="0 0 50 122" className="size-full">
          <path d="M23.7 46H26.3V117H23.7Z" fill="#857868" />
          <ellipse cx="25" cy="117" rx="15" ry="4" fill="#6b5d50" />
          <circle cx="25" cy="25" r="22" fill="#f7f1e6" fillOpacity="0.55" stroke="#857868" strokeWidth="1.3" />
          <g className="blades" style={{ transformOrigin: "25px 25px" }}>
            {[0, 120, 240].map((turn) => (
              <path
                key={turn}
                d="M25 25C16 19 17 7 26 6C32 9 31 19 25 25Z"
                fill="#b7a893"
                transform={`rotate(${turn} 25 25)`}
              />
            ))}
          </g>
          <g fill="none" stroke="#857868" strokeWidth="0.5">
            <circle cx="25" cy="25" r="15" />
            <circle cx="25" cy="25" r="8.5" />
            <path d="M25 3V47M3 25H47M9.4 9.4L40.6 40.6M40.6 9.4L9.4 40.6" />
          </g>
          <circle cx="25" cy="25" r="3.6" fill="#6b5d50" />
        </svg>
      </Plane>
    </Item>
  );
}

function Aircond() {
  return (
    <Item name="aircond" outline={<Ghost at={[1.4, 0, 2.2]} size={[0.86, 0.2, 0.26]} />}>
      <Block at={[1.4, 0, 2.2]} size={[0.86, 0.2, 0.26]} tone={["#fffdf8", "#faf6ee", "#e4dacb"]} soft={0.02} />
      <Plane facing="left" at={[1.44, 0.204, 2.265]} size={[0.78, 0.035]} fill="#c8bdad" />
    </Item>
  );
}

type Extra = "wardrobe" | "desk" | "bathroom";

// Where each layout ends, and what it already has.
const LAYOUT: Record<RoomType, { end: number; has: Extra[] }> = {
  single: { end: 2.7, has: ["desk"] },
  medium: { end: 3.6, has: ["wardrobe"] },
  master: { end: 4.3, has: ["bathroom"] },
  studio: { end: 4, has: [] },
  unknown: { end: 0, has: [] },
};
const WIDTH: Record<Extra, number> = { wardrobe: 1.15, desk: 1.3, bathroom: 1 };

// Things the ad states that the usual layout does not have.
function getExtras(type: RoomType, ad: Mentions | null): Extra[] {
  if (!ad) return [];
  return (["wardrobe", "desk", "bathroom"] as const).filter(
    (item) => ad[item].state === "stated" && !LAYOUT[type].has.includes(item),
  );
}

function Extras({ type, extras }: { type: RoomType; extras: Extra[] }) {
  return extras.map((item, index) => {
    const x = extras.slice(0, index).reduce((sum, before) => sum + WIDTH[before], LAYOUT[type].end);
    if (item === "wardrobe") return <Wardrobe key={item} x={x} />;
    return item === "desk" ? <Desk key={item} x={x} /> : <Bathroom key={item} x={x + 0.1} />;
  });
}

function getView(type: RoomType, extras: Extra[]) {
  if (!extras.length) return VIEW[type];
  const end = extras.reduce((sum, item) => sum + WIDTH[item], LAYOUT[type].end);
  return { x: end * 0.46, y: VIEW[type].y, scale: 3.3 / end };
}

function Furniture({ type, extras }: { type: RoomType; extras: Extra[] }) {
  if (type === "single") {
    return (
      <>
        <Bed x={0.08} y={0.04} w={0.98} />
        <Desk x={1.45} />
        {!extras.length && <Plant at={[2.95, 0.4]} />}
        <Fan at={[0.42, 2.4]} />
      </>
    );
  }
  if (type === "medium") {
    return (
      <>
        <Nightstand x={0.22}>
          <Books x={0.28} z={0.46} />
        </Nightstand>
        <Bed x={0.72} y={0.04} w={1.45} pillows={2} />
        <Wardrobe x={2.4} />
        <Fan at={[0.42, 2.3]} />
      </>
    );
  }
  if (type === "master") {
    return (
      <>
        <Plant at={[0.4, 0.5]} />
        <Bed x={0.85} y={0.04} w={1.75} pillows={2} />
        <Nightstand x={2.68}>
          <Books x={2.74} z={0.46} />
        </Nightstand>
        <Bathroom x={3.3} />
        <Fan at={[0.42, 2.45]} />
      </>
    );
  }
  if (type === "studio") {
    return (
      <>
        <Bed x={0.08} y={0.04} w={1.2} />
        <Kitchen x={1.5} />
        <Fan at={[0.42, 2.45]} />
      </>
    );
  }
  return null;
}

function Window() {
  const state = useContext(Ad)?.window.state;
  if (state === "excluded") return null;
  if (state === "not mentioned") {
    return <Plane facing="right" at={[0.02, 0.72, 2.24]} size={[1.36, 1.24]} className="ghost" />;
  }
  return (
    <>
      <Plane facing="right" at={[0.02, 0.72, 2.24]} size={[1.36, 1.24]} fill="#faf6ee">
        <svg viewBox="0 0 136 124" className="size-full">
          <path d="M8 8H128V116H8Z" fill="#fffdf4" />
          {Array.from({ length: 9 }, (_, index) => (
            <path key={index} d={`M8 ${11 + index * 12}H128V${16 + index * 12}H8Z`} fill="#e3e3d6" />
          ))}
          <path d="M66 8H70V116H66Z" fill="#f1eade" />
          <path d="M27 8V116M47 8V116M89 8V116M109 8V116M8 62H128" stroke="#8a7a68" strokeWidth="1.4" />
        </svg>
      </Plane>
      {[0.46, 2.04].map((y) => (
        <Plane key={y} facing="right" at={[0.045, y, 2.42]} size={[0.34, 1.75]} className="curtain" />
      ))}
      <Plane facing="right" at={[0.055, 0.38, 2.45]} size={[2.08, 0.025]} fill="#a98861" />
      <Plane facing="up" at={[1.1, 0.95, 0.006]} size={[1.9, 1.75]}>
        <svg viewBox="0 0 190 175" className="size-full" fill="#fff3d6" fillOpacity="0.6">
          <path d="M0 0L88 28V98L0 70ZM102 33L190 61V131L102 103ZM0 78L88 106V152L0 124ZM102 111L190 139V175L102 157Z" />
        </svg>
      </Plane>
    </>
  );
}

function Shell({ size }: { size: number }) {
  return (
    <>
      <Plane facing="up" at={[0, 0, 0]} size={[size, size]} fill="#d0b795" className="planks" />
      <Plane
        facing="left"
        at={[0, 0, 10]}
        size={[size, 10]}
        fill="#efe8db"
        style={{ borderBottom: "0.09em solid #faf6ee" }}
      />
      <Plane
        facing="right"
        at={[0, 0, 10]}
        size={[size, 10]}
        fill="#e2d8c8"
        style={{ borderBottom: "0.09em solid #f1eade" }}
      />
      <Window />
    </>
  );
}

function Notices({ count }: { count: number }) {
  const inAd = useContext(Ad);
  return Array.from({ length: Math.min(count, 6) }, (_, index) => (
    <Plane
      key={index}
      facing="left"
      at={[1.28 + (index % 3) * 0.42, 0.014, 2.06 - Math.floor(index / 3) * 0.52]}
      size={[0.33, 0.43]}
      className={inAd ? "" : "notice"}
    >
      <svg
        viewBox="0 0 28 36"
        className="size-full"
        style={{ transform: `rotate(${[-2, 1.5, -1, 2, -1.5, 1][index]}deg)` }}
      >
        <path d="M0 0H28V36H0Z" fill="#fdfaf4" />
        <path d="M3 4H25V10H3Z" fill="#a3352a" />
        <path d="M3 15H25M3 20H22M3 25H25M3 30H15" stroke="#b7a893" strokeWidth="1.6" />
        <path d="M9 -2H19V2H9Z" fill="#d8c9b3" />
      </svg>
    </Plane>
  ));
}

function Pendant({ lit }: { lit: boolean }) {
  if (useContext(Ad)?.utilities.state === "not mentioned") {
    return (
      <Plane facing="camera" at={[1.33, 1.03, 5]} size={[0.5, 3.37]}>
        <svg viewBox="0 -305 50 337" className="ghost-lines size-full">
          <path d="M25 -305V1M21 1H29C38 6 46 16 47 27C38 31 12 31 3 27C4 16 12 6 21 1Z" />
        </svg>
      </Plane>
    );
  }
  return (
    <>
      <Plane facing="camera" at={[1.3, 1, 2.5]} size={[1.5, 1.5]} className={`light ${lit ? "" : "opacity-0"}`}>
        <svg viewBox="0 0 150 150" className="size-full" fill="#ffe2a6">
          <circle cx="75" cy="80" r="70" opacity="0.1" />
          <circle cx="75" cy="80" r="54" opacity="0.13" />
          <circle cx="75" cy="80" r="38" opacity="0.17" />
        </svg>
      </Plane>
      <Plane facing="camera" at={[1.33, 1.03, 5]} size={[0.5, 3.37]}>
        <svg viewBox="0 -305 50 337" className="size-full">
          <path d="M24.4 -305H25.6V2H24.4Z" fill="#6b5d50" />
          <ellipse cx="25" cy="27.5" rx="22" ry="4" fill={lit ? "#fff0c4" : "#8d6f4c"} />
          <path d="M21 1H29C38 6 46 16 47 27C38 31 12 31 3 27C4 16 12 6 21 1Z" fill={lit ? "#dcb781" : "#c3a079"} />
          <path
            d="M23 1C17 9 13 19 12 29M25 1V30M27 1C33 9 37 19 38 29M13 8C20 10 30 10 37 8M6 17C17 20 33 20 44 17"
            fill="none"
            stroke="#94734d"
            strokeWidth="0.8"
          />
        </svg>
      </Plane>
    </>
  );
}

// Separate layers paint in order, so the browser never has to cut one through another.
function Layer({ view, children }: { view: (typeof VIEW)[RoomType]; children: React.ReactNode }) {
  const scale = `scale3d(${view.scale}, ${view.scale}, ${view.scale})`;
  return (
    <div className="tilt">
      <div className="turn">
        <div
          className="room"
          style={{ transform: `${scale} rotateZ(45deg) translate3d(${-view.x}em, ${-view.y}em, -0.85em)` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

type RoomProps = { type: RoomType; extras: Extra[]; lit: boolean; warnings: number; report: boolean };

function Room({ type, extras, lit, warnings, report }: RoomProps) {
  const view = getView(type, extras);
  const inAd = useContext(Ad);
  return (
    <div className="lens" aria-hidden="true">
      <Layer view={view}>
        <Shell size={Math.max(8, 6.4 / view.scale)} />
        <Notices count={warnings} />
      </Layer>
      {inAd && <div className="absolute inset-0 bg-paper opacity-45" />}
      <Layer view={view}>
        {report && <Aircond />}
        <Furniture key={type} type={type} extras={extras} />
        <Extras type={type} extras={extras} />
      </Layer>
      <Layer view={view}>
        <Pendant lit={lit} />
      </Layer>
    </div>
  );
}

type Props = {
  type: RoomType;
  utilities: Utilities;
  warnings: number;
  step: number;
  mentions?: Mentions | null;
  // Set for the two smaller rooms in a comparison.
  name?: string;
};

export function Scene({ type: roomType, utilities, warnings, step, mentions = null, name }: Props) {
  const type = roomType === "unknown" && (mentions || name) ? "single" : roomType;
  const frame = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const shown = useRef({ type, utilities, warnings });
  const turn = useRef({ now: 0, to: (value: number) => void value });
  const lit = utilities === "yes";
  const hasAd = !!mentions;
  const room = { type, extras: getExtras(type, mentions), lit, warnings, report: hasAd };

  useGSAP(
    () => {
      const layers = gsap.utils.toArray<HTMLElement>(".turn");
      gsap.killTweensOf(layers);
      gsap.set(layers, { rotation: turn.current.now });
      const quick = isStill()
        ? (value: number) => gsap.set(layers, { rotation: value })
        : gsap.quickTo(layers, "rotation", { duration: 0.7, ease: "power3.out" });
      turn.current.to = (value) => {
        turn.current.now = Math.max(-MAX_TURN, Math.min(MAX_TURN, value));
        scene.current?.setAttribute("aria-valuenow", String(Math.round(turn.current.now)));
        quick(turn.current.now);
      };
    },
    { scope: frame, dependencies: [hasAd] },
  );

  useGSAP(() => turn.current.to([0, 7, -7][step]), { scope: frame, dependencies: [step] });

  useGSAP(
    () => {
      if (shown.current.type === type) return;
      shown.current.type = type;
      if (isStill() || type === "unknown") return;
      gsap.from(".item", { z: 16, duration: 0.5, stagger: 0.05, ease: "power2.out", clearProps: "transform" });
      gsap.from(".item > .plane", { autoAlpha: 0, duration: 0.3, ease: "none", clearProps: "opacity,visibility" });
    },
    { scope: frame, dependencies: [type], revertOnUpdate: true },
  );

  useGSAP(
    () => {
      if (shown.current.utilities === utilities) return;
      shown.current.utilities = utilities;
      if (lit && !isStill())
        gsap.fromTo(
          ".blades",
          { rotation: 0 },
          { rotation: 720, duration: 2, ease: "power2.inOut", clearProps: "transform" },
        );
    },
    { scope: frame, dependencies: [utilities], revertOnUpdate: true },
  );

  useGSAP(
    () => {
      if (shown.current.warnings === warnings) return;
      shown.current.warnings = warnings;
      if (warnings && !isStill())
        gsap.from(".notice", {
          autoAlpha: 0,
          duration: 0.3,
          stagger: 0.08,
          delay: 0.2,
          clearProps: "opacity,visibility",
        });
    },
    { scope: frame, dependencies: [warnings], revertOnUpdate: true },
  );

  useGSAP(
    () => {
      if (hasAd && !isStill())
        gsap.from(".reveal, .divider, .split", { opacity: 0, duration: 0.6, delay: 0.5, clearProps: "opacity" });
    },
    { scope: frame, dependencies: [hasAd], revertOnUpdate: true },
  );

  function press(event: React.KeyboardEvent) {
    const change = { ArrowLeft: -6, ArrowDown: -6, ArrowRight: 6, ArrowUp: 6 }[event.key];
    if (event.key === "Home") turn.current.to(-MAX_TURN);
    else if (event.key === "End") turn.current.to(MAX_TURN);
    else if (change) turn.current.to(turn.current.now + change);
    else return;
    event.preventDefault();
  }

  return (
    <div ref={frame} className="view" data-side={!name}>
      <div
        ref={scene}
        role="slider"
        tabIndex={0}
        aria-label={name ? `Turn ${name.replace("R", "r")}` : "Turn the room"}
        aria-valuemin={-24}
        aria-valuemax={24}
        aria-valuenow={0}
        className="scene"
        onKeyDown={press}
        onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId))
            turn.current.to(turn.current.now - event.movementX * 0.15);
        }}
      >
        <Room {...room} />
        <div
          aria-hidden="true"
          className={`light absolute inset-0 bg-[#4b3a2a] ${utilities === "no" ? "opacity-20" : "opacity-0"}`}
        />
        {mentions && (
          <div className="stage" aria-hidden="true">
            <p className="sign tag left-3">Example room</p>
            <div className="reveal">
              <Ad value={mentions}>
                <Room {...room} />
              </Ad>
              <p className="sign tag right-3">In the ad</p>
            </div>
            <div className="divider" />
          </div>
        )}
        {name && (
          <p aria-hidden="true" className="sign tag left-3">
            {name}
          </p>
        )}
      </div>
      {mentions && (
        <div className="stage pointer-events-none">
          <input
            type="range"
            min={0}
            max={100}
            defaultValue={50}
            aria-label="Example room or in the ad"
            className="split"
            aria-valuetext="50% example room"
            onChange={(event) => {
              const { value } = event.target;
              frame.current?.style.setProperty("--split", String(Number(value) / 100));
              event.target.setAttribute("aria-valuetext", `${value}% example room`);
            }}
          />
        </div>
      )}
    </div>
  );
}
