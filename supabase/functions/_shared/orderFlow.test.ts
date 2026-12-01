import test from "node:test";
import assert from "node:assert/strict";
import { flowFromTrades } from "./orderFlow.js";

test("the tick rule: up is a buy, down a sell, unchanged keeps the last side; big trades kept", () => {
  const trades = [
    { t: 0, p: 10, s: 100 },
    { t: 10, p: 10.01, s: 200 },
    { t: 20, p: 10.01, s: 50 },
    { t: 70, p: 10.0, s: 500 },
    { t: 80, p: 10.0, s: 30 }
  ];
  const f = flowFromTrades(trades, 60, 400);
  assert.deepEqual(f.bars, [{ time: 0, buy: 250, sell: 0, delta: 250 }, { time: 60, buy: 0, sell: 530, delta: -530 }]);
  assert.deepEqual(f.big, [{ time: 60, at: 70, price: 10, size: 500, side: "sell" }]);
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
  assert.deepEqual(f.big.map((x) => [x.size, x.side]), [[1000, "buy"], [200, "sell"]]);
  assert.equal(f.bars[0].buy, 1000);
  assert.equal(f.bars[0].sell, 200);
  assert.equal(f.levels.length, 5);
  assert.equal(f.stats.count, 2);
  const each = flowFromTrades(trades, 60, { top: 10 });
  assert.equal(each.big.length, 6);
});
