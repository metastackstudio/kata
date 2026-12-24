import { drawPixelStarStudy } from "./pixel-star-draw";

type Flank = "left" | "right";

const FLANK_KINDS: Record<Flank, number[]> = {
  left: [20, 6, 24],
  right: [21, 8, 4],
};

// Positions are deliberately asymmetric: two accents sit above the copy,
// while the others occupy different depths in the space beside it.
const PLACEMENTS: Record<Flank, { x: number; y: number; above?: boolean }[]> = {
  left: [
    { x: 0.16, y: -0.9, above: true },
    { x: 0.16, y: 0.28 },
    { x: 0.82, y: 0.78 },
  ],
  right: [
    { x: 0.72, y: 0.05 },
    { x: 0.12, y: 0.55 },
    { x: 0.78, y: -0.9, above: true },
  ],
};

function flankCanvases(side: Flank) {
  return [...document.querySelectorAll<HTMLCanvasElement>(`[data-chorus-backdrop="${side}"]`)]
    .sort((a, b) => Number(a.dataset.chorusSlot ?? 0) - Number(b.dataset.chorusSlot ?? 0));
}

export function initPixelChorusBackdrop(copy: HTMLElement) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const scrollTick = () => (reduced.matches ? 0 : Math.floor(scrollY / 28) % 12);

  const placeFlank = (side: Flank, canvases: HTMLCanvasElement[]) => {
    const copyRect = copy.getBoundingClientRect();
    const gap = Math.max(10, Math.min(28, innerWidth * 0.02));
    const onScreen = copyRect.bottom > 0 && copyRect.top < innerHeight;

    if (!onScreen) {
      canvases.forEach((canvas) => { canvas.hidden = true; });
      return;
    }

    canvases.forEach((canvas, index) => {
      // Unhide before measuring so a star can return after scrolling or resizing.
      canvas.hidden = false;
      const width = canvas.offsetWidth;
      const height = canvas.offsetHeight;
      const placement = PLACEMENTS[side][index];
      const available = side === "left" ? copyRect.left : innerWidth - copyRect.right;
      if (!placement || !width || !height || (!placement.above && available < width + gap)) {
        canvas.hidden = true;
        return;
      }

      const left = placement.above
        ? copyRect.left + copyRect.width * placement.x - width / 2
        : side === "left"
          ? gap + (available - width - gap) * placement.x
          : copyRect.right + gap + (available - width - gap) * placement.x;
      canvas.style.left = `${left}px`;
      canvas.style.top = `${copyRect.top + (placement.above ? height : copyRect.height) * placement.y}px`;
    });
  };

  const render = () => {
    const tick = scrollTick();

    (["left", "right"] as Flank[]).forEach((side, sideIndex) => {
      const canvases = flankCanvases(side);
      const kinds = FLANK_KINDS[side];
      canvases.forEach((canvas, slot) => {
        const ctx = canvas.getContext("2d");
        const kind = kinds[slot];
        if (!ctx || kind === undefined) return;
        drawPixelStarStudy(ctx, kind, tick + slot + sideIndex);
      });
      placeFlank(side, canvases);
    });
  };

  addEventListener("scroll", render, { passive: true });
  addEventListener("resize", render, { passive: true });
  reduced.addEventListener("change", render);
  render();
}
