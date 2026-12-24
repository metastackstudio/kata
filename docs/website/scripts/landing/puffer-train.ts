import { pixelCellSize } from "./lib/pixel-cell-size";

// A B-heptomino puffer supported by gliders, rotated to travel horizontally.
// https://conwaylife.com/forums/viewtopic.php?p=150912
const pattern = `6$7bo47bo$6b3o45b3o$4b2ob3o20b3o20b3ob2o$5bo2bob2o4bo4bo7bo3bo7bo4bo4b
2obo2bo$2b2obo4bobob2ob2ob3o5b2o3b2o5b3ob2ob2obobo4bob2o$2b2obobo2bobo
7b4o3b2obobob2o3b4o7bobo2bobob2o$2bo8b3obobob2o2b2ob2ob2ob2ob2ob2o2b2o
bobob3o8bo$b2o7b2o12bobo3bobo3bobo12b2o7b2o2$5b3o15b2ob2ob2ob2ob2ob2o
15b3o$4bo3bo45bo3bo$3b2o4bo11b21o11bo4b2o$2bobob2ob2o3b3o2b2obo4bo7bo
4bob2o2b3o3b2ob2obobo$b2obo4bob2ob3obo25bob3ob2obo4bob2o$o4bo3bo4bobo
4bo4bobo5bobo4bo4bobo4bo3bo4bo$12bo5b2o23b2o5bo$2o7b2o41b2o7b2o2$27b3o
3b3o3b3o$28b2o3b2o3bo2bo$29b5o7bo$30b3o8bo$31bo9bo$40bo$33b2o$33b2o2$
37b3o$36bo2bo$39bo$39bo$39bo$28b2o9bo$28b2o8bo$28b2o$29b2o$29b2ob2o$
31b2o11bo$43b3o$37bo4b2obo$36b3o3b3o$35bo2b2o3b2o$35b3o!`;
const seedHeight = 67;
const seed: Array<[number, number]> = [];
let x = 0;
let y = 0;
for (const [, countText, token] of pattern.replace(/\s/g, "").matchAll(/(\d*)([bo$!])/g)) {
  const count = Number(countText) || 1;
  if (token === "$") { y += count; x = 0; }
  else if (token === "b") x += count;
  else if (token === "o") {
    for (let i = 0; i < count; i++) seed.push([50 - y, x++]);
  }
}

export function initPufferTrain() {
  const canvas = document.querySelector<HTMLCanvasElement>("[data-puffer-train]");
  const context = canvas?.getContext("2d");
  if (!canvas || !context) return;

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const starCanvas = document.querySelector<HTMLCanvasElement>("[data-chorus-backdrop]");
  let cells = new Set<string>();
  let columns = 0;
  let rows = 0;
  let visible = false;
  let timer = 0;

  const reset = () => {
    cells = new Set();
    const top = Math.floor((rows - seedHeight) / 2);
    for (const [seedX, seedY] of seed) cells.add(`${(seedX + 3) % columns},${(top + seedY) % rows}`);
  };
  const draw = () => {
    const { width, height } = canvas.getBoundingClientRect();
    const scale = devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--demo-color").trim();
    const cellWidth = width / columns;
    const cellHeight = height / rows;
    for (const cell of cells) {
      const [x, y] = cell.split(",").map(Number);
      context.fillRect(x * cellWidth, y * cellHeight, cellWidth, cellHeight);
    }
  };
  const step = () => {
    const neighbors = new Map<string, number>();
    for (const cell of cells) {
      const [x, y] = cell.split(",").map(Number);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const key = `${(x + dx + columns) % columns},${(y + dy + rows) % rows}`;
        neighbors.set(key, (neighbors.get(key) ?? 0) + 1);
      }
    }
    cells = new Set([...neighbors].filter(([key, count]) => count === 3 || (count === 2 && cells.has(key))).map(([key]) => key));
    draw();
  };
  const update = () => {
    clearInterval(timer);
    if (visible && !reducedMotion.matches) timer = window.setInterval(step, 100);
    draw();
  };
  const resize = () => {
    const cellSize = pixelCellSize(starCanvas);
    const nextColumns = Math.max(1, Math.round(canvas.clientWidth / cellSize));
    const nextRows = Math.max(seedHeight, Math.round(canvas.clientHeight / cellSize));
    if (columns !== nextColumns || rows !== nextRows) {
      columns = nextColumns;
      rows = nextRows;
      reset();
    }
    draw();
  };
  resize();
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  addEventListener("resize", resize, { passive: true });
  reducedMotion.addEventListener("change", update);
  document.querySelector("[data-palette]")?.addEventListener("change", draw);
  draw();
}
