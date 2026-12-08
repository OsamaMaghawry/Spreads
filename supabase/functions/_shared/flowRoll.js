// One kept day of futures flow (futures_flow: minutes of buys and sells, the
// big trades) made lighter for the chart's days besides the replay's own
// (functions/terminal "futuresFlowSpan"; 8 Dec, the owner: "I don't see the
// delta ... in all prices"). The minutes are rolled to `step` seconds, each
// candle's highest and lowest running delta kept as lib/futuresFlow flowAt
// rolls them; the `top` biggest trades are kept; the price levels are left
// out (only the latest day's profile splits buys and sells by price).

/**
 * @param {{ bars?: any[], big?: any[], stats?: any }} r a kept day
 * @param {number} step seconds
 * @param {number} top how many of the biggest trades to keep
 */
export function rollFlow(r, step, top) {
  const bars = new Map();
  for (const b of r.bars || []) {
    const k = Math.floor(b.time / step) * step;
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
  const big = [...(r.big || [])].sort((a, b) => b.size - a.size).slice(0, top).sort((a, b) => a.at - b.at);
  return { bars: [...bars.values()].sort((a, b) => a.time - b.time), big, levels: [], stats: r.stats || {} };
}
