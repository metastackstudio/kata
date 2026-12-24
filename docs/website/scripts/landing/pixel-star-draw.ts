/** Pixel star accents beside the hero copy (kinds 4, 6, 20, 21, 24 from the lab catalog). */

export function drawPixelStarStudy(
  ctx: CanvasRenderingContext2D,
  kind: number,
  tick: number,
) {
  ctx.clearRect(0, 0, 32, 24);
  ctx.fillStyle = "#15171c";

  const frame = (tick + kind * 3) % 12;
  const pixel = (x: number, y: number) => ctx.fillRect(x, y, 1, 1);
  const shape = (x: number, y: number, rows: string[]) => {
    rows.forEach((row, dy) =>
      [...row].forEach((cell, dx) => {
        if (cell === "#") pixel(x + dx, y + dy);
      }),
    );
  };
  const centered = (x: number, y: number, rows: string[]) =>
    shape(x - Math.floor(rows[0]!.length / 2), y - Math.floor(rows.length / 2), rows);
  const tiny = (x: number, y: number) => shape(x - 1, y - 1, [".#.", "###", ".#."]);
  const phase = frame < 2 ? 0 : frame < 5 ? 1 : frame < 8 ? 2 : frame < 10 ? 1 : 0;
  const uiTwinkle = [
    "....#....", "....#....", "...#.#...", "..#...#..", ".#.....#.",
    "#.......#", ".#.....#.", "..#...#..", "...#.#...", "....#....", "....#....",
  ];
  const petiteHollow = [".#.", "# #", ".#."];

  switch (kind) {
    case 4:
      centered(
        16,
        12,
        phase === 2
          ? ["#.......#", ".#.....#.", "..#...#..", "...###...", "...###...", "...###...", "..#...#..", ".#.....#.", "#.......#"]
          : phase === 1
            ? ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"]
            : ["#"],
      );
      break;
    case 6:
      centered(
        16,
        12,
        phase === 2
          ? ["....#....", "...#.#...", "...#.#...", "###...###", "#.......#", "###...###", "...#.#...", "...#.#...", "....#...."]
          : phase === 1
            ? ["..#..", ".#.#.", "#...#", ".#.#.", "..#.."]
            : ["#"],
      );
      break;
    case 20:
      if (phase === 2) {
        centered(18, 10, uiTwinkle);
        centered(12, 17, petiteHollow);
      } else if (phase === 1) {
        centered(18, 10, ["..#..", ".#.#.", "#...#", ".#.#.", "..#.."]);
        if ((frame + kind) % 4 < 2) centered(12, 17, petiteHollow);
      } else pixel(18, 10);
      break;
    case 21:
      centered(
        16,
        12,
        phase === 2 ? uiTwinkle : phase === 1 ? ["..#..", ".#.#.", "#...#", ".#.#.", "..#.."] : ["#"],
      );
      break;
    case 24:
      if (phase < 2) {
        [
          [14, 14],
          [11, 17],
          [17, 11],
        ].forEach(([x, y], i) => {
          if ((frame + i * 2) % 6 < 3) tiny(x, y);
        });
      } else {
        centered(17, 11, uiTwinkle);
        centered(11, 17, petiteHollow);
      }
      break;
  }
}