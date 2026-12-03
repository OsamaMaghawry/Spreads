// The last minutes of a share's order flow from the live stream (3 Dec, the
// owner, on the cumulative delta: "seems not accurate and not updated"; then
// "build the free version"). Every exchange's trades come from Alpaca's free
// feed 15 minutes late (functions/terminal "flow"); EODHD's real-time stream,
// which the chart already hears on the owner's plan, fills the minutes after.
// Its trades are kept here from when the chart opened, and classed the same
// way (_shared/orderFlow.js). A minute is taken from the stream only when the
// stream heard all of it and the late feed has not reached it, so the two
// never count the same trade twice. Minutes between the two (just after the
// chart opens) stay empty until the late feed reaches them.
import { flowAccumulator } from "../../supabase/functions/_shared/orderFlow.js";

// How far back the stream's trades are kept: past the late feed's 15 minutes.
export const LIVE_KEEP_SECONDS = 30 * 60;

/** A store of one symbol's streamed trades, whole from `start` (unix seconds; by default, its first trade). */
export function liveStore(symbol, start = null) {
  return { symbol, start, trades: [] };
}

/**
 * Keeps one streamed trade ({ price, size, at, conditions }) in the store and
 * drops those older than LIVE_KEEP_SECONDS; once some are dropped, the store
 * is whole only from the oldest kept, so `start` moves up with it.
 */
export function keepLiveTrade(store, m, now = Date.now() / 1000) {
  const t = typeof m.at === "number" ? (m.at > 1e12 ? m.at / 1000 : m.at) : Date.parse(m.at) / 1000;
  const p = Number(m.price);
  const s = Number(m.size);
  if (!Number.isFinite(t) || !(p > 0) || !(s > 0)) return;
  if (store.start === null) store.start = t;
  store.trades.push({ t, p, s, c: Array.isArray(m.conditions) ? m.conditions : undefined });
  const keepFrom = now - LIVE_KEEP_SECONDS;
  if (store.trades[0].t < keepFrom) {
    const i = store.trades.findIndex((x) => x.t >= keepFrom);
    store.trades.splice(0, i < 0 ? store.trades.length : i);
    store.start = Math.max(store.start, keepFrom);
  }
}

/**
 * The late feed's flow (`today`: { bars, big, levels, stats, until }) with the
 * stream's minutes after it.
 * @returns {{ flow: any, from: number | null, gap: [number, number] | null }}
 *   from: the first minute taken from the stream; gap: the minutes neither has.
 */
export function withLiveTail(today, store, opts = {}) {
  if (!store || !store.trades.length || store.start === null) return { flow: today, from: null, gap: null };
  // The late feed's last minute may be cut part way: from it on, the stream's, where it heard it all.
  const cut = today?.until != null ? Math.floor(today.until / 60) * 60 : -Infinity;
  const whole = Math.ceil(store.start / 60) * 60;
  const from = Math.max(cut, whole);
  const trades = [...store.trades].sort((a, b) => a.t - b.t);
  if (!(trades.at(-1).t >= from)) return { flow: today, from: null, gap: null };
  const acc = flowAccumulator(60, opts);
  // The trades before `from` only set the tick rule's last price and side.
  for (const tr of trades) acc.add(tr);
  const live = acc.result();
  const mine = (time) => time >= from;
  const base = today || { bars: [], big: [], levels: [], stats: {}, until: null };
  const flow = {
    ...base,
    bars: [...base.bars.filter((b) => b.time < from), ...live.bars.filter((b) => mine(b.time))],
    big: [...base.big.filter((b) => b.time < from), ...live.big.filter((b) => mine(b.time))],
    levels: [...base.levels.filter((l) => l[0] < from), ...live.levels.filter((l) => mine(l[0]))],
    stats: base.stats && base.stats.count ? base.stats : live.stats,
    live: true
  };
  /** @type {[number, number] | null} */
  const gap = Number.isFinite(cut) && whole > cut + 60 ? [cut + 60, whole] : null;
  return { flow, from, gap };
}
