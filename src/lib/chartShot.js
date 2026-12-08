// A picture of a chart (8 Dec, the owner: "I can't find any way to screenshot
// the chart on DeltaMint"): Lightweight Charts' own screenshot of every pane
// (the candles, the indicators, the drawings, bubbles and profiles drawn on
// it) under a line naming the symbol, the timeframe and the moment.

/**
 * @param {HTMLCanvasElement} shot the chart's screenshot (chart.takeScreenshot())
 * @param {{ title: string, right?: string }} head
 * @returns {HTMLCanvasElement}
 */
export function withHeader(shot, { title, right = "DeltaMint" }) {
  const ratio = shot.width / Math.max(1, shot.clientWidth || shot.width);
  const h = Math.round(28 * (ratio || 1));
  const out = document.createElement("canvas");
  out.width = shot.width;
  out.height = shot.height + h;
  const g = out.getContext("2d");
  if (!g) return shot;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, out.width, out.height);
  g.fillStyle = "#0f172a";
  g.font = `600 ${Math.round(13 * (ratio || 1))}px system-ui, -apple-system, Segoe UI, sans-serif`;
  g.textBaseline = "middle";
  g.fillText(title, Math.round(10 * (ratio || 1)), h / 2);
  g.fillStyle = "#64748b";
  g.textAlign = "right";
  g.fillText(right, out.width - Math.round(10 * (ratio || 1)), h / 2);
  g.drawImage(shot, 0, h);
  return out;
}

/** The picture as a PNG file's contents. */
export const pngOf = (canvas) => new Promise((done) => canvas.toBlob((b) => done(b), "image/png"));

/** A file name for it: "NQ 1m 2026-11-19 0959.png". */
export function shotName(symbol, interval, at) {
  const d = new Date(at * 1000);
  const two = (n) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}${two(d.getMinutes())}`;
  return `${String(symbol).replace(/^\//, "")} ${interval} ${stamp}.png`.replace(/[\\/:*?"<>|]/g, "-");
}
