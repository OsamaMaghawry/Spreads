import test from "node:test";
import assert from "node:assert/strict";
import { replayCandles, nextCursor, inSession, dayOf, practiceFill, practiceValue, triggerExits, practiceExit, addTarget, removeTarget, targetSize, newPractice, countBefore, rollMinutes, roundTrips, tradeStats, bookValue, bookTrips, acctIn, prevCursor, replayMoment, replayDate, cancelFill, repriceFill, addOrder, cancelOrder, triggerOrders } from "./replay.js";

// New York is UTC-4 in October: 9:30 is 13:30Z.
const ny = (date, hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return Date.parse(`${date}T00:00:00Z`) / 1000 + (h + 4) * 3600 + m * 60;
};
// Every minute from 8:00 to 17:00 on Thursday 22 and Friday 23 Oct 2026; each
// candle's close is a running count, so sums and extremes are easy to check.
const minutes = [];
let k = 0;
for (const date of ["2026-10-22", "2026-10-23"]) {
  for (let t = ny(date, "08:00"); t < ny(date, "17:00"); t += 60) {
    k += 1;
    minutes.push({ time: t, open: k - 0.5, high: k + 1, low: k - 1, close: k, volume: 10 });
  }
}
const day = (date, o, h, l, c) => ({ time: Date.parse(`${date}T04:00:00Z`) / 1000, open: o, high: h, low: l, close: c, volume: 1000 });
// The broker's own daily candles (regular hours), deliberately not equal to
// the minutes' sums, to show which is used where.
const days = [day("2026-10-20", 1, 2, 0.5, 1.5), day("2026-10-21", 2, 3, 1, 2.5), day("2026-10-22", 90, 400, 89, 390), day("2026-10-23", 600, 900, 590, 890)];
const data = { minutes, days };
const at = (t, interval, regular = true) => replayCandles(data, interval, t, { regular });
const fri1042 = ny("2026-10-23", "10:42");

test("the regular session", () => {
  assert.equal(inSession(ny("2026-10-23", "09:30")), true);
  assert.equal(inSession(ny("2026-10-23", "09:29")), false);
  assert.equal(inSession(ny("2026-10-23", "16:00")), false);
  assert.equal(dayOf(ny("2026-10-23", "10:42"), false), Date.parse("2026-10-23T04:00:00Z") / 1000);
});

test("nothing after the replay's moment is ever on screen, at any interval", () => {
  for (const iv of ["1Min", "5Min", "15Min", "1Hour", "4Hour", "1Day", "1Week", "1Month"]) {
    for (const regular of [true, false]) {
      const list = at(fri1042, iv, regular);
      const lastMinute = minutes[countBefore(minutes, fri1042) - 1];
      assert.ok(list.length > 0, iv);
      assert.ok(list.every((c) => c.high <= lastMinute.high), `${iv} shows a later high`);
      assert.equal(list.at(-1).close, lastMinute.close, `${iv} ends at the last revealed price`);
    }
  }
});

test("every interval agrees: an hour half done is exactly its minutes so far", () => {
  const ones = at(fri1042, "1Min");
  const hours = at(fri1042, "1Hour");
  const fives = at(fri1042, "5Min");
  // The 10:30 hourly candle so far: the twelve minutes 10:30 to 10:41.
  const h = hours.at(-1);
  assert.equal(h.time, ny("2026-10-23", "10:30"));
  const its = ones.filter((m) => m.time >= h.time);
  assert.equal(its.length, 12);
  assert.deepEqual([h.open, h.high, h.low, h.close, h.volume], [its[0].open, Math.max(...its.map((m) => m.high)), Math.min(...its.map((m) => m.low)), its.at(-1).close, 120]);
  // The first hour starts at the open, as the live chart's do.
  assert.equal(hours.filter((c) => c.time < h.time).at(-1).time, ny("2026-10-23", "09:30"));
  assert.equal(fives.at(-1).time, ny("2026-10-23", "10:40"));
  assert.equal(fives.at(-1).volume, 20);
  // The day's high across intervals is the same number.
  const todays = (list) => Math.max(...list.filter((c) => c.time >= ny("2026-10-23", "09:30")).map((c) => c.high));
  assert.equal(todays(hours), todays(ones));
  assert.equal(todays(fives), todays(ones));
});

test("daily: finished days are the broker's; the day in progress is its minutes; at the close, the broker's again", () => {
  const d = at(fri1042, "1Day");
  assert.deepEqual(d.slice(0, 3).map((c) => c.close), [1.5, 2.5, 390]);
  const sessionSoFar = minutes.filter((m) => m.time >= ny("2026-10-23", "09:30") && m.time < fri1042);
  assert.deepEqual([d.at(-1).open, d.at(-1).close, d.at(-1).volume], [sessionSoFar[0].open, sessionSoFar.at(-1).close, sessionSoFar.length * 10]);
  const closed = at(ny("2026-10-23", "16:00"), "1Day");
  assert.equal(closed.at(-1).close, 890);
  // Before Friday's open, the chart ends at Thursday.
  assert.equal(at(ny("2026-10-23", "09:00"), "1Day").at(-1).close, 390);
  // The week: Tuesday to Friday so far, in one candle.
  const w = at(fri1042, "1Week");
  assert.equal(w.length, 1);
  assert.deepEqual([w[0].open, w[0].close], [1, d.at(-1).close]);
});

test("a step goes to the end of the next candle", () => {
  const step = (unit, t, regular = true) => nextCursor(data, unit, t, { regular });
  assert.equal(step("1Min", fri1042), ny("2026-10-23", "10:43"));
  assert.equal(step("5Min", fri1042), ny("2026-10-23", "10:45"));
  assert.equal(step("1Hour", fri1042), ny("2026-10-23", "11:30"));
  // The last session-aligned candle stops at the close.
  assert.equal(step("4Hour", ny("2026-10-23", "13:31")), ny("2026-10-23", "16:00"));
  // After the close, a regular-hours step goes to the next session.
  assert.equal(step("5Min", ny("2026-10-22", "16:00")), ny("2026-10-23", "09:35"));
  assert.equal(step("5Min", ny("2026-10-22", "16:00"), false), ny("2026-10-22", "16:05"));
  assert.equal(step("1Day", ny("2026-10-22", "12:00")), ny("2026-10-22", "16:00"));
  assert.equal(step("1Day", ny("2026-10-22", "16:00")), ny("2026-10-23", "16:00"));
  assert.equal(step("1Week", ny("2026-10-20", "12:00")), ny("2026-10-23", "16:00"));
  // The end of the data: nothing more to show.
  assert.equal(step("1Min", ny("2026-10-23", "17:00"), false), null);
  assert.equal(step("1Day", ny("2026-10-23", "16:00")), null);
});

test("the practice account: averages, realized profit, a flip to short, cash", () => {
  let a = newPractice();
  a = practiceFill(a, { side: "buy", qty: 10, price: 100, time: 1 });
  a = practiceFill(a, { side: "buy", qty: 10, price: 110, time: 2 });
  assert.deepEqual([a.qty, a.avg], [20, 105]);
  a = practiceFill(a, { side: "sell", qty: 15, price: 120, time: 3 });
  assert.deepEqual([a.qty, a.avg, a.realized], [5, 105, 225]);
  a = practiceFill(a, { side: "sell", qty: 10, price: 100, time: 4 });
  assert.deepEqual([a.qty, a.avg, a.realized], [-5, 100, 200]);
  assert.equal(a.cash, 100000 - 1000 - 1100 + 1800 + 1000);
  const v = practiceValue(a, 90);
  assert.deepEqual([v.unrealized, v.equity], [50, a.cash - 450]);
  a = practiceFill(a, { side: "buy", qty: 5, price: 90, time: 5 });
  assert.deepEqual([a.qty, a.avg, a.realized], [0, 0, 250]);
  assert.equal(practiceValue(a, 90).equity, 100250);
});

test("practice stop: on the low for a long, at the open through a gap; covering what was added after it", () => {
  let a = practiceFill(newPractice(), { side: "buy", qty: 10, price: 100, time: 1 });
  a = practiceExit(a, "stop", 95, 100).acct;
  // Bought more after setting the stop: the stop covers all of it.
  a = practiceFill(a, { side: "buy", qty: 10, price: 100, time: 2 });
  assert.equal(a.stop, 95);
  a = triggerExits(a, [{ time: 3, open: 99, high: 99, low: 96, close: 97 }]);
  assert.equal(a.qty, 20);
  a = triggerExits(a, [{ time: 4, open: 94, high: 94.5, low: 93, close: 94 }]);
  assert.deepEqual([a.qty, a.realized, a.trades.at(-1).price, a.trades.at(-1).qty, a.trades.at(-1).why, a.stop], [0, -120, 94, 20, "stop", null]);
});

test("practice take-profit: on the high, better at a gap; with the stop, one cancels the other; a short the other way round", () => {
  let a = practiceFill(newPractice(), { side: "buy", qty: 10, price: 100, time: 1 });
  a = practiceExit(a, "stop", 95, 100).acct;
  a = practiceExit(a, "target", 110, 100).acct;
  a = triggerExits(a, [{ time: 2, open: 104, high: 110.5, low: 103, close: 110 }]);
  assert.deepEqual([a.qty, a.trades.at(-1).price, a.trades.at(-1).why, a.stop, a.targets], [0, 110, "target", null, []]);
  let g = practiceExit(practiceExit(practiceFill(newPractice(), { side: "buy", qty: 10, price: 100, time: 1 }), "target", 110, 100).acct, "stop", 95, 100).acct;
  g = triggerExits(g, [{ time: 2, open: 112, high: 113, low: 111, close: 112 }]);
  assert.equal(g.trades.at(-1).price, 112);
  // Both inside one minute: the stop.
  let both = practiceExit(practiceExit(practiceFill(newPractice(), { side: "buy", qty: 1, price: 100, time: 1 }), "target", 101, 100).acct, "stop", 99, 100).acct;
  both = triggerExits(both, [{ time: 2, open: 100, high: 101.5, low: 98.5, close: 100 }]);
  assert.equal(both.trades.at(-1).why, "stop");
  let s = practiceFill(newPractice(), { side: "sell", qty: 4, price: 50, time: 1 });
  s = practiceExit(s, "target", 45, 50).acct;
  s = practiceExit(s, "stop", 52, 50).acct;
  s = triggerExits(s, [{ time: 2, open: 49, high: 49.5, low: 44.9, close: 45 }]);
  assert.deepEqual([s.qty, s.trades.at(-1).price, s.trades.at(-1).why], [0, 45, "target"]);
});

test("take-profits in parts: each sells its size at its price, the stop guards what is left", () => {
  let a = practiceFill(newPractice(), { side: "buy", qty: 100, price: 50, time: 1 });
  a = practiceExit(a, "stop", 49, 50).acct;
  a = addTarget(a, { price: 51, qty: 50 }, 50).acct;
  a = addTarget(a, { price: 52, qty: 25 }, 50).acct;
  a = addTarget(a, { price: 53, qty: null }, 50).acct;
  assert.equal(a.targets.length, 3);
  // The first part goes at 51; the stop stays, for the 50 left.
  a = triggerExits(a, [{ time: 2, open: 50.5, high: 51.2, low: 50.4, close: 51 }]);
  assert.deepEqual([a.qty, a.trades.at(-1).qty, a.trades.at(-1).price, a.stop, a.targets.map((t) => t.price)], [50, 50, 51, 49, [52, 53]]);
  // Both of the others inside one minute, nearest first: 25 at 52, the rest at 53.
  a = triggerExits(a, [{ time: 3, open: 51.5, high: 53.4, low: 51.4, close: 53 }]);
  assert.deepEqual(a.trades.slice(-2).map((t) => [t.qty, t.price, t.why]), [[25, 52, "target"], [25, 53, "target"]]);
  assert.deepEqual([a.qty, a.stop, a.targets], [0, null, []]);
  assert.equal(a.realized, 50 * 1 + 25 * 2 + 25 * 3);
  // After the first part, the stop takes all that is left.
  let b = practiceFill(newPractice(), { side: "buy", qty: 10, price: 50, time: 1 });
  b = practiceExit(b, "stop", 49, 50).acct;
  b = addTarget(b, { price: 51, qty: 4 }, 50).acct;
  b = addTarget(b, { price: 52, qty: 6 }, 50).acct;
  b = triggerExits(b, [{ time: 2, open: 50, high: 51, low: 50, close: 51 }, { time: 3, open: 50.5, high: 50.5, low: 48.8, close: 49 }]);
  assert.deepEqual(b.trades.slice(1).map((t) => [t.qty, t.price, t.why]), [[4, 51, "target"], [6, 49, "stop"]]);
  // A part bigger than what is left by then sells only what is left.
  let c = addTarget(practiceFill(newPractice(), { side: "buy", qty: 10, price: 50, time: 1 }), { price: 51, qty: 8 }, 50).acct;
  c = practiceFill(c, { side: "sell", qty: 5, price: 50.5, time: 2 });
  c = triggerExits(c, [{ time: 3, open: 50.6, high: 51.1, low: 50.6, close: 51 }]);
  assert.deepEqual([c.qty, c.trades.at(-1).qty], [0, 5]);
});

test("take-profit sizes: refused past what is held, one for the rest at a time; removed one by one", () => {
  const a = practiceFill(newPractice(), { side: "buy", qty: 10, price: 50, time: 1 });
  const one = addTarget(a, { price: 51, qty: 6 }, 50).acct;
  assert.match(addTarget(one, { price: 52, qty: 5 }, 50).reason, /cover 11 of the 10 held/);
  const rest = addTarget(one, { price: 52, qty: null }, 50).acct;
  assert.match(addTarget(rest, { price: 53, qty: null }, 50).reason, /already for what is left/);
  assert.match(addTarget(a, { price: 49, qty: 1 }, 50).reason, /must be above the price 50.00/);
  assert.deepEqual(removeTarget(rest, one.targets[0].id).targets.map((t) => t.price), [52]);
  // The hotkey's take-profit replaces them all with one for the whole position.
  assert.deepEqual(practiceExit(rest, "target", 55, 50).acct.targets.map((t) => [t.price, t.qty]), [[55, null]]);
  assert.deepEqual(practiceExit(rest, "target", null, 50).acct.targets, []);
});

test("a take-profit's size as typed", () => {
  assert.deepEqual(targetSize("", 100, false), { qty: null });
  assert.deepEqual(targetSize("all", 100, false), { qty: null });
  assert.deepEqual(targetSize("50%", 101, false), { qty: 50 });
  assert.deepEqual(targetSize("10%", 5, false), { qty: 1 });
  assert.deepEqual(targetSize("100%", 5, false), { qty: null });
  assert.deepEqual(targetSize("30", -100, false), { qty: 30 });
  assert.match(targetSize("2.5", 100, false).reason, /whole/);
  assert.deepEqual(targetSize("25%", 0.5, true), { qty: 0.125 });
  assert.match(targetSize("abc", 100, false).reason, /percentage/);
});

test("hourly and longer reach back through half-hour candles before the minutes; shorter charts do not", () => {
  // Wednesday 21 Oct, regular hours, as half-hour candles: 9:30 to 15:30.
  const context = [];
  for (let t = ny("2026-10-21", "09:30"); t < ny("2026-10-21", "16:00"); t += 1800) context.push({ time: t, open: 5, high: 6, low: 4, close: 5, volume: 7 });
  const withContext = { minutes, days, context };
  const hours = replayCandles(withContext, "1Hour", fri1042, { regular: true });
  assert.equal(hours[0].time, ny("2026-10-21", "09:30"));
  assert.equal(hours.filter((c) => c.time < ny("2026-10-22", "00:00")).length, 7);
  // The 15:30 hour of Wednesday is its one half hour.
  assert.equal(hours.find((c) => c.time === ny("2026-10-21", "15:30")).volume, 7);
  assert.deepEqual(hours.slice(7), at(fri1042, "1Hour"));
  assert.deepEqual(replayCandles(withContext, "15Min", fri1042, { regular: true }), at(fri1042, "15Min"));
});

test("minutes let go become half-hour candles, and every chart reads the same afterwards", () => {
  const rolled = rollMinutes(data, ny("2026-10-23", "09:47"));
  assert.equal(rolled.minutes[0].time, ny("2026-10-23", "09:30"));
  assert.equal(rolled.context.at(-1).time, ny("2026-10-23", "09:00"));
  assert.equal(rolled.days, days);
  for (const iv of ["30Min", "1Hour", "4Hour", "1Day"]) {
    assert.deepEqual(replayCandles(rolled, iv, fri1042, { regular: true }), at(fri1042, iv), iv);
    assert.deepEqual(replayCandles(rolled, iv, fri1042, { regular: false }), at(fri1042, iv, false), `${iv} all hours`);
  }
  assert.equal(rollMinutes(data, minutes[0].time).minutes, minutes);
});

test("a share's practice stop waits for regular hours: an overnight gap fills at the open", () => {
  const a = practiceExit(practiceFill(newPractice(), { side: "buy", qty: 10, price: 100, time: 1 }), "stop", 95, 100).acct;
  const out = triggerExits(a, [
    { time: ny("2026-10-23", "08:00"), open: 93, high: 93, low: 92, close: 92 },
    { time: ny("2026-10-23", "09:30"), open: 91, high: 92, low: 90, close: 91 }
  ], { regularOnly: true });
  assert.deepEqual([out.qty, out.trades.at(-1).price, out.trades.at(-1).time], [0, 91, ny("2026-10-23", "09:30")]);
});

test("round trips: flat to flat, adds averaged in, a flip closes one and opens the next, the last may be open", () => {
  const f = (side, qty, price, time, why = "") => ({ side, qty, price, time, why });
  const trips = roundTrips([
    f("buy", 100, 10, 1), f("buy", 100, 11, 2), f("sell", 50, 12, 3, "target"), f("sell", 150, 9, 4, "stop"),
    f("sell", 10, 20, 5), f("buy", 30, 18, 6), f("sell", 20, 19, 7, "Shift+X"),
    f("buy", 5, 30, 8)
  ]);
  assert.equal(trips.length, 4);
  const [a, b, c, d] = trips;
  assert.deepEqual([a.side, a.size, a.avgEntry, a.avgExit, a.realized, a.fills, a.closedBy, a.open, a.exitTime], ["long", 200, 10.5, 9.75, 50 * 1.5 + 150 * -1.5, 4, ["target", "stop"], false, 4]);
  assert.equal(a.returnPct, (50 * 1.5 + 150 * -1.5) / (10.5 * 200));
  // Short 10 at 20, covered at 18 with 30 bought: the trip closes +20 and a long of 20 opens at 18.
  assert.deepEqual([b.side, b.size, b.realized, b.closedQty], ["short", 10, 20, 10]);
  assert.deepEqual([c.side, c.size, c.avgEntry, c.realized, c.closedBy, c.open], ["long", 20, 18, 20, ["Shift+X"], false]);
  assert.deepEqual([d.side, d.open, d.realized, d.avgExit, d.exitTime], ["long", true, 0, null, null]);
});

test("trade statistics: win rate, averages, profit factor, expectancy", () => {
  const trip = (realized, entryTime, exitTime, open = false) => ({ realized, entryTime, exitTime, open });
  const s = tradeStats([trip(100, 0, 60), trip(-50, 100, 400), trip(30, 500, 530), trip(0, 600, 660), trip(5, 700, null, true)]);
  assert.deepEqual([s.trades, s.open, s.wins, s.losses, s.winRate], [4, 1, 2, 1, 0.5]);
  assert.deepEqual([s.grossProfit, s.grossLoss, s.realized, s.avgWin, s.avgLoss, s.profitFactor, s.expectancy, s.largestWin, s.largestLoss], [130, -50, 85, 65, -50, 2.6, 20, 100, -50]);
  assert.equal(s.avgHold, (60 + 300 + 30 + 60) / 4);
  assert.deepEqual([tradeStats([]).winRate, tradeStats([]).profitFactor], [null, null]);
});

test("the book: several symbols, one balance", () => {
  let book = {};
  book = { ...book, AAPL: practiceFill(acctIn(book, "AAPL"), { side: "buy", qty: 10, price: 100, time: 1 }) };
  book = { ...book, TSLA: practiceFill(acctIn(book, "TSLA"), { side: "sell", qty: 5, price: 200, time: 2 }) };
  book = { ...book, AAPL: practiceFill(book.AAPL, { side: "sell", qty: 10, price: 110, time: 3 }) };
  const v = bookValue(book, (s) => ({ TSLA: 190 }[s] ?? null));
  assert.deepEqual([v.realized, v.unrealized, v.cash, v.equity], [100, 50, 100000 + 100 + 1000, 100000 + 100 + 50]);
  assert.deepEqual(bookTrips(book).map((t) => [t.symbol, t.side, t.open]), [["AAPL", "long", false], ["TSLA", "short", true]]);
});

test("one candle back: the last candle on screen taken off, and forward again lands where it was", () => {
  const opts = { regular: true };
  // Daily, on Friday 23 after its close: back shows Thursday 22 last, again Wednesday 21.
  const fri = ny("2026-10-23", "16:00");
  const thu = prevCursor(data, "1Day", fri, opts);
  assert.equal(thu, ny("2026-10-22", "16:00"));
  assert.equal(at(thu, "1Day").at(-1).time, Date.parse("2026-10-22T04:00:00Z") / 1000);
  assert.equal(prevCursor(data, "1Day", thu, opts), ny("2026-10-21", "16:00"));
  assert.equal(nextCursor(data, "1Day", thu, opts), fri);
  // Part way through Friday: Friday's candle is on screen, so back shows Thursday last.
  assert.equal(prevCursor(data, "1Day", fri1042, opts), ny("2026-10-22", "16:00"));
  // At the first day loaded there is nothing before it.
  assert.equal(prevCursor(data, "1Day", ny("2026-10-20", "16:00"), opts), null);
  // Intraday: to the start of the last candle shown; at 9:30 that is Thursday's last.
  assert.equal(prevCursor(data, "5Min", fri1042, opts), ny("2026-10-23", "10:40"));
  assert.equal(prevCursor(data, "5Min", ny("2026-10-23", "09:30"), opts), ny("2026-10-22", "15:55"));
  const back = prevCursor(data, "15Min", fri1042, opts);
  assert.equal(at(back, "15Min").at(-1).time, ny("2026-10-23", "10:15"));
});

test("a replay's moment: the date picked always on the chart, at its open, its close or a time", () => {
  // Thursday 30 Jul 2026, New York summer time.
  assert.equal(replayMoment("2026-07-30", "open"), Date.parse("2026-07-30T13:31:00Z") / 1000);
  assert.equal(replayMoment("2026-07-30", "close"), Date.parse("2026-07-30T20:00:00Z") / 1000);
  assert.equal(replayMoment("2026-07-30", "10:42"), Date.parse("2026-07-30T14:43:00Z") / 1000);
  // Winter: five hours behind UTC.
  assert.equal(replayMoment("2026-12-01", "open"), Date.parse("2026-12-01T14:31:00Z") / 1000);
  // Coins: UTC days.
  assert.equal(replayMoment("2026-07-30", "close", true), Date.parse("2026-07-31T00:00:00Z") / 1000);
  assert.equal(replayMoment("2026-07-30", "open", true), Date.parse("2026-07-30T00:01:00Z") / 1000);
  for (const at of ["open", "close", "13:05"]) assert.equal(replayDate(replayMoment("2026-07-30", at)), "2026-07-30");
  // The day's candle: just begun at the open, complete at the close.
  const thuOpen = replayMoment("2026-10-22", "open");
  assert.equal(replayCandles(data, "1Day", thuOpen, { regular: true }).at(-1).time, Date.parse("2026-10-22T04:00:00Z") / 1000);
  assert.equal(replayCandles(data, "1Day", replayMoment("2026-10-22", "close"), { regular: true }).at(-1).close, 390);
});

test("a practice fill cancelled: gone from the position, the P&L and the round trips, as if never made", () => {
  let a = newPractice(0);
  a = practiceFill(a, { side: "buy", qty: 100, price: 10, time: 1 });
  a = practiceFill(a, { side: "buy", qty: 500, price: 12, time: 2 }); // the mistake
  a = practiceFill(a, { side: "sell", qty: 50, price: 13, time: 3 });
  a = { ...a, stop: 9, targets: [{ id: 1, price: 15, qty: null }] };
  const fixed = cancelFill(a, 1);
  assert.deepEqual([fixed.qty, fixed.avg, fixed.realized, fixed.cash], [50, 10, 150, -1000 + 650]);
  assert.equal(fixed.trades.length, 2);
  assert.deepEqual([fixed.stop, fixed.targets.length], [9, 1]);
  assert.equal(roundTrips(fixed.trades.map((t) => ({ ...t, symbol: "X" }))).length, 1);
  // The only buy cancelled: the sale that followed now opens a short, and the long's exits go.
  const flipped = cancelFill(cancelFill(a, 1), 0);
  assert.deepEqual([flipped.qty, flipped.stop, flipped.targets.length], [-50, null, 0]);
  // Every fill cancelled: flat, nothing realized.
  const none = [2, 1, 0].reduce((x, i) => cancelFill(x, i), a);
  assert.deepEqual([none.qty, none.realized, none.cash, none.trades.length], [0, 0, 0, 0]);
  assert.equal(cancelFill(a, 9), a);
});

test("a fill at any other price: the account built again, the first price kept", () => {
  let a = practiceFill(newPractice(), { side: "buy", qty: 10, price: 105, time: 1, range: { low: 100, high: 106 } });
  a = practiceExit(a, "stop", 98, 105).acct;
  a = practiceFill(a, { side: "sell", qty: 4, price: 110, time: 2, range: { low: 108, high: 111 } });
  const out = repriceFill(a, 0, 101);
  assert.equal(out.reason, undefined);
  assert.equal(out.acct.avg, 101);
  assert.equal(out.acct.realized, 4 * (110 - 101));
  assert.equal(out.acct.trades[0].was, 105);
  assert.equal(out.acct.stop, 98);
  assert.equal(out.acct.cash, a.cash + 10 * 4);
  // Any price, inside its candle or not; back to the first price: no "was".
  assert.equal(repriceFill(a, 0, 99).reason, undefined);
  assert.equal(repriceFill(a, 0, 99).acct.avg, 99);
  assert.match(repriceFill(a, 0, 0).reason, /Enter a price/);
  assert.equal(repriceFill(out.acct, 0, 105).acct.trades[0].was, undefined);
  // An exit by hand changed too.
  assert.equal(repriceFill(a, 1, 111).acct.realized, 4 * (111 - 105));
});

test("practice orders at a price: limit or stop by where the price is, filled when a minute reaches them", () => {
  const a = newPractice();
  const buyLow = addOrder(a, { side: "buy", qty: 10, price: 95 }, 100);
  assert.equal(buyLow.kind, "limit");
  assert.equal(addOrder(a, { side: "buy", qty: 10, price: 105 }, 100).kind, "stop");
  assert.equal(addOrder(a, { side: "sell", qty: 10, price: 105 }, 100).kind, "limit");
  assert.equal(addOrder(a, { side: "sell", qty: 10, price: 95 }, 100).kind, "stop");
  let b = buyLow.acct;
  b = triggerOrders(b, { time: 60, open: 99, high: 99.5, low: 96, close: 97 });
  assert.equal(b.qty, 0);
  assert.equal(b.orders.length, 1);
  // Opened below the limit: the better open.
  b = triggerOrders(b, { time: 120, open: 94, high: 96, low: 93, close: 95 });
  assert.deepEqual([b.qty, b.avg, b.orders.length, b.trades[0].why], [10, 94, 0, "limit"]);
  // A sell stop through a gap fills at the worse open.
  let c = addOrder(b, { side: "sell", qty: 10, price: 90 }, 95).acct;
  c = triggerOrders(c, { time: 180, open: 88, high: 89, low: 87, close: 88 });
  assert.deepEqual([c.qty, c.realized, c.trades[1].why], [0, (88 - 94) * 10, "stoporder"]);
  // Cancelled: gone, and kept through a cancelled fill.
  const d = addOrder(newPractice(), { side: "buy", qty: 1, price: 50 }, 60).acct;
  assert.equal(cancelOrder(d, d.orders[0].id).orders.length, 0);
  const e = practiceFill(d, { side: "buy", qty: 1, price: 60, time: 1 });
  assert.equal(cancelFill(e, 0).orders.length, 1);
  assert.match(addOrder(a, { side: "buy", qty: 1, price: 10 }, null).reason, /No replay price/);
});

// The Playbook (lib/playbook.js): a trip keeps the order that opened it, and
// that order's own size and price, the risk at entry.
test("a trip carries its opening order: id, size and price, across its partial fills", () => {
  let a = newPractice(0);
  for (const [side, qty, price, time, orderId] of [["buy", 60, 10, 1, "o1"], ["buy", 40, 10.1, 2, "o1"], ["buy", 50, 11, 3, "o2"], ["sell", 150, 12, 4, "o3"]]) {
    a = practiceFill(a, { side, qty, price, time, orderId });
  }
  const [t] = roundTrips(a.trades);
  assert.equal(t.entryOrderId, "o1");
  assert.equal(t.openQty, 100);
  assert.ok(Math.abs(t.openPrice - 10.04) < 1e-12);
  assert.equal(t.carried, false);
  assert.equal(t.size, 150);
});

test("a take-profit dragged: moved to the tick, its size kept; not to the wrong side", async () => {
  const { moveTarget } = await import("./replay.js");
  const acct = { qty: 2, avg: 6000, tick: 0.25, decimals: 2, root: "ES", seq: 1, stop: null, targets: [{ id: 1, price: 6010, qty: 1 }] };
  const out = moveTarget(acct, 1, 6020.1, 6001);
  assert.deepEqual(out.acct.targets, [{ id: 1, price: 6020.25, qty: 1 }]);
  assert.ok(moveTarget(acct, 1, 5990, 6001).reason);
  assert.ok(moveTarget(acct, 9, 6020, 6001).reason);
});

test("take-profit sizes: a new one on several contracts is for one; the rest runs until given a take-profit", async () => {
  const { resizeTarget, newTargetSize, addTarget } = await import("./replay.js");
  const base = { qty: 5, avg: 100, stop: null, targets: [], seq: 0, trades: [], cash: 0, realized: 0, orders: [] };
  assert.deepEqual(newTargetSize(base), { qty: 1 });
  assert.deepEqual(newTargetSize({ ...base, qty: 1 }), { qty: null });
  let a = addTarget(base, { price: 110, qty: 1 }, 100).acct;
  a = addTarget(a, { price: 120, qty: 2 }, 100).acct;
  const [first, second] = a.targets;
  assert.equal(resizeTarget(a, second.id, 4).reason, undefined);
  assert.match(resizeTarget(a, second.id, 5).reason, /cover 6 of the 5/);
  // One for the rest beside them: no runner, and a new one takes one from it.
  a = resizeTarget(a, first.id, null).acct;
  assert.deepEqual(newTargetSize(a), { qty: 1 });
  assert.match(resizeTarget(a, second.id, null).reason, /already for what is left/);
  // Every contract with a take-profit, none for the rest: nothing to add.
  const full = addTarget(addTarget(base, { price: 110, qty: 3 }, 100).acct, { price: 120, qty: 2 }, 100).acct;
  assert.equal(newTargetSize(full), null);
});

test("an exit's points are the same for any size; its dollars are points × contracts × point value", async () => {
  const { exitOutcome } = await import("./replay.js");
  const nq = { qty: 2, avg: 27660, mult: 20, decimals: 2 };
  assert.deepEqual(exitOutcome(nq, 27640), { points: -20, usd: -800, qty: 2, text: "−20.00 pts · −$800" });
  assert.equal(exitOutcome({ ...nq, qty: 5 }, 27640).points, -20);
  assert.equal(exitOutcome({ ...nq, qty: 5 }, 27640).usd, -2000);
  assert.equal(exitOutcome({ ...nq, mult: 2 }, 27640).text, "−20.00 pts · −$80");
  // A take-profit for 1 of 3 short contracts, 12.25 points in favour.
  assert.equal(exitOutcome({ qty: -3, avg: 27660, mult: 20, decimals: 2 }, 27647.75, 1).text, "+12.25 pts · +$245");
  // A share: dollars a share, then the whole.
  assert.equal(exitOutcome({ qty: 100, avg: 50 }, 48.5).text, "−$1.50/sh · −$150");
});

test("a take-profit against the stop, and the stop against the first take-profit", async () => {
  const { targetVsStop, stopVsTarget, runnerOf, rewardRisk } = await import("./replay.js");
  const a = { qty: 3, avg: 100, stop: 90, targets: [{ id: 1, price: 115, qty: 1 }, { id: 2, price: 130, qty: 1 }] };
  assert.equal(targetVsStop(a, 115), "1.5× stop");
  assert.equal(targetVsStop(a, 107), "0.7× stop");
  assert.equal(stopVsTarget(a), "0.67× TP1");
  assert.equal(stopVsTarget({ ...a, targets: [{ id: 1, price: 120, qty: null }] }), "0.5× TP");
  assert.equal(runnerOf(a), 1);
  assert.equal(runnerOf({ ...a, targets: [{ id: 1, price: 115, qty: null }] }), 0);
  // No stop, or a stop past the entry: nothing to compare.
  assert.equal(targetVsStop({ ...a, stop: null }, 115), "");
  assert.equal(rewardRisk({ ...a, stop: 101 }, 115), null);
  // A short: reward and risk the other way round.
  assert.equal(targetVsStop({ qty: -2, avg: 100, stop: 104, targets: [] }, 92), "2× stop");
});

test("the rest take-profit filling first closes only the rest: the sized take-profit and the stop keep theirs (W50-F1)", () => {
  let a = practiceFill(newPractice(), { side: "buy", qty: 100, price: 50, time: 1 });
  a = { ...a, stop: 49, targets: [{ id: "a", price: 51, qty: null }, { id: "b", price: 52, qty: 25 }] };
  a = triggerExits(a, [{ time: 2, open: 50.5, high: 51.2, low: 50.4, close: 51 }]);
  assert.deepEqual([a.qty, a.trades.at(-1).qty, a.realized, a.stop, a.targets], [25, 75, 75, 49, [{ id: "b", price: 52, qty: 25 }]]);
  // A short the same way round.
  let s = practiceFill(newPractice(), { side: "sell", qty: 10, price: 50, time: 1 });
  s = { ...s, stop: 52, targets: [{ id: "a", price: 49, qty: null }, { id: "b", price: 48, qty: 4 }] };
  s = triggerExits(s, [{ time: 2, open: 49.5, high: 49.6, low: 48.9, close: 49 }]);
  assert.deepEqual([s.qty, s.trades.at(-1).qty, s.stop, s.targets.map((x) => x.id)], [-4, 6, 52, ["b"]]);
});
