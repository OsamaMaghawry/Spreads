import test from "node:test";
import assert from "node:assert/strict";
import { timeToLogical, logicalToTime, fibLevels, measure, durationText, distToSegment, hitTest, moveDrawing, cleanDrawings, readDrawings, writeDrawings, pointsFor, textBox } from "./chartDrawings.js";

const times = [1000, 1300, 1600, 2200]; // a gap before the last bar

test("moments and bar positions: inside a candle, across a gap, beyond either end, and back", () => {
  // A candle spans i - 0.5 to i + 0.5: its start on the left edge, its middle at its centre.
  assert.equal(timeToLogical(times, 1300, 300), 0.5);
  assert.equal(timeToLogical(times, 1450, 300), 1);
  // Between sessions: on the edge where the two candles meet.
  assert.equal(timeToLogical(times, 1900, 300), 2.5);
  assert.equal(timeToLogical(times, 2100, 300), 2.5);
  assert.equal(timeToLogical(times, 2800, 300), 4.5);
  assert.equal(timeToLogical(times, 400, 300), -2.5);
  for (const t of [1000, 1450, 1600, 1750, 2800, 400]) assert.equal(logicalToTime(times, timeToLogical(times, t, 300), 300), t);
  assert.equal(timeToLogical([], 1, 1), null);
});

test("the same moment, the same place against the candles at every interval", () => {
  // 10:37 on a one-minute chart and on a five-minute one: 7 of 10 minutes in, or 2 of 5 into the 10:35 candle.
  const m1 = [0, 60, 120, 180, 240, 300, 360, 420, 480, 540].map((x) => x + 36000);
  const m5 = [36000, 36300];
  const t = 36000 + 7 * 60 + 30; // the middle of the 10:37 one-minute candle
  assert.equal(timeToLogical(m1, t, 60), 7);
  assert.equal(timeToLogical(m5, t, 300), 1 - 0.5 + 150 / 300);
  // A daily candle: 15:00 is most of the way across its day, not the next day's centre.
  const days = [0, 86400, 3 * 86400];
  assert.ok(Math.abs(timeToLogical(days, 15 * 3600, 86400) - (-0.5 + 15 / 24)) < 1e-9);
});

test("Fibonacci: 0 where the move ended, 1 where it started, 61.8% between", () => {
  const levels = fibLevels({ time: 0, price: 100 }, { time: 1, price: 200 });
  assert.equal(levels[0].price, 200);
  assert.equal(levels.at(-1).price, 100);
  assert.equal(levels.find((l) => l.level === 0.618).price.toFixed(1), "138.2");
});

test("measure: change, percent, bars, time", () => {
  const m = measure({ time: 0, price: 50 }, { time: 5400, price: 55 }, 17.6);
  assert.deepEqual(m, { change: 5, pct: 0.1, bars: 18, seconds: 5400 });
  assert.equal(durationText(5400), "1h 30m");
  assert.equal(durationText(600), "10m");
  assert.equal(durationText(86400 * 3), "3d");
});

test("hit testing: handles before bodies, the latest drawing on top, lines by their axis", () => {
  const xy = (p) => ({ x: p.time, y: p.price }); // pixels = stored values, for the test
  const drawings = [
    { id: "r", type: "rect", points: [{ time: 0, price: 0 }, { time: 100, price: 100 }] },
    { id: "t", type: "trend", points: [{ time: 0, price: 0 }, { time: 100, price: 100 }] },
    { id: "h", type: "hline", points: [{ time: 0, price: 300 }] }
  ];
  assert.deepEqual(hitTest(drawings, xy, 1, 1), { id: "t", handle: 0 });
  assert.deepEqual(hitTest(drawings, xy, 50, 52), { id: "t", handle: null });
  assert.deepEqual(hitTest(drawings, xy, 80, 20), { id: "r", handle: null });
  assert.deepEqual(hitTest(drawings, xy, 999, 303), { id: "h", handle: null });
  assert.equal(hitTest(drawings, xy, 500, 500), null);
  // A ray carries on past its second point; a segment does not.
  assert.equal(distToSegment(200, 200, 0, 0, 100, 100, true), 0);
  assert.ok(distToSegment(200, 200, 0, 0, 100, 100) > 100);
});

test("moving: a handle moves one point; the body moves both; lines keep their axis", () => {
  const t = { id: "t", type: "trend", points: [{ time: 0, price: 10 }, { time: 100, price: 20 }] };
  assert.deepEqual(moveDrawing(t, 1, { time: 100, price: 20 }, { time: 150, price: 25 }).points[1], { time: 150, price: 25 });
  assert.deepEqual(moveDrawing(t, null, { time: 50, price: 15 }, { time: 60, price: 16 }).points, [{ time: 10, price: 11 }, { time: 110, price: 21 }]);
  const h = { id: "h", type: "hline", points: [{ time: 5, price: 10 }] };
  assert.deepEqual(moveDrawing(h, null, { time: 0, price: 10 }, { time: 99, price: 12 }).points, [{ time: 5, price: 12 }]);
});

// 19 Nov, the owner: "when i move or drag any drawing ... it gets messing and
// starts disappear or getting larger or smaller". A 5-minute chart with the
// night between two sessions: Tuesday 15:45, 15:50, 15:55, then Wednesday
// 9:30, 9:35, 9:40 (seconds from Tuesday 15:45).
test("moving the whole drawing goes by bars: across a night it keeps its width", () => {
  const night = 17.5 * 3600 + 300;
  const times = [0, 300, 600, 600 + night, 900 + night, 1200 + night];
  const bars = { times, step: 300 };
  const t = { id: "t", type: "trend", points: [{ time: 0, price: 10 }, { time: 600, price: 12 }] };
  // Dragged one bar right, from 15:55 to 9:30: each point one bar on.
  const moved = moveDrawing(t, null, { time: 600, price: 12 }, { time: 600 + night, price: 13 }, bars);
  assert.deepEqual(moved.points, [{ time: 300, price: 11 }, { time: 600 + night, price: 13 }]);
  // Two bars wide before and after.
  const width = (d) => timeToLogical(times, d.points[1].time, 300) - timeToLogical(times, d.points[0].time, 300);
  assert.equal(width(t), 2);
  assert.equal(width(moved), 2);
  // By seconds, the left end landed in the night and the line all but vanished.
  assert.ok(width(moveDrawing(t, null, { time: 600, price: 12 }, { time: 600 + night, price: 13 })) < 0.1);
  // Past the last candle and back before the first, it keeps its width too.
  assert.equal(width(moveDrawing(t, null, { time: 0, price: 10 }, { time: 1200 + night + 900, price: 10 }, bars)), 2);
  assert.equal(width(moveDrawing(t, null, { time: 600, price: 10 }, { time: -900, price: 10 }, bars)), 2);
  // A vertical line moves by bars; a horizontal one keeps its moment.
  const v = { id: "v", type: "vline", points: [{ time: 300, price: 5 }] };
  assert.deepEqual(moveDrawing(v, null, { time: 300, price: 5 }, { time: 900 + night, price: 9 }, bars).points, [{ time: 900 + night, price: 5 }]);
  const h = { id: "h", type: "hline", points: [{ time: 300, price: 5 }] };
  assert.deepEqual(moveDrawing(h, null, { time: 300, price: 5 }, { time: 900 + night, price: 9 }, bars).points, [{ time: 300, price: 9 }]);
});

test("saving: per symbol, malformed drawings dropped, an empty list removes the symbol", () => {
  const good = { id: "a", type: "hline", points: [{ time: 1, price: 2 }], color: "#2563eb" };
  const raw = writeDrawings(null, "BTC/USD", [good, { id: "b", type: "trend", points: [{ time: 1, price: 2 }] }, { id: "c", type: "laser", points: [] }]);
  assert.deepEqual(readDrawings(raw, "BTC/USD"), [good]);
  assert.deepEqual(readDrawings(raw, "AAPL"), []);
  assert.deepEqual(readDrawings("not json", "AAPL"), []);
  assert.equal(writeDrawings(raw, "BTC/USD", []), "{}");
  assert.equal(cleanDrawings([{ ...good, color: "red" }])[0].color, "#2563eb");
  assert.equal(pointsFor("vline"), 1);
});

test("text notes: hit anywhere on the words, moved as a whole, kept trimmed, dropped when empty", () => {
  const xy = (p) => ({ x: p.time, y: p.price });
  const note = { id: "n", type: "text", points: [{ time: 100, price: 50 }], text: "Breakout level", color: "#2563eb" };
  assert.deepEqual(hitTest([note], xy, 100 + textBox(note.text).width - 3, 52), { id: "n", handle: null });
  assert.equal(hitTest([note], xy, 100 + textBox(note.text).width + 20, 50), null);
  assert.deepEqual(moveDrawing(note, null, { time: 0, price: 0 }, { time: 10, price: 2 }).points, [{ time: 110, price: 52 }]);
  assert.deepEqual(cleanDrawings([{ ...note, text: "  hi  " }, { ...note, id: "e", text: "   " }]).map((d) => d.text), ["hi"]);
  assert.equal(pointsFor("text"), 1);
});

test("a measured move in dollars: on the contract in play and its mini or micro, in whole ticks", async () => {
  const { moveDollars } = await import("./chartDrawings.js");
  assert.deepEqual(moveDollars(6000, 5990, "/MES"), [{ root: "MES", usd: 50 }, { root: "ES", usd: 500 }]);
  assert.deepEqual(moveDollars(21000, 21012.5, "/NQ"), [{ root: "NQ", usd: 250 }, { root: "MNQ", usd: 25 }]);
  assert.deepEqual(moveDollars(70, 71, "/CL"), [{ root: "CL", usd: 1000 }, { root: "MCL", usd: 100 }]);
  assert.deepEqual(moveDollars(100, 101, "AAPL"), []);
});
