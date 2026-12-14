import test from "node:test";
import assert from "node:assert/strict";
import { strategySignals, cleanStrategyPicks, pickedSignals, nextSignal, flowMap } from "./replayStrategies.js";

// London on 15 Jan 2026: 03:00 New York is 08:00 UTC.
const T0 = Date.UTC(2026, 0, 15, 8, 0) / 1000;
const quiet = (n) => Array.from({ length: n }, (_, k) => ({ time: T0 + k * 60, open: 100, high: 101, low: 99, close: 100, volume: 100 }));

test("box fade: a poke over the box that closes back inside with buyers is a short", () => {
  const bars = quiet(150);
  // 05:30: up to 170, back to 101 (inside the value area, above the POC at 100).
  bars.push({ time: T0 + 150 * 60, open: 100, high: 170, low: 100, close: 101, volume: 1 });
  const flow = flowMap([{ bars: bars.map((b) => ({ time: b.time, buy: 10, sell: 1 })) }]);
  const s = strategySignals("box", bars, flow, { sess: "london" });
  assert.equal(s.length, 1);
  assert.equal(s[0].time, T0 + 150 * 60);
  assert.equal(s[0].side, -1);
  assert.equal(s[0].target, 100);
  // The box top is the middle + 65; the stop 25 above it.
  assert.ok(s[0].stop > 100 + 65 + 25 - 2 && s[0].stop < 100 + 65 + 25 + 2);
  // Sellers on that minute: no signal. No flow at all: no signal.
  const against = flowMap([{ bars: bars.map((b) => ({ time: b.time, buy: 1, sell: 10 })) }]);
  assert.equal(strategySignals("box", bars, against).length, 0);
  assert.equal(strategySignals("box", bars, null).length, 0);
});

test("box fade: nothing before 05:30 or outside the session hours", () => {
  const bars = quiet(149);
  bars.push({ time: T0 + 149 * 60, open: 100, high: 170, low: 100, close: 101, volume: 1 });
  const flow = flowMap([{ bars: bars.map((b) => ({ time: b.time, buy: 10, sell: 1 })) }]);
  assert.equal(strategySignals("box", bars, flow).length, 0);
  // The same minute read as New York's session: London's minutes are outside it.
  assert.equal(strategySignals("box", quiet(150), flow, { sess: "ny" }).length, 0);
});

test("failed break: a close outside after 5 inside, back inside within 5, toward the POC", () => {
  const bars = quiet(152);
  // 05:31 closes far above the value area, 05:32 closes back inside, above the POC.
  bars[151] = { time: T0 + 151 * 60, open: 100, high: 112, low: 100, close: 110, volume: 1 };
  bars.push({ time: T0 + 152 * 60, open: 110, high: 110, low: 100, close: 101, volume: 1 });
  const s = strategySignals("brk", bars, null);
  assert.equal(s.length, 1);
  assert.equal(s[0].side, -1);
  assert.equal(s[0].stop, 114);
  assert.equal(s[0].target, 100);
});

test("picks: cleaned, and only ticked strategies give signals", () => {
  const p = cleanStrategyPicks({ box: { on: true, sess: "mars" }, brk: { on: "yes" }, zzz: { on: true } });
  assert.equal(p.box.on, true);
  assert.equal(p.box.sess, "london");
  assert.equal(p.brk.on, false);
  assert.equal(p.lines, true);
  assert.equal(p.zzz, undefined);
  const bars = quiet(152);
  bars[151] = { time: T0 + 151 * 60, open: 100, high: 112, low: 100, close: 110, volume: 1 };
  bars.push({ time: T0 + 152 * 60, open: 110, high: 110, low: 100, close: 101, volume: 1 });
  assert.equal(pickedSignals(p, bars, null).length, 0);
  assert.equal(pickedSignals({ ...p, brk: { ...p.brk, on: true } }, bars, null).length, 1);
});

test("next signal: the first whose minute closes after the moment", () => {
  const list = [{ id: "box", time: 600 }, { id: "brk", time: 1200 }];
  assert.equal(nextSignal(list, 600).time, 600);
  assert.equal(nextSignal(list, 660).time, 1200);
  assert.equal(nextSignal(list, 1260), null);
});
