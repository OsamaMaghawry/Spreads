// The trading sessions on an intraday chart (3 Dec, the owner: "I want you to
// separate between sessions in Replay futures, NY, London, etc..."): each
// session's stretch of candles, in its own city's hours (so summer time moves
// it as it moves there), with the high and low it made; and where each futures
// trading day begins (18:00 New York). Drawn by
// components/terminal/sessionLayer.js; set in the "Sessions" indicator
// (lib/indicators.js). Only the candles given are read, so a replay shows a
// session's high and low as they stood at its moment.

export const SESSION_LIST = [
  { key: "tokyo", label: "Tokyo", zone: "Asia/Tokyo", start: "09:00", end: "15:00", color: "#7c3aed" },
  { key: "london", label: "London", zone: "Europe/London", start: "08:00", end: "16:30", color: "#2563eb" },
  { key: "ny", label: "New York", zone: "America/New_York", start: "09:30", end: "16:00", color: "#d97706" }
];

const fmt = new Map();
const cache = new Map();
/** A moment's minute of the day and date in a city, worked out once an hour per city. */
export function localParts(t, zone) {
  const hour = Math.floor(t / 3600);
  const key = `${zone}|${hour}`;
  let base = cache.get(key);
  if (!base) {
    if (!fmt.has(zone)) fmt.set(zone, new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));
    const parts = Object.fromEntries(fmt.get(zone).formatToParts(new Date(hour * 3600 * 1000)).map((p) => [p.type, p.value]));
    base = { min: Number(parts.hour) * 60 + Number(parts.minute), day: `${parts.year}-${parts.month}-${parts.day}` };
    if (cache.size > 50000) cache.clear();
    cache.set(key, base);
  }
  // Offsets change on the hour (or half hour, never mid-candle in these cities).
  const extra = Math.floor((t - hour * 3600) / 60);
  return { min: base.min + extra, day: base.day };
}

export const toMinutes = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// Whether minute m of the day is within [start, end), across midnight when end <= start.
const within = (m, start, end) => (start < end ? m >= start && m < end : m >= start || m < end);

/**
 * The stretches of candles in each session.
 * @param {{ time: number, high: number, low: number }[]} bars
 * @param {{ key: string, label: string, zone: string, start: string, end: string, color: string }[]} sessions
 * @param {number} step a candle's length, seconds
 * @returns {{ key: string, label: string, color: string, from: number, to: number, high: number, low: number }[]}
 */
export function sessionBlocks(bars, sessions, step) {
  const out = [];
  const len = Math.max(1, Math.round(step / 60));
  for (const s of sessions) {
    const start = toMinutes(s.start);
    const end = toMinutes(s.end);
    if (start === null || end === null || start === end) continue;
    let cur = null;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      const m = localParts(b.time, s.zone).min % 1440;
      // A candle that starts in the session, or one the session opens inside.
      const inside = within(m, start, end) || within(start, m, (m + len) % 1440 || 1440);
      const joined = cur && i > 0 && b.time - bars[i - 1].time <= Math.max(step * 2, 3600);
      if (!inside) { cur = null; continue; }
      if (!joined) {
        cur = { key: s.key, label: s.label, color: s.color, from: b.time, to: b.time, high: b.high, low: b.low };
        out.push(cur);
      } else {
        cur.to = b.time;
        cur.high = Math.max(cur.high, b.high);
        cur.low = Math.min(cur.low, b.low);
      }
    }
  }
  return out;
}

/** The first candle of each futures trading day (each begins at 18:00 New York). */
export function tradingDayStarts(bars) {
  const out = [];
  let was = null;
  for (const b of bars) {
    const day = localParts(b.time + 6 * 3600, "America/New_York").day;
    if (was !== null && day !== was) out.push(b.time);
    was = day;
  }
  return out;
}

const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();

/**
 * From a moment: the sessions open at it (with when each closes) and each
 * session's next opening (with when it closes), skipping openings that fall
 * on a Saturday or Sunday in its city. Read from the clock, not from prices.
 * @returns {{ now: { key: string, label: string, color: string, to: number }[], next: { key: string, label: string, color: string, from: number, to: number }[] }}
 */
export function sessionTimes(sessions, from) {
  const now = [];
  const next = [];
  const start0 = Math.floor(from / 60) * 60;
  for (const s of sessions) {
    const start = toMinutes(s.start);
    const end = toMinutes(s.end);
    if (start === null || end === null || start === end) continue;
    const minAt = (t) => localParts(t, s.zone).min % 1440;
    // The next minute the clock there reads `m`, within four days.
    // An hour at a time: within an hour the clock there only runs on.
    const nextAt = (m, after) => {
      for (let h = Math.floor(after / 3600); h < Math.floor(after / 3600) + 96; h++) {
        const d = m - (localParts(h * 3600, s.zone).min % 1440);
        if (d >= 0 && d < 60 && h * 3600 + d * 60 >= after) return h * 3600 + d * 60;
      }
      return null;
    };
    if (within(minAt(start0), start, end)) {
      const to = nextAt(end, start0 + 60);
      if (to !== null) now.push({ key: s.key, label: s.label, color: s.color, to });
    }
    let t = start0 + 60;
    for (let k = 0; k < 4; k++) {
      const open = nextAt(start, t);
      if (open === null) break;
      if (![0, 6].includes(weekday(localParts(open, s.zone).day))) {
        const to = nextAt(end, open + 60);
        if (to !== null) next.push({ key: s.key, label: s.label, color: s.color, from: open, to });
        break;
      }
      t = open + 60;
    }
  }
  next.sort((a, b) => a.from - b.from);
  return { now, next };
}

/** "2h 05m", "45m", "under a minute". */
export function untilText(seconds) {
  const m = Math.floor(Math.max(0, seconds) / 60);
  if (m < 1) return "under a minute";
  const h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
}
