import test from "node:test";
import assert from "node:assert/strict";
import { flowFromTrades, flowAccumulator } from "./orderFlow.js";

test("the tick rule: up is a buy, down a sell, unchanged keeps the last side; big trades kept", () => {
  const trades = [
    { t: 0, p: 10, s: 100 },
    { t: 10, p: 10.01, s: 200 },
    { t: 20, p: 10.01, s: 50 },
    { t: 70, p: 10.0, s: 500 },
    { t: 80, p: 10.0, s: 30 }
  ];
  const f = flowFromTrades(trades, 60, 400);
  assert.deepEqual(f.bars, [{ time: 0, buy: 250, sell: 0, delta: 250, hi: 250, lo: 0 }, { time: 60, buy: 0, sell: 530, delta: -530, hi: 0, lo: -530 }]);
  assert.deepEqual(f.big, [{ time: 60, at: 70, price: 10, size: 500, side: "sell", n: 1 }]);
});

test("bubbles' trades: odd lots and late prints left out, a sweep joined, delta from a size up", () => {
  const trades = [
    { t: 0, p: 10, s: 100 },
    { t: 1.000, p: 10.01, s: 300 },
    { t: 1.020, p: 10.02, s: 300 },
    { t: 1.040, p: 10.03, s: 400 },
    { t: 2, p: 10.04, s: 50 },
    { t: 3, p: 9.9, s: 1000, c: ["Z"] },
    { t: 4, p: 10.0, s: 200 }
  ];
  const f = flowFromTrades(trades, 60, { aggMs: 50, excludeOdd: true, excludeLate: true, minTrade: 200, top: 10 });
  assert.deepEqual(f.big.map((x) => [x.size, x.side, x.n]), [[1000, "buy", 3], [200, "sell", 1]]);
  assert.equal(f.bars[0].buy, 1000);
  assert.equal(f.bars[0].sell, 200);
  assert.equal(f.levels.length, 5);
  assert.equal(f.stats.count, 2);
  const each = flowFromTrades(trades, 60, { top: 10 });
  assert.equal(each.big.length, 6);
});

test("a futures trade's own side; one order's prints at one instant joined; small ones counted, not kept", () => {
  const trades = [
    { t: 1.5, p: 6000, s: 3, side: "sell" },
    { t: 1.5, p: 6000, s: 2, side: "sell" },
    { t: 2, p: 5999.75, s: 40, side: "buy" },
    { t: 2, p: 6000, s: 25, side: "buy" },
    { t: 3, p: 6000, s: 1, side: "none" }
  ];
  const f = flowFromTrades(trades, 60, { sameInstant: true, keepFrom: 10, top: 10 });
  assert.deepEqual(f.bars, [{ time: 0, buy: 65, sell: 5, delta: 60, hi: 60, lo: -5 }]);
  assert.deepEqual(f.big.map((x) => [x.size, x.side]), [[65, "buy"]]);
  assert.equal(f.stats.count, 2);
  assert.equal(f.stats.avg, 35);
  assert.equal(f.stats.p99, 65);
});

test("streamed a trade at a time, the same as all at once", () => {
  const trades = Array.from({ length: 50 }, (_, i) => ({ t: i * 7, p: 100 + Math.sin(i) , s: 100 + (i % 7) * 150 }));
  const acc = flowAccumulator(60, { top: 20 });
  trades.forEach((t) => acc.add(t));
  assert.deepEqual(acc.result(), flowFromTrades(trades, 60, { top: 20 }));
});
