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
