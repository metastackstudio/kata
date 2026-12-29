const EDGE_WIDTH = 1200;
const EDGE_HEIGHT = 110;

export type FadePlacement = "corner-bl" | "edge-left" | "edge-bottom";

export type FadeFieldSize = { width: number; height: number };

export type MotionStrategy = "wave" | "wander" | "interference" | "pockets" | "breathing";

export type FadeMotion = {
  amount: number;
  phase: number;
  waveWidth: number;
  softness: number;
  strategy?: MotionStrategy;
};

function seededPhase(index: number): number {
  const value = Math.sin(index * 127.1 + 19.19) * 43758.5453;
  return (value - Math.floor(value)) * Math.PI * 2;
}

/** Offset the fade front, keeping the underlying pixel lattice fixed. */
export function motionOffset(
  cx: number,
  cy: number,
  placement: FadePlacement,
  size: FadeFieldSize,
  motion?: FadeMotion,
): number {
  if (!motion || motion.amount === 0) return 0;
  const along = placement === "edge-left" ? cy : cx;
  const length = placement === "edge-left" ? size.height : size.width;
  const position = along / (length * motion.waveWidth);
  const angle = position * Math.PI * 2;
  const phase = motion.phase;
  let offset: number;
  switch (motion.strategy) {
    case "wander": {
      const cell = Math.floor(position);
      const fraction = position - cell;
      const blend = fraction * fraction * (3 - 2 * fraction);
      const a = Math.sin(phase + seededPhase(cell));
      const b = Math.sin(phase + seededPhase(cell + 1));
      offset = a * (1 - blend) + b * blend;
      break;
    }
    case "interference":
      offset =
        0.55 * Math.sin(angle + phase) +
        0.3 * Math.sin(angle * 1.7 - phase * 2 + 1.3) +
        0.15 * Math.sin(angle * 3.1 + phase * 3);
      break;
    case "pockets":
      offset = Math.sin(angle + 0.7 * Math.sin(angle * 0.5)) * Math.sin(phase + 0.7 * Math.sin(angle * 0.6));
      break;
    case "breathing":
      offset = 0.65 * Math.sin(phase) + 0.35 * Math.sin(angle * 1.3 - phase * 2);
      break;
    default:
      offset = Math.sin(angle + phase);
  }
  return motion.amount * 10 * offset;
}

function fadeDistance(
  cx: number,
  cy: number,
  placement: FadePlacement,
  size: FadeFieldSize,
): number {
  switch (placement) {
    case "edge-left":
      return size.width * 0.92 - cx;
    case "edge-bottom":
      return cy - (size.height - 74);
    default:
      return cy - (cx * 0.48 + 31);
  }
}

export function densityAt(
  cx: number,
  cy: number,
  placement: FadePlacement,
  size: FadeFieldSize,
  bias = 0,
  motion?: FadeMotion,
): number {
  const span =
    placement === "edge-left"
      ? size.width * 0.82
      : placement === "edge-bottom"
        ? 74
        : 70;
  const distance =
    fadeDistance(cx, cy, placement, size) + motionOffset(cx, cy, placement, size, motion);
  const adjustedSpan = motion ? (span * motion.softness) / 3 : span;
  return Math.max(0, Math.min(1, distance / adjustedSpan + 0.5 + bias));
}

const CELL = 10;

export const noise = (x: number, y: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7 + 19.19) * 43758.5453;
  return value - Math.floor(value);
};

/** Static scatter dither for the initial dissolve-edge SVG. */
export function buildInitialDissolvePath(): string {
  const cells: string[] = [];
  for (let row = 0; row < EDGE_HEIGHT / CELL; row++) {
    for (let col = 0; col < EDGE_WIDTH / CELL; col++) {
      const density = densityAt(
        col * CELL + CELL / 2,
        row * CELL + CELL / 2,
        "edge-bottom",
        { width: EDGE_WIDTH, height: EDGE_HEIGHT },
      );
      if (density > noise(col, row)) {
        cells.push(`M${col * CELL} ${row * CELL + 20}h${CELL}v${CELL}h-${CELL}z`);
      }
    }
  }
  return cells.join("");
}
