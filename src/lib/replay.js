// Bar replay: the chart rewound to a moment in the past and played forward,
// for practice, with a practice account that trades at the replayed prices.
//
// The owner, 25 Oct 2026: "I want to add stock replay where I can set the date
// from to for example for training purposes. and make sure to be accurate
// accross all time frames."
//
// Accurate across timeframes means every interval agrees with every other at
// the same moment, as TradingView's replay does: an hourly candle half way
// through its hour shows exactly the half hour of one-minute candles revealed
// so far. So every intraday interval is built here from one series of
// one-minute candles; daily, weekly and monthly from the broker's daily
// candles for finished days and the replayed day's own minutes for the day in
// progress. Nothing after the replay's moment is ever on screen.
//
// Pure and tested (replay.test.js); components/terminal/PriceChart.jsx
// fetches the candles (functions/terminal "replay") and drives it.

import { bucketStart, cmeDay, nyClock, nyMidnight, px } from "./terminal.js";
import { futuresSpec, roundToTick } from "../../supabase/functions/_shared/futuresSpecs.js";

const SPAN = { "1Hour": 60, "2Hour": 120, "4Hour": 240 };
const STEP = { "1Min": 60, "2Min": 120, "3Min": 180, "5Min": 300, "10Min": 600, "15Min": 900, "30Min": 1800, "1Hour": 3600, "2Hour": 7200, "4Hour": 14400 };
const CALENDAR = new Set(["1Day", "1Week", "1Month"]);
export const REPLAY_INTERVALS = [...Object.keys(STEP), ...CALENDAR];
const OPEN = 570;
const CLOSE = 960;
const HALF = 1800;

/** Whether a minute is in the regular US share session (9:30 to 16:00 New York, weekdays). */
export function inSession(t) {
  const { weekday, minutes } = nyClock(t);
  return weekday !== "Sat" && weekday !== "Sun" && minutes >= OPEN && minutes < CLOSE;
}

/**
 * A trading day as its daily candle is stamped: New York midnight for shares,
 * UTC midnight for coins, and for a futures contract ("cme") its CME trade
 * date's UTC midnight (the session from 18:00 New York the evening before).
 */
export const dayOf = (t, crypto) => (crypto === "cme" ? cmeDay(t) : crypto ? Math.floor(t / 86400) * 86400 : nyMidnight(t));
/** When that day's candle is complete: 16:00 New York for shares, the next UTC midnight for coins, 17:00 New York for a contract. */
export const dayClose = (day, crypto) => (crypto === "cme" ? nyMidnight(day + 12 * 3600) + 17 * 3600 : crypto ? day + 86400 : day + CLOSE * 60);

/**
 * The candle a minute belongs to. A share's hourly candles on a regular-hours
 * chart start at 9:30, as the live chart's do (functions/terminal sessionHours).
 */
export function bucketOf(t, interval, crypto, regular) {
  if (!crypto && regular && SPAN[interval]) return t - ((nyClock(t).minutes - OPEN) % SPAN[interval]) * 60;
  return bucketStart(t, interval, crypto);
}

function aggregate(bars, keyOf) {
  const out = [];
  for (const b of bars) {
    const time = keyOf(b);
    const last = out[out.length - 1];
    if (last && last.time === time) {
      if (b.high > last.high) last.high = b.high;
      if (b.low < last.low) last.low = b.low;
      last.close = b.close;
      last.volume += b.volume;
    } else {
      out.push({ time, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume });
    }
  }
  return out;
}

/** How many of the (sorted) candles started before `t`. */
export function countBefore(list, t) {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].time < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * The candles on screen at `cursor` (UTC seconds): every minute that began
 * before it, and nothing after. `regular`: a share's chart in regular hours.
 * Daily candles are regular-hours candles, as the broker's are.
 */
export function replayCandles({ minutes = [], days = [], context = [] }, interval, cursor, { crypto = /** @type {boolean | "cme"} */ (false), regular = false } = {}) {
  const shown = minutes.slice(0, countBefore(minutes, cursor));
  if (!CALENDAR.has(interval)) {
    // Half-hour and longer charts reach further back than the minutes do,
    // through the half-hour candles before the first minute.
    const edge = Math.min(minutes[0]?.time ?? cursor, cursor);
    const before = STEP[interval] >= HALF ? context.slice(0, countBefore(context, edge - HALF + 1)) : [];
    const all = before.length ? [...before, ...shown] : shown;
    const src = crypto || !regular ? all : all.filter((m) => inSession(m.time));
    return aggregate(src, (m) => bucketOf(m.time, interval, crypto, regular));
  }
  const today = dayOf(cursor - 1, crypto);
  let finished = days.slice(0, countBefore(days, today));
  if (crypto === "cme") {
    // A contract's finished days the daily list does not have (it reaches two
    // years, or did not load): built from the half hours and minutes loaded,
    // by CME trade date. The daily list's own day wins where both have one.
    const listed = new Set(finished.map((d) => d.time));
    const built = aggregate([...context, ...shown].filter((m) => dayOf(m.time, crypto) < today), (m) => dayOf(m.time, crypto))
      .filter((d) => !listed.has(d.time));
    if (built.length) finished = [...finished, ...built].sort((a, b) => a.time - b.time);
  }
  const native = days.find((d) => d.time === today);
  let partial = null;
  if (native && cursor >= dayClose(today, crypto)) partial = { ...native };
  else {
    const todays = shown.filter((m) => (crypto === "cme" || m.time >= today) && dayOf(m.time, crypto) === today && (crypto || inSession(m.time)));
    if (todays.length) partial = aggregate(todays, () => today)[0];
  }
  const daily = partial ? [...finished, partial] : finished;
  if (interval === "1Day") return daily;
  return aggregate(daily, (d) => bucketStart(d.time, interval, crypto));
}

/**
 * Minutes older than `keepFrom` let go, kept as half-hour candles (the
 * context), so the longer intraday charts keep their history as the replay
 * runs on. New York is a whole number of hours from UTC, so a half hour in
 * UTC is a half hour on the New York clock too.
 */
export function rollMinutes({ minutes = [], context = [], ...rest }, keepFrom) {
  const edge = Math.floor(keepFrom / HALF) * HALF;
  const n = countBefore(minutes, edge);
  if (!n) return { minutes, context, ...rest };
  return { ...rest, minutes: minutes.slice(n), context: [...context, ...aggregate(minutes.slice(0, n), (m) => Math.floor(m.time / HALF) * HALF)] };
}

/**
 * Where one step takes the replay: to the end of the next candle of `unit`.
 * Intraday units walk the minutes (null when the next ones are not loaded
 * yet); a day, week or month walks the daily candles, to the close of the
 * last trading day in it. Null at the end of the data.
 */
export function nextCursor({ minutes = [], days = [] }, unit, cursor, { crypto = /** @type {boolean | "cme"} */ (false), regular = false } = {}) {
  if (!CALENDAR.has(unit)) {
    let i = countBefore(minutes, cursor);
    while (i < minutes.length && !crypto && regular && !inSession(minutes[i].time)) i++;
    if (i >= minutes.length) return null;
    const b = bucketOf(minutes[i].time, unit, crypto, regular);
    let end = b + STEP[unit];
    // A share's last session-aligned candle of the day ends at the close.
    if (!crypto && regular && SPAN[unit]) end = Math.min(end, dayOf(b, false) + CLOSE * 60);
    return Math.max(end, minutes[i].time + 60);
  }
  const i = days.findIndex((d) => dayClose(d.time, crypto) > cursor);
  if (i === -1) return null;
  if (unit === "1Day") return dayClose(days[i].time, crypto);
  const bucket = bucketStart(days[i].time, unit, crypto);
  let j = i;
  while (j + 1 < days.length && bucketStart(days[j + 1].time, unit, crypto) === bucket) j++;
  // A week or month still running past the data ends at its last day loaded.
  return dayClose(days[j].time, crypto);
}

/**
 * Where one step back takes the replay: the last candle of `unit` on screen
 * taken off, so the one before it is the last (30 Oct, the owner: "if am on
 * 29 daily interval, i want to click a button to move to 30 or back to 28").
 * Intraday, to the start of the last candle shown; a day, week or month, to
 * the close of the trading day before it. Null when nothing before it is loaded.
 */
export function prevCursor({ minutes = [], days = [] }, unit, cursor, { crypto = /** @type {boolean | "cme"} */ (false), regular = false } = {}) {
  if (!CALENDAR.has(unit)) {
    let i = countBefore(minutes, cursor) - 1;
    while (i >= 0 && !crypto && regular && !inSession(minutes[i].time)) i--;
    return i < 0 ? null : bucketOf(minutes[i].time, unit, crypto, regular);
  }
  // The last day on screen: the last whose session had begun by the cursor.
  const begun = (d) => (crypto === "cme" ? dayClose(d.time, crypto) - 23 * 3600 : crypto ? d.time : d.time + OPEN * 60) < cursor;
  let lo = 0;
  let hi = days.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (begun(days[mid])) lo = mid + 1;
    else hi = mid;
  }
  let j = lo - 1;
  if (j < 0) return null;
  if (unit !== "1Day") {
    const bucket = bucketStart(days[j].time, unit, crypto);
    while (j > 0 && bucketStart(days[j - 1].time, unit, crypto) === bucket) j--;
  }
  return j >= 1 ? dayClose(days[j - 1].time, crypto) : null;
}

/**
 * The replay's moment for a date (YYYY-MM-DD) and where in it (`at`): the
 * date is always on the chart (1 Nov, the owner: "it goes to the date or 2
 * days before it"). "open": through the day's first minute, so every chart
 * ends on that day, a daily one with the day just begun; "close": the whole
 * day, its daily candle complete; "HH:MM": through that minute. New York time
 * for shares (9:30 to 16:00), UTC for coins (midnight to midnight).
 */
export function replayMoment(date, at, crypto = /** @type {boolean | "cme"} */ (false)) {
  const [y, m, d] = String(date).split("-").map(Number);
  // A contract keeps New York time; "open" is the 9:30 open its day trades
  // around, "close" its 17:00 halt.
  const ny = !crypto || crypto === "cme";
  const midnight = ny ? nyMidnight(Date.UTC(y, m - 1, d, 12) / 1000) : Date.UTC(y, m - 1, d) / 1000;
  if (at === "close") return crypto === "cme" ? midnight + 17 * 3600 : crypto ? midnight + 86400 : midnight + CLOSE * 60;
  if (at === "open" || !/^\d{1,2}:\d{2}$/.test(String(at))) return midnight + (ny ? OPEN * 60 : 0) + 60;
  const [hh, mm] = String(at).split(":").map(Number);
  return midnight + Math.min(24 * 60, hh * 60 + mm) * 60 + 60;
}

/** The date (YYYY-MM-DD) of a replay moment's last minute, in New York (shares) or UTC (coins). */
export function replayDate(t, crypto = /** @type {boolean | "cme"} */ (false)) {
  // A contract's is the New York calendar date the moment is in (what the date box shows).
  return new Date((t - 1) * 1000).toLocaleDateString("en-CA", { timeZone: crypto === true ? "UTC" : "America/New_York" });
}

/** A candle of `unit` in seconds (a day for a day, week or month): a step back's fallback. */
export const stepSeconds = (unit) => STEP[unit] || 86400;

/** Whether `unit` is a day, a week or a month. */
export const isCalendar = (unit) => CALENDAR.has(unit);

// ---------- the practice account ----------

export const PRACTICE_CASH = 100000;

/**
 * The futures contract a practice symbol names, or null for a share or a coin.
 * Futures are written with a leading slash ("/ES", "/MNQ"), so they can never
 * be taken for a share with the same letters (ES is also a stock).
 */
export const contractOf = (symbol) => (String(symbol || "").startsWith("/") ? futuresSpec(symbol) : null);

/**
 * One symbol's practice account. In a book of several, each starts with no
 * cash of its own (see bookValue). A futures contract's account carries its
 * size: `mult` dollars per point, `tick` its price step and `fee` the
 * commission per contract per side, so every figure below is in dollars.
 * A share's has none of the three and counts as before.
 */
export const newPractice = (cash = PRACTICE_CASH, contract = null) => ({
  cash, qty: 0, avg: 0, realized: 0, trades: [], stop: null, targets: [], orders: [], seq: 0,
  ...(contract ? { mult: contract.pointValue, tick: contract.tick, decimals: contract.decimals, fee: contract.commission, root: contract.root } : {})
});

// Dollars per point: a contract's multiplier, 1 for a share or a coin.
const multOf = (acct) => acct?.mult || 1;
// The same contract terms on a fresh account, for a rebuild from fills.
const termsOf = (acct) => (acct?.mult ? { mult: acct.mult, tick: acct.tick, decimals: acct.decimals, fee: acct.fee, root: acct.root } : {});
// A price on a contract's tick grid, rounded the way that cannot cross the
// order's own price: "down", "up" or "nearest". A share's or coin's is as typed.
const onGrid = (acct, price, mode = "nearest") => (acct?.tick ? roundToTick(price, { tick: acct.tick, decimals: acct.decimals ?? futuresSpec(acct.root)?.decimals ?? 8 }, mode) : price);
const cents = (x) => Math.round(x * 100) / 100 || 0;

/**
 * A practice fill: buying adds to a long or covers a short, selling the
 * reverse; profit is realized on the part that closes, at the average price.
 * The stop and the take-profits belong to the position: they go when it is
 * closed or turned the other way round.
 */
export function practiceFill(acct, { side, qty, price, time, why = "", range = null, was = null, orderId = null }) {
  const n = Number(qty);
  if (!(n > 0) || !(price > 0)) return acct;
  const mult = multOf(acct);
  // A contract trades on its tick grid and pays its commission on every fill.
  price = onGrid(acct, price);
  const fee = acct.mult ? cents((acct.fee || 0) * n) : 0;
  const signed = side === "buy" ? n : -n;
  let { qty: q, avg, realized } = acct;
  const before = Math.sign(q);
  if (q === 0 || Math.sign(q) === Math.sign(signed)) {
    avg = (avg * Math.abs(q) + price * n) / (Math.abs(q) + n);
    q += signed;
  } else {
    const closing = Math.min(Math.abs(q), n);
    realized += closing * (price - avg) * Math.sign(q) * mult;
    q += signed;
    if (Math.abs(q) < 1e-9) { q = 0; avg = 0; } else if (Math.sign(q) === Math.sign(signed)) avg = price;
  }
  realized -= fee;
  let cash = acct.cash - signed * price * mult - fee;
  const keep = q !== 0 && Math.sign(q) === before;
  return {
    ...acct, qty: q, avg, realized, cash,
    // `range`: the low and high of the candle it was made in (the prices it
    // may be changed to); `was`: the price it first filled at, once changed.
    // `orderId`: the broker's order a real fill came from (the Playbook's tag, lib/playbook.js).
    trades: [...acct.trades, { side, qty: n, price, time, why, ...(fee ? { fee } : {}), ...(range ? { range } : {}), ...(was ? { was } : {}), ...(orderId ? { orderId } : {}) }],
    stop: keep ? acct.stop : null, targets: keep ? acct.targets : []
  };
}

/**
 * A practice fill taken back, as if it had never been (1 Nov, the owner:
 * "Cancel, not buy or sell or reverse ... I don't want it to appear in the
 * P&L statistics"): the symbol's account built again from its other fills,
 * in order. Its stop and take-profits stay while the position left is the
 * same way round; they go with it otherwise. `index`: the fill's place in
 * `acct.trades`.
 */
// The cash an account started with, before its fills.
const startCash = (acct) => acct.trades.reduce((c, t) => c + (t.side === "buy" ? 1 : -1) * t.qty * t.price * multOf(acct) + (t.fee || 0), acct.cash);

export function cancelFill(acct, index) {
  if (!acct || !(index >= 0 && index < acct.trades.length)) return acct;
  let out = { ...newPractice(startCash(acct)), ...termsOf(acct), seq: acct.seq || 0 };
  acct.trades.forEach((t, i) => { if (i !== index) out = practiceFill(out, t); });
  const same = out.qty !== 0 && Math.sign(out.qty) === Math.sign(acct.qty);
  return { ...out, stop: same ? acct.stop : null, targets: same ? acct.targets : [], orders: acct.orders || [] };
}

/**
 * A practice fill at another price (2 Nov, the owner: "change the replay
 * entry and exit prices not based on the candle close only"): any price the
 * owner types, with no limit (2 Nov: "Who's telling you put these weird
 * limitations or conditions?!"); the account built again from its fills in
 * order. Returns { acct } or { acct, reason }.
 */
export function repriceFill(acct, index, price) {
  const t = acct?.trades?.[index];
  if (!t) return { acct, reason: "That fill is not there any more." };
  if (!(price > 0)) return { acct, reason: "Enter a price." };
  let out = { ...newPractice(startCash(acct)), ...termsOf(acct), seq: acct.seq || 0 };
  acct.trades.forEach((x, i) => { out = practiceFill(out, i === index ? { ...x, price, was: Math.abs(price - (x.was ?? x.price)) < 1e-9 ? null : (x.was ?? x.price) } : x); });
  const same = out.qty !== 0 && Math.sign(out.qty) === Math.sign(acct.qty);
  return { acct: { ...out, stop: same ? acct.stop : null, targets: same ? acct.targets : [], orders: acct.orders || [] } };
}

/**
 * A practice order to buy or sell at a price, working until the replay
 * reaches it: below the price now a buy is a limit and a sell a stop, above
 * it the other way round. `last`: the price now.
 */
export function addOrder(acct, { side, qty, price }, last) {
  const n = Number(qty);
  if (!(n > 0)) return { acct, reason: "Enter a quantity." };
  if (!(price > 0)) return { acct, reason: "Enter a price." };
  if (!(last > 0)) return { acct, reason: "No replay price yet: step forward once." };
  const kind = (side === "buy") === (price < last) ? "limit" : "stop";
  price = onGrid(acct, price, (side === "buy") === (kind === "limit") ? "down" : "up");
  const seq = (acct.seq || 0) + 1;
  return { acct: { ...acct, seq, orders: [...(acct.orders || []), { id: seq, side, qty: n, price, kind }] }, kind };
}

export const cancelOrder = (acct, id) => ({ ...acct, orders: (acct.orders || []).filter((o) => o.id !== id) });

/**
 * The working orders against one minute, oldest first. A limit fills at its
 * price or the better open; a stop at its price or the worse open (a gap).
 */
export function triggerOrders(acct, m) {
  let a = acct;
  for (const o of acct.orders || []) {
    const up = (o.side === "buy") === (o.kind === "stop");
    if (up ? m.high < o.price : m.low > o.price) continue;
    const price = up ? Math.max(o.price, m.open) : Math.min(o.price, m.open);
    a = practiceFill({ ...a, orders: (a.orders || []).filter((x) => x.id !== o.id) }, { side: o.side, qty: o.qty, price, time: m.time, why: o.kind === "limit" ? "limit" : "stoporder" });
  }
  return a;
}

/** Equity, open profit and loss, and the position's value at a price. */
export function practiceValue(acct, price) {
  const mult = multOf(acct);
  const unrealized = acct.qty && price ? (price - acct.avg) * acct.qty * mult : 0;
  return { equity: acct.cash + acct.qty * (price || 0) * mult, unrealized, realized: acct.realized };
}

/**
 * The practice stop and take-profits against the minutes just revealed,
 * minute by minute. The stop is for the whole position, whatever its size by
 * then; each take-profit for its own size (or what is left, for one without
 * a size), so a position can be sold in parts at several prices.
 *
 * A long's stop fills when the low reaches it, at the stop or at the minute's
 * open if it opened through it (a gap); a take-profit when the high reaches
 * it, at its price or the better open, nearest first. A short the other way
 * round. A stop and a take-profit inside one minute: the stop, the cautious
 * reading, after any take-profit the minute opened through.
 * `regularOnly`: a share's, which the broker's stop and limit orders only
 * act on in regular hours, so a gap overnight fills at the next open.
 */
export function triggerExits(acct, revealed, { regularOnly = false } = {}) {
  let a = acct;
  for (const m of revealed) {
    if (!a.qty || (!a.stop && !a.targets.length)) break;
    if (regularOnly && !inSession(m.time)) continue;
    const long = a.qty > 0;
    const side = long ? "sell" : "buy";
    const stopHit = a.stop && (long ? m.low <= a.stop : m.high >= a.stop);
    const hit = a.targets
      .filter((t) => (long ? m.high >= t.price : m.low <= t.price))
      .sort((x, y) => (long ? x.price - y.price : y.price - x.price));
    const filled = stopHit ? hit.filter((t) => (long ? m.open >= t.price : m.open <= t.price)) : hit;
    for (const t of filled) {
      if (!a.qty) break;
      const rest = a.targets.filter((x) => x.id !== t.id);
      // A take-profit with no size closes what the others do not: the rest.
      const n = t.qty === null
        ? Math.max(0, Math.abs(a.qty) - rest.reduce((sum, x) => sum + (x.qty || 0), 0))
        : Math.min(t.qty, Math.abs(a.qty));
      if (!(n > 0)) continue;
      a = practiceFill(a, { side, qty: n, price: long ? Math.max(t.price, m.open) : Math.min(t.price, m.open), time: m.time, why: "target" });
      if (a.qty) a = { ...a, targets: rest };
    }
    if (stopHit && a.qty) {
      a = practiceFill(a, { side, qty: Math.abs(a.qty), price: long ? Math.min(a.stop, m.open) : Math.max(a.stop, m.open), time: m.time, why: "stop" });
    }
  }
  return a;
}

/**
 * A contract roll in the replay: the continuous series moves to the next
 * contract at `time`, and `price` is the expiring contract's last price.
 * A position held into it is closed there ("roll"), as a trader rolls or
 * lets it go, and its stop, take-profits and working orders go with it: they
 * were priced in the old contract. Without this the jump between the two
 * contracts' prices would count as profit or loss that never happened.
 */
export function practiceRoll(acct, { time, price }) {
  if (!acct?.mult) return acct;
  let a = { ...acct, orders: [] };
  if (a.qty) a = practiceFill(a, { side: a.qty > 0 ? "sell" : "buy", qty: Math.abs(a.qty), price, time, why: "roll" });
  return { ...a, stop: null, targets: [] };
}

// A stop sits on the losing side of the price and a take-profit on the
// winning side, or it would fill at once.
function wrongSide(acct, kind, price, last) {
  const long = acct.qty > 0;
  const below = kind === "stop" ? long : !long;
  if (last && (below ? price >= last : price <= last)) {
    return `A ${kind === "stop" ? "stop" : "take-profit"} at ${px(price)} for a ${long ? "long" : "short"} must be ${below ? "below" : "above"} the price ${px(last)}, or it fills at once.`;
  }
  return null;
}

/**
 * Set or clear (null) the practice stop, or with "target" one take-profit
 * for the whole position in place of any others (the hotkey's).
 */
export function practiceExit(acct, kind, price, last) {
  if (!acct.qty) return { acct, reason: "No practice position to protect." };
  if (price === null) return { acct: kind === "stop" ? { ...acct, stop: null } : { ...acct, targets: [] } };
  if (!(price > 0)) return { acct, reason: "Enter a price." };
  const reason = wrongSide(acct, kind, price, last);
  if (reason) return { acct, reason };
  price = onGrid(acct, price, (acct.qty > 0) === (kind === "stop") ? "down" : "up");
  if (kind === "stop") return { acct: { ...acct, stop: price } };
  const seq = acct.seq + 1;
  return { acct: { ...acct, seq, targets: [{ id: seq, price, qty: null }] } };
}

/**
 * A take-profit for part of the position: `qty` of it, or null for what is
 * left when it fills. The sizes together may not come to more than is held.
 */
export function addTarget(acct, { price, qty }, last) {
  if (!acct.qty) return { acct, reason: "No practice position to take profit on." };
  if (!(price > 0)) return { acct, reason: "Enter a price." };
  const reason = wrongSide(acct, "target", price, last);
  if (reason) return { acct, reason };
  const held = Math.abs(acct.qty);
  if (qty === null) {
    const rest = acct.targets.find((t) => t.qty === null);
    if (rest) return { acct, reason: `The take-profit at ${px(rest.price)} is already for what is left. Remove it first, or give this one a size.` };
  } else {
    if (!(qty > 0)) return { acct, reason: "Enter a size." };
    const sized = acct.targets.reduce((sum, t) => sum + (t.qty || 0), 0);
    if (sized + qty > held + 1e-9) return { acct, reason: `Take-profits would cover ${+(sized + qty).toFixed(9)} of the ${+held.toFixed(9)} held.` };
  }
  const seq = acct.seq + 1;
  return { acct: { ...acct, seq, targets: [...acct.targets, { id: seq, price: onGrid(acct, price, acct.qty > 0 ? "up" : "down"), qty }] } };
}

export const removeTarget = (acct, id) => ({ ...acct, targets: acct.targets.filter((t) => t.id !== id) });

/** One take-profit moved to another price, its size kept (2 Dec: dragged on the replay's chart). */
export function moveTarget(acct, id, price, last) {
  const t = acct.targets.find((x) => x.id === id);
  if (!t) return { acct, reason: "That take-profit is gone." };
  if (!(price > 0)) return { acct, reason: "Enter a price." };
  const reason = wrongSide(acct, "target", price, last);
  if (reason) return { acct, reason };
  const at = onGrid(acct, price, acct.qty > 0 ? "up" : "down");
  return { acct: { ...acct, targets: acct.targets.map((x) => (x.id === id ? { ...x, price: at } : x)) } };
}

/**
 * What an exit at `price` makes or loses on `qty` of the position (null: all
 * of it), before fees (8 Dec, the owner: "this stop loss is ... potential
 * negative with how many points and how much in dollar terms"): points (a
 * share's dollars where there is no point value) and dollars, with a text.
 */
export function exitOutcome(acct, price, qty = null) {
  if (!acct?.qty || !(price > 0)) return null;
  const n = qty === null ? Math.abs(acct.qty) : Math.min(qty, Math.abs(acct.qty));
  const move = acct.qty > 0 ? price - acct.avg : acct.avg - price;
  const points = Math.round(move * 1e6) / 1e6;
  const usd = Math.round(move * n * (acct.mult || 1) * 100) / 100;
  const sign = (v) => (v > 0 ? "+" : v < 0 ? "−" : "");
  const dp = acct.mult ? Math.min(4, Math.max(0, acct.decimals ?? 2)) : 2;
  const amount = `${sign(usd)}$${Math.abs(usd).toLocaleString("en-US", { minimumFractionDigits: Math.abs(usd) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const text = acct.mult
    ? `${sign(points)}${Math.abs(points).toFixed(dp)} pts · ${amount}`
    : `${sign(points)}$${Math.abs(points).toFixed(2)}/sh · ${amount}`;
  return { points, usd, qty: n, text };
}

/**
 * A take-profit's reward over the stop's risk, per contract (8 Dec, the
 * owner: "how many X's from the stop loss ... 1, 1.1, 1.5, 2 times, or
 * 0.7"): null without a stop, or with a stop at or past the entry (no risk).
 */
export function rewardRisk(acct, price, stop = acct?.stop) {
  if (!acct?.qty || !stop || !(price > 0)) return null;
  const long = acct.qty > 0;
  const risk = long ? acct.avg - stop : stop - acct.avg;
  const reward = long ? price - acct.avg : acct.avg - price;
  if (!(risk > 1e-12)) return null;
  return Math.round((reward / risk) * 100) / 100;
}

/** A ratio as shown: 1.5, 2, 0.67 (two places under 1, one from 1, none from 10). */
const ratioText = (v) => String(Number(v.toFixed(v >= 10 ? 0 : v >= 1 ? 1 : 2)));

/**
 * A take-profit beside the stop: "1.5× stop" (its reward over the stop's
 * risk); and the other way, for the stop once a take-profit is set (8 Dec,
 * the owner: "if I put the take profit first, when I put the stop loss, it
 * says the opposite"): "0.5× TP1" (its risk over the nearest take-profit's
 * reward). "" where it cannot be said.
 */
export function targetVsStop(acct, price, stop = acct?.stop) {
  const r = rewardRisk(acct, price, stop);
  return r === null ? "" : `${ratioText(r)}× stop`;
}
export function stopVsTarget(acct, stop = acct?.stop) {
  if (!acct?.qty || !stop || !acct.targets.length) return "";
  const first = [...acct.targets].sort((a, b) => (acct.qty > 0 ? a.price - b.price : b.price - a.price))[0];
  const r = rewardRisk(acct, first.price, stop);
  if (!(r > 0)) return "";
  return `${ratioText(1 / r)}× ${acct.targets.length > 1 ? "TP1" : "TP"}`;
}

/** What no take-profit closes: the runner. */
export const runnerOf = (acct) => (acct?.qty && acct.targets.length && !acct.targets.some((t) => t.qty === null)
  ? Math.max(0, Math.abs(acct.qty) - acct.targets.reduce((sum, t) => sum + (t.qty || 0), 0)) : 0);

/**
 * One take-profit's size changed (8 Dec, the owner: "something it can control
 * how many contracts I want to take profit at this point"): `qty` null for all
 * that is left, else a number; the take-profits together never cover more
 * than is held, and only one is for what is left.
 */
export function resizeTarget(acct, id, qty) {
  const t = acct.targets.find((x) => x.id === id);
  if (!t) return { acct, reason: "That take-profit is gone." };
  const held = Math.abs(acct.qty);
  const others = acct.targets.filter((x) => x.id !== id);
  if (qty === null) {
    const rest = others.find((x) => x.qty === null);
    if (rest) return { acct, reason: `The take-profit at ${px(rest.price)} is already for what is left.` };
  } else {
    if (!(qty > 0)) return { acct, reason: "Enter a size." };
    const sized = others.reduce((sum, x) => sum + (x.qty || 0), 0);
    if (sized + qty > held + 1e-9) return { acct, reason: `Take-profits would cover ${+(sized + qty).toFixed(9)} of the ${+held.toFixed(9)} held.` };
    if (qty >= held - 1e-9 && !others.length) qty = null;
  }
  return { acct: { ...acct, targets: acct.targets.map((x) => (x.id === id ? { ...x, qty } : x)) } };
}

/**
 * What a take-profit dragged out on the chart is for (8 Dec, the owner: "I
 * added one, and the other one I pressed the cancel button ... when the price
 * hit, both are sold"): on one contract (or a coin), all of it; on more, one
 * contract, so nothing is sold that the trader did not choose. Its size box
 * opens to say how many; what no take-profit closes runs. Null when every
 * contract already has a take-profit.
 */
export function newTargetSize(acct, whole = true) {
  const held = Math.abs(acct.qty);
  const sized = acct.targets.reduce((sum, x) => sum + (x.qty || 0), 0);
  const rest = acct.targets.find((x) => x.qty === null);
  // What a new one can take: what no take-profit closes, or one from the one for the rest.
  const free = rest ? held - sized - 1 : held - sized;
  if (!whole) return !acct.targets.length ? { qty: null } : rest ? null : free > 1e-9 ? { qty: null } : null;
  if (held <= 1 && !acct.targets.length) return { qty: null };
  return free >= 1 - 1e-9 ? { qty: 1 } : null;
}

/**
 * A take-profit's size as typed: blank or "all" for what is left, "50%" for
 * that part of the position (whole shares, at least one), or a number of
 * shares or coins.
 */
export function targetSize(text, position, crypto) {
  const t = String(text || "").trim().toLowerCase();
  const held = Math.abs(position);
  // Shares and futures contracts come whole; coins in parts.
  const unit = crypto === "cme" ? "contracts" : "shares";
  if (!t || t === "all") return { qty: null };
  const pct = t.endsWith("%");
  const n = Number(pct ? t.slice(0, -1) : t);
  if (!(n > 0)) return { reason: `Size: a number of ${unit}, a percentage like 50%, or blank for all.` };
  if (pct && n >= 100) return { qty: null };
  let qty = pct ? held * n / 100 : n;
  if (crypto !== true) {
    if (!pct && !Number.isInteger(n)) return { reason: `${unit === "contracts" ? "Contracts" : "Shares"} come whole.` };
    qty = Math.max(1, Math.floor(qty));
  } else qty = Math.floor(qty * 1e9) / 1e9;
  return { qty };
}

// ---------- the practice book: several symbols, one pot of cash ----------
//
// 25 Oct: "Make sure that I can open muliple ticker at the same time during
// the reply". Each symbol keeps its own account (the rules above), starting
// from no cash; the book adds them up over the one practice balance.

/** A symbol's account in the book, or a fresh one. */
export const acctIn = (book, symbol) => book[symbol] || newPractice(0, contractOf(symbol));

/** Equity, cash, open and closed profit across the book, at each symbol's price (`priceOf`); a symbol without one counts at cost. */
export function bookValue(book, priceOf, start = PRACTICE_CASH) {
  let cash = start;
  let held = 0;
  let unrealized = 0;
  let realized = 0;
  for (const [symbol, a] of Object.entries(book)) {
    const p = a.qty ? priceOf(symbol) : null;
    cash += a.cash;
    held += a.qty * (p || a.avg) * multOf(a);
    if (p) unrealized += (p - a.avg) * a.qty * multOf(a);
    realized += a.realized;
  }
  return { equity: cash + held, cash, unrealized, realized };
}

// ---------- results: round trips and their statistics ----------
//
// 25 Oct: "p/l taking the numbers based on the buy and sell happened on the
// reply". A round trip runs from flat to flat: every fill that opens or adds
// to the position, and every one that reduces it, until it is flat again (or
// turned the other way round, which closes one trip and opens the next).

/**
 * A symbol's fills as round trips, oldest first: the side, when it opened and
 * closed, its largest size, the average entry and exit, the profit taken, the
 * return on the cost of what was closed, and how it was closed (the reasons
 * on the closing fills: "stop", "target", a hotkey, or "" for by hand). The
 * last may still be open.
 */
export function roundTrips(trades, mult = 1) {
  const out = [];
  let q = 0;
  let avg = 0;
  /** @type {any} */
  let trip = null;
  const begin = (sign, t, n) => {
    trip = { side: sign > 0 ? "long" : "short", entryTime: t.time, exitTime: null, maxSize: n, entryQty: n, entryValue: n * t.price, exitQty: 0, exitValue: 0, realized: 0, fills: 1, closedBy: [],
      entryOrderId: t.orderId || null, carried: t.why === "carried",
      // The opening order alone (all its fills before anything was sold or
      // bought back): its size and price, the risk at entry (lib/playbook.js).
      openQty: n, openValue: n * t.price };
    q = sign * n;
    avg = t.price;
  };
  const finish = (open) => {
    const avgEntry = trip.entryValue / trip.entryQty;
    out.push({
      side: trip.side, entryTime: trip.entryTime, exitTime: open ? null : trip.exitTime, open, size: trip.maxSize,
      avgEntry, avgExit: trip.exitQty ? trip.exitValue / trip.exitQty : null, closedQty: trip.exitQty,
      // A contract's return on its notional value means nothing to a futures
      // trader: it has none, and `points` (the average exit against the
      // average entry, per contract, the right way round) instead.
      realized: trip.realized, returnPct: trip.exitQty && mult === 1 ? trip.realized / (avgEntry * trip.exitQty) : null,
      ...(mult === 1 ? {} : { points: trip.exitQty ? (trip.exitValue / trip.exitQty - avgEntry) * (trip.side === "long" ? 1 : -1) : null }),
      fills: trip.fills, closedBy: [...new Set(trip.closedBy)],
      // The order of the fill that opened it (a real account's), and whether it
      // was held from before the period rather than opened in it.
      entryOrderId: trip.entryOrderId, carried: trip.carried,
      openQty: trip.openQty, openPrice: trip.openValue / trip.openQty
    });
    trip = null;
  };
  for (const t of trades) {
    const n = Number(t.qty);
    if (!(n > 0) || !(t.price > 0)) continue;
    const sign = t.side === "buy" ? 1 : -1;
    // A contract's commission is charged to the trip it was paid in; a fill
    // that turns the position round pays it in proportion to each side.
    const fee = Number(t.fee) || 0;
    if (!trip) { begin(sign, t, n); trip.realized -= fee; continue; }
    if (Math.sign(q) === sign) {
      trip.realized -= fee;
      avg = (avg * Math.abs(q) + t.price * n) / (Math.abs(q) + n);
      q += sign * n;
      trip.entryQty += n;
      trip.entryValue += n * t.price;
      trip.maxSize = Math.max(trip.maxSize, Math.abs(q));
      trip.fills += 1;
      if (trip.entryOrderId && t.orderId === trip.entryOrderId && trip.exitQty === 0) { trip.openQty += n; trip.openValue += n * t.price; }
      continue;
    }
    const closing = Math.min(Math.abs(q), n);
    trip.realized += closing * (t.price - avg) * Math.sign(q) * mult - fee * closing / n;
    trip.exitQty += closing;
    trip.exitValue += closing * t.price;
    trip.exitTime = t.time;
    trip.fills += 1;
    trip.closedBy.push(t.why || "");
    q += sign * n;
    if (Math.abs(q) < 1e-9) finish(false);
    else if (Math.sign(q) === sign) {
      const rest = Math.abs(q);
      finish(false);
      begin(sign, t, rest);
      trip.realized -= fee * rest / n;
    }
  }
  if (trip) finish(true);
  return out;
}

/** Every symbol's round trips in the book, with the symbol, in the order they opened. */
export const bookTrips = (book) => Object.entries(book)
  .flatMap(([symbol, a]) => roundTrips(a.trades, multOf(a)).map((t) => ({ ...t, symbol })))
  .sort((x, y) => x.entryTime - y.entryTime);

/**
 * The statistics of a list of round trips: how many closed, won and lost,
 * the win rate, average win and loss, profit factor (gross profit over gross
 * loss), expectancy (the average closed trip), the largest of each, the
 * average time held, and the profit taken in all (open trips' part included).
 */
export function tradeStats(trips) {
  const closed = trips.filter((t) => !t.open);
  const wins = closed.filter((t) => t.realized > 1e-9);
  const losses = closed.filter((t) => t.realized < -1e-9);
  const sum = (xs) => xs.reduce((a, t) => a + t.realized, 0);
  const grossProfit = sum(wins);
  const grossLoss = sum(losses);
  return {
    trades: closed.length, open: trips.length - closed.length, wins: wins.length, losses: losses.length,
    winRate: closed.length ? wins.length / closed.length : null,
    grossProfit, grossLoss, realized: sum(trips),
    avgWin: wins.length ? grossProfit / wins.length : null,
    avgLoss: losses.length ? grossLoss / losses.length : null,
    profitFactor: grossLoss < 0 ? grossProfit / -grossLoss : null,
    expectancy: closed.length ? sum(closed) / closed.length : null,
    largestWin: wins.length ? Math.max(...wins.map((t) => t.realized)) : null,
    largestLoss: losses.length ? Math.min(...losses.map((t) => t.realized)) : null,
    avgHold: closed.length ? closed.reduce((a, t) => a + (t.exitTime - t.entryTime), 0) / closed.length : null
  };
}

/** "Thu, Mar 5, 2026, 10:42" in New York time, for the replay bar. */
export function replayClock(t, crypto) {
  const utc = crypto === true;
  return new Date(t * 1000).toLocaleString("en-US", { timeZone: utc ? "UTC" : "America/New_York", weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) + (utc ? " UTC" : " New York");
}
