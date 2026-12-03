import test from "node:test";
import assert from "node:assert/strict";
import { localParts, sessionBlocks, tradingDayStarts, sessionTimes, untilText, SESSION_LIST } from "./sessions.js";

const at = (iso) => Date.parse(iso) / 1000;
// Five-minute candles through a winter day, from 17:00 New York the evening before.
const bars = [];
for (let t = at("2026-12-01T22:00:00Z"); t < at("2026-12-02T22:00:00Z"); t += 300) bars.push({ time: t, high: 100 + (t % 7), low: 90 - (t % 5) });

test("a moment's minute and date in each city, summer time included", () => {
  assert.deepEqual(localParts(at("2026-12-02T14:30:00Z"), "America/New_York"), { min: 9 * 60 + 30, day: "2026-12-02" });
  assert.deepEqual(localParts(at("2026-07-02T13:30:00Z"), "America/New_York"), { min: 9 * 60 + 30, day: "2026-07-02" });
  assert.equal(localParts(at("2026-07-02T07:05:00Z"), "Europe/London").min, 8 * 60 + 5);
  assert.equal(localParts(at("2026-12-02T00:00:00Z"), "Asia/Tokyo").min, 9 * 60);
});

test("each session's candles, in its own hours, with its high and low", () => {
  const blocks = sessionBlocks(bars, SESSION_LIST, 300);
  const by = Object.fromEntries(blocks.map((b) => [b.key, b]));
  assert.equal(blocks.length, 3);
  // Tokyo 9:00–15:00 is 00:00–06:00 UTC; London 8:00–16:30 is 08:00–16:30 UTC in winter; New York 9:30–16:00 is 14:30–21:00 UTC.
  assert.equal(by.tokyo.from, at("2026-12-02T00:00:00Z"));
  assert.equal(by.tokyo.to, at("2026-12-02T05:55:00Z"));
  assert.equal(by.london.from, at("2026-12-02T08:00:00Z"));
  assert.equal(by.london.to, at("2026-12-02T16:25:00Z"));
  assert.equal(by.ny.from, at("2026-12-02T14:30:00Z"));
  assert.equal(by.ny.to, at("2026-12-02T20:55:00Z"));
  const inNy = bars.filter((b) => b.time >= by.ny.from && b.time <= by.ny.to);
  assert.equal(by.ny.high, Math.max(...inNy.map((b) => b.high)));
  assert.equal(by.ny.low, Math.min(...inNy.map((b) => b.low)));
});

test("an hourly candle the session opens inside belongs to it; a session across midnight is one stretch", () => {
  const hourly = bars.filter((b) => b.time % 3600 === 0);
  const ny = sessionBlocks(hourly, SESSION_LIST.filter((s) => s.key === "ny"), 3600)[0];
  assert.equal(ny.from, at("2026-12-02T14:00:00Z"));
  const night = sessionBlocks(bars, [{ key: "asia", label: "Asia", zone: "America/New_York", start: "18:00", end: "03:00", color: "#000000" }], 300);
  assert.equal(night.length, 1);
  assert.equal(night[0].from, at("2026-12-01T23:00:00Z"));
  assert.equal(night[0].to, at("2026-12-02T07:55:00Z"));
});

test("a futures trading day begins at 18:00 New York", () => {
  assert.deepEqual(tradingDayStarts(bars), [at("2026-12-01T23:00:00Z")]);
});

test("what is open now and what opens next, from the clock, weekends skipped", () => {
  // Tuesday 2 Dec 2026, 10:00 New York (15:00 UTC): London and New York open; Tokyo next, at 19:00 New York.
  const { now, next } = sessionTimes(SESSION_LIST, at("2026-12-02T15:00:00Z"));
  assert.deepEqual(now.map((x) => [x.key, x.to]), [["london", at("2026-12-02T16:30:00Z")], ["ny", at("2026-12-02T21:00:00Z")]]);
  assert.deepEqual(next.map((x) => [x.key, x.from]), [["tokyo", at("2026-12-03T00:00:00Z")], ["london", at("2026-12-03T08:00:00Z")], ["ny", at("2026-12-03T14:30:00Z")]]);
  assert.equal(next[0].to, at("2026-12-03T06:00:00Z"));
  // Friday evening: the next openings are Monday's.
  const fri = sessionTimes(SESSION_LIST, at("2026-12-04T22:00:00Z")).next;
  assert.deepEqual(fri.map((x) => [x.key, x.from]), [["tokyo", at("2026-12-07T00:00:00Z")], ["london", at("2026-12-07T08:00:00Z")], ["ny", at("2026-12-07T14:30:00Z")]]);
  assert.equal(untilText(2 * 3600 + 5 * 60 + 30), "2h 05m");
  assert.equal(untilText(45 * 60), "45m");
  assert.equal(untilText(20), "under a minute");
});
