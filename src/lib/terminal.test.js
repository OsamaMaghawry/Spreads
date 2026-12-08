import test from "node:test";
import assert from "node:assert/strict";
import { bucketStart, nyMidnight, applyTrade, applyMinuteBar, tapeRow, pushTape, TAPE_MAX, cleanWatchlist, readWatchlist, DEFAULT_WATCHLIST, px, pctText, sizeText, isCrypto, applyBook, bookLevels, priceFormatFor, withCoinsOnce, bookSize, sessionOf, overnightOf, inRegularHours, sessionDay, amountToQty, orderState, orderNews, iexOpen, shareFeed, ticketChoices, mergeTape, clockMs, exitText, stopWaitText, cleanWatchlists, activeWatchlist, withActiveSymbols, legendBar, valueAt, followDelay, percentQty } from "./terminal.js";

const sec = (iso) => Date.parse(iso) / 1000;

test("candles start on the interval; a daily candle at New York midnight", () => {
  assert.equal(bucketStart(sec("2026-10-22T14:07:31Z"), "5Min"), sec("2026-10-22T14:05:00Z"));
  assert.equal(bucketStart(sec("2026-10-22T14:07:31Z"), "1Hour"), sec("2026-10-22T14:00:00Z"));
  // Daylight time: midnight is 04:00 UTC; standard time: 05:00 UTC.
  assert.equal(nyMidnight(sec("2026-10-22T19:00:00Z")), sec("2026-10-22T04:00:00Z"));
  assert.equal(nyMidnight(sec("2026-12-22T19:00:00Z")), sec("2026-12-22T05:00:00Z"));
  // 1am UTC is still the previous evening in New York.
  assert.equal(nyMidnight(sec("2026-10-23T01:00:00Z")), sec("2026-10-22T04:00:00Z"));
});

test("a trade extends the current candle, opens the next, and a late print changes nothing", () => {
  const last = { time: sec("2026-10-22T14:05:00Z"), open: 100, high: 101, low: 99.5, close: 100.5, volume: 300 };
  const same = applyTrade(last, { price: 101.4, size: 150, at: "2026-10-22T14:08:00Z" }, "5Min");
  assert.deepEqual(same, { ...last, high: 101.4, close: 101.4, volume: 450 });
  const next = applyTrade(last, { price: 99, size: 100, at: "2026-10-22T14:10:01Z" }, "5Min");
  assert.deepEqual(next, { time: sec("2026-10-22T14:10:00Z"), open: 99, high: 99, low: 99, close: 99, volume: 100 });
  assert.equal(applyTrade(last, { price: 98, size: 10, at: "2026-10-22T14:01:00Z" }, "5Min"), null);
  assert.equal(applyTrade(last, { price: 0, size: 10, at: "2026-10-22T14:08:00Z" }, "5Min"), null);
});

test("a share's odd lot adds volume but sets no price and opens no candle; a coin's fraction does", () => {
  const last = { time: sec("2026-10-22T14:05:00Z"), open: 100, high: 101, low: 99.5, close: 100.5, volume: 300 };
  // 26 Oct, RENT before the open: 37 shares at 2.10 inside a minute of 3.0x round lots.
  assert.deepEqual(applyTrade(last, { price: 120, size: 37, at: "2026-10-22T14:08:00Z" }, "5Min"), { ...last, volume: 337 });
  assert.equal(applyTrade(last, { price: 120, size: 37, at: "2026-10-22T14:10:01Z" }, "5Min"), null);
  assert.equal(applyTrade(last, { price: 99, size: 100, at: "2026-10-22T14:08:00Z" }, "5Min").low, 99);
  const coin = applyTrade(last, { price: 120, size: 0.01, at: "2026-10-22T14:10:01Z" }, "5Min", true);
  assert.equal(coin.close, 120);
});

test("the feed's minute bar replaces the trade-built one, on a one-minute chart only", () => {
  const bar = { t: "2026-10-22T14:07:00Z", o: 1, h: 2, l: 0.5, c: 1.5, v: 900 };
  assert.deepEqual(applyMinuteBar(null, bar, "1Min"), { time: sec("2026-10-22T14:07:00Z"), open: 1, high: 2, low: 0.5, close: 1.5, volume: 900 });
  assert.equal(applyMinuteBar(null, bar, "5Min"), null);
});

test("tape: buyer at the ask, seller at the bid, newest first, capped", () => {
  const q = { bid: 100, ask: 100.05 };
  assert.equal(tapeRow({ price: 100.05, size: 10, at: "x" }, q).side, "buy");
  assert.equal(tapeRow({ price: 100, size: 10, at: "x" }, q).side, "sell");
  assert.equal(tapeRow({ price: 100.02, size: 10, at: "x" }, q).side, "mid");
  let rows = [];
  for (let i = 0; i < TAPE_MAX + 5; i++) rows = pushTape(rows, { id: i });
  assert.equal(rows.length, TAPE_MAX);
  assert.equal(rows[0].id, TAPE_MAX + 4);
});

test("crypto: a slashed pair; its daily candle starts at midnight UTC, a share's at New York midnight", () => {
  assert.equal(isCrypto("BTC/USD"), true);
  assert.equal(isCrypto("AAPL"), false);
  assert.equal(bucketStart(sec("2026-10-23T01:00:00Z"), "1Day", true), sec("2026-10-23T00:00:00Z"));
  assert.equal(bucketStart(sec("2026-10-23T01:00:00Z"), "1Day"), sec("2026-10-22T04:00:00Z"));
  const c = applyTrade(null, { price: 80000, size: 0.01, at: "2026-10-24T03:00:00Z" }, "1Day", true);
  assert.equal(c.time, sec("2026-10-24T00:00:00Z"));
});

test("tape: a crypto trade's colour is the side the feed says took it, not a guess", () => {
  const q = { bid: 100, ask: 101 };
  const r = tapeRow({ price: 100, size: 0.5, at: "x", takerSide: "buy" }, q);
  assert.deepEqual([r.side, r.known], ["buy", true]);
  assert.equal(tapeRow({ price: 100, size: 1, at: "x" }, q).known, false);
});

test("order book: a reset replaces, an update sets or empties levels, best first with running totals", () => {
  let book = applyBook(null, { reset: true, bids: [[100, 1], [99, 2]], asks: [[101, 0.5], [102, 3]], at: "t1" });
  book = applyBook(book, { bids: [[100, 0], [99.5, 4]], asks: [[101, 1.5]], at: "t2" });
  const view = bookLevels(book, 10);
  assert.deepEqual(view.bids, [{ price: 99.5, size: 4, total: 4 }, { price: 99, size: 2, total: 6 }]);
  assert.deepEqual(view.asks, [{ price: 101, size: 1.5, total: 1.5 }, { price: 102, size: 3, total: 4.5 }]);
  assert.equal(view.spread, 1.5);
  assert.equal(view.maxTotal, 6);
  assert.equal(book.at, "t2");
  // A reset throws away what was there.
  assert.equal(bookLevels(applyBook(book, { reset: true, bids: [[1, 1]], asks: [] })).bids.length, 1);
  // The previous book is not changed in place.
  assert.equal(applyBook(book, { bids: [[50, 1]] }).bids.size, book.bids.size + 1);
  assert.deepEqual(bookLevels(null), { bids: [], asks: [], spread: null, mid: null, maxTotal: 0 });
});

test("price scale: two decimals at a dollar, more for small coins", () => {
  assert.equal(priceFormatFor(80123.4).precision, 2);
  assert.equal(priceFormatFor(0.5).precision, 4);
  assert.equal(priceFormatFor(0.00001234).precision, 8);
});

test("watchlist: symbols and coins only, no repeats, the default when empty or broken", () => {
  assert.deepEqual(cleanWatchlist(["aapl", "AAPL", "bad symbol", "tsla", "btc/usd"]), ["AAPL", "TSLA", "BTC/USD"]);
  // Coins added once to a list saved before crypto; never again once removed.
  assert.deepEqual(withCoinsOnce(["SPY"], false), ["SPY", "BTC/USD", "ETH/USD"]);
  assert.deepEqual(withCoinsOnce(["SPY"], true), ["SPY"]);
  assert.deepEqual(withCoinsOnce(["SPY", "SOL/USD"], false), ["SPY", "SOL/USD"]);
  assert.deepEqual(readWatchlist("not json"), DEFAULT_WATCHLIST);
  assert.deepEqual(readWatchlist("[]"), DEFAULT_WATCHLIST);
  assert.deepEqual(readWatchlist('["spy"]'), ["SPY"]);
});

test("formatting", () => {
  assert.equal(px(344.1), "344.10");
  assert.equal(px(0.12345), "0.1235");
  assert.equal(px(null), "—");
  assert.equal(pctText(0.0123), "+1.23%");
  assert.equal(sizeText(1234567), "1.2M");
  assert.equal(sizeText(45678), "46K");
  assert.equal(sizeText(0.014958481), "0.01495848");
  assert.equal(sizeText(1.23456789), "1.2346");
  assert.equal(px(80672.984), "80672.98");
  assert.equal(bookSize(0.98754509), "0.9875");
  assert.equal(bookSize(2.09251), "2.093");
  assert.equal(bookSize(45678), "46K");
  assert.equal(px(0.00001234), "0.00001234");
});

test("sessions: pre-market, regular, after hours, closed, in New York time", () => {
  // Thursday 22 Oct 2026, daylight time (UTC-4).
  assert.equal(sessionOf(sec("2026-10-22T12:00:00Z")), "pre"); // 8:00
  assert.equal(sessionOf(sec("2026-10-22T13:30:00Z")), "regular"); // 9:30
  assert.equal(sessionOf(sec("2026-10-22T19:59:00Z")), "regular"); // 15:59
  assert.equal(sessionOf(sec("2026-10-22T20:00:00Z")), "post"); // 16:00
  assert.equal(sessionOf(sec("2026-10-23T01:00:00Z")), "closed"); // 21:00
  assert.equal(sessionOf(sec("2026-10-24T15:00:00Z")), "closed"); // Saturday
  // Standard time (UTC-5): 9:30 is 14:30 UTC.
  assert.equal(sessionOf(sec("2026-12-01T14:29:00Z")), "pre");
  assert.equal(sessionOf(sec("2026-12-01T14:30:00Z")), "regular");
});

test("no overnight session the night before a full exchange holiday (W46-F1)", () => {
  assert.equal(overnightOf(sec("2026-11-26T01:30:00Z")), false); // Wed 25 Nov 20:30, Thanksgiving eve
  assert.equal(overnightOf(sec("2026-11-26T08:30:00Z")), false); // Thu 26 Nov 3:30, Thanksgiving
  assert.equal(overnightOf(sec("2026-11-27T01:30:00Z")), true); // Thu 26 Nov 20:30, into Friday's trading
  assert.equal(overnightOf(sec("2026-11-25T01:30:00Z")), true); // Tue 24 Nov 20:30, an ordinary night
  assert.equal(overnightOf(sec("2026-12-25T01:30:00Z")), false); // Thu 24 Dec 20:30, Christmas eve
  assert.equal(overnightOf(sec("2027-01-01T01:30:00Z")), false); // Thu 31 Dec 20:30, New Year's eve
  assert.equal(overnightOf(sec("2027-01-18T01:30:00Z")), false); // Sun 17 Jan 20:30, before MLK Day
  assert.equal(overnightOf(sec("2027-01-19T01:30:00Z")), true); // Mon 18 Jan 20:30, MLK Day night, into Tuesday
});

test("the overnight session: 20:00 to 4:00 New York, Sunday night to Friday morning", () => {
  assert.equal(overnightOf(sec("2026-11-11T01:45:00Z")), true); // Tuesday 20:45
  assert.equal(overnightOf(sec("2026-11-11T08:59:00Z")), true); // Wednesday 3:59
  assert.equal(overnightOf(sec("2026-11-11T09:00:00Z")), false); // 4:00, the pre-market
  assert.equal(overnightOf(sec("2026-11-11T00:59:00Z")), false); // Tuesday 19:59, after hours
  assert.equal(overnightOf(sec("2026-11-14T02:00:00Z")), false); // Friday 21:00
  assert.equal(overnightOf(sec("2026-11-15T15:00:00Z")), false); // Saturday
  assert.equal(overnightOf(sec("2026-11-16T01:30:00Z")), true); // Sunday 20:30
  assert.equal(overnightOf(sec("2026-11-16T08:00:00Z")), true); // Monday 3:00
});

test("regular-hours chart: a candle stays if any of it is inside 9:30 to 16:00", () => {
  assert.equal(inRegularHours(sec("2026-10-22T13:25:00Z"), 300), false); // 9:25-9:30
  assert.equal(inRegularHours(sec("2026-10-22T13:30:00Z"), 300), true);
  assert.equal(inRegularHours(sec("2026-10-22T13:00:00Z"), 3600), true); // 9:00 hourly holds 9:30-10:00
  assert.equal(inRegularHours(sec("2026-10-22T20:00:00Z"), 300), false); // 16:00
  assert.equal(sessionDay(sec("2026-10-23T02:00:00Z"), false), "2026-10-22");
  assert.equal(sessionDay(sec("2026-10-23T02:00:00Z"), true), Math.floor(sec("2026-10-23T02:00:00Z") / 86400));
});

test("intervals: seconds, weeks and months; live candles count on from the history's last", () => {
  assert.equal(bucketStart(sec("2026-10-22T14:07:33Z"), "5Sec"), sec("2026-10-22T14:07:30Z"));
  // A share's week starts Monday New York midnight; a coin's Monday 00:00 UTC (Alpaca's stamps).
  assert.equal(bucketStart(sec("2026-10-22T19:00:00Z"), "1Week"), sec("2026-10-19T04:00:00Z"));
  assert.equal(bucketStart(sec("2026-10-22T19:00:00Z"), "1Week", true), sec("2026-10-19T00:00:00Z"));
  assert.equal(bucketStart(sec("2026-10-22T19:00:00Z"), "1Month"), sec("2026-10-01T04:00:00Z"));
  assert.equal(bucketStart(sec("2026-10-22T19:00:00Z"), "1Month", true), sec("2026-10-01T00:00:00Z"));
  // Across a clock change: 3 Nov 2026 is a Tuesday after the switch to standard time.
  assert.equal(bucketStart(sec("2026-11-03T19:00:00Z"), "1Week"), sec("2026-11-02T05:00:00Z"));
  // A 4-hour history stamped at 13:00 UTC: a trade at 18:30 extends it, at 21:10 opens 21:00.
  const last = { time: sec("2026-10-22T13:00:00Z"), open: 1, high: 1, low: 1, close: 1, volume: 1 };
  assert.equal(applyTrade(last, { price: 2, size: 100, at: "2026-10-22T16:30:00Z" }, "4Hour").time, last.time);
  assert.equal(applyTrade(last, { price: 2, size: 100, at: "2026-10-22T21:10:00Z" }, "4Hour").time, sec("2026-10-22T21:00:00Z"));
});

test("a dollar amount as a quantity: whole shares, or the coin's step, never over the amount", () => {
  assert.equal(amountToQty(1000, 300), 3);
  assert.equal(amountToQty(900, 300), 3);
  assert.equal(amountToQty(250, 300), 0);
  assert.equal(amountToQty(100, 80000, { crypto: true, step: 0.000000001 }), 0.00125);
  assert.equal(amountToQty(10, 3, { crypto: true, step: 0.01 }), 3.33);
  assert.equal(amountToQty(0, 3), 0);
  assert.ok(amountToQty(100, 80123.45, { crypto: true, step: 1e-9 }) * 80123.45 <= 100);
});

test("order states: filled and refused are final; anything unknown is still working", () => {
  assert.deepEqual([orderState("filled").final, orderState("rejected").tone, orderState("pending_new").label], [true, "bad", "Working"]);
  assert.equal(orderState("partially_filled").final, false);
});

test("order pop-ups: one line per step, the fill in plain words", () => {
  const base = { words: "Sell 0.00997 BTC at market", side: "sell", unitName: "BTC" };
  assert.deepEqual(orderNews({ ...base, sending: true }), { tone: "wait", title: "Sending order…", detail: base.words });
  assert.deepEqual(orderNews({ ...base, status: "pending_new" }), { tone: "ok", title: "Order placed", detail: "Sell 0.00997 BTC at market · waiting to fill" });
  assert.deepEqual(orderNews({ ...base, status: "filled", filled: 0.00997, avgPrice: 80536.9 }), { tone: "ok", title: "Filled", detail: "Sold 0.00997 BTC at 80536.90 · $802.95" });
  assert.equal(orderNews({ ...base, error: "The smallest BTC/USD order is 0.000012373." }).title, "Order not placed");
  assert.equal(orderNews({ ...base, status: "canceled" }).detail, "Nothing filled.");
});

test("settings: the account's copy wins, even empty; otherwise this browser's goes up", async () => {
  const { settle } = await import("./terminal.js");
  assert.deepEqual(settle(["AAPL"], ["SPY"]), { value: ["AAPL"], upload: false });
  assert.deepEqual(settle([], ["SPY"]), { value: [], upload: false });
  assert.deepEqual(settle(undefined, ["SPY"]), { value: ["SPY"], upload: true });
  assert.deepEqual(settle(null, null), { value: null, upload: false });
});

test("which tape a share comes from: EODHD where it is set up, else IEX while it trades and the delayed consolidated tape when it does not", () => {
  const at = (iso) => Date.parse(iso) / 1000;
  const preDawn = at("2026-10-26T09:21:00Z"); // Monday 5:21 New York
  const morning = at("2026-10-26T13:00:00Z"); // 9:00
  const evening = at("2026-10-26T21:30:00Z"); // 17:30
  assert.deepEqual([iexOpen(preDawn), iexOpen(morning), iexOpen(evening), iexOpen(at("2026-10-25T15:00:00Z"))], [false, true, false, false]);
  assert.deepEqual(shareFeed("auto", { now: preDawn }), { live: "delayed_sip", history: "delayed", delayed: true, label: "All exchanges, 15 min delayed" });
  assert.equal(shareFeed("auto", { now: morning }).live, "iex");
  assert.deepEqual(shareFeed("auto", { eodhd: true, now: preDawn }), { live: "eodhd", history: "delayed", delayed: false, label: "EODHD real time" });
  // EODHD streams every exchange: its history is every exchange's at any hour, not IEX's after 8:00.
  assert.equal(shareFeed("auto", { eodhd: true, now: morning }).history, "delayed");
  assert.equal(shareFeed("eodhd", { eodhd: true, now: morning }).history, "delayed");
  // Asked for EODHD without it: as if Auto.
  assert.equal(shareFeed("eodhd", { eodhd: false, now: morning }).live, "iex");
  assert.equal(shareFeed("iex", { eodhd: true, now: preDawn }).live, "iex");
  assert.equal(shareFeed("delayed", { eodhd: true, now: morning }).live, "delayed_sip");
});

test("the ticket's options, and why one is off: 521 RENT held, a sell stop before the open", () => {
  // 26 Oct, 6:20 New York: sell stop 2.97, good till cancelled, on shares held.
  const rent = ticketChoices({ type: "stop", tif: "gtc", closing: true, session: "pre" });
  assert.equal(rent.extended.ok, false);
  assert.match(rent.extended.why, /Only a limit order/);
  assert.equal(rent.bracket.ok, false);
  assert.match(rent.bracket.why, /Exits below/);
  assert.equal(rent.stopWaits, true, "Alpaca triggers stops from 9:30 only");
  // A day limit order can go out before the open; a bracket goes on a new limit order.
  assert.deepEqual(ticketChoices({ type: "limit", tif: "day", session: "pre" }).extended, { ok: true, why: null });
  assert.equal(ticketChoices({ type: "limit", tif: "gtc" }).extended.why, "Only an order for the day can trade outside regular hours: set Time in force to Day.");
  assert.deepEqual(ticketChoices({ type: "limit", tif: "day" }).bracket, { ok: true, why: null });
  assert.equal(ticketChoices({ type: "limit", tif: "day", extended: true }).bracket.ok, false);
  assert.equal(ticketChoices({ type: "limit", tif: "day", bracket: true }).extended.ok, false);
  assert.equal(ticketChoices({ type: "market", tif: "day", dollars: true }).bracket.ok, false);
  // In regular hours a stop works at once.
  assert.equal(ticketChoices({ type: "trailing_stop", tif: "gtc", session: "regular" }).stopWaits, false);
  assert.equal(ticketChoices({ type: "limit", tif: "day", session: "pre" }).stopWaits, false);
});

test("the tape in the order trades printed: a late arrival takes its place", () => {
  const row = (at, n, extra = {}) => tapeRow({ price: 3 + n / 100, size: n, at, id: n, ...extra }, null);
  let rows = [];
  rows = mergeTape(rows, [row("2026-10-26T10:20:05.100Z", 2), row("2026-10-26T10:20:01.000Z", 1)]);
  // EODHD's trade of 10:20:03 arrives after the one of 10:20:05.
  rows = mergeTape(rows, [row("2026-10-26T10:20:06.000Z", 4), row("2026-10-26T10:20:03.000Z", 3)]);
  assert.deepEqual(rows.map((r) => r.size), [4, 2, 3, 1]);
  // Nanoseconds from Alpaca, milliseconds from EODHD: by time, not by text.
  rows = mergeTape(rows, [row("2026-10-26T10:20:05.1004Z", 5)]);
  assert.deepEqual(rows.map((r) => r.size), [4, 5, 2, 3, 1]);
  // The same trade twice (a reload after a reconnect) is kept once, as first seen.
  const again = mergeTape(rows, [row("2026-10-26T10:20:01.000Z", 1)]);
  assert.equal(again.length, 5);
  // Two in the same moment: the later to arrive first.
  const tie = mergeTape([row("2026-10-26T10:21:00.000Z", 7)], [row("2026-10-26T10:21:00.000Z", 8)]);
  assert.deepEqual(tie.map((r) => r.size), [8, 7]);
  assert.equal(mergeTape([], Array.from({ length: TAPE_MAX + 9 }, (_, i) => row(new Date(1.79e12 + i * 1000).toISOString(), i))).length, TAPE_MAX);
  assert.equal(clockMs("2026-10-26T10:20:05.042Z"), "06:20:05.042");
  assert.equal(clockMs("x"), "");
});

test("exitText: every stop said as a stop-limit at Alpaca, and that it waits outside regular hours", () => {
  assert.equal(exitText({ side: "sell", qty: 22, stopPrice: 26, limitPrice: 25.48, targetPrice: 30 }, "AIOK"),
    "Sell 22 AIOK: take profit at 30.00, stop at 26.00, no lower than 25.48; when one fills the other is cancelled");
  assert.equal(exitText({ side: "buy", qty: 22, stopPrice: 228.7, limitPrice: 233.27 }, "AMZN"),
    "Buy back 22 AMZN: stop at 228.70, no higher than 233.27");
  assert.equal(exitText({ side: "sell", qty: 5, targetPrice: 12 }, "ELPW", "pre"), "Sell 5 ELPW: take profit at 12.00");
  assert.match(exitText({ side: "sell", qty: 5, stopPrice: 3, limitPrice: 2.94 }, "ELPW", "pre"), /before the open: the stop is at Alpaca but Alpaca only triggers stops from 9:30/);
  assert.equal(stopWaitText("regular"), null);
});

test("several watchlists: checked as stored, the old single list kept as Main, changes on the active one", () => {
  const first = cleanWatchlists(null, ["AIOK", "elpw"]);
  assert.deepEqual(first, { lists: [{ id: "main", name: "Main", symbols: ["AIOK", "ELPW"] }], active: "main" });
  const two = cleanWatchlists({ lists: [first.lists[0], { id: "gap", name: "  Gappers ", symbols: ["DAVI", "DAVI", "bad sym"] }, { id: "gap", name: "dup" }], active: "gap" });
  assert.deepEqual(two.lists.map((l) => [l.id, l.name, l.symbols]), [["main", "Main", ["AIOK", "ELPW"]], ["gap", "Gappers", ["DAVI"]]]);
  assert.equal(activeWatchlist(two).name, "Gappers");
  assert.equal(cleanWatchlists({ ...two, active: "gone" }).active, "main");
  const added = withActiveSymbols(two, (l) => [...l, "nuwe"]);
  assert.deepEqual(added.lists.map((l) => l.symbols), [["AIOK", "ELPW"], ["DAVI", "NUWE"]]);
});

test("the chart legend: the candle under the pointer, or the latest; its change; a line's value there", () => {
  // TSLA, 9 Nov 2026, 15:45 to 15:47 New York (consolidated minutes).
  const bars = [
    { time: 1794256500, open: 381.03, high: 381.89, low: 381.03, close: 381.8845, volume: 131531 },
    { time: 1794256560, open: 381.85, high: 382.2, low: 381.6, close: 381.645, volume: 152596 },
    { time: 1794256620, open: 381.6799, high: 381.6799, low: 380.81, close: 380.9699, volume: 103010 }
  ];
  const at = legendBar(bars, 1794256560);
  assert.equal(at.bar.high, 382.2);
  assert.ok(Math.abs(at.change - (381.645 - 381.8845)) < 1e-9);
  assert.ok(Math.abs(at.changePct - (381.645 / 381.8845 - 1)) < 1e-12);
  // No candle under the pointer (off the chart, or past the last): the latest.
  assert.equal(legendBar(bars, null).bar.time, 1794256620);
  assert.equal(legendBar(bars, 1794256999).bar.time, 1794256620);
  // The first candle has nothing before it to change from.
  assert.equal(legendBar(bars, 1794256500).change, null);
  assert.equal(legendBar([], 5), null);
  const ema = [{ time: 1794256560, value: 381.37 }, { time: 1794256620, value: 381.2 }];
  assert.equal(valueAt(ema, 1794256620), 381.2);
  assert.equal(valueAt(ema, 1794256500), null);
  assert.equal(valueAt([], 1), null);
});

test("another account's order is asked about until it ends, not for 90 seconds only", () => {
  assert.equal(followDelay(0), 1000);
  assert.equal(followDelay(14999), 1000);
  assert.equal(followDelay(60000), 3000);
  assert.equal(followDelay(10 * 60000), 10000);
  // A limit resting an hour (17 Nov: TQQQ on Alpaca Live) is still followed.
  assert.equal(followDelay(3600000), 30000);
  assert.equal(followDelay(16 * 3600000), null);
});

// 19 Nov, the owner: "add in the ticker percentage of the equity account in
// addition to the number of shares and Dollar, and when writing a percentage,
// it should go pro rata". The ticket's % and the % hotkeys share one rule.
test("a percent of equity in shares: nearest share, buying power, part shares, sales capped", () => {
  // 5% of Alton's $126,780.60 at 117.40: 53.99, 54 shares; Alpaca's $5,998.90: 2.55, 3.
  assert.deepEqual(percentQty(126780.6 * 0.05, 117.4), { qty: 54, part: false, all: false, under1: null });
  assert.equal(percentQty(5998.9 * 0.05, 117.4).qty, 3);
  // Rounding up past buying power: down instead.
  assert.equal(percentQty(5998.9 * 0.05, 117.4, { buyingPower: 300 }).qty, 2);
  // Part shares asked for, on a stock traded in them: the exact part share.
  assert.deepEqual(percentQty(300, 117.4, { fractionable: true, parts: true }), { qty: 2.555366269, part: true, all: false, under1: null });
  // Under one share: the part share, never under $1.
  assert.equal(percentQty(50, 610, { fractionable: true }).qty, 0.081967213);
  assert.ok(Math.abs(percentQty(0.5, 610, { fractionable: true }).under1 - 0.5) < 1e-6);
  // Not while short: whole shares.
  assert.equal(percentQty(300, 117.4, { fractionable: true, parts: true, held: -5 }).qty, 3);
  // A sale: never more than held, at least one held share.
  assert.deepEqual(percentQty(1000, 117.4, { side: "sell", held: 4 }), { qty: 4, part: false, all: true, under1: null });
  assert.equal(percentQty(20, 117.4, { side: "sell", held: 4 }).qty, 1);
  // Nothing held: a sale of the percent (a short), as typed shares would be.
  assert.equal(percentQty(300, 117.4, { side: "sell", held: 0 }).qty, 3);
  // A buy back of a short: never more than is short.
  assert.deepEqual(percentQty(1000, 117.4, { side: "buy", held: -2 }), { qty: 2, part: false, all: true, under1: null });
  assert.equal(percentQty(0, 117.4).qty, 0);
  assert.equal(percentQty(100, 0).qty, 0);
});

test("W49-F1: stopThroughMarket names a stop entry the market has already passed", async () => {
  const { stopThroughMarket } = await import("./terminal.js");
  const q = { bid: 99.9, ask: 100.1 };
  assert.match(stopThroughMarket("buy", 95, q), /above the ask \(100\.10\)/);
  assert.match(stopThroughMarket("buy", 100.1, q), /above the ask/, "at the ask triggers too");
  assert.match(stopThroughMarket("sell", 105, q), /below the bid \(99\.90\)/);
  assert.equal(stopThroughMarket("buy", 101, q), null);
  assert.equal(stopThroughMarket("sell", 98, q), null);
  assert.equal(stopThroughMarket("buy", 95, { last: 100 }), null, "no ask: withheld, not judged");
  assert.equal(stopThroughMarket("buy", null, q), null);
});
