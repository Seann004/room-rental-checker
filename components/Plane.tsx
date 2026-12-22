import type { CSSProperties, ReactNode } from "react";

// Scene units are metres. One em is one metre.
type Point = [x: number, y: number, z: number];
export type Tone = [top: string, left: string, right: string];
type Facing = "up" | "left" | "right" | "camera";

const TURN: Record<Facing, string> = {
  up: "",
  left: " rotateX(-90deg)",
  right: " rotateZ(-90deg) rotateX(-90deg)",
  camera: " rotateZ(-45deg) rotateX(-90deg) translateX(-50%)",
};

// Upright planes hang down from their top edge. Right-facing ones start at the near end.
export function Plane({
  facing,
  at: [x, y, z],
  size: [w, h],
  fill,
  style,
  className = "",
  children,
}: {
  facing: Facing;
  at: Point;
  size: [number, number];
  fill?: string;
  style?: CSSProperties;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={`plane ${className}`}
      style={{
        width: `${w}em`,
        height: `${h}em`,
        backgroundColor: fill,
        transform: `translate3d(${x}em, ${facing === "right" ? y + w : y}em, ${z}em)${TURN[facing]}`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Block({
  at: [x, y, z],
  size: [w, d, h],
  tone,
  soft = 0,
}: {
  at: Point;
  size: Point;
  tone: Tone;
  soft?: number;
}) {
  const top = soft ? { borderRadius: `${soft}em` } : undefined;
  const side = soft ? { borderRadius: `${soft / 2}em` } : undefined;
  return (
    <>
      <Plane facing="left" at={[x, y + d, z + h]} size={[w, h]} fill={tone[1]} style={side} />
      <Plane facing="right" at={[x + w, y, z + h]} size={[d, h]} fill={tone[2]} style={side} />
      <Plane facing="up" at={[x, y, z + h]} size={[w, d]} fill={tone[0]} style={top} />
    </>
  );
}

// Dotted outline of a box. Each visible edge is drawn once.
export function Ghost({ at: [x, y, z], size: [w, d, h] }: { at: Point; size: Point }) {
  return (
    <>
      <Plane facing="left" at={[x, y + d, z + h]} size={[w, h]} className="ghost border-t-0!" />
      <Plane facing="right" at={[x + w, y, z + h]} size={[d, h]} className="ghost border-t-0! border-l-0!" />
      <Plane facing="up" at={[x, y, z + h]} size={[w, d]} className="ghost" />
    </>
  );
}

export function Shadow({ at: [x, y], size: [w, d] }: { at: [number, number]; size: [number, number] }) {
  return (
    <Plane
      facing="up"
      at={[x, y, 0.004]}
      size={[w, d]}
      fill="rgb(90 68 48 / 0.34)"
      style={{ filter: "blur(0.05em)", borderRadius: "0.06em" }}
    />
  );
}
