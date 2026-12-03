import test from "node:test";
import assert from "node:assert/strict";
import { flowAt, flowDays } from "./futuresFlow.js";

const D = Date.parse("2026-11-20T00:00:00Z") / 1000;
const day = {
  day: "2026-11-20",
  bars: [{ time: D, buy: 10, sell: 4, delta: 6 }, { time: D + 60, buy: 5, sell: 9, delta: -4 }, { time: D + 120, buy: 100, sell: 0, delta: 100 }],
  levels: [[D, 6000, 10, 4], [D + 120, 6001, 100, 0]],
  big: [{ time: D, at: D + 30.5, price: 6000, size: 40, side: "buy" }, { time: D + 120, at: D + 130, price: 6001, size: 90, side: "buy" }],
  stats: { count: 3, avg: 20, p95: 40, p99: 90 }
};

test("nothing after the replay's moment: minutes, levels and big trades cut there", () => {
  const f = flowAt([day], D + 120, 60);
  assert.deepEqual(f.bars.map((b) => b.time), [D, D + 60]);
  assert.equal(f.levels.length, 1);
  assert.deepEqual(f.big.map((t) => t.size), [40]);
  assert.equal(f.until, D + 120);
});

test("minutes rolled up to the chart's candles; a big trade placed in its candle", () => {
  const f = flowAt([day], D + 300, 300);
  // Minutes of +6, -4, +100 (no highs and lows kept): the candle went from 0 up to 6, down to 2, then to 102.
  assert.deepEqual(f.bars, [{ time: D, buy: 115, sell: 13, delta: 102, hi: 102, lo: 0 }]);
  assert.deepEqual(f.big.map((t) => t.time), [D, D]);
});

test("the size figures from the day before when read", () => {
  const before = { day: "2026-11-19", bars: [], levels: [], big: [], stats: { p99: 50 } };
  assert.equal(flowAt([day, before], D + 600, 60).stats.p99, 50);
  assert.equal(flowAt([day], D + 600, 60).stats.p99, 90);
});

test("the days read: the moment's and the one before", () => {
  assert.deepEqual(flowDays(D + 3600), ["2026-11-19", "2026-11-20"]);
});

test("a candle's delta high and low from its minutes' own", () => {
  const d = { day: "2026-11-20", bars: [{ time: D, buy: 5, sell: 15, delta: -10, hi: 3, lo: -12 }, { time: D + 60, buy: 20, sell: 0, delta: 20, hi: 25, lo: -1 }], levels: [], big: [] };
  assert.deepEqual(flowAt([d], D + 300, 300).bars, [{ time: D, buy: 25, sell: 15, delta: 10, hi: 15, lo: -12 }]);
});

test("minute flow on the chart's own candles: half-hour hourly candles get their minutes", async () => {
  const { flowOnCandles } = await import("./futuresFlow.js");
  // Regular-hours hourly candles: 9:30, 10:30 ... and a 30-minute last one at 15:30 (as seconds from 9:00).
  const H = 3600, M = 60;
  const times = [30 * M, 30 * M + H, 30 * M + 6 * H];
  const flow = { bars: [
    { time: 10 * M, buy: 5, sell: 0, delta: 5 }, // 9:10, pre-market: on no candle
    { time: 31 * M, buy: 10, sell: 4, delta: 6, hi: 8, lo: -1 }, // 9:31
    { time: 89 * M, buy: 0, sell: 3, delta: -3, hi: 0, lo: -3 }, // 10:29
    { time: 90 * M, buy: 2, sell: 0, delta: 2 }, // 10:30
    { time: 30 * M + 6 * H + 29 * M, buy: 1, sell: 0, delta: 1 } // 15:59
  ], big: [{ at: 31 * M + 5, time: 31 * M, size: 9 }], levels: [[31 * M, 50, 1, 2]], until: 999999 };
  const r = flowOnCandles(flow, times, H);
  assert.deepEqual(r.bars.map((b) => [b.time, b.buy, b.sell, b.delta, b.hi, b.lo]), [
    [30 * M, 10, 7, 3, 8, -1], [90 * M, 2, 0, 2, 2, 0], [30 * M + 6 * H, 1, 0, 1, 1, 0]
  ]);
  assert.equal(r.big[0].time, 30 * M);
  assert.deepEqual(r.levels, [[30 * M, 50, 1, 2]]);
});
