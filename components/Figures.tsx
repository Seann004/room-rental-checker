import { useRef } from "react";
import type { Costs } from "@/lib/types";
import { gsap, useReveal } from "./motion";
import { Box, Face, outline, type Tone } from "./Solid";

export const COST_TONES: Record<"security" | "advance" | "utilityDeposit", Tone> = {
  security: ["#a98567", "#8d6b50", "#73563f"],
  advance: ["#dcbc94", "#c9a67d", "#ae8b63"],
  utilityDeposit: ["#f1e8da", "#e2d6c3", "#cbbca5"],
};

const HEIGHT = 4.4;
const UNKNOWN = 0.7;

function Ghost({ z, h }: { z: number; h: number }) {
  return (
    <g fill="#f8f4ec" stroke="#857868" strokeWidth={1.8} strokeDasharray="5 4">
      <polygon
        points={outline([
          [0, 0, z + h],
          [2, 0, z + h],
          [2, 2, z + h],
          [0, 2, z + h],
        ])}
      />
      <polygon
        points={outline([
          [0, 2, z + h],
          [0, 2, z],
          [2, 2, z],
          [2, 0, z],
          [2, 0, z + h],
          [2, 2, z + h],
        ])}
      />
      <polyline
        points={outline([
          [2, 2, z],
          [2, 2, z + h],
        ])}
      />
    </g>
  );
}

// Block heights share the known move-in cost. Dashed blocks are unknown.
export function CostStack({ costs }: { costs: Costs }) {
  const svg = useRef<SVGSVGElement>(null);
  useReveal(svg, () => {
    gsap.from(".block", { y: -24, opacity: 0, duration: 0.4, stagger: 0.09, ease: "power2.out" });
  });

  const blocks = (["utilityDeposit", "advance", "security"] as const)
    .filter((name) => costs[name] !== 0)
    .map((name) => {
      const value = costs[name];
      return {
        name,
        known: value !== null,
        h: value === null ? UNKNOWN : Math.max(0.12, (value / costs.moveIn) * HEIGHT),
      };
    });
  const top = -blocks.reduce((sum, block) => sum + block.h, 0) * 40 - 6;
  return (
    <svg ref={svg} aria-hidden="true" viewBox={`-74 ${top} 160 ${94 - top}`} className="w-32 shrink-0 self-end sm:w-40">
      <g opacity={0.2}>
        <Face axis="z" at={[0.3, 0.05, 0]} size={[2, 2]} fill="#4b3a2a" />
      </g>
      {blocks.map(({ name, known, h }, index) => {
        const z = blocks.slice(0, index).reduce((sum, block) => sum + block.h, 0);
        return (
          <g key={name} className="block">
            {known ? <Box at={[0, 0, z]} size={[2, 2, h]} tone={COST_TONES[name]} /> : <Ghost z={z} h={h} />}
          </g>
        );
      })}
    </svg>
  );
}

export function Cube({ tone }: { tone: Tone }) {
  return (
    <svg aria-hidden="true" viewBox="-36 -42 72 84" className="h-5 shrink-0">
      <Box at={[0, 0, 0]} size={[1, 1, 1]} tone={tone} />
    </svg>
  );
}

function Door() {
  return (
    <svg aria-hidden="true" viewBox="0 0 34 56" className="h-14 shrink-0">
      <path d="M0 2H32V54H0Z" fill="#e6dccd" />
      <path d="M4 6H28V54H4Z" fill="#8d6b50" />
      <path d="M8 11H24V27H8ZM8 32H24V49H8Z" fill="#a98567" />
      <circle cx="25.5" cy="30" r="1.6" fill="#f1e8da" />
    </svg>
  );
}

function Train() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 56" className="h-14 shrink-0">
      <path d="M6 50H42L46 55H2Z" fill="#857868" />
      <path d="M10 4H38Q43 4 43 10V50H5V10Q5 4 10 4Z" fill="#e6dccd" />
      <path d="M10 13H38V31H10Z" fill="#463b32" />
      <path d="M23 13H25V31H23Z" fill="#e6dccd" />
      <path d="M5 37H43V41H5Z" fill="#2f5563" />
      <path d="M9 44H15V47H9ZM33 44H39V47H33Z" fill="#fcfaf7" />
      <path d="M17 7H31V10H17Z" fill="#c9a67d" />
    </svg>
  );
}

// One stone per minute. Oak stones are the minutes the ad claims.
export function WalkPath({ minutes, claimed }: { minutes: number; claimed: number | null }) {
  const path = useRef<HTMLDivElement>(null);
  useReveal(path, () => {
    gsap.from(".stone", { opacity: 0, duration: 0.2, stagger: { amount: 0.4 } });
  });
  return (
    <div ref={path} aria-hidden="true" className="my-4 flex items-end gap-2 border-b-2 border-edge">
      <Door />
      <div className="mb-2 flex flex-1 gap-px sm:gap-1">
        {Array.from({ length: Math.min(minutes, 60) }, (_, index) => (
          <span
            key={index}
            className={`stone h-3 min-w-0 flex-1 rounded-[3px] ${index < (claimed ?? 0) ? "bg-oak shadow-[0_3px_0_#a5835c]" : "bg-accent shadow-[0_3px_0_#16303a]"}`}
          />
        ))}
      </div>
      <Train />
    </div>
  );
}
