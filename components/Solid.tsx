type Point = [number, number, number];
export type Tone = [top: string, left: string, right: string];

const UNIT = 40;

export function iso(x: number, y: number, z: number): [number, number] {
  return [(x - y) * 0.866 * UNIT, ((x + y) / 2 - z) * UNIT];
}

export const outline = (points: Point[]) =>
  points
    .map((point) =>
      iso(...point)
        .map((n) => n.toFixed(1))
        .join(),
    )
    .join(" ");

// A flat rectangle facing along one axis.
export function Face({
  axis,
  at: [x, y, z],
  size: [a, b],
  fill,
}: {
  axis: "x" | "y" | "z";
  at: Point;
  size: [number, number];
  fill: string;
}) {
  const points: Record<typeof axis, Point[]> = {
    x: [
      [x, y, z],
      [x, y + a, z],
      [x, y + a, z + b],
      [x, y, z + b],
    ],
    y: [
      [x, y, z],
      [x + a, y, z],
      [x + a, y, z + b],
      [x, y, z + b],
    ],
    z: [
      [x, y, z],
      [x + a, y, z],
      [x + a, y + b, z],
      [x, y + b, z],
    ],
  };
  return <polygon points={outline(points[axis])} fill={fill} stroke={fill} strokeWidth={0.6} strokeLinejoin="round" />;
}

export function Box({ at: [x, y, z], size: [w, d, h], tone }: { at: Point; size: Point; tone: Tone }) {
  return (
    <>
      <Face axis="y" at={[x, y + d, z]} size={[w, h]} fill={tone[1]} />
      <Face axis="x" at={[x + w, y, z]} size={[d, h]} fill={tone[2]} />
      <Face axis="z" at={[x, y, z + h]} size={[w, d]} fill={tone[0]} />
    </>
  );
}
