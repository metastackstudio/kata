export function pixelCellSize(canvas: HTMLCanvasElement | null): number {
  if (!canvas) return 10;
  const wasHidden = canvas.hidden;
  canvas.hidden = false;
  const size = canvas.getBoundingClientRect().width / canvas.width || 10;
  canvas.hidden = wasHidden;
  return size;
}
