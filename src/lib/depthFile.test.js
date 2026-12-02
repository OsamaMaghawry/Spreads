import test from "node:test";
import assert from "node:assert/strict";
import { readDepth, writeDepth, depthHours, depthAt, EMPTY } from "./depthFile.js";

const H = Date.parse("2026-11-25T14:00:00Z") / 1000;
const sample = () => writeDepth({
  start: H, tick: 0.25, rows: 4,
  records: [
    { base: 24000, last: 24002, bid: 24001, ask: 24003, sizes: [10, 250, 0, 70000] },
    { base: EMPTY, sizes: [] }
  ]
});

test("an hour of the book written and read back, sizes capped at 65535", () => {
  const h = readDepth(sample());
  assert.equal(h.start, H);
  assert.equal(h.tick, 0.25);
  assert.equal(h.seconds, 2);
  assert.equal(h.rows, 4);
  assert.deepEqual([h.base[0], h.last[0], h.bid[0], h.ask[0]], [24000, 24002, 24001, 24003]);
  assert.deepEqual([...h.sizes.slice(0, 4)], [10, 250, 0, 65535]);
  assert.equal(h.base[1], EMPTY);
});

test("not a book file, or one cut short: refused", () => {
  assert.throws(() => readDepth(new ArrayBuffer(24)), /Not an order book/);
  assert.throws(() => readDepth(sample().slice(0, 40)), /cut short/);
});

test("the size at a price and moment, and its side by the last trade", () => {
  const h = readDepth(sample());
  assert.deepEqual(depthAt([h], H + 0.5, 6000.25), { size: 250, side: "bid", price: 6000.25 });
  assert.deepEqual(depthAt([h], H, 6000.75), { size: 65535, side: "ask", price: 6000.75 });
  assert.equal(depthAt([h], H + 1, 6000), null);
  assert.equal(depthAt([h], H, 6100), null);
});

test("the hours read: the moment's and the one before, by UTC day", () => {
  assert.deepEqual(depthHours(Date.parse("2026-11-25T00:20:00Z") / 1000), [{ day: "2026-11-24", hour: "23" }, { day: "2026-11-25", hour: "00" }]);
});
