// Order flow from a share's trades (30 Nov, the owner: "On stocks same as VP
// and VWAP?"): each candle's buying and selling volume, its delta, and the
// single big trades, worked out from the trades themselves. A share's trade
// prints carry no side, so each is classed by the tick rule: a trade above
// the one before is a buy, below it a sell, at the same price the side of the
// last move. That is the usual stand-in when the quotes are not read with
// every trade; it agrees with the quote test on most trades, not all, so the
// figures are an estimate (a futures trade carries its side; Databento's are
// exact).

/**
 * trades: [{ t: unix seconds, p: price, s: size }] oldest first.
 * step: candle seconds. minSize: a trade at or above it is a big trade.
 * Returns { bars: [{ time, buy, sell, delta }], big: [{ time, at, price, size, side }] }.
 */
export function flowFromTrades(trades, step, minSize = 0) {
  const bars = [];
  const big = [];
  let lastPrice = null;
  let lastSide = 0;
  for (const tr of Array.isArray(trades) ? trades : []) {
    const p = Number(tr.p);
    const s = Number(tr.s) || 0;
    const t = Number(tr.t);
    if (!(p > 0) || !(s > 0) || !Number.isFinite(t)) continue;
    const side = lastPrice === null ? 0 : p > lastPrice ? 1 : p < lastPrice ? -1 : lastSide;
    lastPrice = p;
    if (side) lastSide = side;
    const time = Math.floor(t / step) * step;
    let bar = bars.at(-1);
    if (!bar || bar.time !== time) { bar = { time, buy: 0, sell: 0, delta: 0 }; bars.push(bar); }
    if (side > 0) bar.buy += s;
    else if (side < 0) bar.sell += s;
    bar.delta = bar.buy - bar.sell;
    if (minSize > 0 && s >= minSize && side) big.push({ time, at: t, price: p, size: s, side: side > 0 ? "buy" : "sell" });
  }
  return { bars, big };
}
