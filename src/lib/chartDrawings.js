import { futuresSpec, FUTURES, PARENT, ticksBetween } from "../../supabase/functions/_shared/futuresSpecs.js";
// The terminal chart's drawings: trend lines, rays, horizontal and vertical
// lines, rectangles, Fibonacci retracements and measures.
//
// The owner, 24 Oct 2026: "Stay on Lightweight and add drawing tools".
// Lightweight Charts draws candles but has no drawing tools of its own; these
// are drawn on top of it (components/terminal/drawingLayer.js). This file is
// the arithmetic, kept pure so every rule is tested (chartDrawings.test.js).
//
// A drawing's points are stored as a moment and a price, never as pixels or
// bar numbers, so a line drawn on the 5-minute chart lands on the same prices
// and moments on the hourly one, and survives a reload.

export const TOOLS = [
  { id: "trend", label: "Trend line", points: 2 },
  { id: "ray", label: "Ray", points: 2 },
  { id: "hline", label: "Horizontal line", points: 1 },
  { id: "vline", label: "Vertical line", points: 1 },
  { id: "rect", label: "Rectangle", points: 2 },
  { id: "fib", label: "Fibonacci retracement", points: 2 },
  { id: "measure", label: "Measure", points: 2 },
  { id: "text", label: "Text", points: 1 }
];

// A text note's box on screen, estimated from its length at the 12px the layer
// draws in: wide enough to catch a click on any of it.
export const TEXT_MAX = 200;
export const textBox = (text) => ({ width: Math.max(24, String(text || "").length * 7 + 12), height: 20 });
export const pointsFor = (type) => TOOLS.find((t) => t.id === type)?.points ?? 2;

export const COLORS = ["#2563eb", "#059669", "#e11d48", "#d97706", "#7c3aed", "#0f172a"];
export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

/**
 * A moment as a bar position (a "logical" index, fractional).
 *
 * A candle covers its stretch of time, from its start (`times[i]`) to the
 * next start or `step` later, whichever comes first; on the chart it spans
 * i - 0.5 to i + 0.5. A moment sits where it falls inside its candle, so the
 * same moment lands in the same place against the candles at every interval
 * (3 Dec, the owner: "Trendlines cannot maintain their position with
 * multiple time frames"; a moment was put at the centre of the candle that
 * began before it, up to a whole candle off on a longer interval).
 * A moment between sessions (a night, a weekend) sits on the edge between the
 * candles either side, which touch on the chart. Before the first candle or
 * after the last, one candle per `step` seconds.
 */
export function timeToLogical(times, t, step) {
  const n = times.length;
  if (!n) return null;
  if (t < times[0]) return (t - times[0]) / step - 0.5;
  if (t >= times[n - 1]) return n - 1.5 + (t - times[n - 1]) / step;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid;
  }
  const w = Math.min(step, times[lo + 1] - times[lo]);
  return t - times[lo] < w ? lo - 0.5 + (t - times[lo]) / w : lo + 0.5;
}

/** The inverse: a bar position back to a moment, in whole seconds. */
export function logicalToTime(times, l, step) {
  const n = times.length;
  if (!n || !Number.isFinite(l)) return null;
  const i = Math.floor(l + 0.5);
  if (i < 0) return Math.round(times[0] + (l + 0.5) * step);
  if (i >= n - 1) return Math.round(times[n - 1] + (l - (n - 1) + 0.5) * step);
  const w = Math.min(step, times[i + 1] - times[i]);
  return Math.round(times[i] + (l - i + 0.5) * w);
}

/**
 * The retracement prices: 0 at the second point (where the move ended), 1 at
 * the first (where it started), as TradingView draws them, so 0.618 is the
 * 61.8% pullback of the move.
 */
export function fibLevels(a, b) {
  return FIB_LEVELS.map((level) => ({ level, price: b.price + (a.price - b.price) * level }));
}

/** What a measure reads: the change, the change in percent, the bars and the time between its points. */
export function measure(a, b, bars) {
  const change = b.price - a.price;
  return { change, pct: a.price ? change / a.price : null, bars: Math.round(bars), seconds: Math.abs(b.time - a.time) };
}

/**
 * What a move is worth on one futures contract and on its pair, the mini or
 * the micro (2 Dec, the owner: "calculate the R & R per contract in play,
 * Mini or Micro so I know my risk before opening"). Worked in whole ticks.
 * [{ root, usd }], the contract in play first; [] for anything else.
 */
export function moveDollars(from, to, contract) {
  const spec = contract ? futuresSpec(contract) : null;
  if (!spec) return [];
  const pair = PARENT[spec.root]
    ? FUTURES[PARENT[spec.root][0]]
    : Object.entries(PARENT).filter(([, [p]]) => p === spec.root).map(([r, [, n]]) => ({ s: FUTURES[r], n })).sort((a, b) => Number(b.n) - Number(a.n))[0]?.s;
  const usd = (s) => Math.abs(ticksBetween(from, to, s) * s.tickValue);
  return [spec, pair].filter(Boolean).map((s) => ({ root: s.root, usd: Math.round(usd(s) * 100) / 100 }));
}

export const usdText = (v) => `$${v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

export function durationText(seconds) {
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 48) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  return `${Math.round(h / 24)}d`;
}

/** The distance from a point to a segment (or, for a ray, to its line beyond b). */
export function distToSegment(px, py, ax, ay, bx, by, ray = false) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  let t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
  t = ray ? Math.max(0, t) : Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export const HANDLE_PX = 7;
export const LINE_PX = 5;

/**
 * What is under the pointer: the drawing, and which of its points (0 or 1) if
 * the pointer is on a handle, else null for the drawing's body. `xy` turns a
 * stored point into pixels. Topmost (latest) drawing first, as it is drawn last.
 */
export function hitTest(drawings, xy, x, y) {
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i];
    const a = xy(d.points[0]);
    const b = d.points[1] ? xy(d.points[1]) : null;
    if (!a) continue;
    if (d.type === "hline") {
      if (Math.abs(y - a.y) <= LINE_PX) return { id: d.id, handle: null };
      continue;
    }
    if (d.type === "vline") {
      if (Math.abs(x - a.x) <= LINE_PX) return { id: d.id, handle: null };
      continue;
    }
    if (d.type === "text") {
      const box = textBox(d.text);
      if (x >= a.x - 2 && x <= a.x + box.width && y >= a.y - box.height / 2 && y <= a.y + box.height / 2) return { id: d.id, handle: null };
      continue;
    }
    if (!b) continue;
    if (Math.hypot(x - a.x, y - a.y) <= HANDLE_PX) return { id: d.id, handle: 0 };
    if (Math.hypot(x - b.x, y - b.y) <= HANDLE_PX) return { id: d.id, handle: 1 };
    if (d.type === "trend" || d.type === "ray") {
      if (distToSegment(x, y, a.x, a.y, b.x, b.y, d.type === "ray") <= LINE_PX) return { id: d.id, handle: null };
      continue;
    }
    const left = Math.min(a.x, b.x);
    const right = Math.max(a.x, b.x);
    const top = Math.min(a.y, b.y);
    const bottom = Math.max(a.y, b.y);
    if (x >= left - LINE_PX && x <= right + LINE_PX && y >= top - LINE_PX && y <= bottom + LINE_PX) return { id: d.id, handle: null };
  }
  return null;
}

/**
 * A drawing moved: one point dragged (handle 0 or 1), or the whole drawing
 * shifted by the same price and the same number of bars (handle null).
 * Horizontal and vertical lines move along their one axis only.
 *
 * `bars` ({ times, step }, the chart's candle times): the shift is counted in
 * bars, as the chart lays them out, not in seconds. Shifted by seconds, a
 * drawing dragged across a night or a weekend, which has no bars, had one
 * point land in the gap and the other not, so it shrank, stretched or all but
 * vanished (19 Nov, the owner: "when i move or drag any drawing ... it gets
 * messing and starts disappear or getting larger or smaller"). Without
 * `bars` (or candles), by seconds.
 */
export function moveDrawing(d, handle, from, to, bars = null) {
  const dp = to.price - from.price;
  if (handle === 0 || handle === 1) {
    const points = d.points.map((p, i) => (i === handle ? { time: to.time, price: to.price } : p));
    return { ...d, points };
  }
  let moveTime = (t) => t + (to.time - from.time);
  const times = bars?.times;
  const step = bars?.step;
  if (times?.length && step > 0) {
    const shift = timeToLogical(times, to.time, step) - timeToLogical(times, from.time, step);
    if (Number.isFinite(shift)) moveTime = (t) => logicalToTime(times, timeToLogical(times, t, step) + shift, step);
  }
  const move = (p) => ({
    time: d.type === "hline" ? p.time : moveTime(p.time),
    price: d.type === "vline" ? p.price : p.price + dp
  });
  return { ...d, points: d.points.map(move) };
}

// ---------- saving ----------

const TYPES = new Set(TOOLS.map((t) => t.id));
const okPoint = (p) => p && Number.isFinite(p.time) && Number.isFinite(p.price);
export const DRAWINGS_MAX = 100;

/** Drawings read back from storage: anything malformed is dropped rather than drawn wrong. */
export function cleanDrawings(list) {
  return (Array.isArray(list) ? list : [])
    .filter((d) => d && typeof d.id === "string" && TYPES.has(d.type) && Array.isArray(d.points) &&
      d.points.length === pointsFor(d.type) && d.points.every(okPoint) &&
      (d.type !== "text" || (typeof d.text === "string" && d.text.trim())))
    .map((d) => ({
      id: d.id, type: d.type, points: d.points.map((p) => ({ time: p.time, price: p.price })), color: COLORS.includes(d.color) ? d.color : COLORS[0],
      ...(d.type === "text" ? { text: d.text.trim().slice(0, TEXT_MAX) } : {}),
      // Drawn in an indicator's pane: that indicator's id (none: on the price).
      ...(typeof d.pane === "string" && d.pane ? { pane: d.pane.slice(0, 64) } : {})
    }))
    .slice(-DRAWINGS_MAX);
}

export function readDrawings(raw, symbol) {
  try {
    return cleanDrawings(JSON.parse(raw)?.[symbol]);
  } catch {
    return [];
  }
}

export function writeDrawings(raw, symbol, drawings) {
  let all = {};
  try { all = JSON.parse(raw) || {}; } catch { all = {}; }
  if (drawings.length) all[symbol] = cleanDrawings(drawings);
  else delete all[symbol];
  return JSON.stringify(all);
}
