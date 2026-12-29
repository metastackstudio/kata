import { pixelCellSize } from "./lib/pixel-cell-size";
import { initKataHeroLoopDemos } from "./kata-hero-loop-demo";
import { installRepoFacts } from "../repo-facts.js";
import { initPixelChorusBackdrop } from "./pixel-chorus-backdrop";
import { initPufferTrain } from "./puffer-train";
import { densityAt, noise } from "./lib/dissolve-edge";

initKataHeroLoopDemos();
installRepoFacts().catch((error) => {
  console.warn("github api unavailable, keeping the static header", error);
});
initPufferTrain();
const heroCopy = document.querySelector<HTMLElement>(".hero-copy");
if (heroCopy) initPixelChorusBackdrop(heroCopy);

const nav = document.querySelector<HTMLElement>(".hero .nav");
const trigger = document.querySelector<HTMLButtonElement>(".ecosystem-trigger");
const menu = document.querySelector<HTMLElement>("#ecosystem-menu");
let hoverPreview = false;
const isMenuOpen = () => trigger?.getAttribute("aria-expanded") === "true";
const setMenu = (open: boolean, preview = false) => {
  if (!trigger || !menu) return;
  hoverPreview = open && preview;
  trigger.setAttribute("aria-expanded", String(open));
  menu.hidden = !open;
  document.querySelector(".hero")?.classList.toggle("ecosystem-open", open);
};
const hoverCapable = matchMedia("(hover: hover) and (pointer: fine)");
trigger?.addEventListener("pointerenter", (event) => {
  if (event.pointerType === "mouse" && hoverCapable.matches && !isMenuOpen()) setMenu(true, true);
});
trigger?.addEventListener("click", () => {
  if (!isMenuOpen()) setMenu(true);
  else if (hoverPreview) hoverPreview = false;
  else setMenu(false);
});
nav?.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "mouse") setMenu(false);
});
nav?.addEventListener("focusout", (event) => {
  const next = event.relatedTarget as Node | null;
  if (next && nav.contains(next)) return;
  queueMicrotask(() => {
    if (!nav.contains(document.activeElement)) setMenu(false);
  });
});
menu?.addEventListener("mousedown", (event) => {
  const target = event.target as Element;
  if (target.closest("a, button, input, select, textarea, [tabindex]:not([tabindex='-1'])")) return;
  event.preventDefault();
});
document.addEventListener("pointerdown", (event) => {
  if (!nav?.contains(event.target as Node)) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && isMenuOpen()) {
    setMenu(false);
    trigger?.focus();
  }
});
document.querySelectorAll<HTMLButtonElement>("[data-ecosystem-project]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll<HTMLButtonElement>("[data-ecosystem-project]").forEach((item) =>
      item.setAttribute("aria-pressed", String(item === button)),
    );
    document.querySelectorAll<HTMLElement>("[data-ecosystem-detail]").forEach((detail) => {
      detail.hidden = detail.dataset.ecosystemDetail !== button.dataset.ecosystemProject;
    });
  });
});

const palette = document.querySelector<HTMLSelectElement>("[data-palette]");
palette?.addEventListener("change", () =>
  document.documentElement.style.setProperty("--demo-color", palette.value),
);

const edges = document.querySelectorAll<SVGSVGElement>("[data-dissolve-edge]");
const matchStarPixels = document.querySelector<HTMLInputElement>("[data-match-star-pixels]");
const starCanvas = document.querySelector<HTMLCanvasElement>("[data-chorus-backdrop]");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let frame = 0;
let firstRender = true;
let forceRender = false;
const render = () => {
  frame = 0;
  const force = forceRender || firstRender;
  forceRender = false;
  let cellSize = 10;
  if (matchStarPixels?.checked && starCanvas) {
    cellSize = pixelCellSize(starCanvas);
  }
  for (const edge of edges) {
    const rect = edge.getBoundingClientRect();
    if (!force && !reduced.matches && (rect.bottom < 0 || rect.top > innerHeight)) continue;
    edge.setAttribute("viewBox", `0 0 ${rect.width} 130`);
    const phase = ((innerHeight - rect.top) / innerHeight) * Math.PI * 2;
    const motion =
      reduced.matches || matchStarPixels?.checked
        ? undefined
        : ({
            amount: 1,
            phase,
            waveWidth: 0.33,
            softness: 3,
            strategy: "interference",
          } as const);
    const pixelPhase = reduced.matches ? 0 : scrollY / 80;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const cells: string[] = [];
    for (let col = 0; col < Math.ceil(rect.width / cellSize); col++) {
      for (let row = Math.floor(-20 / cellSize); row < Math.ceil(110 / cellSize); row++) {
        const x = col * cellSize;
        const y = row * cellSize;
        const rank = noise(col, row);
        const threshold =
          matchStarPixels?.checked && !reduced.matches
            ? Math.max(
                0,
                Math.min(
                  0.999999,
                  rank + 0.08 * Math.sin(pixelPhase + noise(col + 137, row) * Math.PI * 2),
                ),
              )
            : rank;
        const density = densityAt(
          x + cellSize / 2,
          y + cellSize / 2,
          "edge-bottom",
          { width: 1200, height: 110 },
          0,
          motion,
        );
        if (density > threshold) {
          cells.push(`M${x} ${y + 20}h${cellSize}v${cellSize}h-${cellSize}z`);
        }
      }
    }
    path.setAttribute("d", cells.join(""));
    edge.replaceChildren(path);
  }
  firstRender = false;
};
const schedule = (force = false) => {
  if (force) forceRender = true;
  if (!frame) frame = requestAnimationFrame(render);
};
addEventListener("scroll", () => { if (!reduced.matches) schedule(); }, { passive: true });
addEventListener("resize", () => schedule(true), { passive: true });
matchStarPixels?.addEventListener("change", () => schedule(true));
reduced.addEventListener("change", () => schedule(true));
schedule(true);
