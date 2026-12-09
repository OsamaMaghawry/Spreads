// A futures replay's seconds charts (9 Dec, the owner: "I need them working,
// the seconds on DeltaMint. We already have the transactions"): one-second
// candles, each with its buyers and sellers, built from the raw CME trades
// kept in the private market-data repo (deltamint/build_futures_secs.py) and
// read one UTC day at a time (functions/terminal "futuresSecs").
//
// A second's candle is every trade Databento received in it; 5, 10, 15 and
// 30 second candles are those seconds put together, by the clock. Its delta
// is the contracts bought at the offer less those sold at the bid, the same
// trades and the same rule as the minute delta (lib/futuresFlow.js).

/** The seconds charts and their length. */
export const SECOND_STEPS = { "5Sec": 5, "10Sec": 10, "15Sec": 15, "30Sec": 30 };
export const isSeconds = (interval) => !!SECOND_STEPS[interval];

/** The UTC day of moment `t` (seconds), as the files are named. */
export const secDay = (t) => new Date(t * 1000).toISOString().slice(0, 10);

/**
 * A day's file as candles: [{ time, open, high, low, close, volume, buy, sell, id }],
 * prices from ticks, oldest first.
 */
export function secsFromFile(doc) {
  if (!doc || !Array.isArray(doc.t)) return [];
  const tick = Number(doc.tick) || 0.25;
  const t0 = Number(doc.t0) || 0;
  // Prices to the tick's own decimals, so 0.25 * n never reads 27000.250000001.
  const places = Math.max(0, (String(tick).split(".")[1] || "").length);
  const px = (n) => Number((n * tick).toFixed(places));
  return doc.t.map((t, i) => ({
    time: t0 + t, open: px(doc.o[i]), high: px(doc.h[i]), low: px(doc.l[i]), close: px(doc.c[i]),
    volume: doc.v[i], buy: doc.b[i], sell: doc.s[i], id: doc.i ? doc.i[i] : doc.id
  }));
}

/** How many of the (sorted) seconds began before `t`. */
export function secsBefore(secs, t) {
  let lo = 0;
  let hi = secs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (secs[mid].time < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The candles of `step` seconds on screen at `cursor`: every second before it, put together by the clock. */
export function secCandles(secs, step, cursor) {
  const out = [];
  const n = secsBefore(secs, cursor);
  for (let i = 0; i < n; i++) {
    const b = secs[i];
    const time = b.time - (b.time % step);
    const last = out[out.length - 1];
    if (last && last.time === time) {
      if (b.high > last.high) last.high = b.high;
      if (b.low < last.low) last.low = b.low;
      last.close = b.close;
      last.volume += b.volume;
    } else out.push({ time, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume });
  }
  return out;
}

/**
 * The seconds' flow before `cursor`, as lib/futuresFlow.js flowOnCandles takes
 * it: a bar a second, with what was bought and sold in it. A second's own
 * highest and lowest delta are not kept: its delta, either way from nothing.
 */
export function secFlow(secs, cursor) {
  const n = secsBefore(secs, cursor);
  const bars = new Array(n);
  for (let i = 0; i < n; i++) {
    const b = secs[i];
    const delta = b.buy - b.sell;
    bars[i] = { time: b.time, buy: b.buy, sell: b.sell, delta, hi: Math.max(0, delta), lo: Math.min(0, delta) };
  }
  return bars;
}

/** Where a step of `step` seconds goes: the end of the candle holding the next second that traded; null past the seconds loaded. */
export function nextSecCursor(secs, step, cursor) {
  const b = secs[secsBefore(secs, cursor)];
  if (!b) return null;
  return b.time - (b.time % step) + step;
}

/** Where a step back goes: the start of the last candle on screen; null with nothing before. */
export function prevSecCursor(secs, step, cursor) {
  const i = secsBefore(secs, cursor) - 1;
  if (i < 0) return null;
  const t = secs[i].time;
  return t - (t % step);
}

/** The seconds from `from` up to `to` (a step's), or null when the loaded seconds do not cover the span. */
export function secsBetween(secs, days, from, to) {
  if (!secs?.length || !(to > from)) return null;
  for (let t = from - (from % 86400); t < to; t += 86400) if (!days.has(secDay(t))) return null;
  return secs.slice(secsBefore(secs, from), secsBefore(secs, to));
}
