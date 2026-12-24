const EDGE_WIDTH = 1200;
const EDGE_HEIGHT = 110;

export function densityAt(y: number): number {
  return Math.max(0, Math.min(1, (y - (EDGE_HEIGHT - 74)) / 74 + 0.5));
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
      if (densityAt(row * CELL + CELL / 2) > noise(col, row)) {
        cells.push(`M${col * CELL} ${row * CELL + 20}h${CELL}v${CELL}h-${CELL}z`);
      }
    }
  }
  return cells.join("");
}
