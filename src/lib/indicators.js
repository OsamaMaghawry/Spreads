import { SESSION_LIST, sessionBlocks, tradingDayStarts, sessionTimes } from "./sessions.js";

// The terminal chart's indicators: moving averages, VWAP, Bollinger Bands on
// the price; RSI, MACD, Stochastic and ATR in panes of their own.
//
// The owner, 24 Oct 2026: "I want to add indicators EMA, MA, VWAP, MACD, RSI,
// Bollinger bands, etc...". The definitions are the standard ones every
// charting package uses, so a reading here matches the same reading on
// TradingView or a broker's platform: Wilder's smoothing for RSI and ATR, an
// EMA seeded with the simple average of its first period, population standard
// deviation for the bands, VWAP restarting each session. Pure, so every rule
// is tested (indicators.test.js); a value is null until enough bars exist.

export function sma(values, period) {
  const out = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

/** Exponential average, seeded with the simple average of the first `period` values. Nulls in, nulls skipped. */
export function ema(values, period) {
  const out = new Array(values.length).fill(null);
  const k = 2 / (period + 1);
  let prev = null;
  let seed = [];
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v === null || v === undefined) continue;
    if (prev === null) {
      seed.push(v);
      if (seed.length === period) {
        prev = seed.reduce((a, b) => a + b, 0) / period;
        out[i] = prev;
        seed = null;
      }
      continue;
    }
    prev = v * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function bollinger(values, period = 20, mult = 2) {
  const mid = sma(values, period);
  const upper = new Array(values.length).fill(null);
  const lower = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i++) {
    let sq = 0;
    for (let j = i - period + 1; j <= i; j++) sq += (values[j] - mid[i]) ** 2;
    const sd = Math.sqrt(sq / period);
    upper[i] = mid[i] + mult * sd;
    lower[i] = mid[i] - mult * sd;
  }
  return { mid, upper, lower };
}

/** Wilder's RSI: average gain over average loss, each smoothed by 1/period. */
export function rsi(values, period = 14) {
  const out = new Array(values.length).fill(null);
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < values.length; i++) {
    const ch = values[i] - values[i - 1];
    const g = Math.max(ch, 0);
    const l = Math.max(-ch, 0);
    if (i <= period) {
      gain += g;
      loss += l;
      if (i === period) { gain /= period; loss /= period; out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss); }
      continue;
    }
    gain = (gain * (period - 1) + g) / period;
    loss = (loss * (period - 1) + l) / period;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}

export function macd(values, fast = 12, slow = 26, signal = 9) {
  const f = ema(values, fast);
  const s = ema(values, slow);
  const line = values.map((_, i) => (f[i] !== null && s[i] !== null ? f[i] - s[i] : null));
  const sig = ema(line, signal);
  return { macd: line, signal: sig, hist: line.map((v, i) => (v !== null && sig[i] !== null ? v - sig[i] : null)) };
}

/** Slow stochastic: %K over `period`, smoothed by `smooth`; %D its `d`-bar average. */
export function stochastic(bars, period = 14, smooth = 3, d = 3) {
  const raw = bars.map((_, i) => {
    if (i < period - 1) return null;
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - period + 1; j <= i; j++) { hi = Math.max(hi, bars[j].high); lo = Math.min(lo, bars[j].low); }
    return hi === lo ? 50 : ((bars[i].close - lo) / (hi - lo)) * 100;
  });
  const k = smoothNullable(raw, smooth);
  return { k, d: smoothNullable(k, d) };
}

function smoothNullable(values, period) {
  const out = new Array(values.length).fill(null);
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) continue;
    const win = values.slice(i - period + 1, i + 1);
    if (win.some((v) => v === null)) continue;
    out[i] = win.reduce((a, b) => a + b, 0) / period;
  }
  return out;
}

/** Wilder's average true range. */
export function atr(bars, period = 14) {
  const out = new Array(bars.length).fill(null);
  let avg = 0;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const tr = i === 0 ? b.high - b.low : Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close));
    if (i < period) {
      avg += tr;
      if (i === period - 1) { avg /= period; out[i] = avg; }
      continue;
    }
    avg = (avg * (period - 1) + tr) / period;
    out[i] = avg;
  }
  return out;
}

/** Volume-weighted average price of the typical price, restarting whenever `sessionOf` changes. */
export function vwap(bars, sessionOf) {
  const out = new Array(bars.length).fill(null);
  let key = null;
  let pv = 0;
  let vol = 0;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const k = sessionOf(b.time);
    if (k !== key) { key = k; pv = 0; vol = 0; }
    const v = Number(b.volume) || 0;
    pv += ((b.high + b.low + b.close) / 3) * v;
    vol += v;
    out[i] = vol > 0 ? pv / vol : (b.high + b.low + b.close) / 3;
  }
  return out;
}

// ---------- volume: profile, anchored VWAP, relative volume ----------
//
// The owner, 30 Nov: "Can we build on DeltaMint Order Flow indicators like
// DeepCharts and Quantower". The part that needs no tick data comes first:
// these three read the chart's own candles. A candle's volume is spread evenly
// over the prices it traded between, so the profile is an estimate of volume
// at price, closer the shorter the candles; a footprint from every trade is
// the futures replay's (Databento's trades).

/**
 * Volume at price over `bars`: `rows` equal price bins from the lowest low to
 * the highest high, the point of control (the busiest bin) and the value
 * area (the bins around it holding `va` percent of the volume, grown a bin at
 * a time toward the busier side, as Market Profile does).
 */
export function volumeProfile(bars, rows = 60, va = 70) {
  const list = (Array.isArray(bars) ? bars : []).filter((b) => Number(b.volume) > 0 && b.high >= b.low);
  if (!list.length) return null;
  const lo = Math.min(...list.map((b) => b.low));
  const hi = Math.max(...list.map((b) => b.high));
  const n = Math.max(2, Math.round(rows));
  const step = hi > lo ? (hi - lo) / n : 1;
  const bins = new Array(n).fill(0);
  for (const b of list) {
    const v = Number(b.volume);
    if (b.high === b.low || hi === lo) { bins[Math.min(n - 1, Math.floor((b.close - lo) / step))] += v; continue; }
    const first = Math.max(0, Math.floor((b.low - lo) / step));
    const last = Math.min(n - 1, Math.floor((b.high - lo) / step - 1e-12));
    for (let k = first; k <= last; k++) {
      const top = Math.min(b.high, lo + (k + 1) * step);
      const bottom = Math.max(b.low, lo + k * step);
      if (top > bottom) bins[k] += v * (top - bottom) / (b.high - b.low);
    }
  }
  const total = bins.reduce((a, c) => a + c, 0);
  let poc = 0;
  for (let k = 1; k < n; k++) if (bins[k] > bins[poc]) poc = k;
  let a = poc, z = poc, inside = bins[poc];
  while (inside < total * va / 100 && (a > 0 || z < n - 1)) {
    const up = z < n - 1 ? bins[z + 1] : -1;
    const down = a > 0 ? bins[a - 1] : -1;
    if (up >= down) { z += 1; inside += up; } else { a -= 1; inside += down; }
  }
  return {
    low: lo, high: hi, step, total,
    bins: bins.map((v, k) => ({ from: lo + k * step, to: lo + (k + 1) * step, volume: v, inValue: k >= a && k <= z })),
    poc: lo + (poc + 0.5) * step, vah: lo + (z + 1) * step, val: lo + a * step
  };
}

// The developing value area's sessions, New York time (13 Dec, the owner,
// after the London tests: "put this indicator on the chart. Make it as an
// indicator, so I can try to train myself on it manually").
export const DVA_SESSIONS = { london: ["03:00", "09:30"], ny: ["09:30", "16:00"], asia: ["18:00", "03:00"], day: ["18:00", "17:00"] };
export const hmMinutes = (s) => { const [h, m] = String(s).split(":").map(Number); return (h || 0) * 60 + (m || 0); };

/**
 * Where moment `t` falls in a session that runs `start`-`end`, New York time:
 * { key, mins } (which session, minutes since it opened), or null outside it.
 * The same keys as developingValueArea.
 * @param {number} t @param {string} start @param {string} end
 */
export function sessionSlot(t, start, end) {
  const S = hmMinutes(start);
  const len = ((hmMinutes(end) - S + 1440) % 1440) || 1440;
  const local = t + nyOffset(t);
  const mins = ((Math.floor(local / 60) % 1440) + 1440) % 1440;
  const off = (mins - S + 1440) % 1440;
  if (off >= len) return null;
  return { key: Math.floor((local - S * 60) / 86400), mins: off };
}

/**
 * The value area as it builds through a session, candle by candle, from only
 * the candles so far: each candle's volume spread evenly over its range in
 * `step`-point rows; the point of control is the busiest row (the lowest on a
 * tie), and the value area grows from it a row at a time toward the busier
 * side until it holds `va` percent of the volume. The same arithmetic as the
 * research tests (market-data: deltamint/research/london_va_trades.py).
 * Outside the session every value is null, so each session draws apart.
 * @param {any[]} bars @param {{ start?: string, end?: string, va?: number, step?: number }} [o]
 */
export function developingValueArea(bars, { start = "03:00", end = "09:30", va = 70, step = 1 } = {}) {
  const n = bars.length;
  const val = new Array(n).fill(null), vah = new Array(n).fill(null), poc = new Array(n).fill(null);
  const S = hmMinutes(start);
  const len = ((hmMinutes(end) - S + 1440) % 1440) || 1440;
  const st = Number(step) > 0 ? Number(step) : 1;
  const share = Math.min(100, Math.max(1, Number(va) || 70)) / 100;
  let key = null, bins = new Map(), lo = Infinity, hi = -Infinity, total = 0;
  for (let i = 0; i < n; i++) {
    const b = bars[i];
    const local = b.time + nyOffset(b.time);
    const mins = ((Math.floor(local / 60) % 1440) + 1440) % 1440;
    if ((mins - S + 1440) % 1440 >= len) continue;
    const k = Math.floor((local - S * 60) / 86400);
    if (k !== key) { key = k; bins = new Map(); lo = Infinity; hi = -Infinity; total = 0; }
    const v = Number(b.volume) || 0;
    if (v > 0 && Number.isFinite(b.low) && Number.isFinite(b.high)) {
      const a = Math.floor(b.low / st + 1e-9);
      const z = Math.max(a, Math.floor(b.high / st + 1e-9));
      if (z - a <= 20000) {
        const per = v / (z - a + 1);
        for (let q = a; q <= z; q++) bins.set(q, (bins.get(q) || 0) + per);
        lo = Math.min(lo, a); hi = Math.max(hi, z); total += v;
      }
    }
    if (!(total > 0)) continue;
    const at = (q) => bins.get(q) || 0;
    let p = lo;
    for (let q = lo + 1; q <= hi; q++) if (at(q) > at(p)) p = q;
    let A = p, Z = p, got = at(p);
    while (got < share * total) {
      const up = Z + 1 <= hi ? at(Z + 1) : -1;
      const dn = A - 1 >= lo ? at(A - 1) : -1;
      if (up < 0 && dn < 0) break;
      if (up >= dn) { Z += 1; got += up; } else { A -= 1; got += dn; }
    }
    val[i] = A * st; vah[i] = (Z + 1) * st; poc[i] = p * st;
  }
  return { val, vah, poc };
}

/**
 * VWAP from an anchor: the day's (or week's) first candle, the highest high
 * or the lowest low among the candles; a null until the anchor.
 */
/** A candle's price by source: close, (H+L)/2, (H+L+C)/3 or OHLC/4. */
export function sourcePrice(b, src = "hlc3") {
  return src === "close" ? b.close : src === "hl2" ? (b.high + b.low) / 2 : src === "ohlc4" ? (b.open + b.high + b.low + b.close) / 4 : (b.high + b.low + b.close) / 3;
}

/**
 * VWAP over the candles flagged in `use` (all when absent), restarting where
 * `restart(i)` says, with its volume-weighted standard deviation for bands.
 * Returns { mid, sd } arrays (null before a start or on a candle left out).
 */
/** @param {any[]} bars @param {{ src?: string, restart?: (i: number) => boolean, from?: number, use?: ((i: number) => boolean) | null }} [o] */
export function vwapBands(bars, { src = "hlc3", restart = (i) => i < 0, from = 0, use = null } = {}) {
  const mid = new Array(bars.length).fill(null);
  const sd = new Array(bars.length).fill(null);
  let pv = 0, vol = 0, pv2 = 0;
  for (let i = Math.max(0, from); i < bars.length; i++) {
    if (restart(i)) { pv = 0; vol = 0; pv2 = 0; }
    if (use && !use(i)) continue;
    const b = bars[i];
    const v = Number(b.volume) || 0;
    const tp = sourcePrice(b, src);
    pv += tp * v; vol += v; pv2 += tp * tp * v;
    const m = vol > 0 ? pv / vol : tp;
    mid[i] = m;
    sd[i] = vol > 0 ? Math.sqrt(Math.max(0, pv2 / vol - m * m)) : 0;
  }
  return { mid, sd };
}

/**
 * Where an anchored VWAP starts: the latest day, week or month's first candle,
 * the highest high or lowest low, or the candle at a time picked; -1 for none.
 * @param {any[]} bars @param {string|number} [anchor] @param {(t: number) => any} [sessionOf]
 */
export function anchorIndex(bars, anchor = "week", sessionOf = (t) => Math.floor(t / 86400)) {
  if (!bars.length) return -1;
  let start = 0;
  if (anchor === "high") start = bars.reduce((m, b, i) => (b.high > bars[m].high ? i : m), 0);
  else if (anchor === "low") start = bars.reduce((m, b, i) => (b.low < bars[m].low ? i : m), 0);
  else if (anchor === "session") { const last = sessionOf(bars.at(-1).time); start = bars.findIndex((b) => sessionOf(b.time) === last); }
  else if (anchor === "month") {
    const mo = (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
    const last = mo(bars.at(-1).time);
    start = bars.findIndex((b) => mo(b.time) === last);
  } else if (typeof anchor === "number") {
    start = bars.findIndex((b) => b.time >= anchor);
    if (start < 0) return -1;
  } else if (anchor === "week") {
    const wk = (t) => { const d = new Date(t * 1000); const day = (d.getUTCDay() + 6) % 7; return Math.floor(t / 86400) - day; };
    const last = wk(bars.at(-1).time);
    start = bars.findIndex((b) => wk(b.time) === last);
  }
  return start;
}

/** @param {any[]} bars @param {string|number} [anchor] @param {(t: number) => any} [sessionOf] */
export function anchoredVwap(bars, anchor = "week", sessionOf = (t) => Math.floor(t / 86400)) {
  const out = new Array(bars.length).fill(null);
  const start = anchorIndex(bars, anchor, sessionOf);
  if (start < 0) return out;
  let pv = 0, vol = 0;
  for (let i = Math.max(0, start); i < bars.length; i++) {
    const b = bars[i];
    const v = Number(b.volume) || 0;
    pv += ((b.high + b.low + b.close) / 3) * v;
    vol += v;
    out[i] = vol > 0 ? pv / vol : (b.high + b.low + b.close) / 3;
  }
  return out;
}

/**
 * Relative volume: each candle's volume over the average of the candles at
 * the same time of day on the `days` sessions before it (1.0 is normal); a
 * null until one earlier session is loaded.
 */
/** @param {any[]} bars @param {number} [days] @param {(t: number) => any} [sessionOf] */
export function relativeVolume(bars, days = 10, sessionOf = (t) => Math.floor(t / 86400)) {
  const out = new Array(bars.length).fill(null);
  const seen = new Map();
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const slot = ((b.time % 86400) + 86400) % 86400;
    const past = seen.get(slot) || [];
    const prior = past.filter((x) => x.day !== sessionOf(b.time)).slice(-days);
    if (prior.length) {
      const avg = prior.reduce((a, x) => a + x.v, 0) / prior.length;
      out[i] = avg > 0 ? (Number(b.volume) || 0) / avg : null;
    }
    past.push({ day: sessionOf(b.time), v: Number(b.volume) || 0 });
    seen.set(slot, past);
  }
  return out;
}

// ---------- standard deviation channel ----------
//
// The owner, 18 Nov, with TradingView's "Std Dev Chn" on NVDA (length 500,
// close, +1 and +2 above, 3 and 4 below, lines extended right): "Can you
// create this indicator on the terminal?" The line is the least-squares fit
// through the last `length` values, and each band sits a number of standard
// deviations of the values around that line above or below it, worked out as
// TradingView's linear regression channel does (squared distances from the
// line over n - 1). Pearson's R says how closely the values follow the line.

/** A bar's value for a channel's source: close, open, high, low, hl2, hlc3 or ohlc4. */
export function sourceValue(bar, src = "close") {
  switch (src) {
    case "open": return bar.open;
    case "high": return bar.high;
    case "low": return bar.low;
    case "hl2": return (bar.high + bar.low) / 2;
    case "hlc3": return (bar.high + bar.low + bar.close) / 3;
    case "ohlc4": return (bar.open + bar.high + bar.low + bar.close) / 4;
    default: return bar.close;
  }
}

/**
 * The fit through the last `length` values (all of them when there are
 * fewer): `from` the index of the first value used, `start` the line's value
 * there, `slope` its change per bar, `sd` the standard deviation of the
 * values around it, `r` Pearson's R. Null with fewer than two values.
 */
export function regressionChannel(values, length) {
  const n = Math.min(Math.floor(Number(length)) || 0, values.length);
  if (n < 2) return null;
  const from = values.length - n;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const y = values[from + i];
    sx += i; sy += y; sxx += i * i; sxy += i * y;
  }
  const den = n * sxx - sx * sx;
  const slope = den ? (n * sxy - sx * sy) / den : 0;
  const start = (sy - slope * sx) / n;
  const meanY = sy / n;
  const meanLine = start + (slope * (n - 1)) / 2;
  let ss = 0;
  let syy = 0;
  let sll = 0;
  let syl = 0;
  for (let i = 0; i < n; i++) {
    const y = values[from + i];
    const l = start + slope * i;
    ss += (y - l) ** 2;
    syy += (y - meanY) ** 2;
    sll += (l - meanLine) ** 2;
    syl += (y - meanY) * (l - meanLine);
  }
  return { from, to: values.length - 1, length: n, start, slope, sd: Math.sqrt(ss / (n - 1)), r: syy && sll ? syl / Math.sqrt(syy * sll) : 0 };
}

// The channel's colours, as on the owner's TradingView chart: the line and
// the first band below in orange, the first band above in blue, the outer
// two in green, the inner space above and below lightly filled.
const CHANNEL = { mid: "#f59e0b", up1: "#3b82f6", up2: "#22c55e", dn1: "#f59e0b", dn2: "#22c55e", fillUp: "rgba(59, 130, 246, 0.08)", fillDown: "rgba(245, 158, 11, 0.08)" };

// ---------- the catalogue the chart offers ----------

// Each setting: key, label, value (its default), and how it is set: `type`
// "num" (a number; `blank` lets it be empty, meaning off), "seg" (one of
// `options`, each [value, label] or a value), "range" (a slider), "color",
// "tog" (on or off), "multi" (any of `options`); `tab` groups it in the
// settings window (components/terminal/IndicatorWindow.jsx), `unit` and
// `hint` say what it means. The window, the chart and the cleaning below all
// read this one list (1 Dec, the owner's approved settings design: "Very poor
// setting per each indicator").
const SRC = [["close", "Close"], ["hl2", "(H+L)/2"], ["hlc3", "(H+L+C)/3"], ["ohlc4", "OHLC/4"]];
const lineStyle = (width = 2) => [
  { key: "color", label: "Line", type: "color", value: null, tab: "Style" },
  { key: "width", label: "Width", type: "range", value: width, min: 1, max: 4, unit: "px", tab: "Style" }
];
// The delta dots' timeframes, each row picked from these (12 Dec, the owner:
// "When I put 60 minutes or 240 minutes ... it doesn't allow. And I wanted the
// daily, I want the weekly").
const DOT_TF_OPTIONS = [["1", "1m"], ["2", "2m"], ["3", "3m"], ["5", "5m"], ["10", "10m"], ["15", "15m"], ["30", "30m"], ["45", "45m"],
  ["60", "1h"], ["120", "2h"], ["180", "3h"], ["240", "4h"], ["D", "Daily"], ["W", "Weekly"], ["off", "Off"]];

export const INDICATORS = {
  sma: { label: "Moving average (SMA)", group: "Trend", pane: "price", params: [
    { key: "period", label: "Length", value: 50, min: 1, max: 2000, unit: "candles" },
    { key: "src", label: "Price", type: "seg", options: SRC, value: "close" }, ...lineStyle()] },
  ema: { label: "Exponential MA (EMA)", group: "Trend", pane: "price", params: [
    { key: "period", label: "Length", value: 21, min: 1, max: 2000, unit: "candles" },
    { key: "src", label: "Price", type: "seg", options: SRC, value: "close" }, ...lineStyle()] },
  vwap: { label: "VWAP", group: "Volume & order flow", pane: "price", params: [
    { key: "src", label: "Price", type: "seg", options: [["hlc3", "(H+L+C)/3"], ["close", "Close"], ["ohlc4", "OHLC/4"]], value: "hlc3" },
    { key: "ext", label: "Include pre-market and after hours", type: "tog", value: true },
    { key: "b1", label: "Band 1", value: "", blank: true, min: 0.25, max: 5, step: 0.25, unit: "std dev", tab: "Bands", hint: "Blank: off." },
    { key: "b2", label: "Band 2", value: "", blank: true, min: 0.25, max: 5, step: 0.25, unit: "std dev", tab: "Bands" },
    { key: "b3", label: "Band 3", value: "", blank: true, min: 0.25, max: 5, step: 0.25, unit: "std dev", tab: "Bands" },
    { key: "e1", label: "Envelope 1", value: "", blank: true, min: 0.05, max: 10, step: 0.05, unit: "%", tab: "Envelopes", hint: "A line this far above and below the VWAP, as a share of it. Blank: off." },
    { key: "e2", label: "Envelope 2", value: "", blank: true, min: 0.05, max: 10, step: 0.05, unit: "%", tab: "Envelopes" },
    { key: "e3", label: "Envelope 3", value: "", blank: true, min: 0.05, max: 10, step: 0.05, unit: "%", tab: "Envelopes" },
    ...lineStyle()] },
  avwap: { label: "Anchored VWAP", group: "Volume & order flow", pane: "price", params: [
    { key: "anchor", label: "Starts", type: "seg", options: [["session", "Each day"], ["week", "Each week"], ["month", "Each month"], ["high", "Highest high"], ["low", "Lowest low"], ["pick", "A candle I pick"]], value: "week",
      hint: "A candle I pick: right-click a candle, then Anchored VWAP from this candle." },
    { key: "at", label: "Picked candle", type: "hidden", value: 0 },
    { key: "src", label: "Price", type: "seg", options: [["hlc3", "(H+L+C)/3"], ["close", "Close"], ["ohlc4", "OHLC/4"]], value: "hlc3" },
    { key: "b1", label: "Band 1", value: "", blank: true, min: 0.25, max: 5, step: 0.25, unit: "std dev", tab: "Bands", hint: "Blank: off." },
    { key: "b2", label: "Band 2", value: "", blank: true, min: 0.25, max: 5, step: 0.25, unit: "std dev", tab: "Bands" },
    { key: "e1", label: "Envelope 1", value: "", blank: true, min: 0.05, max: 10, step: 0.05, unit: "%", tab: "Envelopes", hint: "A line this far above and below the VWAP, as a share of it. Blank: off." },
    { key: "e2", label: "Envelope 2", value: "", blank: true, min: 0.05, max: 10, step: 0.05, unit: "%", tab: "Envelopes" },
    { key: "e3", label: "Envelope 3", value: "", blank: true, min: 0.05, max: 10, step: 0.05, unit: "%", tab: "Envelopes" },
    ...lineStyle()] },
  // Drawn as one layer over the candles (profileLayer.js), not as lines.
  vp: { label: "Volume profile", group: "Volume & order flow", pane: "price", params: [
    { key: "range", label: "Profile of", type: "seg", options: [["day", "Each day"], ["today", "Today"], ["visible", "What's on screen"], ["days", "Last N days"]], value: "today", tab: "Range" },
    { key: "ndays", label: "Days", value: 5, min: 1, max: 30, unit: "days", tab: "Range", hint: "For Last N days: one profile over all of them." },
    { key: "hours", label: "Hours", type: "seg", options: [["all", "All"], ["regular", "Regular only"]], value: "all", tab: "Range" },
    { key: "rowby", label: "Rows by", type: "seg", options: [["count", "Number of rows"], ["ticks", "Price step"]], value: "count", tab: "Rows" },
    { key: "rows", label: "Rows", value: 40, min: 5, max: 300, unit: "rows", tab: "Rows" },
    { key: "tick", label: "Price step", value: 0.05, min: 0.01, max: 100, step: 0.01, unit: "$", tab: "Rows" },
    { key: "split", label: "Each row shows", type: "seg", options: [["total", "Total"], ["bs", "Buys | sells"], ["delta", "Delta"]], value: "total", tab: "Rows",
      hint: "Buys and sells come from the share's trades (as the bubbles), the latest day only: every exchange 15 minutes late, or IEX's." },
    { key: "va", label: "Value area", type: "range", value: 70, min: 50, max: 95, unit: "%", tab: "Levels" },
    { key: "poc", label: "Point of control", type: "tog", value: true, tab: "Levels" },
    { key: "vahl", label: "Value area high and low", type: "tog", value: true, tab: "Levels" },
    { key: "naked", label: "Extend untested points of control from earlier days", type: "tog", value: false, tab: "Levels" },
    { key: "side", label: "Side", type: "seg", options: [["right", "Right"], ["left", "Left"]], value: "right", tab: "Style" },
    { key: "width", label: "Width", type: "range", value: 25, min: 10, max: 60, unit: "% of the chart", tab: "Style" },
    { key: "cin", label: "Value area", type: "color", value: "#534ab7", tab: "Style" },
    { key: "cout", label: "Outside", type: "color", value: "#94a3b8", tab: "Style" },
    { key: "cpoc", label: "Point of control", type: "color", value: "#7c3aed", tab: "Style" },
    { key: "op", label: "Fill", type: "range", value: 35, min: 10, max: 90, unit: "%", tab: "Style" }] },
  // 3 Dec, the owner: "separate between sessions in Replay futures, NY, London, etc." (lib/sessions.js).
  sessions: { label: "Sessions (Tokyo, London, New York)", group: "Time", pane: "price", params: [
    ...SESSION_LIST.flatMap((x) => [
      { key: x.key, label: `Show ${x.label}`, type: "tog", value: true, tab: x.label },
      { key: `${x.key}s`, label: "Opens", type: "time", value: x.start, tab: x.label, hint: `${x.label} time: summer time follows ${x.label}'s.` },
      { key: `${x.key}e`, label: "Closes", type: "time", value: x.end, tab: x.label },
      { key: `${x.key}c`, label: "Colour", type: "color", value: x.color, tab: x.label }
    ]),
    { key: "fill", label: "Shade each session", type: "tog", value: true, tab: "Show" },
    { key: "op", label: "Shade", type: "range", value: 8, min: 3, max: 30, unit: "%", tab: "Show" },
    { key: "names", label: "Name at the top of each session", type: "tog", value: true, tab: "Show" },
    { key: "hl", label: "Each session's high and low", type: "tog", value: false, tab: "Show" },
    { key: "opens", label: "A line where each session opens", type: "tog", value: false, tab: "Show" },
    { key: "days", label: "A line where each futures trading day begins (18:00 New York)", type: "tog", value: true, tab: "Show" },
    // 3 Dec, the owner: "I need to know the next session which is not on the chart".
    { key: "ahead", label: "The coming sessions, past the last candle", type: "tog", value: true, tab: "Show" },
    { key: "clock", label: "Now and next, with the time to each (top right)", type: "tog", value: true, tab: "Show" }] },
  // 13 Dec, the owner: the London tests' value area as an indicator, to trade it by eye.
  dva: { label: "Developing value area", group: "Volume & order flow", pane: "price", params: [
    { key: "sess", label: "Session", type: "seg", options: [["london", "London"], ["ny", "New York"], ["asia", "Asia"], ["day", "Whole day"], ["custom", "Custom"]], value: "london",
      hint: "New York time. London 3:00-9:30, New York 9:30-16:00, Asia 18:00-3:00, whole day from 18:00. The value area starts again with each session." },
    { key: "from", label: "From", type: "time", value: "03:00", tab: "Custom hours", hint: "New York time. Used when Session is Custom." },
    { key: "to", label: "To", type: "time", value: "09:30", tab: "Custom hours" },
    { key: "va", label: "Value area", type: "range", value: 70, min: 50, max: 95, unit: "%" },
    { key: "step", label: "Price step", value: 1, min: 0.01, max: 100, step: 0.01, unit: "points", hint: "Each row of the profile. 1 for NQ and ES; about 0.05 for a share." },
    { key: "poc", label: "Point of control", type: "tog", value: true },
    { key: "half", label: "Projected box", value: 65, blank: true, min: 1, max: 5000, unit: "points", tab: "Box",
      hint: "The middle of the value area plus and minus this many points, or the value area's own edges when it is wider. 65 is about half of London's usual value area on NQ. Blank: off." },
    { key: "cva", label: "Value area high and low", type: "color", value: "#2563eb", tab: "Style" },
    { key: "cpoc", label: "Point of control", type: "color", value: "#d97706", tab: "Style" },
    { key: "cbox", label: "Projected box", type: "color", value: "#7c3aed", tab: "Style" },
    { key: "width", label: "Width", type: "range", value: 2, min: 1, max: 4, unit: "px", tab: "Style" }] },
  rvol: { label: "Relative volume", group: "Volume & order flow", pane: "own", params: [
    { key: "days", label: "Compared with", value: 10, min: 1, max: 30, unit: "days" },
    { key: "hi", label: "Highlight from", value: 2, min: 1, max: 20, step: 0.5, unit: "× normal" }] },
  // From the share's trades (functions/terminal "flow", _shared/orderFlow.js):
  // `flow` marks the ones that need them read.
  delta: { label: "Delta (buys − sells)", group: "Volume & order flow", pane: "own", flow: true, params: [
    { key: "minf", label: "Count trades from", value: "", blank: true, min: 1, max: 10000000, unit: "shares", hint: "Blank: every trade. A size here gives the delta of the larger trades only." },
    { key: "cup", label: "Buyers ahead", type: "color", value: "#059669", tab: "Style" },
    { key: "cdown", label: "Sellers ahead", type: "color", value: "#e11d48", tab: "Style" }] },
  cvd: { label: "Cumulative delta", group: "Volume & order flow", pane: "own", flow: true, params: [
    // 3 Dec, the owner: "make the Cumulative not restart from the next day or new session".
    { key: "reset", label: "Starts", type: "seg", options: [["day", "Each day"], ["visible", "On screen"], ["never", "Never (runs on)"]], value: "day",
      hint: "Never: one running total from the first candle with trades, across every day and session." },
    { key: "minf", label: "Count trades from", value: "", blank: true, min: 1, max: 10000000, unit: "shares", hint: "Blank: every trade." },
    // 2 Dec, the owner: "make the cumulative delta candles and ... add Moving Average to it".
    { key: "style", label: "Draw as", type: "seg", options: [["line", "Line"], ["candles", "Candles"]], value: "line", tab: "Style",
      hint: "Candles: each candle opens where the delta stood, closes where it ended, and its wicks reach the highest and lowest it went within the candle." },
    { key: "cup", label: "Candle up", type: "color", value: "#059669", tab: "Style" },
    { key: "cdown", label: "Candle down", type: "color", value: "#e11d48", tab: "Style" },
    { key: "ma", label: "Length", value: "", blank: true, min: 1, max: 500, unit: "candles", tab: "Moving average", hint: "A moving average of the cumulative delta. Blank: off." },
    { key: "matype", label: "Kind", type: "seg", options: [["ema", "Exponential"], ["sma", "Simple"]], value: "ema", tab: "Moving average" },
    { key: "macolor", label: "Colour", type: "color", value: "#d97706", tab: "Moving average" },
    ...lineStyle()] },
  // 13 Dec, the owner: "Add the multiple time frame dots": five rows under
  // the candles, one dot per candle, green when that timeframe's candle so far
  // has more buying than selling, red when more selling.
  ddots: { label: "Delta dots", group: "Volume & order flow", pane: "own", flow: true, params: [
    { key: "t1", label: "Row 1", type: "select", options: DOT_TF_OPTIONS, value: "5" },
    { key: "t2", label: "Row 2", type: "select", options: DOT_TF_OPTIONS, value: "15" },
    { key: "t3", label: "Row 3", type: "select", options: DOT_TF_OPTIONS, value: "60" },
    { key: "t4", label: "Row 4", type: "select", options: DOT_TF_OPTIONS, value: "240" },
    { key: "t5", label: "Row 5", type: "select", options: DOT_TF_OPTIONS, value: "D",
      hint: "Each row: green when that timeframe's candle so far has more buying than selling, red when more selling. Hours count from the session's open; Daily and Weekly follow the trading session (futures: from 6 pm New York). A row shorter than this chart's candles stays empty." },
    { key: "cup", label: "Buyers ahead", type: "color", value: "#059669", tab: "Style" },
    { key: "cdown", label: "Sellers ahead", type: "color", value: "#e11d48", tab: "Style" }] },
  bubbles: { label: "Big trades (bubbles)", group: "Volume & order flow", pane: "price", flow: true, params: [
    { key: "measure", label: "Size in", type: "seg", options: [["shares", "Shares"], ["dollars", "Dollars"], ["pctbar", "% of candle volume"], ["count", "Number of trades"]], value: "shares", tab: "Filters",
      hint: "Number of trades: how many prints made the order, joined as one under Aggregation (a sweep across exchanges, or one futures order filling many). With Each print, every bubble is one trade." },
    { key: "min", label: "From", value: 5000, min: 0, max: 1000000000, tab: "Filters", unit: "measure", hint: "Trades at or above this show." },
    { key: "max", label: "Up to", value: "", blank: true, min: 0, max: 1000000000, tab: "Filters", unit: "measure", hint: "Blank: no upper limit. Set one to see a band, e.g. 5,000 to 20,000." },
    { key: "auto", label: "Or the biggest", type: "seg", options: [["off", "Off"], ["top1", "Top 1%"], ["top5", "Top 5%"], ["x5", "5× average trade"]], value: "off", tab: "Filters",
      hint: "Instead of a fixed size: the largest trades of the day, so it adapts to each stock." },
    { key: "side", label: "Side", type: "seg", options: [["both", "Both"], ["buy", "Buys only"], ["sell", "Sells only"]], value: "both", tab: "Filters" },
    { key: "session", label: "Hours", type: "seg", options: [["all", "All"], ["regular", "Regular"], ["ext", "Pre and after"]], value: "all", tab: "Filters" },
    { key: "perbar", label: "At most per candle", value: "", blank: true, min: 1, max: 100, unit: "bubbles", tab: "Filters", hint: "Blank: all. Keeps a busy candle readable." },
    { key: "odd", label: "Leave out odd lots (under 100 shares)", type: "tog", value: true, tab: "Filters" },
    { key: "late", label: "Leave out late and out-of-sequence prints", type: "tog", value: true, tab: "Filters" },
    { key: "agg", label: "Count as one trade", type: "seg", options: [["none", "Each print"], ["sweep", "Same side within"]], value: "sweep", tab: "Aggregation",
      hint: "A sweep across exchanges prints many small trades at once; joined, it shows as the one big order it was." },
    { key: "aggms", label: "Within", value: 50, min: 1, max: 2000, unit: "ms", tab: "Aggregation" },
    { key: "aggpx", label: "Price", type: "seg", options: [["any", "Any price"], ["same", "Same price"]], value: "any", tab: "Aggregation" },
    { key: "scale", label: "Bubble size grows with", type: "seg", options: [["sqrt", "Square root"], ["linear", "Size"], ["log", "Log"]], value: "sqrt", tab: "Style", hint: "Square root: the area matches the size." },
    { key: "maxd", label: "Largest bubble", type: "range", value: 36, min: 12, max: 80, unit: "px", tab: "Style" },
    { key: "mind", label: "Smallest bubble", type: "range", value: 6, min: 2, max: 20, unit: "px", tab: "Style" },
    // 2 Dec, the owner: "The big bubble need to be adaptive with sizes and colors".
    { key: "fit", label: "Sizes measured against", type: "seg", options: [["screen", "What's on screen"], ["all", "Everything loaded"]], value: "screen", tab: "Style",
      hint: "What's on screen: the biggest trade in view gets the largest bubble, so the sizes re-scale as you scroll and zoom." },
    { key: "zoom", label: "Smaller when zoomed out", type: "tog", value: true, tab: "Style", hint: "The largest bubble kept to a few candles wide." },
    { key: "shade", label: "Colour", type: "seg", options: [["size", "Deeper for bigger"], ["flat", "One shade"]], value: "size", tab: "Style",
      hint: "Deeper for bigger: small trades pale and see-through, the biggest deep and solid." },
    { key: "op", label: "Fill", type: "range", value: 30, min: 5, max: 90, unit: "%", tab: "Style" },
    { key: "cbuy", label: "Buys", type: "color", value: "#059669", tab: "Style" },
    { key: "csell", label: "Sells", type: "color", value: "#e11d48", tab: "Style" },
    { key: "label", label: "Show the size inside", type: "seg", options: [["off", "Off"], ["big", "Biggest only"], ["all", "All"]], value: "big", tab: "Style" },
    { key: "place", label: "Place at", type: "seg", options: [["time", "When it printed"], ["mid", "Candle centre"]], value: "time", tab: "Style" },
    { key: "tf", label: "Timeframes", type: "multi", options: ["1Min", "2Min", "3Min", "5Min", "10Min", "15Min", "30Min", "1Hour"], value: ["1Min", "2Min", "3Min", "5Min", "10Min", "15Min"], tab: "Show on" }] },
  bb: { label: "Bollinger Bands", group: "Trend", pane: "price", params: [
    { key: "period", label: "Length", value: 20, min: 2, max: 2000 }, { key: "mult", label: "Std dev", value: 2, min: 0.5, max: 5, step: 0.5 },
    { key: "color", label: "Lines", type: "color", value: null, tab: "Style" }] },
  rsi: { label: "RSI", group: "Oscillators", pane: "own", params: [
    { key: "period", label: "Length", value: 14, min: 2, max: 1000 }, { key: "ob", label: "Overbought", value: 70, min: 50, max: 100 }, { key: "os", label: "Oversold", value: 30, min: 0, max: 50 },
    { key: "color", label: "Line", type: "color", value: "#7c3aed", tab: "Style" }] },
  // 13 Dec, the owner: "Hurst Exponent, Auto Correlation ... with the
  // corresponding setups inside each one as per the best practice". Both read
  // the market's regime: moves that carry on (trending) or turn back
  // (mean-reverting). Context for which playbook fits, not entry signals.
  hurst: { label: "Hurst exponent", group: "Market regime", pane: "own", params: [
    { key: "period", label: "Length", value: 100, min: 16, max: 2000, unit: "candles",
      hint: "How many candles each reading looks back over. Under about 100 the estimate gets noisy; 100-200 is the usual range." },
    { key: "maxlag", label: "Max lag", value: 20, min: 4, max: 500, unit: "candles",
      hint: "The longest span compared (2 candles up to this). Keep it under a quarter of the length." },
    { key: "smooth", label: "Smoothing", value: 1, min: 1, max: 50, unit: "candles", hint: "An average over this many readings; 1 for none." },
    { key: "trend", label: "Trending above", value: 0.55, min: 0.5, max: 0.9, step: 0.01,
      hint: "H above 0.5: moves tend to carry on. The estimate is noisy, so the usual practice is a dead zone around 0.5." },
    { key: "revert", label: "Mean-reverting below", value: 0.45, min: 0.1, max: 0.5, step: 0.01, hint: "H below 0.5: moves tend to turn back." },
    { key: "cup", label: "Trending", type: "color", value: "#059669", tab: "Style" },
    { key: "cmid", label: "Random", type: "color", value: "#94a3b8", tab: "Style" },
    { key: "cdown", label: "Mean-reverting", type: "color", value: "#e11d48", tab: "Style" }] },
  acf: { label: "Autocorrelation", group: "Market regime", pane: "own", params: [
    { key: "lag", label: "Lag", value: 1, min: 1, max: 500, unit: "candles",
      hint: "Each candle's return against the one this many candles before. Lag 1 is the usual: does the last move carry on or turn back?" },
    { key: "period", label: "Window", value: 60, min: 5, max: 2000, unit: "candles",
      hint: "How many pairs of returns each reading uses. Short (5-20): catches a pullback inside a move, but jumpy, with wide noise bands. Long (60+): steadier, reads the move's character." },
    { key: "conf", label: "Noise bands", type: "seg", options: [["90", "90%"], ["95", "95%"], ["99", "99%"]], value: "95",
      hint: "Inside the bands the value is what pure noise gives (±z/√window). Only outside them does it mean something." },
    { key: "cup", label: "Momentum", type: "color", value: "#059669", tab: "Style" },
    { key: "cmid", label: "Within noise", type: "color", value: "#94a3b8", tab: "Style" },
    { key: "cdown", label: "Mean-reverting", type: "color", value: "#e11d48", tab: "Style" }] },
  macd: { label: "MACD", group: "Oscillators", pane: "own", params: [{ key: "fast", label: "Fast", value: 12, min: 1, max: 1000 }, { key: "slow", label: "Slow", value: 26, min: 2, max: 2000 }, { key: "signal", label: "Signal", value: 9, min: 1, max: 1000 }] },
  stoch: { label: "Stochastic", group: "Oscillators", pane: "own", params: [{ key: "period", label: "%K", value: 14, min: 1, max: 1000 }, { key: "smooth", label: "Smooth", value: 3, min: 1, max: 50 }, { key: "d", label: "%D", value: 3, min: 1, max: 50 }] },
  atr: { label: "ATR", group: "Oscillators", pane: "own", params: [
    { key: "period", label: "Length", value: 14, min: 1, max: 1000 },
    // 3 Dec, the owner: "I need the ATR to be candles and to add MA same as the Cumulative Delta".
    { key: "style", label: "Draw as", type: "seg", options: [["line", "Line"], ["candles", "Candles"]], value: "line", tab: "Style",
      hint: "Candles: each opens at the ATR before it and closes at its own (up: the range widening, down: narrowing); its wick reaches the candle's own true range." },
    { key: "cup", label: "Candle up", type: "color", value: "#059669", tab: "Style" },
    { key: "cdown", label: "Candle down", type: "color", value: "#e11d48", tab: "Style" },
    { key: "color", label: "Line", type: "color", value: "#0891b2", tab: "Style" },
    { key: "ma", label: "Length", value: "", blank: true, min: 1, max: 500, unit: "candles", tab: "Moving average", hint: "A moving average of the ATR. Blank: off." },
    { key: "matype", label: "Kind", type: "seg", options: [["ema", "Exponential"], ["sma", "Simple"]], value: "ema", tab: "Moving average" },
    { key: "macolor", label: "Colour", type: "color", value: "#d97706", tab: "Moving average" }] },
  // Drawn as one layer over the candles (components/terminal/channelLayer.js),
  // not as lines, so it can run past the last candle to the chart's edge.
  // Bands at 1 and 2 standard deviations each side unless set otherwise
  // (18 Nov, the owner: "make it the default boundaries 1 - 2 & 1 - 2"), as
  // the scanner's channel screens use (lib/screener.js).
  sdc: {
    label: "Std dev channel", group: "Trend", pane: "price", params: [
      { key: "length", label: "Length", hint: "Bars in the fit", value: 500, min: 2, max: 5000 },
      { key: "src", label: "Source", value: "close", options: ["close", "open", "high", "low", "hl2", "hlc3", "ohlc4"] },
      { key: "up1", label: "+1", hint: "Upper band 1, in standard deviations (0: off)", value: 1, min: 0, max: 10, step: 0.5 },
      { key: "up2", label: "+2", hint: "Upper band 2, in standard deviations (0: off)", value: 2, min: 0, max: 10, step: 0.5 },
      { key: "dn1", label: "−1", hint: "Lower band 1, in standard deviations (0: off)", value: 1, min: 0, max: 10, step: 0.5 },
      { key: "dn2", label: "−2", hint: "Lower band 2, in standard deviations (0: off)", value: 2, min: 0, max: 10, step: 0.5 },
      { key: "extend", label: "Extend", hint: "Lines past the fit: right, both ways or none", value: "right", options: ["right", "both", "none"] }
    ]
  }
};

/** A setting's kind, read from its definition. */
export const paramType = (p) => p.type || (p.options ? "seg" : "num");
/** A setting's choices as [value, label]. */
export const paramOptions = (p) => (p.options || []).map((o) => (Array.isArray(o) ? o : [o, o]));

// Line colours: each new average takes the next, so EMA 9 and EMA 21 differ.
export const LINE_COLORS = ["#2563eb", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#65a30d"];

export function defaultParams(type) {
  return Object.fromEntries((INDICATORS[type]?.params || []).map((p) => [p.key, p.value]));
}

// A number outside the range goes to the nearest end of it, not back to the
// default (13 Dec: typing 10 for Hurst's length put it back to 100).
const clampInt = (v, lo, hi, fallback) => {
  const n = v === null || v === undefined || v === "" ? NaN : Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};
// A setting that may be a fraction or zero (a band's deviations; 0 turns it off).
const clampNum = (v, lo, hi, fallback) => {
  const n = v === null || v === undefined || v === "" ? NaN : Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

/** One setting as stored: within its limits, else its default. */
/** A number setting's allowed range, [lowest, highest], or null for other kinds. */
export function paramRange(p) {
  const t = paramType(p);
  if (["seg", "select", "tog", "color", "multi", "hidden", "time"].includes(t)) return null;
  if (p.key === "mult") return [0.5, 5];
  if ((p.step && p.step < 1) || t === "range") return [p.min ?? 0, p.max ?? 10];
  return [p.min ?? 1, p.max ?? 500];
}

export function cleanParam(p, v) {
  const t = paramType(p);
  if (t === "seg") return paramOptions(p).some(([o]) => o === v) ? v : p.value;
  // A list of choices; an older number kept as its text when it is one of them.
  if (t === "select") return paramOptions(p).some(([o]) => o === String(v)) ? String(v) : p.value;
  if (t === "tog") return typeof v === "boolean" ? v : p.value;
  if (t === "color") return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : p.value;
  if (t === "multi") return Array.isArray(v) ? v.filter((o) => paramOptions(p).some(([k]) => k === o)) : p.value;
  if (t === "hidden") return Number.isFinite(Number(v)) ? Number(v) : p.value;
  if (t === "time") return typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : p.value;
  if (p.blank && (v === "" || v === null || v === undefined)) return "";
  if (p.key === "mult") return Math.min(5, Math.max(0.5, Number(v) || p.value));
  if ((p.step && p.step < 1) || t === "range") return clampNum(v, p.min ?? 0, p.max ?? 10, p.value);
  return clampInt(v, p.min ?? 1, p.max ?? 500, p.value);
}

/** The indicator list read back from storage: unknown types dropped, periods kept within sense. */
// How many indicators a chart keeps. It was 12, and the cleaning cut the rest
// without a word: a 13th indicator vanished on the next timeframe change or
// reload (12 Dec, the owner: "the dots disappears when I change the time frames").
export const MAX_INDICATORS = 40;

export function cleanIndicators(list) {
  return (Array.isArray(list) ? list : [])
    .filter((x) => x && INDICATORS[x.type] && typeof x.id === "string")
    .slice(0, MAX_INDICATORS)
    .map((x) => {
      const params = {};
      for (const p of INDICATORS[x.type].params) params[p.key] = cleanParam(p, x.params?.[p.key]);
      // `hidden`: kept with its settings, off the chart (10 Nov, the owner:
      // "not to delete the moving average or the indicator, just to hide it").
      return { id: x.id, type: x.type, params, color: LINE_COLORS.includes(x.color) ? x.color : LINE_COLORS[0], ...(x.hidden === true ? { hidden: true } : {}) };
    });
}

/** A delta dots row's name: "5m", "4h", "D", "W", or "" when off. */
export const dotName = (tf) => {
  const v = String(tf);
  if (v === "D" || v === "W") return v;
  const m = Number(v);
  if (!(m > 0)) return "";
  return m >= 60 && m % 60 === 0 ? `${m / 60}h` : `${m}m`;
};

// New York's offset from UTC at moment t, read once an hour.
const nyFmt = typeof Intl !== "undefined" ? new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }) : null;
const nyCache = new Map();
function nyOffset(t) {
  const h = Math.floor(t / 3600);
  let x = nyCache.get(h);
  if (x === undefined) {
    const p = Object.fromEntries(nyFmt.formatToParts(new Date(h * 3600 * 1000)).map((q) => [q.type, q.value]));
    x = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) / 1000 - h * 3600;
    if (nyCache.size > 20000) nyCache.clear();
    nyCache.set(h, x);
  }
  return x;
}

/**
 * Which candle of timeframe `tf` moment t falls in, as a number. Minutes under
 * an hour go by the clock; hours count from the session's open (futures 6 pm
 * New York, shares 9:30); Daily is the trading day (futures from 6 pm New
 * York), Weekly the trading week (from Monday's, futures Sunday 6 pm).
 * @param {number} t @param {string|number} tf @param {boolean} futures
 */
export function dotBucket(t, tf, futures = true) {
  const v = String(tf);
  const w = Number(v) * 60;
  if (w > 0 && w < 3600) return Math.floor(t / w);
  // New York wall-clock seconds, moved so a futures session's 6 pm counts as its day's start.
  const local = t + nyOffset(t) + (futures ? 6 * 3600 : 0);
  const day = Math.floor(local / 86400);
  if (v === "D") return day;
  // 1 Jan 1970 was a Thursday, so day + 3 is a whole number of weeks after a Monday.
  if (v === "W") return Math.floor((day + 3) / 7);
  const open = futures ? 0 : 9.5 * 3600;
  return day * 1000 + Math.floor((local - day * 86400 - open) / w);
}

/** How long a delta dots row's candle is, in seconds (0 when off). */
export const dotSeconds = (tf) => (String(tf) === "D" ? 86400 : String(tf) === "W" ? 604800 : Number(tf) > 0 ? Number(tf) * 60 : 0);

/**
 * The delta dots: for each row's timeframe, at each candle, the delta of that
 * timeframe's candle so far (from its open to this candle's end), as a dot on
 * its own row (row 1 at the top), green or red. A row that is off, or shorter
 * than this chart's candles, stays empty.
 * @param {any} p @param {any[]} bars @param {any} extra
 */
export function deltaDots(p, bars, extra = {}) {
  // The flow itself, oldest first (extra.flowRaw), else what was put on the chart's candles.
  const F = (extra.flowRaw && extra.flowRaw.length ? extra.flowRaw : extra.flow?.bars || []).slice().sort((a, b) => a.time - b.time);
  const step = Number(extra.step) || 60;
  const fut = extra.futures !== false;
  const up = p.cup || "#059669", down = p.cdown || "#e11d48";
  return [p.t1, p.t2, p.t3, p.t4, p.t5].map((tf, row) => {
    const y = 5 - row;
    const data = [];
    if (dotSeconds(tf) >= step) {
      let i = 0, bucket = null, sum = 0;
      for (const b of bars) {
        // Every trade up to this candle's end, each row's candle summed from its own open.
        let seen = false;
        while (i < F.length && F[i].time < b.time + step) {
          const k = dotBucket(F[i].time, tf, fut);
          if (k !== bucket) { bucket = k; sum = 0; }
          sum += F[i].delta || 0;
          if (F[i].time >= b.time) seen = true;
          i++;
        }
        if (!seen || bucket !== dotBucket(b.time, tf, fut)) continue;
        data.push({ time: b.time, value: y, color: sum > 0 ? up : sum < 0 ? down : "#94a3b8" });
      }
    }
    return { key: dotName(tf), color: up, kind: "dots", data };
  });
}

/**
 * The delta dots at one moment: for each timeframe, the delta of its candle so
 * far, up to `now`, from the same flow the chart's delta dots read, so the
 * dots over the chart match the indicator's last column (12 Dec, the owner, on
 * a 10s chart: "I see in the indicator 2 greens while the one above is all red").
 * Rows that are off are left out.
 * @param {any[]} flowBars @param {number} now @param {(string|number)[]} tfs @param {boolean} [futures]
 */
export function dotsAt(flowBars, now, tfs, futures = true) {
  return tfs.filter((tf) => dotName(tf)).map((tf) => {
    const k = dotBucket(now, tf, futures);
    let delta = 0;
    // Oldest first: back from the end, through this candle only.
    const bars = flowBars || [];
    for (let i = bars.length - 1; i >= 0; i--) {
      const f = bars[i];
      if (f.time > now) continue;
      if (dotBucket(f.time, tf, futures) !== k) break;
      delta += f.delta || 0;
    }
    return { name: dotName(tf), delta, side: delta > 0 ? "buy" : delta < 0 ? "sell" : "flat" };
  });
}

export function indicatorLabel(x) {
  const p = x.params || {};
  switch (x.type) {
    case "sma": return `SMA ${p.period}`;
    case "ema": return `EMA ${p.period}`;
    case "vwap": return "VWAP";
    case "avwap": return `AVWAP ${{ session: "day", week: "week", month: "month", high: "high", low: "low", pick: "picked" }[p.anchor] || p.anchor}`;
    case "vp": return `Volume profile ${{ day: "each day", today: "today", visible: "on screen", days: `${p.ndays} days` }[p.range] || p.range}`;
    case "dva": return `Value area ${p.sess === "custom" ? `${p.from}-${p.to}` : { london: "London", ny: "New York", asia: "Asia", day: "day" }[p.sess] || p.sess}${p.half ? ` ± ${p.half}` : ""}`;
    case "rvol": return `RVOL ${p.days}`;
    case "sessions": return "Sessions";
    case "delta": return "Delta";
    case "cvd": return "Cum. delta";
    case "ddots": return `Delta dots ${[p.t1, p.t2, p.t3, p.t4, p.t5].map(dotName).filter(Boolean).join(" ")}`;
    case "bubbles": return `Big trades ${p.auto && p.auto !== "off" ? { top1: "top 1%", top5: "top 5%", x5: "5× avg" }[p.auto] : `${Number(p.min).toLocaleString("en-US")}${p.max ? ` to ${Number(p.max).toLocaleString("en-US")}` : "+"}${p.measure === "dollars" ? " $" : p.measure === "pctbar" ? "%" : ""}`}`;
    case "bb": return `BB ${p.period}, ${p.mult}`;
    case "rsi": return `RSI ${p.period}`;
    case "hurst": return `Hurst ${p.period}, lags 2-${p.maxlag}${Number(p.smooth) > 1 ? `, avg ${p.smooth}` : ""}`;
    case "acf": return `Autocorrelation lag ${p.lag}, ${p.period}`;
    case "macd": return `MACD ${p.fast}, ${p.slow}, ${p.signal}`;
    case "stoch": return `Stoch ${p.period}, ${p.smooth}, ${p.d}`;
    case "atr": return `ATR ${p.period}`;
    case "sdc": return `Std dev ${p.length}${p.src && p.src !== "close" ? ` ${p.src}` : ""}`;
    default: return x.type;
  }
}

/**
 * The volume profiles to paint (profileLayer.js): today's, each day's, the
 * last N days' or what is on screen; rows by count or price step; each row's
 * buys and sells from the trades where they are read (the latest day);
 * earlier days' points of control not traded through since, carried right.
 */
export function volumeProfiles(x, bars, sessionOf, extra = {}) {
  const p = x.params || defaultParams("vp");
  const isExt = extra.isExt || (() => false);
  const keep = p.hours === "regular" ? bars.filter((b) => !isExt(b.time)) : bars;
  const days = [];
  for (const b of keep) {
    const k = sessionOf(b.time);
    if (!days.length || days.at(-1).key !== k) days.push({ key: k, bars: [] });
    days.at(-1).bars.push(b);
  }
  if (!days.length) return { lines: [], profiles: [] };
  const rowsFor = (list) => {
    if (p.rowby !== "ticks") return Number(p.rows) || 40;
    const lo = Math.min(...list.map((b) => b.low));
    const hi = Math.max(...list.map((b) => b.high));
    return Math.max(2, Math.min(400, Math.round((hi - lo) / (Number(p.tick) || 0.05))));
  };
  const style = { side: p.side, width: Number(p.width) || 25, cin: p.cin, cout: p.cout, cpoc: p.cpoc, op: (Number(p.op) || 35) / 100, poc: p.poc !== false, vahl: p.vahl !== false, split: p.split };
  const levels = extra.flow?.levels || null;
  const make = (list, span, last) => {
    /** @type {any} */
    const prof = volumeProfile(list, rowsFor(list), Number(p.va) || 70);
    if (!prof) return null;
    // Buys and sells per row from the trades, for the latest day.
    if (last && levels && p.split !== "total") {
      for (const bin of prof.bins) { bin.buy = 0; bin.sell = 0; }
      const dayKey = sessionOf(list.at(-1).time);
      for (const [t, price, buy, sell] of levels) {
        if (sessionOf(t) !== dayKey) continue;
        const k = Math.min(prof.bins.length - 1, Math.max(0, Math.floor((price - prof.low) / prof.step)));
        prof.bins[k].buy += buy;
        prof.bins[k].sell += sell;
      }
    }
    return { ...prof, ...style, from: span ? list[0].time : null, to: span ? list.at(-1).time : null, split: last && levels ? p.split : "total" };
  };
  let profiles;
  if (p.range === "day") profiles = days.map((d, i) => make(d.bars, true, i === days.length - 1));
  else if (p.range === "days") profiles = [make(days.slice(-(Number(p.ndays) || 5)).flatMap((d) => d.bars), false, false)];
  else if (p.range === "visible" && extra.visibleFrom) profiles = [make(keep.filter((b) => b.time >= extra.visibleFrom && b.time <= (extra.visibleTo ?? Infinity)), false, false)];
  else profiles = [make(days.at(-1).bars, false, true)];
  profiles = profiles.filter(Boolean);
  // Untested points of control: an earlier day's, not traded through since.
  const naked = [];
  if (p.naked) {
    days.slice(0, -1).forEach((d, i) => {
      const prof = volumeProfile(d.bars, rowsFor(d.bars), Number(p.va) || 70);
      if (!prof) return;
      const later = days.slice(i + 1).flatMap((x2) => x2.bars);
      if (!later.some((b) => b.low <= prof.poc && b.high >= prof.poc)) naked.push({ price: prof.poc, from: d.bars.at(-1).time });
    });
  }
  const main = profiles.at(-1);
  const at = (v) => bars.map((b) => ({ time: b.time, value: v }));
  return {
    lines: [], profiles, naked, nakedColor: p.cpoc,
    legend: main ? [{ key: "poc", color: p.cpoc || "#7c3aed", data: at(main.poc) }, { key: "vah", color: "#94a3b8", data: at(main.vah) }, { key: "val", color: "#94a3b8", data: at(main.val) }] : []
  };
}

/**
 * The big trades to draw as bubbles, by the indicator's settings: the size
 * in shares, dollars or % of the candle's volume, from (and up to) a size, or
 * the day's biggest; one side; the hours; at most a number per candle; and
 * only on the timeframes it is set for.
 */
export const FUTURES_BUBBLE_FROM = { shares: 5000, contracts: 25 };

export function bubblesFor(p, bars, extra = {}) {
  const flow = extra.flow;
  if (!flow?.big?.length) return [];
  if (Array.isArray(p.tf) && extra.interval && !p.tf.includes(extra.interval)) return [];
  const isExt = extra.isExt || (() => false);
  const vol = new Map(bars.map((b) => [b.time, Number(b.volume) || 0]));
  const stats = flow.stats || {};
  const cut = p.auto === "top1" ? stats.p99 : p.auto === "top5" ? stats.p95 : p.auto === "x5" && stats.avg ? stats.avg * 5 : null;
  const measure = (t) => (p.measure === "dollars" ? t.size * t.price : p.measure === "pctbar" ? (vol.get(t.time) ? (t.size / vol.get(t.time)) * 100 : 0) : p.measure === "count" ? (t.n || 1) : t.size);
  // A futures contract trades in contracts, not shares (8 Dec, the owner saw
  // no bubbles on /NQ): the shares default, 5,000, is read as 25 contracts,
  // about the biggest 0.1% of NQ's orders. A size the trader set is kept.
  const contracts = extra.futures && (p.measure || "shares") === "shares" && Number(p.min) === FUTURES_BUBBLE_FROM.shares;
  const min = contracts ? FUTURES_BUBBLE_FROM.contracts : Number(p.min) || 0;
  const max = p.max === "" || p.max === null || p.max === undefined ? Infinity : Number(p.max);
  let list = flow.big.filter((t) => {
    if (cut !== null && cut !== undefined ? t.size < cut : measure(t) < min || measure(t) > max) return false;
    if (p.side && p.side !== "both" && t.side !== p.side) return false;
    if (p.session === "regular" && isExt(t.time)) return false;
    if (p.session === "ext" && !isExt(t.time)) return false;
    return true;
  });
  const per = Number(p.perbar) || 0;
  if (per > 0) {
    const byBar = new Map();
    for (const t of list) byBar.set(t.time, [...(byBar.get(t.time) || []), t]);
    list = [...byBar.values()].flatMap((a) => a.sort((u, v) => v.size - u.size).slice(0, per));
  }
  const style = {
    cbuy: p.cbuy || "#059669", csell: p.csell || "#e11d48", op: (Number(p.op) || 30) / 100, mind: Number(p.mind) || 6, maxd: Number(p.maxd) || 36, scale: p.scale || "sqrt", label: p.label || "big", place: p.place || "time", step: extra.step || 60,
    fit: p.fit || "screen", zoom: p.zoom !== false, shade: p.shade || "size"
  };
  // `w`: what the bubble is sized by, the measure chosen (2 Dec: "and add by number of trades too").
  return list.map((t) => ({ ...t, w: measure(t), style: { ...style, count: p.measure === "count" } }));
}

/**
 * The lines (and histogram) an indicator draws, as chart data: one entry per
 * line, each a list of { time, value } with the warm-up bars left out.
 * Reference lines (RSI 70/30, Stochastic 80/20) come back as `levels`.
 */
// A moving average of an indicator's own values, over the candles it has a value for.
function maOver(vals, n, kind) {
  const idx = [];
  const got = [];
  vals.forEach((v, i) => { if (v !== null && v !== undefined) { idx.push(i); got.push(v); } });
  const avg = (kind === "sma" ? sma : ema)(got, n);
  const ma = new Array(vals.length).fill(null);
  idx.forEach((i, k) => { ma[i] = avg[k] ?? null; });
  return ma;
}

/**
 * The Hurst exponent over a rolling window of log prices: how the spread of
 * moves grows with the span (std of x[t+k] - x[t] ~ k^H), the slope of
 * log spread on log span over lags 2..maxLag (spaced evenly in log). H > 0.5:
 * moves carry on; 0.5: a random walk; < 0.5: moves turn back. Null until a
 * full window. @param {number[]} closes @param {number} n @param {number} maxLag
 */
export function hurst(closes, n, maxLag) {
  const out = new Array(closes.length).fill(null);
  const x = closes.map((c) => (c > 0 ? Math.log(c) : NaN));
  const top = Math.max(4, Math.min(maxLag, Math.floor(n / 4)));
  const lags = [...new Set(Array.from({ length: 10 }, (_, i) => Math.round(2 * Math.pow(top / 2, i / 9))))].filter((k) => k >= 2);
  const lx = lags.map(Math.log);
  const mx = lx.reduce((a, v) => a + v, 0) / lx.length;
  const sxx = lx.reduce((a, v) => a + (v - mx) ** 2, 0);
  for (let end = n - 1; end < x.length; end++) {
    const from = end - n + 1;
    const ly = [];
    let ok = true;
    for (const k of lags) {
      let s = 0, s2 = 0, m = 0;
      for (let t = from; t + k <= end; t++) {
        const d = x[t + k] - x[t];
        if (!Number.isFinite(d)) { ok = false; break; }
        s += d; s2 += d * d; m++;
      }
      if (!ok || m < 2) { ok = false; break; }
      const v = s2 / m - (s / m) ** 2;
      if (!(v > 0)) { ok = false; break; }
      ly.push(0.5 * Math.log(v));
    }
    if (!ok) continue;
    const my = ly.reduce((a, v) => a + v, 0) / ly.length;
    let sxy = 0;
    for (let i = 0; i < lx.length; i++) sxy += (lx[i] - mx) * (ly[i] - my);
    // A slope outside 0..1 is not a Hurst exponent; it is withheld (W51-F4a).
    const h = sxy / sxx;
    out[end] = h >= 0 && h <= 1 ? h : null;
  }
  return out;
}

/**
 * Autocorrelation of log returns at `lag` over a rolling window of `n` pairs:
 * the correlation of each return with the one `lag` candles before. Null
 * until a full window. @param {number[]} closes @param {number} lag @param {number} n
 */
export function autocorr(closes, lag, n) {
  const r = closes.map((c, i) => (i > 0 && c > 0 && closes[i - 1] > 0 ? Math.log(c / closes[i - 1]) : null));
  const out = new Array(closes.length).fill(null);
  for (let end = lag + n; end < closes.length; end++) {
    let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, m = 0;
    for (let t = end - n + 1; t <= end; t++) {
      const a = r[t], b = r[t - lag];
      if (a === null || b === null) continue;
      sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; m++;
    }
    if (m < Math.max(3, n * 0.8)) continue;
    const cov = sab / m - (sa / m) * (sb / m);
    const va = saa / m - (sa / m) ** 2, vb = sbb / m - (sb / m) ** 2;
    if (va > 0 && vb > 0) out[end] = cov / Math.sqrt(va * vb);
  }
  return out;
}

// A simple average that skips the gaps before a line starts.
function smaNullable(xs, n) {
  return xs.map((_, i) => {
    if (i < n - 1) return null;
    let s = 0;
    for (let j = i - n + 1; j <= i; j++) { if (xs[j] === null) return null; s += xs[j]; }
    return s / n;
  });
}

export function indicatorSeries(x, bars, sessionOf, extra = {}) {
  const closes = bars.map((b) => b.close);
  const p = x.params || defaultParams(x.type);
  const color = p.color || x.color;
  const width = Number(p.width) || 2;
  // `gaps`: an empty point where there is no value, so the line breaks there
  // instead of joining one session's end to the next one's start.
  const line = (key, values, color, extra = {}) => ({
    key, color, kind: "line", ...extra,
    data: values.map((value, i) => (value === null || !Number.isFinite(value) ? (extra.gaps && bars[i] ? { time: bars[i].time } : null) : { time: bars[i].time, value })).filter(Boolean)
  });
  switch (x.type) {
    case "sma": case "ema": {
      const src = bars.map((b) => sourcePrice(b, p.src || "close"));
      return { lines: [line(x.type, (x.type === "sma" ? sma : ema)(src, p.period), color, { width })] };
    }
    case "vwap": case "avwap": {
      // The day's VWAP (pre-market and after hours in it or not), or one from an anchor; bands at the deviations set.
      const isExt = extra.isExt || (() => false);
      const anchor = x.type === "avwap" ? (p.anchor === "pick" ? (Number(p.at) || null) : p.anchor) : null;
      const from = x.type === "avwap" ? (anchor === null ? -1 : anchorIndex(bars, anchor, sessionOf)) : 0;
      // No start (no candles yet, as when the chart sizes its lines): every line, empty,
      // so the chart still makes them (2 Dec: an anchored VWAP drew nothing).
      const v = vwapBands(bars, {
        src: p.src || "hlc3", from: from < 0 ? bars.length : from,
        restart: x.type === "vwap" ? (i) => i === 0 || sessionOf(bars[i].time) !== sessionOf(bars[i - 1].time) : () => false,
        use: x.type === "vwap" && p.ext === false ? (i) => !isExt(bars[i].time) : null
      });
      const out = [line(x.type, v.mid, color, { width })];
      for (const k of [p.b1, p.b2, p.b3].filter((b) => Number(b) > 0)) {
        out.push(line(`up${k}`, v.mid.map((m, i) => (m === null ? null : m + k * v.sd[i])), color, { dashed: true, width: 1 }));
        out.push(line(`dn${k}`, v.mid.map((m, i) => (m === null ? null : m - k * v.sd[i])), color, { dashed: true, width: 1 }));
      }
      // Envelopes (2 Dec, the owner: "add the Vwap envelopes"): a fixed share
      // above and below, unlike the bands, which widen and narrow with the spread of prices.
      const envs = [p.e1, p.e2, p.e3].map(Number).filter((e) => e > 0).sort((a, b) => a - b);
      for (const e of envs) {
        out.push(line(`eu${e}`, v.mid.map((m) => (m === null ? null : m * (1 + e / 100))), color, { width: 1 }));
        out.push(line(`ed${e}`, v.mid.map((m) => (m === null ? null : m * (1 - e / 100))), color, { width: 1 }));
      }
      return { lines: out };
    }
    case "vp": return volumeProfiles(x, bars, sessionOf, extra);
    case "delta": case "cvd": {
      // Each candle's buys less sells from its trades; the running sum restarts each session.
      const by = new Map((extra.flow?.bars || []).map((f) => [f.time, f]));
      let run = 0;
      let day = null;
      const vals = bars.map((b) => {
        const f = by.get(b.time);
        if (x.type === "delta") return f ? f.delta : null;
        const k = sessionOf(b.time);
        if (k !== day) { day = k; if (p.reset !== "never") run = 0; }
        if (!f) return by.size && b.time <= (extra.flow?.until ?? 0) ? run : null;
        run += f.delta;
        return run;
      });
      if (x.type === "cvd") {
        // On screen: the running sum from the first candle shown.
        const from = p.reset === "visible" && extra.visibleFrom ? extra.visibleFrom : null;
        let base = null;
        const shown = from === null ? vals : vals.map((v, i) => {
          if (v === null || bars[i].time < from) return null;
          if (base === null) base = v - (by.get(bars[i].time)?.delta || 0);
          return v - base;
        });
        const out = [];
        if (p.style === "candles") {
          // Each candle from where the delta stood before it to where it ended; its wicks the highest and lowest within.
          const up = p.cup || "#059669";
          const down = p.cdown || "#e11d48";
          const data = shown.map((close, i) => {
            if (close === null) return null;
            const f = by.get(bars[i].time);
            const open = close - (f?.delta || 0);
            const high = Math.max(open, close, open + (f?.hi ?? 0));
            const low = Math.min(open, close, open + (f?.lo ?? 0));
            const c = close >= open ? up : down;
            return { time: bars[i].time, open, high, low, close, value: close, color: c, borderColor: c, wickColor: c };
          }).filter(Boolean);
          out.push({ key: "cvd", color: up, kind: "candles", data });
        } else out.push(line("cvd", shown, p.color || "#7c3aed", { width }));
        // The moving average of the cumulative delta, over the candles it has.
        const n = Math.floor(Number(p.ma) || 0);
        if (n > 0) out.push(line("ma", maOver(shown, n, p.matype), p.macolor || "#d97706", { width: 1.5 }));
        return { lines: out, levels: [0] };
      }
      const up = (p.cup || "#059669") + "bb";
      const down = (p.cdown || "#e11d48") + "bb";
      return { lines: [{ ...line("delta", vals, "#64748b"), kind: "histogram", data: vals.map((value, i) => (value === null ? null : { time: bars[i].time, value, color: value >= 0 ? up : down })).filter(Boolean) }], levels: [0] };
    }
    case "bubbles": return { lines: [], bubbles: bubblesFor(p, bars, extra) };
    case "ddots": return { lines: deltaDots(p, bars, extra), range: [0.4, 5.6] };
    case "sessions": {
      // Intraday only: a daily candle holds every session.
      const step = Number(extra.step) || 60;
      if (step >= 86400) return { lines: [] };
      const list = SESSION_LIST.filter((k) => p[k.key] !== false).map((k) => ({ ...k, start: p[`${k.key}s`] || k.start, end: p[`${k.key}e`] || k.end, color: p[`${k.key}c`] || k.color }));
      return {
        lines: [],
        sessions: {
          blocks: sessionBlocks(bars, list, step), days: p.days ? tradingDayStarts(bars) : [],
          fill: p.fill !== false, op: (Number(p.op) || 8) / 100, names: p.names !== false, hl: !!p.hl, opens: !!p.opens,
          // From the replay's moment, or now; read from the clock, not from prices.
          ...(bars.length && (p.ahead !== false || p.clock !== false) ? {
            ...sessionTimes(list, extra.now ?? bars.at(-1).time + step), at: extra.now ?? bars.at(-1).time + step, live: !!extra.live,
            ahead: p.ahead !== false, clock: p.clock !== false, last: bars.at(-1).time, count: bars.length, step
          } : {})
        }
      };
    }
    case "dva": {
      const [start, end] = p.sess === "custom" ? [p.from || "03:00", p.to || "09:30"] : DVA_SESSIONS[p.sess] || DVA_SESSIONS.london;
      const d = developingValueArea(bars, { start, end, va: p.va, step: p.step });
      const half = Number(p.half) > 0 ? Number(p.half) : 0;
      const mid = d.val.map((v, i) => (v === null ? null : (v + d.vah[i]) / 2));
      const w = Number(p.width) || 2;
      const none = bars.map(() => null);
      // Always five lines, so the chart's series stay the same as settings change.
      return {
        lines: [
          line("VAH", d.vah, p.cva || "#2563eb", { width: w, gaps: true, step: true }),
          line("VAL", d.val, p.cva || "#2563eb", { width: w, gaps: true, step: true }),
          line("POC", p.poc === false ? none : d.poc, p.cpoc || "#d97706", { width: Math.max(1, w - 0.5), dashed: true, gaps: true, step: true }),
          line("Box top", half ? mid.map((m, i) => (m === null ? null : Math.max(d.vah[i], m + half))) : none, p.cbox || "#7c3aed", { width: 1, dotted: true, gaps: true, step: true }),
          line("Box bottom", half ? mid.map((m, i) => (m === null ? null : Math.min(d.val[i], m - half))) : none, p.cbox || "#7c3aed", { width: 1, dotted: true, gaps: true, step: true })
        ]
      };
    }
    case "rvol": {
      const r = relativeVolume(bars, p.days, sessionOf);
      return {
        lines: [{ ...line("rvol", r, "#64748b"), kind: "histogram", data: r.map((value, i) => (value === null ? null : { time: bars[i].time, value, color: value >= (Number(p.hi) || 2) ? "#7c3aedcc" : value >= 1 ? "#64748b99" : "#94a3b855" })).filter(Boolean) }],
        levels: [1, Number(p.hi) || 2]
      };
    }
    case "bb": {
      const b = bollinger(closes, p.period, p.mult);
      return { lines: [line("upper", b.upper, color), line("mid", b.mid, color, { dashed: true }), line("lower", b.lower, color)] };
    }
    case "rsi": return { lines: [line("rsi", rsi(closes, p.period), p.color || "#7c3aed")], levels: [Number(p.ob) || 70, Number(p.os) || 30], range: [0, 100] };
    case "hurst": {
      let h = hurst(closes, Number(p.period) || 100, Number(p.maxlag) || 20);
      if (Number(p.smooth) > 1) h = smaNullable(h, Number(p.smooth));
      const hi = Number(p.trend) || 0.55, lo = Number(p.revert) || 0.45;
      const tint = (v) => (v > hi ? p.cup || "#059669" : v < lo ? p.cdown || "#e11d48" : p.cmid || "#94a3b8");
      return {
        lines: [{ key: "H", color: p.cmid || "#94a3b8", kind: "line", width: 2, data: h.map((value, i) => (value === null ? null : { time: bars[i].time, value, color: tint(value) })).filter(Boolean) }],
        levels: [hi, 0.5, lo], range: [0.2, 0.8]
      };
    }
    case "acf": {
      const n = Number(p.period) || 60;
      const a = autocorr(closes, Number(p.lag) || 1, n);
      const z = { 90: 1.645, 95: 1.96, 99: 2.576 }[p.conf] || 1.96;
      const band = z / Math.sqrt(n);
      const tint = (v) => (v > band ? p.cup || "#059669" : v < -band ? p.cdown || "#e11d48" : p.cmid || "#94a3b8");
      return {
        lines: [{ key: "ρ", color: p.cmid || "#94a3b8", kind: "histogram", data: a.map((value, i) => (value === null ? null : { time: bars[i].time, value, color: tint(value) })).filter(Boolean) }],
        levels: [band, 0, -band], range: [-Math.max(0.3, band * 1.6), Math.max(0.3, band * 1.6)]
      };
    }
    case "macd": {
      const m = macd(closes, p.fast, p.slow, p.signal);
      return {
        lines: [
          { ...line("hist", m.hist, "#94a3b8"), kind: "histogram", data: m.hist.map((value, i) => (value === null ? null : { time: bars[i].time, value, color: value >= 0 ? "#05966966" : "#e11d4866" })).filter(Boolean) },
          line("macd", m.macd, "#2563eb"),
          line("signal", m.signal, "#d97706")
        ]
      };
    }
    case "stoch": {
      const s = stochastic(bars, p.period, p.smooth, p.d);
      return { lines: [line("k", s.k, "#2563eb"), line("d", s.d, "#d97706")], levels: [80, 20], range: [0, 100] };
    }
    case "atr": {
      const vals = atr(bars, p.period);
      const out = [];
      if (p.style === "candles") {
        const up = p.cup || "#059669";
        const down = p.cdown || "#e11d48";
        const data = vals.map((close, i) => {
          if (close === null || close === undefined) return null;
          const prev = i > 0 ? vals[i - 1] : null;
          const open = prev === null || prev === undefined ? close : prev;
          const b = bars[i];
          const pc = i > 0 ? bars[i - 1].close : b.close;
          const tr = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc));
          const c = close >= open ? up : down;
          return { time: b.time, open, close, high: Math.max(open, close, tr), low: Math.min(open, close, tr), value: close, color: c, borderColor: c, wickColor: c };
        }).filter(Boolean);
        out.push({ key: "atr", color: up, kind: "candles", data });
      } else out.push(line("atr", vals, p.color || "#0891b2"));
      const n = Math.floor(Number(p.ma) || 0);
      if (n > 0) out.push(line("ma", maOver(vals, n, p.matype), p.macolor || "#d97706", { width: 1.5 }));
      return { lines: out };
    }
    case "sdc": {
      // No lines: the channel is drawn by the chart's channel layer. Its
      // centre line, bar by bar, is what the legend reads.
      const c = regressionChannel(bars.map((b) => sourceValue(b, p.src)), p.length);
      const legend = [{ color: CHANNEL.mid, data: c ? bars.slice(c.from).map((b, i) => ({ time: b.time, value: c.start + c.slope * i })) : [] }];
      if (!c) return { lines: [], legend, channel: null };
      const bands = [
        { k: 0, color: CHANNEL.mid },
        p.up1 > 0 && { k: p.up1, color: CHANNEL.up1 }, p.up2 > 0 && { k: p.up2, color: CHANNEL.up2 },
        p.dn1 > 0 && { k: -p.dn1, color: CHANNEL.dn1 }, p.dn2 > 0 && { k: -p.dn2, color: CHANNEL.dn2 }
      ].filter(Boolean);
      const fills = [p.up1 > 0 && { from: 0, to: p.up1, color: CHANNEL.fillUp }, p.dn1 > 0 && { from: 0, to: -p.dn1, color: CHANNEL.fillDown }].filter(Boolean);
      return { lines: [], legend, channel: { id: x.id, ...c, wanted: p.length, extend: p.extend, bands, fills } };
    }
    default: return { lines: [] };
  }
}
