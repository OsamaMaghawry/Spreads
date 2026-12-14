// Strategies in the replay (14 Dec 2026, the owner: "build the strategy in
// the play"; "I want to put multiple of strategies and try to find them all on
// the chart"; "I need both and see both on the chart"). Each strategy reads
// one-minute candles and the minute's buyers and sellers, and says where it
// signals: only from the minutes already closed, so a replay shows a signal at
// the minute it would have shown live. The rules are the research's, unchanged
// and without filters (market-data: deltamint/research/london_va_trades.py,
// ideas 1 and 2; checked trade for trade there, scripts/strategy-parity).
//
// Nothing here places an order: the signal is drawn, the person trades it.

import { DVA_SESSIONS, developingValueArea, sessionSlot } from "./indicators.js";

/** The strategies the replay offers, in the order listed. */
export const STRATEGIES = {
  box: {
    name: "Box fade",
    tag: "Box",
    color: "#7c3aed",
    flow: true,
    about: "Price pokes outside the box (the developing value area's middle ± 65, or its own edges when wider) and the minute closes back inside, "
      + "with that minute's delta on the side being rejected. Fade toward the POC; stop 25 beyond the box edge."
  },
  brk: {
    name: "Failed break",
    tag: "Break",
    color: "#0f766e",
    flow: false,
    about: "After 5 minutes inside the developing value area, a minute closes outside and within 5 minutes a minute closes back inside. "
      + "Toward the POC; stop 2 beyond the furthest point outside."
  }
};
export const STRATEGY_IDS = Object.keys(STRATEGIES);

// The research's London times, kept as minutes after the session opens:
// entries 05:30-08:20 (2h30 to 5h20 in), flat at 08:25 (5h25 in).
const ENTRY_FROM = 150;
const ENTRY_TO = 320;
const FLAT = 325;
const HALF = 65;
const BOX_STOP = 25;
const BREAK_STOP = 2;
const ZONE_LEN = 60;
const ZONE_SHARE = 0.7;

/** A strategy's session hours: { start, end } New York time. */
export function strategyHours(sess = "london", from = "", to = "") {
  if (sess === "custom") return { start: from || "03:00", end: to || "09:30" };
  const [start, end] = DVA_SESSIONS[sess] || DVA_SESSIONS.london;
  return { start, end };
}

/**
 * One strategy's signals over one-minute candles.
 * bars: [{ time, open, high, low, close, volume }] oldest first, one a minute.
 * flow: Map of minute time -> { buy, sell } (needed by strategies with `flow`).
 * Returns [{ id, time, side, stop, target }]: `time` is the signal minute's
 * start (known once it closes, at time + 60); side 1 long, -1 short; the
 * target is the POC at that minute. Minutes without flow give no box signal.
 * @param {string} id @param {any[]} bars @param {Map<number, {buy: number, sell: number}>|null} flow
 * @param {{ sess?: string, from?: string, to?: string }} [o]
 */
export function strategySignals(id, bars, flow, { sess = "london", from = "", to = "" } = {}) {
  if (!STRATEGIES[id] || !bars?.length) return [];
  const { start, end } = strategyHours(sess, from, to);
  const va = developingValueArea(bars, { start, end, va: 70, step: 1 });
  const out = [];
  // Each session's minutes, as the research's rows: in order, counted by row.
  let rows = [];
  let key = null;
  const finish = () => { if (rows.length) sessionSignals(id, rows, flow, out); rows = []; };
  for (let i = 0; i < bars.length; i++) {
    const slot = sessionSlot(bars[i].time, start, end);
    if (!slot) continue;
    if (slot.key !== key) { finish(); key = slot.key; }
    rows.push({ b: bars[i], mins: slot.mins, val: va.val[i], vah: va.vah[i], poc: va.poc[i] });
  }
  finish();
  return out;
}

function sessionSignals(id, rows, flow, out) {
  const n = rows.length;
  const inside = rows.map((r) => r.val !== null && r.b.close >= r.val && r.b.close <= r.vah);
  // The range check: 70% of the last 60 minutes closed inside (60 minutes needed).
  const zone = new Array(n).fill(false);
  let count = 0;
  for (let i = 0; i < n; i++) {
    count += inside[i] ? 1 : 0;
    if (i >= ZONE_LEN) count -= inside[i - ZONE_LEN] ? 1 : 0;
    zone[i] = i >= ZONE_LEN - 1 && count / ZONE_LEN >= ZONE_SHARE;
  }
  for (let i = 0; i < n; i++) {
    const r = rows[i];
    if (r.mins < ENTRY_FROM || r.mins > ENTRY_TO || !zone[i] || r.val === null) continue;
    const { val, vah, poc } = r;
    const c = r.b.close;
    let side = 0;
    let stop = null;
    if (id === "box") {
      const f = flow?.get(r.b.time);
      if (!f) continue;
      const d = (Number(f.buy) || 0) - (Number(f.sell) || 0);
      const mid = (vah + val) / 2;
      const top = Math.max(vah, mid + HALF);
      const bot = Math.min(val, mid - HALF);
      if (r.b.high >= top && c < top && d > 0) { side = -1; stop = top + BOX_STOP; }
      else if (r.b.low <= bot && c > bot && d < 0) { side = 1; stop = bot - BOX_STOP; }
    } else if (id === "brk") {
      if (i >= 6 && inside[i] && !inside[i - 1]) {
        let k = i - 1;
        while (k > 0 && !inside[k] && i - k <= 5) k -= 1;
        let before = inside[k] && i - k <= 6;
        for (let q = Math.max(0, k - 4); before && q <= k; q++) before = inside[q];
        if (before) {
          const above = rows[i - 1].b.close > rows[i - 1].vah;
          let ext = above ? -Infinity : Infinity;
          for (let q = k + 1; q < i; q++) ext = above ? Math.max(ext, rows[q].b.high) : Math.min(ext, rows[q].b.low);
          side = above ? -1 : 1;
          stop = above ? ext + BREAK_STOP : ext - BREAK_STOP;
        }
      }
    }
    if (!side || (side < 0 && !(poc < c)) || (side > 0 && !(poc > c))) continue;
    out.push({ id, time: r.b.time, side, stop, target: poc });
  }
}

const SESSIONS = ["london", "ny", "asia", "custom"];
export const SESSION_NAMES = { london: "London", ny: "New York", asia: "Tokyo", custom: "My hours" };
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * The replay's strategy choices, kept with the account:
 * { box: { on, sess, from, to }, brk: { ... }, lines }. Anything unknown is dropped.
 */
export function cleanStrategyPicks(v) {
  const out = { lines: v?.lines !== false };
  for (const id of STRATEGY_IDS) {
    const p = v?.[id] || {};
    out[id] = {
      on: p.on === true,
      sess: SESSIONS.includes(p.sess) ? p.sess : "london",
      from: HHMM.test(String(p.from)) ? p.from : "03:00",
      to: HHMM.test(String(p.to)) ? p.to : "09:30"
    };
  }
  return out;
}

/** Every ticked strategy's signals over the same minutes, oldest first. */
export function pickedSignals(picks, bars, flow) {
  const all = [];
  for (const id of STRATEGY_IDS) {
    const p = picks?.[id];
    if (p?.on) all.push(...strategySignals(id, bars, flow, p));
  }
  return all.sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
}

/** Minutes after its session opened that a strategy stops entering, and is flat. */
export const STRATEGY_TIMES = { entryFrom: ENTRY_FROM, entryTo: ENTRY_TO, flat: FLAT };

/** The flow of futures days ({ bars: [{ time, buy, sell }] }) as a minute map. */
export function flowMap(days) {
  const m = new Map();
  for (const d of days || []) for (const b of d?.bars || []) m.set(b.time, { buy: b.buy, sell: b.sell });
  return m;
}

/** The first signal among `signals` (any strategy) that closes after `cursor`: its minute closes at time + 60. */
export function nextSignal(signals, cursor) {
  let best = null;
  for (const s of signals || []) if (s.time + 60 > cursor && (!best || s.time < best.time)) best = s;
  return best;
}
