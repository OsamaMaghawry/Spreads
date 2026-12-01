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
 * trades: [{ t: unix seconds (fractions kept), p: price, s: size, c?: conditions }], oldest first.
 * step: candle seconds.
 * opts: { minTrade: delta counts trades of at least this size (0: all),
 *         excludeOdd, excludeLate, aggMs: join same-side prints within this
 *         many milliseconds (0: each print), aggSamePrice: only at one price,
 *         top: how many of the biggest trades to return }.
 * Returns { bars: [{ time, buy, sell, delta }], big: [{ time, at, price, size, side }],
 *   levels: [[candle time, price, buy, sell]], stats: { count, avg, p95, p99 } }.
 * Levels are kept per candle, so a later read from the last candle on
 * replaces that candle's rows rather than adding to them.
 */
export function flowFromTrades(trades, step, opts = {}) {
  const o = typeof opts === "number" ? { top: 5000, floor: opts } : opts;
  const minTrade = Number(o.minTrade) || 0;
  const aggMs = Math.max(0, Number(o.aggMs) || 0);
  const top = Math.max(0, Number(o.top ?? 5000));
  const bars = [];
  const levels = new Map();
  const prints = [];
  let lastPrice = null;
  let lastSide = 0;
  for (const tr of Array.isArray(trades) ? trades : []) {
    const p = Number(tr.p);
    const s = Number(tr.s) || 0;
    const t = Number(tr.t);
    if (!(p > 0) || !(s > 0) || !Number.isFinite(t)) continue;
    if (o.excludeLate && Array.isArray(tr.c) && tr.c.some((c) => LATE.has(c))) continue;
    const side = lastPrice === null ? 0 : p > lastPrice ? 1 : p < lastPrice ? -1 : lastSide;
    lastPrice = p;
    if (side) lastSide = side;
    const time = Math.floor(t / step) * step;
    let bar = bars.at(-1);
    if (!bar || bar.time !== time) { bar = { time, buy: 0, sell: 0, delta: 0 }; bars.push(bar); }
    if (s >= minTrade) {
      if (side > 0) bar.buy += s;
      else if (side < 0) bar.sell += s;
      bar.delta = bar.buy - bar.sell;
    }
    const cents = Math.round(p * 100) / 100;
    const lk = `${time}|${cents}`;
    const lv = levels.get(lk) || [time, cents, 0, 0];
    if (side > 0) lv[2] += s; else if (side < 0) lv[3] += s;
    levels.set(lk, lv);
    if (!side || (o.excludeOdd && isOdd(tr))) continue;
    // A sweep: same side, within aggMs of the first print, (at one price).
    const prev = prints.at(-1);
    if (aggMs > 0 && prev && prev.side === side && (t - prev.at) * 1000 <= aggMs && prev.time === time && (!o.aggSamePrice || prev.price === p)) {
      prev.price = (prev.price * prev.size + p * s) / (prev.size + s);
      prev.size += s;
    } else {
      prints.push({ time, at: t, price: p, size: s, side });
    }
  }
  const sizes = prints.map((x) => x.size).sort((a, b) => a - b);
  const pct = (q) => (sizes.length ? sizes[Math.min(sizes.length - 1, Math.floor(sizes.length * q))] : null);
  const stats = { count: sizes.length, avg: sizes.length ? sizes.reduce((a, b) => a + b, 0) / sizes.length : null, p95: pct(0.95), p99: pct(0.99) };
  const floor = Number(o.floor) || 0;
  const big = prints.filter((x) => x.size >= floor).sort((a, b) => b.size - a.size).slice(0, top)
    .sort((a, b) => a.at - b.at)
    .map((x) => ({ time: x.time, at: x.at, price: Math.round(x.price * 10000) / 10000, size: x.size, side: x.side > 0 ? "buy" : "sell" }));
  return { bars, big, levels: [...levels.values()], stats };
}
