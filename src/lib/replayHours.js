// The hours a replay shows (8 Dec, the owner: someone "only available from
// 12 to 6 a.m. ... wants to only train himself on this time specifically";
// "Show just open New York market for me. Show London. Show Tokyo").
//
// A screen filter, not math (the owner, again: "I wanted just a screen
// filter, not anything related to math. Math stays the same"). The candles
// outside the hours are still read, still count in every indicator (a moving
// average, the cumulative delta carry the market from before; nothing resets
// at the window's open), and practice stops and take-profits still fill in
// them. They are not drawn, and playing or stepping goes from the window's
// close straight to its next open (8 Dec: "The replay finishes after maybe 18
// hours of playing until it reaches my point ... keep replaying in the screen
// I'm seeing"): the hours between are played through in one move, not shown.
//
// A window: { kind, tz, from, to }, `from`/`to` minutes after midnight in
// `tz`; `to` before `from` crosses midnight (22:00 to 06:00). null: all hours.

import { nextCursor, prevCursor, stepSeconds } from "./replay.js";

export const HOURS_PRESETS = {
  ny: { kind: "ny", tz: "America/New_York", from: 9 * 60 + 30, to: 16 * 60, label: "New York" },
  london: { kind: "london", tz: "Europe/London", from: 8 * 60, to: 16 * 60 + 30, label: "London" },
  tokyo: { kind: "tokyo", tz: "Asia/Tokyo", from: 9 * 60, to: 15 * 60, label: "Tokyo" }
};

const fmts = new Map();
const formatter = (tz) => {
  if (!fmts.has(tz)) fmts.set(tz, new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }));
  return fmts.get(tz);
};
// A zone's offset changes only on the hour, so it is worked out once an hour
// (a minute chart steps through thousands of candles each draw).
const offsets = new Map();
const offsetAt = (t, tz) => {
  const key = `${tz}|${Math.floor(t / 3600)}`;
  let o = offsets.get(key);
  if (o === undefined) {
    const at = Math.floor(t / 3600) * 3600;
    const p = Object.fromEntries(formatter(tz).formatToParts(new Date(at * 1000)).map((x) => [x.type, x.value]));
    o = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) / 1000 - at;
    if (offsets.size > 20000) offsets.clear();
    offsets.set(key, o);
  }
  return o;
};

/** Minutes after midnight in `tz` at `t` (seconds). */
export function minuteOfDay(t, tz) {
  const local = t + offsetAt(t, tz);
  return Math.floor((((local % 86400) + 86400) % 86400) / 60);
}

const valid = (w) => w && typeof w.tz === "string" && Number.isFinite(w.from) && Number.isFinite(w.to) && w.from !== w.to;

/** Whether the minute starting at `t` is inside the window (always, with none). */
export function inHours(t, w) {
  if (!valid(w)) return true;
  const m = minuteOfDay(t, w.tz);
  return w.from < w.to ? m >= w.from && m < w.to : m >= w.from || m < w.to;
}

/** Whether any of a candle [t, t + step) falls inside the window. */
export function candleInHours(t, step, w) {
  if (!valid(w)) return true;
  if (inHours(t, w)) return true;
  // The window opens part way through the candle.
  const m = minuteOfDay(t, w.tz);
  return ((w.from - m + 1440) % 1440) * 60 < step;
}

/** The first moment at or after `t` inside the window (`t` itself, with none). */
export function nextOpen(t, w) {
  if (!valid(w) || inHours(t, w)) return t;
  const m = minuteOfDay(t, w.tz);
  let at = Math.floor(t / 60) * 60 + ((w.from - m + 1440) % 1440) * 60;
  // A clock change between here and there: an hour either way.
  if (!inHours(at, w)) at = inHours(at - 3600, w) && at - 3600 > t ? at - 3600 : at + 3600;
  return at;
}

const CALENDAR = new Set(["1Day", "1Week", "1Month"]);

/**
 * Where a replay step goes with hours chosen: the end of the next candle of
 * `unit` the charts draw after `cursor` (lib/replay nextCursor, past the
 * hidden hours). Null when the minutes there are not loaded yet. A day or
 * longer, or no window: nextCursor as it is.
 */
export function nextDrawn(d, unit, cursor, opts, w) {
  if (!valid(w) || CALENDAR.has(unit)) return nextCursor(d, unit, cursor, opts);
  const len = stepSeconds(unit);
  let at = cursor;
  let next = null;
  // A window with no candles in it (a weekend, a share's London hours before
  // New York opens) tries the next one, a few at most.
  for (let k = 0; k < 8; k++) {
    next = nextCursor(d, unit, nextOpen(at, w), opts);
    if (next === null || candleInHours(next - len, len, w)) return next;
    at = next;
  }
  return next;
}

/** A step back with hours chosen: the start of the last candle drawn before `cursor`. */
export function prevDrawn(d, unit, cursor, opts, w) {
  let t = prevCursor(d, unit, cursor, opts);
  if (!valid(w) || CALENDAR.has(unit)) return t;
  const len = stepSeconds(unit);
  for (let k = 0; k < 5000 && t !== null && !candleInHours(t - len, len, w); k++) {
    const back = prevCursor(d, unit, t, opts);
    if (back === null || back >= t) break;
    t = back;
  }
  return t;
}

// The first of the sorted `times` at or after `t`, or the last at or before it.
const firstFrom = (times, t) => {
  let lo = 0;
  let hi = times.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid] < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};
export const snapForward = (times, t) => times[firstFrom(times, t)] ?? null;
export const snapBack = (times, t) => {
  const i = firstFrom(times, t);
  return times[i] === t ? t : times[i - 1] ?? null;
};

/**
 * What the indicators worked out on every candle, cut to the candles drawn
 * (`shown`, sorted times; `all`, the times the indicators were worked out on).
 * Lines keep their points on drawn candles; bubbles theirs; a profile, a
 * session's block or a day line spanning hidden hours is pulled in to the
 * drawn candles it covers; a channel, laid on candle positions, is laid on
 * the drawn ones between the same two moments.
 */
export function cutToShown({ lines = [], bubbles = [], channels = [], profiles = [], naked = [], sessions = [] }, shown, all) {
  const has = new Set(shown);
  const span = (from, to) => {
    const a = snapForward(shown, from);
    const b = snapBack(shown, to);
    return a === null || b === null || b < a ? null : { from: a, to: b };
  };
  const pos = (i) => {
    const t = all[Math.max(0, Math.min(all.length - 1, Math.round(i)))];
    return t === undefined ? null : firstFrom(shown, t);
  };
  return {
    lines: lines.map((data) => data.filter((p) => has.has(p.time))),
    bubbles: bubbles.filter((b) => has.has(b.time)),
    channels: channels.map((c) => {
      const from = pos(c.from);
      const to = pos(c.to);
      if (from === null || to === null || to <= from) return null;
      return { ...c, from, to, slope: c.slope * (c.to - c.from) / (to - from) };
    }).filter(Boolean),
    profiles: profiles.map((p) => {
      if (p.from === null || p.from === undefined) return p;
      const s = span(p.from, p.to);
      return s && { ...p, ...s };
    }).filter(Boolean),
    naked: naked.map((n) => {
      const from = snapForward(shown, n.from);
      return from === null ? null : { ...n, from };
    }).filter(Boolean),
    sessions: sessions.map((s) => ({
      ...s,
      days: (s.days || []).map((t) => snapForward(shown, t)).filter((t) => t !== null),
      blocks: (s.blocks || []).map((b) => {
        const x = span(b.from, b.to);
        return x && { ...b, ...x };
      }).filter(Boolean)
    }))
  };
}

const hhmm = (m) => {
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  return `${h % 12 || 12}:${mm} ${h < 12 ? "a.m." : "p.m."}`;
};

/** The window in words: "New York, 9:30 a.m. to 4:00 p.m.". */
export function hoursText(w) {
  if (!valid(w)) return "All hours";
  const name = HOURS_PRESETS[w.kind]?.label || "Your hours";
  const zone = w.kind === "custom" ? ` ${w.tz === "America/New_York" ? "New York time" : "your time"}` : "";
  return `${name}, ${hhmm(w.from)} to ${hhmm(w.to)}${zone}`;
}

/** A stored window as it may be used, or null. */
export function cleanHours(v) {
  if (!v || typeof v !== "object") return null;
  if (HOURS_PRESETS[v.kind]) return { ...HOURS_PRESETS[v.kind] };
  if (v.kind !== "custom") return null;
  const n = (x) => Math.max(0, Math.min(1439, Math.round(Number(x))));
  const w = { kind: "custom", tz: typeof v.tz === "string" && v.tz ? v.tz : "America/New_York", from: n(v.from), to: n(v.to) };
  try { formatter(w.tz); } catch { w.tz = "America/New_York"; }
  return valid(w) ? w : null;
}
