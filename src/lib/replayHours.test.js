import test from "node:test";
import assert from "node:assert/strict";
import { HOURS_PRESETS, minuteOfDay, inHours, candleInHours, cleanHours, hoursText, cutToShown, snapForward, snapBack } from "./replayHours.js";

const at = (iso) => Date.parse(iso) / 1000;
const NY = HOURS_PRESETS.ny;

test("minuteOfDay follows the zone and its clock changes", () => {
  assert.equal(minuteOfDay(at("2026-10-05T13:30:00Z"), "America/New_York"), 9 * 60 + 30); // EDT
  assert.equal(minuteOfDay(at("2026-12-07T14:30:00Z"), "America/New_York"), 9 * 60 + 30); // EST
  assert.equal(minuteOfDay(at("2026-12-07T00:00:00Z"), "Asia/Tokyo"), 9 * 60);
  assert.equal(minuteOfDay(at("2026-07-01T07:00:00Z"), "Europe/London"), 8 * 60); // BST
});

test("New York open: 9:30 in, 16:00 out", () => {
  assert.equal(inHours(at("2026-12-07T14:29:00Z"), NY), false);
  assert.equal(inHours(at("2026-12-07T14:30:00Z"), NY), true);
  assert.equal(inHours(at("2026-12-07T20:59:00Z"), NY), true);
  assert.equal(inHours(at("2026-12-07T21:00:00Z"), NY), false);
  assert.equal(inHours(at("2026-12-07T03:00:00Z"), null), true);
});

test("hours across midnight: 22:00 to 06:00", () => {
  const w = cleanHours({ kind: "custom", tz: "America/New_York", from: 22 * 60, to: 6 * 60 });
  assert.equal(inHours(at("2026-12-08T03:30:00Z"), w), true); // 22:30
  assert.equal(inHours(at("2026-12-08T10:59:00Z"), w), true); // 05:59
  assert.equal(inHours(at("2026-12-08T11:00:00Z"), w), false); // 06:00
  assert.equal(inHours(at("2026-12-08T17:00:00Z"), w), false); // 12:00
});

test("a candle the window opens inside of is drawn", () => {
  // The 9:00 half hour ends as the window opens.
  assert.equal(candleInHours(at("2026-12-07T14:00:00Z"), 1800, NY), false);
  // The 9:00 hour holds 9:30.
  assert.equal(candleInHours(at("2026-12-07T14:00:00Z"), 3600, NY), true);
  assert.equal(candleInHours(at("2026-12-07T13:00:00Z"), 3600, NY), false);
});

test("cleanHours keeps presets and sane custom hours only", () => {
  assert.deepEqual(cleanHours({ kind: "tokyo", from: 1 }), HOURS_PRESETS.tokyo);
  assert.equal(cleanHours({ kind: "custom", tz: "America/New_York", from: 60, to: 60 }), null);
  assert.equal(cleanHours({ kind: "custom", tz: "Not/AZone", from: 0, to: 360 }).tz, "America/New_York");
  assert.equal(cleanHours("x"), null);
  assert.equal(hoursText(null), "All hours");
  assert.equal(hoursText(NY), "New York, 9:30 a.m. to 4:00 p.m.");
});

test("cutToShown keeps what is drawn and pulls spans in to it", () => {
  const all = [0, 60, 120, 180, 240, 300];
  const shown = [120, 180, 240];
  assert.equal(snapForward(shown, 0), 120);
  assert.equal(snapBack(shown, 300), 240);
  const out = cutToShown({
    lines: [all.map((time) => ({ time, value: time }))],
    bubbles: [{ time: 60 }, { time: 180 }],
    profiles: [{ from: 0, to: 300, bins: [] }, { from: 0, to: 60, bins: [] }, { from: null, bins: [] }],
    naked: [{ from: 60, price: 1 }, { from: 300, price: 2 }],
    sessions: [{ days: [0, 300], blocks: [{ from: 0, to: 180 }, { from: 250, to: 300 }] }],
    channels: [{ from: 1, to: 5, start: 10, slope: 1 }]
  }, shown, all);
  assert.deepEqual(out.lines[0].map((p) => p.time), shown);
  // The line's values are the ones worked out on every candle, unchanged.
  assert.deepEqual(out.lines[0].map((p) => p.value), shown);
  assert.deepEqual(out.bubbles, [{ time: 180 }]);
  assert.deepEqual(out.profiles.map((p) => [p.from, p.to]), [[120, 240], [null, undefined]]);
  assert.deepEqual(out.naked, [{ from: 120, price: 1 }]);
  assert.deepEqual(out.sessions[0].days, [120]);
  assert.deepEqual(out.sessions[0].blocks.map((b) => [b.from, b.to]), [[120, 180]]);
  // Candles 1..5 (60..300) are drawn as 0..3: the same rise across fewer places.
  assert.deepEqual(out.channels.map((c) => [c.from, c.to, c.slope]), [[0, 3, 4 / 3]]);
});

test("a step goes from the window's close to its next open", async () => {
  const { nextDrawn, prevDrawn } = await import("./replayHours.js");
  // A contract's minutes, all day, three days (Dec: New York is UTC-5).
  const minutes = [];
  for (let t = at("2026-12-07T00:00:00Z"); t < at("2026-12-10T00:00:00Z"); t += 60) minutes.push({ time: t, open: 1, high: 1, low: 1, close: 1, volume: 1 });
  const d = { minutes, days: [] };
  const opts = { crypto: "cme", regular: false };
  const w = cleanHours({ kind: "custom", tz: "America/New_York", from: 0, to: 6 * 60 }); // midnight to 6 a.m.
  // At 5:59 a.m. the next minute ends at 6:00, still drawn.
  assert.equal(nextDrawn(d, "1Min", at("2026-12-08T10:59:00Z"), opts, w), at("2026-12-08T11:00:00Z"));
  // At 6:00 a.m. the next drawn minute is tomorrow's midnight.
  assert.equal(nextDrawn(d, "1Min", at("2026-12-08T11:00:00Z"), opts, w), at("2026-12-09T05:01:00Z"));
  // Five-minute candles too.
  assert.equal(nextDrawn(d, "5Min", at("2026-12-08T11:00:00Z"), opts, w), at("2026-12-09T05:05:00Z"));
  // No window: the very next minute.
  assert.equal(nextDrawn(d, "1Min", at("2026-12-08T11:00:00Z"), opts, null), at("2026-12-08T11:01:00Z"));
  // Back from tomorrow's first minute: today's 5:59 a.m. minute is the last drawn.
  assert.equal(prevDrawn(d, "1Min", at("2026-12-09T05:01:00Z"), opts, w), at("2026-12-08T11:00:00Z"));
  // Inside the window, one minute back as ever.
  assert.equal(prevDrawn(d, "1Min", at("2026-12-09T05:30:00Z"), opts, w), at("2026-12-09T05:29:00Z"));
});
