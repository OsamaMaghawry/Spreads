import test from "node:test";
import assert from "node:assert/strict";
import { liveStore, keepLiveTrade, withLiveTail, LIVE_KEEP_SECONDS } from "./liveFlow.js";

const M = 1796300000 - (1796300000 % 60); // a minute's start
const late = (bars, until) => ({ bars, big: [], levels: bars.map((b) => [b.time, 50, b.buy, b.sell]), stats: { count: 9 }, until });
const bar = (time, buy, sell) => ({ time, buy, sell, delta: buy - sell, hi: Math.max(0, buy - sell), lo: Math.min(0, buy - sell) });

test("the late feed's minutes, then the stream's, never the same minute twice", () => {
  // Late feed to 10 s into minute 3; the stream heard everything from minute 1.
  const today = late([bar(M, 100, 0), bar(M + 60, 50, 50), bar(M + 120, 0, 30), bar(M + 180, 5, 0)], M + 190);
  const store = liveStore("TQQQ", M + 60);
  const tr = [[M + 61, 10, 100], [M + 185, 10.01, 200], [M + 200, 10.02, 300], [M + 250, 10.01, 400], [M + 300, 10.03, 100]];
  for (const [t, p, s] of tr) keepLiveTrade(store, { price: p, size: s, at: new Date(t * 1000).toISOString() }, M + 310);
  const { flow, from, gap } = withLiveTail(today, store);
  assert.equal(from, M + 180);
  assert.equal(gap, null);
  assert.deepEqual(flow.bars.map((b) => b.time), [M, M + 60, M + 120, M + 180, M + 240, M + 300]);
  // Minute 3 is the stream's whole minute (two upticks), not the late feed's partial 5.
  assert.equal(flow.bars[3].buy, 500);
  assert.equal(flow.bars[4].sell, 400);
  // The minute under way is the stream's so far, as the live candle is.
  assert.equal(flow.bars[5].buy, 100);
  assert.ok(flow.levels.every((l) => l[0] < M + 180 ? l[2] === flow.bars.find((b) => b.time === l[0]).buy : true));
});

test("opened after the late feed's cut: the minutes between are left empty, and said", () => {
  const today = late([bar(M, 100, 0)], M + 30);
  const store = liveStore("TQQQ", M + 600 + 20);
  keepLiveTrade(store, { price: 10, size: 100, at: (M + 650) * 1000 }, M + 700);
  keepLiveTrade(store, { price: 10.1, size: 100, at: (M + 700) * 1000 }, M + 700);
  const { flow, from, gap } = withLiveTail(today, store);
  assert.equal(from, M + 660);
  assert.deepEqual(gap, [M + 60, M + 660]);
  assert.deepEqual(flow.bars.map((b) => [b.time, b.buy]), [[M, 100], [M + 660, 100]]);
});

test("trades older than the keep window are dropped, and the store is whole only from then", () => {
  const store = liveStore("TQQQ", M);
  keepLiveTrade(store, { price: 10, size: 1, at: M * 1000 }, M);
  keepLiveTrade(store, { price: 10, size: 1, at: (M + LIVE_KEEP_SECONDS + 5) * 1000 }, M + LIVE_KEEP_SECONDS + 5);
  assert.equal(store.trades.length, 1);
  assert.equal(store.start, M + 5);
  keepLiveTrade(store, { price: 0, size: 1, at: M * 1000 }, M);
  assert.equal(store.trades.length, 1);
});

test("by default the store is whole from its first trade", () => {
  const store = liveStore("TQQQ");
  keepLiveTrade(store, { price: 10, size: 5, at: (M + 30) * 1000 }, M + 30);
  assert.equal(store.start, M + 30);
});

test("nothing streamed yet: the late feed as it was", () => {
  const today = late([bar(M, 1, 0)], M + 10);
  assert.equal(withLiveTail(today, liveStore("TQQQ", M)).flow, today);
});
