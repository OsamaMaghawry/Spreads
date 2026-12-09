import test from "node:test";
import assert from "node:assert/strict";
import {
  isSeconds, nextSecCursor, prevSecCursor, secCandles, secDay, secFlow, secsBefore, secsBetween, secsFromFile
} from "./futuresSecs.js";

const T0 = Date.UTC(2026, 5, 4) / 1000; // 4 Jun 2026 00:00 UTC
const doc = {
  root: "NQ", day: "2026-06-04", step: 1, tick: 0.25, t0: T0, id: 42,
  t: [0, 1, 4, 5, 7, 12],
  o: [100, 101, 102, 103, 104, 105],
  h: [101, 103, 102, 106, 104, 105],
  l: [99, 100, 101, 102, 101, 104],
  c: [101, 102, 102, 105, 103, 104],
  v: [3, 2, 5, 4, 1, 6],
  b: [2, 1, 5, 0, 1, 2],
  s: [1, 1, 0, 4, 0, 4]
};
const secs = secsFromFile(doc);

test("reads a day's file: prices from ticks, times from t0, the contract id", () => {
  assert.equal(secs.length, 6);
  assert.deepEqual(secs[0], { time: T0, open: 25, high: 25.25, low: 24.75, close: 25.25, volume: 3, buy: 2, sell: 1, id: 42 });
  assert.equal(secsFromFile({ ...doc, id: undefined, i: [1, 1, 1, 2, 2, 2] })[3].id, 2);
  assert.deepEqual(secsFromFile(null), []);
});

test("knows the seconds intervals and the file's day", () => {
  assert.equal(isSeconds("5Sec"), true);
  assert.equal(isSeconds("1Min"), false);
  assert.equal(secDay(T0 + 86399), "2026-06-04");
});

test("puts seconds together by the clock, only those before the cursor", () => {
  const c = secCandles(secs, 5, T0 + 8);
  assert.deepEqual(c.map((b) => b.time), [T0, T0 + 5]);
  assert.deepEqual(c[0], { time: T0, open: 25, high: 25.75, low: 24.75, close: 25.5, volume: 10 });
  assert.partialDeepStrictEqual(c[1], { open: 25.75, high: 26.5, low: 25.25, close: 25.75, volume: 5 });
  assert.equal(secsBefore(secs, T0 + 5), 3);
});

test("gives each second's delta", () => {
  const f = secFlow(secs, T0 + 6);
  assert.deepEqual(f.map((b) => b.delta), [1, 0, 5, -4]);
  assert.partialDeepStrictEqual(f[3], { hi: 0, lo: -4 });
});

test("steps to the end of the candle holding the next trade, and back to the last candle's start", () => {
  assert.equal(nextSecCursor(secs, 5, T0 + 8), T0 + 15);
  assert.equal(nextSecCursor(secs, 5, T0 + 13), null);
  assert.equal(prevSecCursor(secs, 5, T0 + 8), T0 + 5);
  assert.equal(prevSecCursor(secs, 5, T0), null);
});

test("returns a span's seconds only when its days are loaded", () => {
  const days = new Set(["2026-06-04"]);
  assert.deepEqual(secsBetween(secs, days, T0 + 1, T0 + 6).map((b) => b.time - T0), [1, 4, 5]);
  assert.equal(secsBetween(secs, days, T0 - 10, T0 + 6), null);
  assert.equal(secsBetween(secs, new Set(), T0, T0 + 6), null);
});
