// Order flow from a share's trades (30 Nov, the owner: "On stocks same as VP
// and VWAP?"): each candle's buying and selling volume, its delta, the
// volume at each price, and the single big trades, worked out from the trades
// themselves. A share's trade prints carry no side, so each is classed by the
// tick rule: a trade above the one before is a buy, below it a sell, at the
// same price the side of the last move. That is the usual stand-in when the
// quotes are not read with every trade; it agrees with the quote test on most
// trades, not all, so the figures are an estimate (a futures trade carries
// its side; Databento's are exact).
//
// The bubbles' settings (1 Dec, the owner: "Bubbles for example has so many
// options, at least filtration of the sizes of the trades and volume"), the
// part that needs every trade: odd lots and late prints left out, and a
// sweep (one order filled across exchanges as many prints at once) joined
// into the one trade it was.

// Sale conditions that are not a trade at the time and price shown (CTA and
// UTP codes): sold out of sequence, sold out of sequence in extended hours,
// average price, derivatively priced, prior reference price, corrected close.
const LATE = new Set(["Z", "U", "W", "4", "P", "9"]);
// Odd lot: under 100 shares, or marked as one.
const isOdd = (t) => Number(t.s) < 100 || (Array.isArray(t.c) && t.c.includes("I"));

/**
 * trades: [{ t: unix seconds (fractions kept), p: price, s: size, c?: conditions,
 *            side?: "buy" | "sell" (the aggressor, where the feed says it: a
 *            futures trade; the tick rule otherwise) }], oldest first.
 * step: candle seconds.
 * opts: { minTrade: delta counts trades of at least this size (0: all),
 *         excludeOdd, excludeLate, aggMs: join same-side prints within this
 *         many milliseconds (0: each print), aggSamePrice: only at one price,
 *         sameInstant: join same-side prints at the very same moment (one
 *         order filling several resting ones, as CME prints it),
 *         keepFrom: big trades below this size are counted, not kept (a
 *         futures day is too many trades to keep each),
 *         top: how many of the biggest trades to return }.
 * Returns { bars: [{ time, buy, sell, delta, hi, lo }] (hi, lo: the delta's
 *   highest and lowest within the candle, from 0 at its start), big: [{ time, at, price, size, side, n: the prints joined into it }],
 *   levels: [[candle time, price, buy, sell]], stats: { count, avg, p95, p99 } }.
 * Levels are kept per candle, so a later read from the last candle on
 * replaces that candle's rows rather than adding to them.
 */
export function flowFromTrades(trades, step, opts = {}) {
  const acc = flowAccumulator(step, opts);
  for (const tr of Array.isArray(trades) ? trades : []) acc.add(tr);
  return acc.result();
}

/** The same, a trade at a time (add), for trades read as they stream in. */
export function flowAccumulator(step, opts = {}) {
  const o = typeof opts === "number" ? { top: 5000, floor: opts } : opts;
  const minTrade = Number(o.minTrade) || 0;
  const aggMs = Math.max(0, Number(o.aggMs) || 0);
  const top = Math.max(0, Number(o.top ?? 5000));
  const keepFrom = Math.max(0, Number(o.keepFrom) || 0);
  const bars = [];
  const levels = new Map();
  const prints = [];
  // Every print's size, counted (the size figures cover all, kept or not).
  const sizes = new Map();
  let open = null; // the print being joined to, kept or not
  let lastPrice = null;
  let lastSide = 0;
  const close = () => {
    if (!open) return;
    sizes.set(open.size, (sizes.get(open.size) || 0) + 1);
    if (open.size >= keepFrom) prints.push(open);
    open = null;
  };
  const add = (tr) => {
    const p = Number(tr.p);
    const s = Number(tr.s) || 0;
    const t = Number(tr.t);
    if (!(p > 0) || !(s > 0) || !Number.isFinite(t)) return;
    if (o.excludeLate && Array.isArray(tr.c) && tr.c.some((c) => LATE.has(c))) return;
    const tick = lastPrice === null ? 0 : p > lastPrice ? 1 : p < lastPrice ? -1 : lastSide;
    const side = tr.side === "buy" ? 1 : tr.side === "sell" ? -1 : tr.side === undefined ? tick : 0;
    lastPrice = p;
    if (tick) lastSide = tick;
    const time = Math.floor(t / step) * step;
    let bar = bars.at(-1);
    if (!bar || bar.time !== time) { bar = { time, buy: 0, sell: 0, delta: 0, hi: 0, lo: 0 }; bars.push(bar); }
    if (s >= minTrade) {
      if (side > 0) bar.buy += s;
      else if (side < 0) bar.sell += s;
      bar.delta = bar.buy - bar.sell;
      // The delta's highest and lowest inside the candle, for cumulative delta as candles.
      if (bar.delta > bar.hi) bar.hi = bar.delta;
      if (bar.delta < bar.lo) bar.lo = bar.delta;
    }
    const cents = Math.round(p * 100) / 100;
    const lk = `${time}|${cents}`;
    const lv = levels.get(lk) || [time, cents, 0, 0];
    if (side > 0) lv[2] += s; else if (side < 0) lv[3] += s;
    levels.set(lk, lv);
    if (!side || (o.excludeOdd && isOdd(tr))) return;
    // A sweep: same side, within aggMs of the first print (or at the same instant), (at one price).
    const prev = open;
    const near = prev && ((aggMs > 0 && (t - prev.at) * 1000 <= aggMs) || (o.sameInstant && t === prev.at));
    if (near && prev.side === side && prev.time === time && (!o.aggSamePrice || prev.price === p)) {
      prev.price = (prev.price * prev.size + p * s) / (prev.size + s);
      prev.size += s;
      prev.n += 1;
    } else {
      close();
      open = { time, at: t, price: p, size: s, side, n: 1 };
    }
  };
  const result = () => {
    close();
    const n = [...sizes.values()].reduce((a, b) => a + b, 0);
    const sorted = [...sizes.entries()].sort((a, b) => a[0] - b[0]);
    const pct = (q) => {
      if (!n) return null;
      let k = Math.min(n - 1, Math.floor(n * q));
      for (const [size, c] of sorted) { if (k < c) return size; k -= c; }
      return null;
    };
    const stats = { count: n, avg: n ? sorted.reduce((a, [size, c]) => a + size * c, 0) / n : null, p95: pct(0.95), p99: pct(0.99) };
    const floor = Number(o.floor) || 0;
    const big = prints.filter((x) => x.size >= floor).sort((a, b) => b.size - a.size).slice(0, top)
      .sort((a, b) => a.at - b.at)
      .map((x) => ({ time: x.time, at: x.at, price: Math.round(x.price * 10000) / 10000, size: x.size, side: x.side > 0 ? "buy" : "sell", n: x.n }));
    return { bars, big, levels: [...levels.values()], stats };
  };
  return { add, result };
}
