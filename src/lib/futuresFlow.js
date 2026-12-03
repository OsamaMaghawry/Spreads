// The futures replay's order flow at its moment (2 Dec, the owner: "Can we
// have the big trade on the futures replay?"). functions/terminal
// "futuresFlow" sends whole UTC days of one-minute flow from CME's trades;
// the replay may show only what had printed by its moment, so everything is
// cut there and the minutes rolled up to the chart's candles.

/**
 * days: the days read ({ day, bars, levels, big, stats }), any order.
 * cursor: the replay's moment (unix seconds, exclusive). step: candle seconds.
 * Returns the flow the indicators read: { bars, big, levels, stats, until }.
 * The size figures (stats, for "the biggest 1%") are the day before's where
 * read, so the cut-off never leans on trades still to come.
 * @param {any[]} days @param {number} cursor @param {number} step
 */
export function flowAt(days, cursor, step) {
  const list = [...(Array.isArray(days) ? days : [])].filter(Boolean).sort((a, b) => String(a.day).localeCompare(String(b.day)));
  const roll = (t) => Math.floor(t / step) * step;
  const bars = new Map();
  const big = [];
  const levels = [];
  for (const d of list) {
    for (const b of d.bars || []) {
      if (b.time + 60 > cursor) continue;
      const k = roll(b.time);
      const x = bars.get(k) || { time: k, buy: 0, sell: 0, delta: 0, hi: 0, lo: 0 };
      // The minute's own highest and lowest delta (a day kept before they were, its open and close), on top of the candle's so far.
      const hi = b.hi ?? Math.max(0, b.delta);
      const lo = b.lo ?? Math.min(0, b.delta);
      x.hi = Math.max(x.hi, x.delta + hi);
      x.lo = Math.min(x.lo, x.delta + lo);
      x.buy += b.buy;
      x.sell += b.sell;
      x.delta = x.buy - x.sell;
      bars.set(k, x);
    }
    for (const t of d.big || []) if (t.at < cursor) big.push({ ...t, time: roll(t.at) });
    for (const l of d.levels || []) if (l[0] + 60 <= cursor) levels.push(l);
  }
  const today = list.filter((d) => Date.parse(`${d.day}T00:00:00Z`) / 1000 <= cursor);
  const stats = (today.length > 1 ? today.at(-2) : today.at(-1))?.stats || {};
  return { bars: [...bars.values()].sort((a, b) => a.time - b.time), big, levels, stats, until: cursor };
}

/** The UTC days the flow is read for: the moment's, and the one before (a CME session starts at 18:00 New York, the day before in UTC). */
export function flowDays(cursor) {
  const day = (s) => new Date(s * 1000).toISOString().slice(0, 10);
  return [day(cursor - 86400), day(cursor - 1)];
}

/**
 * Minute flow put on the chart's own candles (3 Dec, the owner: "The
 * cumulative Delta seems having something wrong ... missing data"): each
 * minute goes to the candle that holds it, whatever the candles' alignment.
 * Grouping by the clock (Math.floor(t / step) * step) missed every candle that
 * starts on the half hour, such as a share's regular-hours hourly candles
 * (9:30, 10:30 ...), which then had no delta at all.
 * @param {{ bars?: any[], big?: any[], levels?: any[], stats?: any, until?: number|null }|null} flow one-minute flow
 * @param {number[]} times the candles' start times, oldest first
 * @param {number} step a candle's length, seconds
 */
export function flowOnCandles(flow, times, step) {
  if (!flow || !times.length) return flow;
  // The candle holding moment t, or null when it falls between candles.
  const candle = (t) => {
    if (t < times[0]) return null;
    let lo = 0;
    let hi = times.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (times[mid] <= t) lo = mid;
      else hi = mid - 1;
    }
    const end = Math.min(times[lo] + step, times[lo + 1] ?? Infinity);
    return t < end ? times[lo] : null;
  };
  const bars = new Map();
  for (const b of flow.bars || []) {
    const k = candle(b.time);
    if (k === null) continue;
    const x = bars.get(k) || { time: k, buy: 0, sell: 0, delta: 0, hi: 0, lo: 0 };
    const hi = b.hi ?? Math.max(0, b.delta);
    const lo = b.lo ?? Math.min(0, b.delta);
    x.hi = Math.max(x.hi, x.delta + hi);
    x.lo = Math.min(x.lo, x.delta + lo);
    x.buy += b.buy;
    x.sell += b.sell;
    x.delta = x.buy - x.sell;
    bars.set(k, x);
  }
  const big = [];
  for (const t of flow.big || []) { const k = candle(t.at ?? t.time); if (k !== null) big.push({ ...t, time: k }); }
  const levels = [];
  for (const l of flow.levels || []) { const k = candle(l[0]); if (k !== null) levels.push([k, l[1], l[2], l[3]]); }
  return { ...flow, bars: [...bars.values()].sort((a, b) => a.time - b.time), big, levels };
}
