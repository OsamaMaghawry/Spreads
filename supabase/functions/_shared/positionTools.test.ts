import test from "node:test";
import assert from "node:assert/strict";
import { usSession, usOvernight, stopPlan, stopsToReplace, exitPlan, tradeSize, partialQty, targetPlan, existingExits, exitBody, exitSplit, openingQty, replaceable, fractionalEhOf } from "./positionTools.ts";

test("the part of an order that opens or adds to a position; closing never counts", () => {
  assert.equal(openingQty("buy", 100, 0), 100, "a new long");
  assert.equal(openingQty("buy", 100, 50), 100, "adding to a long");
  assert.equal(openingQty("sell", 100, 300), 0, "selling shares held");
  assert.equal(openingQty("sell", 100, 60), 40, "selling more than held: 40 go short");
  assert.equal(openingQty("buy", 30, -50), 0, "buying back part of a short");
  assert.equal(openingQty("buy", 80, -50), 30, "buying back and going long 30");
  assert.equal(openingQty("sell", 10, -50), 10, "adding to a short");
});

test("an exit leaves a market sale on its way alone and counts it; stops, targets and limit exits go", () => {
  // 26 Oct, 9:30:10, CLRO held 64: the market sale of 64 sent at 9:30:04 still filling.
  const orders = [
    { id: "m1", side: "sell", type: "market", qty: "64", filled_qty: "0" },
    { id: "s1", side: "sell", type: "stop", qty: "64", stop_price: "3.9" },
    { id: "l1", side: "sell", type: "limit", qty: "30", limit_price: "4.2" },
    { id: "b1", side: "buy", type: "market", qty: "10", filled_qty: "0" },
    { id: "p1", side: "sell", type: "limit", qty: "64", order_class: "oco", legs: [{ type: "stop" }] }
  ];
  const s = exitSplit(orders, "sell");
  assert.deepEqual(s.keep.map((o) => o.id), ["m1"]);
  assert.deepEqual(s.cancel.map((o) => o.id), ["s1", "l1", "b1", "p1"]);
  assert.equal(s.selling, 64);
  // Part filled: only what is left counts.
  assert.equal(exitSplit([{ id: "m2", side: "sell", type: "market", qty: "64", filled_qty: "40" }], "sell").selling, 24);
  // A short's exit buys back.
  assert.equal(exitSplit([{ id: "m3", side: "buy", type: "market", qty: "5" }], "buy").selling, 5);
  assert.deepEqual(exitSplit(null as any, "sell"), { keep: [], cancel: [], selling: 0 });
});

const long = { qty: 100, side: "long" as const, avgPrice: 340, last: 350 };
const short = { qty: -50, side: "short" as const, avgPrice: 360, last: 350 };

test("the share market's hours, New York time", () => {
  assert.equal(usSession(Date.parse("2026-10-23T14:00:00Z")), "regular");   // Fri 10:00
  assert.equal(usSession(Date.parse("2026-10-23T12:00:00Z")), "extended");  // Fri 8:00
  assert.equal(usSession(Date.parse("2026-10-23T22:30:00Z")), "extended");  // Fri 18:30
  assert.equal(usSession(Date.parse("2026-10-24T02:00:00Z")), "closed");    // Fri 22:00
  assert.equal(usSession(Date.parse("2026-11-11T01:45:00Z")), "extended");  // Tue 20:45, overnight
  assert.equal(usSession(Date.parse("2026-11-11T08:30:00Z")), "extended");  // Wed 3:30, overnight
  assert.equal(usSession(Date.parse("2026-11-16T01:30:00Z")), "extended");  // Sun 20:30, overnight
  assert.equal(usSession(Date.parse("2026-11-15T23:00:00Z")), "closed");    // Sun 18:00
  assert.equal(usOvernight(Date.parse("2026-11-11T00:59:00Z")), false);     // Tue 19:59, after hours
  assert.equal(usSession(Date.parse("2026-10-24T15:00:00Z")), "closed");    // Saturday
  // No overnight session the night before a full holiday (W46-F1).
  assert.equal(usOvernight(Date.parse("2026-11-26T01:30:00Z")), false);     // Wed 25 Nov 20:30, Thanksgiving eve
  assert.equal(usSession(Date.parse("2026-11-26T01:30:00Z")), "closed");
  assert.equal(usOvernight(Date.parse("2026-11-27T01:30:00Z")), true);      // Thu 26 Nov 20:30, into Friday
  assert.equal(usOvernight(Date.parse("2027-01-18T01:30:00Z")), false);     // Sun 17 Jan 20:30, before MLK Day
});

test("a stop for a long sits below, for a short above; from the last price or the entry", () => {
  const a = stopPlan(long, { mode: "pct", value: 2 }) as any;
  // A stop-limit at Alpaca (30 Oct: "in the market"), its limit 2% past the stop.
  assert.deepEqual([a.side, a.qty, a.stopPrice, a.limitPrice, a.type, a.timeInForce], ["sell", 100, 343, 336.14, "stop_limit", "gtc"]);
  assert.equal((stopPlan(long, { mode: "usd", value: 5, from: "entry" }) as any).stopPrice, 335);
  const s = stopPlan(short, { mode: "pct", value: 2 }) as any;
  assert.deepEqual([s.side, s.qty, s.stopPrice, s.limitPrice], ["buy", 50, 357, 364.14]);
  assert.equal((stopPlan(long, { mode: "price", value: 345.5 }) as any).stopPrice, 345.5);
});

test("a stop that would trigger at once, or with nothing to measure from, is refused in words", () => {
  const why = (p: any, i: any) => (stopPlan(p, i) as any).reason;
  assert.match(why(long, { mode: "price", value: 351 }), /above the last price 350: it would sell at once/);
  assert.match(why(short, { mode: "price", value: 340 }), /below the last price 350: it would buy at once/);
  assert.match(why({ ...long, qty: 0 }, { mode: "pct", value: 2 }), /No position/);
  assert.match(why({ ...long, last: null }, { mode: "pct", value: 2 }), /No price/);
  assert.match(why(long, { mode: "pct", value: 0 }), /how far/);
});

test("part of a share: a day stop, said so; a coin: stop-limit, its limit 1% past", () => {
  const f = stopPlan({ ...long, qty: 2.5 }, { mode: "pct", value: 2 }) as any;
  assert.equal(f.timeInForce, "day");
  assert.match(f.note, /today only/);
  const c = stopPlan({ qty: 0.01, qtyText: "0.010000000", side: "long", avgPrice: 80000, last: 81000 }, { mode: "pct", value: 1 }, true) as any;
  assert.deepEqual([c.type, c.stopPrice, c.limitPrice, c.qtyText, c.timeInForce], ["stop_limit", 80190, 79388.1, "0.010000000", "gtc"]);
});

test("a new stop replaces the old stops on the closing side, not a bracket's legs or other orders", () => {
  const orders = [
    { id: "1", side: "sell", type: "stop" }, { id: "2", side: "sell", type: "limit" },
    { id: "3", side: "sell", type: "trailing_stop" }, { id: "4", side: "buy", type: "stop" },
    { id: "5", side: "sell", type: "stop", legs: [{}] }
  ];
  assert.deepEqual(stopsToReplace(orders, "sell").map((o) => o.id), ["1", "3"]);
});

test("exits: the broker's close in the session; a limit at the bid or ask outside it; refused overnight", () => {
  const all = { all: true, qty: 0 };
  assert.deepEqual(exitPlan(long, { all: false, qty: 50 }, "regular", {}), { ok: true, how: "close", all: false, qty: 50 });
  assert.deepEqual(exitPlan(long, all, "closed", {}, true), { ok: true, how: "close", all: true, qty: 100 });
  const pre = exitPlan(long, { all: false, qty: 50 }, "extended", { bid: 349.9, ask: 350.1, ref: 350 }) as any;
  assert.deepEqual([pre.how, pre.side, pre.qty, pre.limitPrice, pre.note], ["limit", "sell", 50, 349.9, null]);
  const cover = exitPlan(short, all, "extended", { bid: 349.9, ask: 350.1, ref: 350 }) as any;
  assert.deepEqual([cover.side, cover.qty, cover.limitPrice], ["buy", 50, 350.1]);
  const odd = exitPlan({ ...long, qty: 7.5 }, { all: false, qty: 3.75 }, "extended", { bid: 10, ref: 10 }) as any;
  assert.equal(odd.qty, 3);
  assert.match(odd.note, /whole shares/);
  const why = (...a: any[]) => (exitPlan(...(a as [any, any, any, any])) as any).reason;
  assert.match(why(long, all, "closed", {}), /shut now/);
  assert.match(why(long, { all: false, qty: 0 }, "regular", {}), /Nothing to exit/);
  assert.match(why(long, all, "extended", {}), /No bid/);
  assert.match(why({ ...long, qty: 1 }, { all: false, qty: 0.5 }, "extended", { bid: 10, ref: 10 }), /less than one/);
  // Where Alpaca trades part shares outside regular hours (27 Nov): the exact part, as a limit.
  const part = exitPlan({ ...long, qty: 0.6 }, all, "extended", { bid: 10, ref: 10 }, false, true) as any;
  assert.deepEqual([part.how, part.qty, part.limitPrice, part.note], ["limit", 0.6, 10, null]);
  const mixed = exitPlan({ ...long, qty: 7.5 }, { all: false, qty: 3.75 }, "extended", { bid: 10, ref: 10 }, false, true) as any;
  assert.equal(mixed.qty, 3.75);
  assert.equal((exitPlan({ ...short, qty: -5 }, { all: false, qty: 2.5 }, "extended", { bid: 10, ask: 10, ref: 10 }, false, true) as any).qty, 2);
});

test("exits outside regular hours: a bid far from the broker's mark is not the market (27 Oct, AIOK)", () => {
  const aiok = { qty: 114, side: "long" as const };
  const part = { all: false, qty: 28 };
  // IEX's bid 7.75 with the stock at 10.80: 2% under the mark instead, said so.
  const far = exitPlan(aiok, part, "extended", { bid: 7.75, ask: 12, ref: 10.8 }) as any;
  assert.deepEqual([far.side, far.qty, far.limitPrice], ["sell", 28, 10.58]);
  assert.match(far.note, /2% under the last price 10\.8; the bid seen \(7\.75\) was too far/);
  // The screen's own bid (every exchange) first, when it is near the mark.
  const live = exitPlan(aiok, part, "extended", { bid: 7.75, ref: 10.8, live: { bid: 10.74, ask: 10.82 } }) as any;
  assert.deepEqual([live.limitPrice, live.note], [10.74, null]);
  // IEX's bid when it is near: unchanged from before.
  assert.equal((exitPlan(aiok, part, "extended", { bid: 10.7, ref: 10.8 }) as any).limitPrice, 10.7);
  // Overnight with no bid on the overnight venue: refused, never priced off the mark (W46-F3).
  const dark = exitPlan(aiok, part, "extended", { ref: 10.8, overnight: true }) as any;
  assert.equal(dark.ok, false);
  assert.match(dark.reason, /No overnight bid/);
  assert.equal((exitPlan(aiok, part, "extended", { ask: 10.9, ref: 10.8, overnight: true }) as any).ok, false); // a long needs the bid
  assert.equal((exitPlan(aiok, part, "extended", { bid: 10.74, ref: 10.8, overnight: true }) as any).limitPrice, 10.74);
  // No bid at all, but a mark: through the mark. Buying back: over it.
  assert.equal((exitPlan(aiok, part, "extended", { ref: 10.8 }) as any).limitPrice, 10.58);
  const cover = exitPlan({ qty: -50, side: "short" as const }, { all: true, qty: 0 }, "extended", { ask: 15, ref: 10 }) as any;
  assert.deepEqual([cover.side, cover.limitPrice], ["buy", 10.2]);
  assert.match(cover.note, /2% over the last price 10/);
});

const ETH = (s: unknown) => String(s).replace("/", "") === "ETHUSD";
test("the trade's size: the largest since the position was last flat, from the fills", () => {
  // 25 Oct: bought 0.424095931 ETH, then took a quarter of it, then another.
  const fills = [
    { symbol: "ETHUSD", side: "sell", qty: "0.079328567" },
    { symbol: "ETHUSD", side: "sell", qty: "0.105771422" },
    { symbol: "AAPL", side: "buy", qty: "10" },
    { symbol: "ETH/USD", side: "buy", qty: "0.424095931" },
    { symbol: "ETHUSD", side: "sell", qty: "1" },
    { symbol: "ETHUSD", side: "buy", qty: "1" }
  ];
  const now = 0.424095931 - 0.105771422 - 0.079328567;
  assert.ok(Math.abs(tradeSize(fills, now, ETH) - 0.424095931) < 1e-9);
  // Added to on the way: the largest size counts.
  assert.equal(tradeSize([{ symbol: "X", side: "buy", qty: 50 }, { symbol: "X", side: "buy", qty: 100 }], 150, (s) => s === "X"), 150);
  assert.equal(tradeSize([{ symbol: "X", side: "sell", qty: 50 }, { symbol: "X", side: "buy", qty: 100 }], 50, (s) => s === "X"), 100);
  // A short: sells build it.
  assert.equal(tradeSize([{ symbol: "X", side: "buy", qty: 20 }, { symbol: "X", side: "sell_short", qty: 40 }], -20, (s) => s === "X"), 40);
  // No fills: what is held.
  assert.equal(tradeSize([], 30, () => true), 30);
});

test("partial exits are slices of the trade, and the presses add up to all of it", () => {
  const presses = (base: number, pct: number, opts: any = {}) => {
    let left = base;
    const out: number[] = [];
    for (let i = 0; i < 10 && left > 0; i++) {
      const p = partialQty(left, base, pct, opts);
      out.push(p.qty);
      left = Number((left - p.qty).toFixed(9));
    }
    return out;
  };
  assert.deepEqual(presses(100, 50, { whole: true }), [50, 50]);
  assert.deepEqual(presses(100, 25, { whole: true }), [25, 25, 25, 25]);
  assert.deepEqual(presses(100, 33, { whole: true }), [33, 33, 34]);
  assert.deepEqual(presses(7, 50, { whole: true }), [3, 4]);
  const eth = presses(0.424095931, 25, { step: 0.000000001, min: 0.000012373 });
  assert.equal(eth.length, 4);
  assert.ok(Math.abs(eth.reduce((a, b) => a + b, 0) - 0.424095931) < 1e-9);
  assert.deepEqual(partialQty(10, 100, 50, { whole: true }), { qty: 10, all: true });
  assert.deepEqual(partialQty(80, 100, 100), { qty: 80, all: true });
});

test("a target for a long sits above, for a short below; refused on the wrong side", () => {
  const a = targetPlan(long, { mode: "pct", value: 3 }) as any;
  assert.deepEqual([a.side, a.qty, a.targetPrice], ["sell", 100, 360.5]);
  assert.equal((targetPlan(long, { mode: "usd", value: 20, from: "entry" }) as any).targetPrice, 360);
  assert.equal((targetPlan(short, { mode: "pct", value: 2 }) as any).targetPrice, 343);
  assert.match((targetPlan(long, { mode: "price", value: 349 }) as any).reason, /below the last price 350: it would fill at once/);
  assert.match((targetPlan({ ...long, qty: 0 }, { mode: "pct", value: 2 }) as any).reason, /No position/);
});

test("the exits already working: a stop, a limit, a one-cancels-other pair; an entry's bracket left alone", () => {
  const orders = [
    { id: "s", side: "sell", type: "stop", stop_price: "340" },
    { id: "l", side: "sell", type: "limit", limit_price: "365" },
    { id: "b", side: "buy", type: "stop", stop_price: "1" },
    { id: "e", side: "sell", type: "limit", limit_price: "999", legs: [{ type: "stop" }], order_class: "bracket" }
  ];
  assert.deepEqual(existingExits(orders, "sell"), { stop: 340, target: 365, ids: ["s", "l"] });
  const oco = [{ id: "o", side: "sell", type: "limit", order_class: "oco", limit_price: "370", legs: [{ type: "stop", stop_price: "335" }] }];
  assert.deepEqual(existingExits(oco, "sell"), { stop: 335, target: 370, ids: ["o"] });
});

test("one order carries the exits: a pair for whole shares, a limit alone; coins and part shares one at a time", () => {
  const pair = exitBody("AAPL", "sell", 100, { stop: 340, target: 365 }, "T") as any;
  assert.deepEqual(pair.body, { symbol: "AAPL", side: "sell", qty: "100", type: "limit", time_in_force: "gtc", order_class: "oco", client_order_id: "T", take_profit: { limit_price: "365.00" }, stop_loss: { stop_price: "340.00", limit_price: "333.20" } });
  const alone = exitBody("AAPL", "sell", 2.5, { stop: null, target: 365 }, "T") as any;
  // A take profit alone works before and after regular hours too.
  assert.deepEqual([alone.body.type, alone.body.limit_price, alone.body.time_in_force, alone.body.order_class, alone.body.extended_hours], ["limit", "365.00", "day", undefined, true]);
  assert.match((exitBody("ETH/USD", "sell", 0.1, { stop: 2000, target: 2600 }, "T", { crypto: true }) as any).reason, /one exit order at a time/);
  assert.match((exitBody("AAPL", "sell", 2.5, { stop: 340, target: 365 }, "T") as any).reason, /part of a share/);
  const coin = exitBody("ETH/USD", "sell", 0.1, { stop: null, target: 2600 }, "T", { crypto: true, qtyText: "0.100000000" }) as any;
  assert.deepEqual([coin.body.qty, coin.body.time_in_force, coin.body.extended_hours], ["0.100000000", "gtc", undefined]);
});

test("a sell key replaces the terminal's earlier day sells, never a stop, a target or the guard's", () => {
  const o = (client_order_id: string, type = "limit", time_in_force = "day", order_class = "simple", side = "sell") => ({ client_order_id, type, time_in_force, order_class, side });
  assert.equal(replaceable(o("TERM_1793178000")), true); // from before the key label
  assert.equal(replaceable(o("TERM_K_1793180000", "limit", "day", "")), true);
  assert.equal(replaceable(o("TERM_K_1", "market")), true);
  assert.equal(replaceable(o("TERM_1", "limit", "gtc")), false); // a target
  assert.equal(replaceable(o("TERM_1", "stop")), false);
  assert.equal(replaceable(o("TERM_1", "stop_limit")), false);
  assert.equal(replaceable(o("TERM_1", "limit", "day", "oco")), false);
  assert.equal(replaceable(o("TERM_XS_1")), false);
  assert.equal(replaceable(o("TERM_R_1")), false);
  assert.equal(replaceable(o("TERM_K_1", "limit", "day", "simple", "buy")), false);
  assert.equal(replaceable(o("web-order-1")), false); // placed elsewhere
});

test("W44 audit: with no last price a stop or target cannot be checked for the wrong side, so it is refused", () => {
  const p = { qty: 100, side: "long", avgPrice: 10, last: null } as any;
  assert.equal((stopPlan(p, { mode: "price", value: 15 }) as any).ok, false);
  assert.equal((targetPlan(p, { mode: "price", value: 5 }) as any).ok, false);
});

test("W44 audit: an extended-hours exit with no broker mark does not take any bid it is shown", () => {
  const r = exitPlan({ qty: 100, side: "long", last: null } as any, { all: true, qty: 100 }, "extended", { bid: 7.75, ref: null }) as any;
  assert.equal(r.ok, false);
});

test("part shares outside regular hours only where Alpaca's attributes say so (head-of-trading W49-F2)", () => {
  // Alpaca sends fractional_eh_enabled as a value in `attributes`, never as a
  // top-level field; reading the field and defaulting to true said yes for every
  // fractionable stock.
  assert.equal(fractionalEhOf({ fractionable: true, attributes: ["has_options"] }), false, "not marked: whole shares");
  assert.equal(fractionalEhOf({ fractionable: true, attributes: ["fractional_eh_enabled"] }), true, "marked");
  assert.equal(fractionalEhOf({ fractionable: false, attributes: ["fractional_eh_enabled"] }), false, "not fractionable at all");
  assert.equal(fractionalEhOf({ fractionable: true }), false, "no attributes: unknown, so whole shares");
});
