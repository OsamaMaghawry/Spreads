import test from "node:test";
import assert from "node:assert/strict";
import { flowCards, marketReader, phase, priorLevels, sessionBars } from "./marketState.js";

// 18 Nov 2026 09:30 New York (EST) = 14:30 UTC.
const OPEN = Date.UTC(2026, 10, 18, 14, 30) / 1000;
const ny = (h, m) => Date.UTC(2026, 10, 18, h + 5, m) / 1000;

// A session of n minutes from `from`, each built by f(i) -> { c, b, s, v }.
function session(from, n, f) {
  const out = [];
  let prev = 100;
  for (let i = 0; i < n; i++) {
    const x = f(i);
    const t = from + i * 60;
    const o = prev;
    out.push({ t, o, h: Math.max(o, x.c) + 0.5, l: Math.min(o, x.c) - 0.5, c: x.c, v: x.v ?? 100, b: x.b ?? 50, s: x.s ?? 50, m: Math.round(((t - Date.UTC(2026, 10, 18, 5) / 1000) / 60) % 1440) });
    prev = x.c;
  }
  return out;
}

test("sessionBars: the cursor's CME session and the one before, joined with flow, whole minutes only", () => {
  const minutes = [];
  // 17 Nov 17:00 to 18 Nov 10:00 New York, by the minute, with the 17:00-18:00 break.
  for (let t = ny(-7, 0) - 3600; t < ny(10, 0); t += 60) {
    const h = new Date((t - 5 * 3600) * 1000).getUTCHours();
    if (h === 17) continue;
    minutes.push({ time: t, open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 });
  }
  const flow = [{ time: OPEN, buy: 7, sell: 3 }];
  const cursor = OPEN + 90; // mid 9:31
  const { bars, prior } = sessionBars(minutes, flow, cursor);
  assert.equal(bars[0].t, ny(-6, 0)); // 18:00 on 17 Nov
  assert.equal(bars.at(-1).t, OPEN); // 9:31 is not over
  assert.equal(bars.at(-1).b, 7);
  assert.equal(bars.at(-1).m, 570);
  assert.equal(bars[0].b, 0);
  assert.ok(prior.length > 0 && prior.at(-1).t < ny(-7, 0));
});

test("priorLevels: high, low, and the value area around the busiest close", () => {
  const prior = [
    { h: 101, l: 99, c: 100, v: 10 }, { h: 103, l: 100, c: 102, v: 50 }, { h: 104, l: 101, c: 102, v: 50 },
    { h: 103, l: 101, c: 101, v: 20 }, { h: 105, l: 102, c: 104, v: 5 }
  ];
  const L = priorLevels(prior);
  assert.equal(L.pdh, 105);
  assert.equal(L.pdl, 99);
  assert.equal(L.poc, 102);
  // 100 of 135 at 102 already holds 70%.
  assert.equal(L.val, 102);
  assert.equal(L.vah, 102);
  const wide = priorLevels([...prior, { h: 101, l: 100, c: 101, v: 80 }]);
  assert.equal(wide.val, 101);
  assert.equal(wide.vah, 102);
  assert.equal(priorLevels([]), null);
});

test("a steady climb on buying reads as buyers in control", () => {
  const B = session(OPEN, 40, (i) => ({ c: 100 + i * 2, b: 80, s: 20 }));
  const s = marketReader(B, null).at();
  assert.equal(s.label, "Buyers in control");
  assert.equal(s.c15.kind, "buy");
  assert.ok(s.bulls >= 4);
});

test("heavy buying that goes nowhere reads as absorption", () => {
  const B = session(OPEN, 40, (i) => ({ c: 100 + (i % 2 ? 0.25 : 0), b: i >= 20 ? 90 : 50, s: i >= 20 ? 10 : 50 }));
  const s = marketReader(B, null).at();
  assert.equal(s.c15.absorbed, true);
  assert.equal(s.label, "Buyers pushing, sellers absorbing");
});

test("shift odds are a probability for the side in control; none when balanced", () => {
  const up = marketReader(session(OPEN, 40, (i) => ({ c: 100 + i * 2, b: 80, s: 20 })), null).at();
  assert.equal(up.shift.side, "Buyers");
  assert.ok(up.shift.prob > 0 && up.shift.prob < 1);
  const flat = marketReader(session(OPEN, 40, () => ({ c: 100 })), null).at();
  assert.equal(flat.shift, null);
});

test("without saved flow there are no odds and no control from effort", () => {
  const s = marketReader(session(OPEN, 40, (i) => ({ c: 100 + i, b: 0, s: 0 })), null).at();
  assert.equal(s.flowSeen, false);
  assert.equal(s.shift, null);
  assert.ok(s.watch.every((w) => w.prob === null));
});

test("a reading never uses minutes after it", () => {
  const f = (i) => ({ c: 100 + Math.sin(i / 5) * 20, b: 40 + (i % 7) * 5, s: 50 });
  const short = marketReader(session(OPEN, 60, f), { pdh: 125, pdl: 80, poc: 100, vah: 110, val: 90 }).at(59);
  const long = marketReader(session(OPEN, 120, f), { pdh: 125, pdl: 80, poc: 100, vah: 110, val: 90 }).at(59);
  assert.deepEqual(JSON.parse(JSON.stringify(short)), JSON.parse(JSON.stringify(long)));
});

test("levels near price get hold odds, and the watch list is the nearest four", () => {
  const L = { pdh: 140, pdl: 60, poc: 100, vah: 112, val: 95 };
  const s = marketReader(session(OPEN, 40, (i) => ({ c: 120 - i * 0.5, b: 45, s: 55 })), L).at();
  assert.equal(s.watch.length, 4);
  assert.ok(s.watch.every((w) => w.prob > 0 && w.prob < 1));
  const d = s.watch.map((w) => Math.abs(w.dist));
  assert.deepEqual(d, [...d].sort((a, b) => a - b));
});

test("phase names the New York hours", () => {
  assert.equal(phase(575)[0], "New York open");
  assert.equal(phase(60)[0], "Asia session");
  assert.equal(phase(780)[0], "Lunch");
});

test("one note a minute at most, so two notes never disagree", () => {
  const f = (i) => ({ c: 100 + Math.sin(i / 4) * 30 + i * 0.3, b: 40 + (i % 9) * 6, s: 50, v: 100 + (i % 13) * 40 });
  const r = marketReader(session(OPEN, 200, f), { pdh: 140, pdl: 60, poc: 100, vah: 112, val: 95 });
  const s = r.at(199);
  const times = s.feed.map((n) => n.t);
  assert.equal(new Set(times).size, times.length);
});

test("a one-minute dip does not hand control over", () => {
  // Buyers climb, one flat minute, then they climb again.
  const B = session(OPEN, 40, (i) => ({ c: 100 + (i < 25 ? i * 2 : i === 25 ? 48 : 48 + (i - 25) * 2), b: i === 25 ? 50 : 80, s: i === 25 ? 50 : 20 }));
  const r = marketReader(B, null);
  for (let k = 20; k < 40; k++) assert.equal(r.at(k).c15.kind, "buy", `minute ${k}`);
});

test("a quiet stretch still gets a note: no change", () => {
  const B = session(OPEN, 60, (i) => ({ c: 100 + i * 2, b: 80, s: 20 }));
  const feed = marketReader(B, null).at(59).feed.map((n) => n.text);
  assert.ok(feed.some((t) => /No change: buyers in control/.test(t)), feed.join(" | "));
});

test("a small counter move is called too weak to take control", () => {
  // A steady climb, then a 3-minute dip that gives back a little.
  const B = session(OPEN, 45, (i) => ({ c: i < 40 ? 100 + i * 3 : 217 - (i - 40) * 1.5, b: 80, s: 20 }));
  const feed = marketReader(B, null).at(44).feed.map((n) => n.text);
  assert.ok(feed.some((t) => /Pullback .*weak/.test(t)), feed.join(" | "));
});

test("delta dots: the delta of each higher timeframe's forming candle", () => {
  // 70 minutes from 9:30; the 5-minute candle forming at 10:39 began at 10:35.
  const B = session(OPEN, 70, (i) => ({ c: 100, b: i >= 65 ? 90 : 40, s: 50 }));
  const d = marketReader(B, null).at(69).dots;
  assert.deepEqual(d.map((x) => x.name), ["5m", "10m", "15m", "30m", "1h"]);
  assert.equal(d[0].delta, 5 * 40); // 10:35-10:39, all buying
  assert.equal(d[0].side, "buy");
  assert.equal(d[1].delta, 5 * 40 - 5 * 10); // 10:30-10:39
  assert.equal(d[4].side, "sell"); // the hour from 10:00
});

test("delta dots indicator: each row the delta of its timeframe's candle so far", async () => {
  const { deltaDots } = await import("./indicators.js");
  // Ten one-minute candles from 10:00: buying in the first five, heavier selling after.
  const t0 = ny(10, 0);
  const bars = Array.from({ length: 10 }, (_, i) => ({ time: t0 + i * 60, open: 1, high: 1, low: 1, close: 1, volume: 1 }));
  const flow = { bars: bars.map((b, i) => ({ time: b.time, delta: i < 5 ? 10 : -20 })) };
  const rows = deltaDots({ t1: 5, t2: 10, t3: 15, t4: 30, t5: 60, cup: "g", cdown: "r" }, bars, { flow, step: 60 });
  assert.deepEqual(rows.map((r) => r.key), ["5m", "10m", "15m", "30m", "1h"]);
  assert.deepEqual(rows[0].data.map((d) => d.color).join(""), "gggggrrrrr"); // 10:05 starts a new 5-minute candle
  assert.deepEqual(rows[1].data.map((d) => d.color).join(""), "gggggggrrr"); // +50 then -20 each: below zero from 10:07
  assert.equal(rows[0].data[0].value, 5);
  assert.equal(rows[4].data[0].value, 1);
  // A 5-minute chart leaves the shorter rows empty.
  assert.equal(deltaDots({ t1: 1, t2: 10, t3: 15, t4: 30, t5: 60 }, bars, { flow, step: 300 })[0].data.length, 0);
});

test("next-hour lean: heavy one-sided delta and a stretched run lean the other way", () => {
  // An hour of steady climbing on heavy buying: both reasons lean down.
  const B = session(OPEN, 90, (i) => ({ c: 100 + i * 4, b: 80, s: 20, v: 100 }));
  const s = marketReader(B, null).at(89);
  assert.equal(s.lean.side, "sell");
  assert.equal(s.lean.items.length, 2);
  // Even flow, a flat hour: no lean.
  const flat = marketReader(session(OPEN, 90, (i) => ({ c: 100 + (i % 2), b: 50, s: 50 })), null).at(89);
  assert.equal(flat.lean.side, null);
});

test("condition: stretched, trending, range", () => {
  const up = marketReader(session(OPEN, 90, (i) => ({ c: 100 + i * 4, b: 80, s: 20, v: 100 })), null).at(89);
  assert.equal(up.condition.name, "Stretched up");
  const trend = marketReader(session(OPEN, 40, (i) => ({ c: 100 + i * 2, b: 80, s: 20 })), null).at(39);
  assert.equal(trend.condition.name, "Trending up");
  const range = marketReader(session(OPEN, 40, (i) => ({ c: 100 + (i % 2), b: 50, s: 50 })), null).at(39);
  assert.equal(range.condition.name, "Range");
});

test("dots at a moment: each timeframe's candle so far, up to that moment", async () => {
  const { dotsAt } = await import("./indicators.js");
  // 10-second flow from 10:05:00: selling until 10:09:50, then buying from 10:10:00.
  const t0 = ny(10, 5);
  const flow = Array.from({ length: 33 }, (_, i) => ({ time: t0 + i * 10, delta: t0 + i * 10 < ny(10, 10) ? -5 : 4 }));
  const at = ny(10, 10) + 20; // 10:10:20, three buying bars into the new 5- and 10-minute candles
  const d = dotsAt(flow, at, [5, 10, 15, 30, 60]);
  assert.deepEqual(d.map((x) => x.name), ["5m", "10m", "15m", "30m", "1h"]);
  assert.equal(d[0].delta, 12);
  assert.equal(d[0].side, "buy");
  assert.equal(d[1].side, "buy");
  assert.equal(d[2].delta, 30 * -5 + 12); // the 15-minute candle from 10:00
  assert.equal(d[2].side, "sell");
});

test("a chart keeps more than 12 indicators: the 13th is not dropped", async () => {
  const { cleanIndicators, MAX_INDICATORS } = await import("./indicators.js");
  const list = Array.from({ length: 13 }, (_, i) => ({ id: `i${i}`, type: i === 12 ? "ddots" : "ema", params: {} }));
  const out = cleanIndicators(list);
  assert.equal(out.length, 13);
  assert.equal(out[12].type, "ddots");
  assert.ok(MAX_INDICATORS >= 30);
});

test("delta dots timeframes: 4 hours from the session open, daily and weekly by the trading session", async () => {
  const { dotBucket, dotName, cleanIndicators } = await import("./indicators.js");
  // 18 Nov 2026 (EST, UTC-5). The futures day starts at 18:00 New York the evening before.
  const at = (d, h, m = 0) => Date.UTC(2026, 10, d, h + 5, m) / 1000;
  assert.equal(dotBucket(at(17, 18), "D"), dotBucket(at(18, 15), "D")); // 17 Nov 6 pm and 18 Nov 3 pm: the same trading day
  assert.notEqual(dotBucket(at(17, 17, 59), "D"), dotBucket(at(17, 18), "D")); // 5:59 pm and 6 pm: a new day
  assert.equal(dotBucket(at(18, 9, 30), "D", false), dotBucket(at(18, 23), "D", false)); // shares: the calendar day
  // 4 hours from 6 pm: 18-22, 22-02, 02-06, 06-10, 10-14, 14-18.
  assert.equal(dotBucket(at(18, 10), "240"), dotBucket(at(18, 13, 59), "240"));
  assert.notEqual(dotBucket(at(18, 9, 59), "240"), dotBucket(at(18, 10), "240"));
  // The week: Sunday 15 Nov 6 pm to Friday 20 Nov; Sunday 22 Nov 6 pm starts the next.
  assert.equal(dotBucket(at(15, 18), "W"), dotBucket(at(20, 16), "W"));
  assert.notEqual(dotBucket(at(20, 16), "W"), dotBucket(at(22, 18), "W"));
  assert.notEqual(dotBucket(at(15, 17), "W"), dotBucket(at(15, 18), "W"));
  assert.deepEqual(["5", "60", "240", "D", "W", "off"].map(dotName), ["5m", "1h", "4h", "D", "W", ""]);
  // Older settings kept as numbers come back as the same choice; unknown ones take the default.
  const [x] = cleanIndicators([{ id: "a", type: "ddots", params: { t1: 60, t2: "240", t3: "W", t4: 7, t5: "off" } }]);
  assert.deepEqual([x.params.t1, x.params.t2, x.params.t3, x.params.t4, x.params.t5], ["60", "240", "W", "240", "off"]);
});

test("a weekly dots row on a seconds chart counts the week's earlier days", async () => {
  const { deltaDots } = await import("./indicators.js");
  const at = (d, h, m = 0, s = 0) => Date.UTC(2026, 10, d, h + 5, m, s) / 1000;
  // Monday and Tuesday: heavy selling, a minute at a time. Wednesday 10:00: six 10-second candles of light buying.
  const minutes = [];
  for (const d of [16, 17]) for (let m = 0; m < 60; m++) minutes.push({ time: at(d, 10, m), delta: -50 });
  const secs = Array.from({ length: 6 }, (_, i) => ({ time: at(18, 10, 0, i * 10), delta: 5 }));
  const bars = secs.map((x) => ({ time: x.time, open: 1, high: 1, low: 1, close: 1, volume: 1 }));
  const [, , , d, w] = deltaDots({ t1: "5", t2: "15", t3: "60", t4: "D", t5: "W", cup: "g", cdown: "r" }, bars, { flowRaw: [...minutes, ...secs], step: 10, futures: true });
  assert.equal(d.data.map((x) => x.color).join(""), "gggggg"); // today: only the buying
  assert.equal(w.data.map((x) => x.color).join(""), "rrrrrr"); // the week: Monday's and Tuesday's selling too
});

test("Hurst exponent and autocorrelation read the regime of known series", async () => {
  const { hurst, autocorr } = await import("./indicators.js");
  // A seeded random walk, one that keeps its direction, and one that keeps turning back.
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const walk = [100], trend = [100], revert = [100];
  let mom = 0, dev = 0;
  for (let i = 1; i < 3000; i++) {
    const e = rnd();
    walk.push(walk[i - 1] * Math.exp(e * 0.002));
    mom = 0.6 * mom + e; // returns that carry on
    trend.push(trend[i - 1] * Math.exp(mom * 0.002));
    dev = -0.6 * dev + e; // returns that flip
    revert.push(revert[i - 1] * Math.exp(dev * 0.002));
  }
  const avg = (xs) => { const v = xs.filter((x) => x !== null); return v.reduce((a, x) => a + x, 0) / v.length; };
  const hw = avg(hurst(walk, 200, 20)), ht = avg(hurst(trend, 200, 20)), hr = avg(hurst(revert, 200, 20));
  assert.ok(Math.abs(hw - 0.5) < 0.06, `random walk ${hw}`);
  assert.ok(ht > 0.58, `trending ${ht}`);
  assert.ok(hr < 0.42, `mean-reverting ${hr}`);
  const aw = avg(autocorr(walk, 1, 100)), at = avg(autocorr(trend, 1, 100)), ar = avg(autocorr(revert, 1, 100));
  assert.ok(Math.abs(aw) < 0.05, `random walk ${aw}`);
  assert.ok(at > 0.45, `trending ${at}`);
  assert.ok(ar < -0.45, `mean-reverting ${ar}`);
  // Nothing before a full window.
  assert.equal(hurst(walk, 200, 20)[198], null);
  assert.equal(autocorr(walk, 1, 100)[100], null);
});

// W51-F1 (trading audit 2026-W51): flow saved for one UTC day of the session
// but not the next was joined as zero buying and zero selling, so the panel
// read a balanced tape and gave a direction and a "don't fight it" flag.
test("flow missing for one UTC day of the session is not read as balanced flow", () => {
  const minutes = [];
  // Tue 17 Nov 18:00 to Wed 18 Nov 11:00 New York: crosses 00:00 UTC (19:00 New York).
  for (let t = ny(-6, 0), i = 0; t < ny(11, 0); t += 60, i++) minutes.push({ time: t, open: 100 + i * 0.1, high: 100.5 + i * 0.1, low: 99.5 + i * 0.1, close: 100 + i * 0.1, volume: 100 });
  const firstUtcDay = Date.UTC(2026, 10, 18) / 1000;
  // Flow saved only for 17 Nov UTC (18:00 to 19:00 New York).
  const flow = minutes.filter((m) => m.time < firstUtcDay).map((m) => ({ time: m.time, buy: 50, sell: 50 }));
  const { bars } = sessionBars(minutes, flow, ny(11, 0));
  const s = marketReader(bars, null).at();
  assert.equal(s.flowSeen, false);
  assert.equal(s.flag, null);
  assert.equal(s.shift, null);
  assert.notEqual(s.lean.note, "Nothing unusual in the last hour.");
  // The same session with every day's flow is read.
  const all = minutes.map((m) => ({ time: m.time, buy: 50, sell: 50 }));
  assert.equal(marketReader(sessionBars(minutes, all, ny(11, 0)).bars, null).at().flowSeen, true);
});

// W51-F2: with no flow the control chips were price-only verdicts, coloured,
// under a card that says control needs one-sided volume.
test("without flow every control timeframe is not known", () => {
  const s = marketReader(session(OPEN, 40, (i) => ({ c: 100 + i * 2, b: 0, s: 0 })), null).at();
  assert.equal(s.flowSeen, false);
  assert.ok(s.tf.every((c) => c.kind === null && c.label === "Not known"));
});

// W51-F3: no volume in the prior session drew POC, VAH and VAL at the lowest close.
test("priorLevels: no volume gives no value area", () => {
  const L = priorLevels([{ h: 101, l: 99, c: 100, v: 0 }, { h: 121, l: 119, c: 120, v: 0 }, { h: 111, l: 109, c: 110, v: 0 }]);
  assert.equal(L.pdh, 121);
  assert.equal(L.pdl, 99);
  assert.equal(L.poc, null);
  assert.equal(L.vah, null);
  assert.equal(L.val, null);
  // The reader then gives no value verdict and no level line from it.
  const r = marketReader(session(OPEN, 40, (i) => ({ c: 100 + i })), L);
  assert.equal(r.at().value, null);
  assert.ok(r.levels().every(([, p]) => Number.isFinite(p)));
  assert.ok([r.at().above, r.at().below].every((x) => !x || Number.isFinite(x[1])));
});

// W51 F2 sibling: with no flow, the Pressure card said "both sides hitting
// about equally, 0% net" and the Absorption card "None right now / Effort and
// result agree" — flow verdicts read from zeros, not from a balanced tape.
test("without flow the pressure and absorption cards say flow was not read", () => {
  const s = marketReader(session(OPEN, 40, (i) => ({ c: 100 + i * 2, b: 0, s: 0 })), null).at();
  assert.equal(s.flowSeen, false);
  const r = flowCards(s);
  assert.match(r.pressure, /^No order flow: who is hitting harder is not read; price \+/);
  assert.equal(r.absorption.title, "Not read");
  assert.equal(r.absorption.text, "No order flow: absorption and exhaustion are not read");
  assert.equal(r.absorption.warn, false);
});

test("with flow the pressure and absorption cards keep their readings", () => {
  const s = marketReader(session(OPEN, 40, () => ({ c: 100, b: 50, s: 50 })), null).at();
  assert.equal(s.flowSeen, true);
  const r = flowCards(s);
  assert.match(r.pressure, /^Last 5 min: both sides hitting about equally, 0% net; price /);
  assert.equal(r.absorption.title, "None right now");
  assert.equal(r.absorption.text, "Effort and result agree");
});

// Queue 2026-12-17 (F2 sibling, third card): with no flow, "Trapped traders"
// said "None in the last hour", a flow verdict read from zeros.
test("without flow the trapped-traders card says flow was not read", () => {
  const s = marketReader(session(OPEN, 40, (i) => ({ c: 100 + i * 2, b: 0, s: 0 })), null).at();
  assert.equal(s.flowSeen, false);
  const r = flowCards(s);
  assert.equal(r.trap.title, "Not read");
  assert.equal(r.trap.text, "No order flow: trapped traders are not read");
  assert.equal(r.trap.warn, false);
});

test("with flow and no trap the trapped-traders card keeps its reading", () => {
  const s = marketReader(session(OPEN, 40, () => ({ c: 100, b: 50, s: 50 })), null).at();
  assert.equal(s.flowSeen, true);
  assert.equal(s.trap, null);
  const r = flowCards(s);
  assert.equal(r.trap.title, "None in the last hour");
  assert.equal(r.trap.text, "Heavy one-sided minutes that failed show here");
});
