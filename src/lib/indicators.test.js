import test from "node:test";
import assert from "node:assert/strict";
import { sma, ema, bollinger, rsi, macd, stochastic, atr, vwap, cleanIndicators, indicatorSeries, indicatorLabel, regressionChannel, sourceValue, volumeProfile, anchoredVwap, relativeVolume, INDICATORS, bubblesFor, cleanParam, paramRange, developingValueArea } from "./indicators.js";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("SMA and EMA: nulls while warming up; EMA seeded with the simple average", () => {
  assert.deepEqual(sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
  assert.deepEqual(ema([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
  // Nulls in (a MACD line warming up) are skipped, not counted.
  assert.deepEqual(ema([null, null, 1, 2, 3, 4], 3), [null, null, null, null, 2, 3]);
});

test("Bollinger: the textbook set, mean 5 and population sd 2", () => {
  const b = bollinger([2, 4, 4, 4, 5, 5, 7, 9], 8, 2);
  assert.equal(b.mid[7], 5);
  assert.equal(b.upper[7], 9);
  assert.equal(b.lower[7], 1);
  assert.equal(b.upper[6], null);
});

test("RSI: Wilder smoothing, 100 with no losses", () => {
  const r = rsi([1, 2, 1, 2], 2);
  assert.deepEqual([r[0], r[1]], [null, null]);
  close(r[2], 50);
  close(r[3], 75);
  assert.equal(rsi([1, 2, 3, 4, 5], 2)[4], 100);
});

test("MACD: line is fast EMA minus slow; histogram is line minus signal", () => {
  const v = [10, 11, 12, 11, 13, 14, 13, 15, 16, 15];
  const m = macd(v, 2, 3, 2);
  assert.equal(m.macd[1], null);
  assert.notEqual(m.macd[2], null);
  assert.equal(m.signal[2], null);
  for (let i = 3; i < v.length; i++) close(m.hist[i], m.macd[i] - m.signal[i]);
});

test("Stochastic and ATR", () => {
  const bars = Array.from({ length: 10 }, (_, i) => ({ time: i, open: i, high: i + 1, low: i - 1, close: i + 1, volume: 1 }));
  // Closing at the high of the window every bar: %K 100.
  assert.equal(stochastic(bars, 3, 1, 1).k[9], 100);
  // Range 2 each bar and gaps of 1 inside it: true range 2.
  close(atr(bars, 3)[9], 2);
});

test("VWAP: volume-weighted typical price, restarting each session", () => {
  const bars = [
    { time: 1, high: 11, low: 9, close: 10, volume: 100 },
    { time: 2, high: 21, low: 19, close: 20, volume: 300 },
    { time: 3, high: 31, low: 29, close: 30, volume: 50 }
  ];
  const out = vwap(bars, (t) => (t < 3 ? "day1" : "day2"));
  assert.equal(out[0], 10);
  assert.equal(out[1], (10 * 100 + 20 * 300) / 400);
  assert.equal(out[2], 30);
});

test("the indicator list: unknown types dropped, periods kept sensible; series leave out warm-up", () => {
  const list = cleanIndicators([{ id: "a", type: "ema", params: { period: "9" } }, { id: "b", type: "laser" }, { id: "c", type: "rsi", params: { period: -4 } }]);
  // Out of range goes to the nearest end (RSI's lowest is 2), not the default.
  assert.deepEqual(list.map((x) => [x.type, x.params.period]), [["ema", 9], ["rsi", 2]]);
  assert.equal(indicatorLabel(list[0]), "EMA 9");
  const bars = Array.from({ length: 30 }, (_, i) => ({ time: 1000 + i * 60, open: i, high: i + 1, low: i - 1, close: i, volume: 10 }));
  const s = indicatorSeries(list[0], bars, () => 1);
  assert.equal(s.lines[0].data.length, 30 - 8);
  assert.equal(s.lines[0].data[0].time, 1000 + 8 * 60);
  assert.deepEqual(indicatorSeries(list[1], bars, () => 1).levels, [70, 30]);
});

test("a hidden indicator keeps its settings and stays hidden; a shown one carries no flag", () => {
  const [shown, hidden] = cleanIndicators([{ id: "a", type: "ema", params: { period: 9 } }, { id: "b", type: "sma", params: { period: 20 }, hidden: true }]);
  assert.equal(shown.hidden, undefined);
  assert.deepEqual([hidden.hidden, hidden.params.period], [true, 20]);
  assert.equal(cleanIndicators([{ id: "c", type: "vwap", hidden: "yes" }])[0].hidden, undefined);
});

// ---------- standard deviation channel (18 Nov, the owner's TradingView "Std Dev Chn") ----------

test("a straight run of closes is its own line: no spread, R of 1", () => {
  const c = regressionChannel([10, 12, 14, 16], 4);
  close(c.slope, 2);
  close(c.start, 10);
  close(c.sd, 0);
  close(c.r, 1);
  assert.deepEqual([c.from, c.to, c.length], [0, 3, 4]);
});

test("the fit, the spread over n - 1, and Pearson's R, worked by hand", () => {
  // x 0..3, y 1 3 2 4: slope 0.8, the line 1.3 2.1 2.9 3.7, misses -0.3 0.9 -0.9 0.3.
  const c = regressionChannel([1, 3, 2, 4], 4);
  close(c.slope, 0.8);
  close(c.start, 1.3);
  close(c.sd, Math.sqrt(1.8 / 3));
  close(c.r, 0.8);
});

test("only the last `length` values are fitted; all of them when there are fewer", () => {
  const c = regressionChannel([50, 1, 3, 2, 4], 4);
  assert.equal(c.from, 1);
  close(c.slope, 0.8);
  assert.equal(regressionChannel([1, 2, 3], 500).length, 3);
  assert.equal(regressionChannel([7], 500), null);
});

test("a channel's source", () => {
  const bar = { open: 10, high: 14, low: 8, close: 12 };
  assert.deepEqual(["close", "open", "high", "low", "hl2", "hlc3", "ohlc4"].map((s) => sourceValue(bar, s)), [12, 10, 14, 8, 11, 34 / 3, 11]);
});

test("the channel's bands and fills, as the owner set them: +1 and +2 above, 3 and 4 below", () => {
  const bars = [1, 3, 2, 4].map((c, i) => ({ time: 1000 + i * 60, open: c, high: c, low: c, close: c }));
  const x = { id: "s1", type: "sdc", params: { length: 500, src: "close", up1: 1, up2: 2, dn1: 3, dn2: 4, extend: "right" } };
  const out = indicatorSeries(x, bars, () => 0);
  assert.equal(out.lines.length, 0);
  assert.deepEqual(out.channel.bands.map((b) => b.k), [0, 1, 2, -3, -4]);
  assert.deepEqual(out.channel.fills.map((f) => [f.from, f.to]), [[0, 1], [0, -3]]);
  assert.equal(out.channel.extend, "right");
  assert.equal(out.channel.wanted, 500);
  // The legend reads the centre line, bar by bar.
  assert.deepEqual(out.legend[0].data.map((p) => Number(p.value.toFixed(2))), [1.3, 2.1, 2.9, 3.7]);
  // A band set to 0 is off.
  const off = indicatorSeries({ ...x, params: { ...x.params, up2: 0, dn1: 0 } }, bars, () => 0);
  assert.deepEqual(off.channel.bands.map((b) => b.k), [0, 1, -4]);
  assert.deepEqual(off.channel.fills.map((f) => f.to), [1]);
  assert.equal(indicatorSeries(x, [], () => 0).channel, null);
});

test("a channel's settings kept within sense: choices from their list, bands may be 0 or a half", () => {
  const [kept] = cleanIndicators([{ id: "s1", type: "sdc", color: "#d97706", params: { length: 5000, src: "hlc3", up1: 1.5, up2: 0, dn1: 3, dn2: 4, extend: "both" } }]);
  assert.deepEqual(kept.params, { length: 5000, src: "hlc3", up1: 1.5, up2: 0, dn1: 3, dn2: 4, extend: "both" });
  const [fixed] = cleanIndicators([{ id: "s2", type: "sdc", params: { length: 9000, src: "vwap", up1: -1, extend: "up" } }]);
  assert.deepEqual(fixed.params, { length: 5000, src: "close", up1: 0, up2: 2, dn1: 1, dn2: 2, extend: "right" });
  assert.equal(indicatorLabel(kept), "Std dev 5000 hlc3");
  // The others as before.
  const [bb] = cleanIndicators([{ id: "b", type: "bb", params: { period: 20, mult: 2 } }]);
  assert.deepEqual(bb.params, { period: 20, mult: 2, color: null });
});

test("a number outside its range goes to the nearest end; text that is not a number keeps the default", () => {
  const p = INDICATORS.hurst.params.find((q) => q.key === "period");
  assert.deepEqual(paramRange(p), [16, 2000]);
  assert.equal(cleanParam(p, 10), 16);
  assert.equal(cleanParam(p, 50), 50);
  assert.equal(cleanParam(p, 9999), 2000);
  assert.equal(cleanParam(p, "abc"), 100);
  assert.equal(cleanParam(p, null), 100);
  const t = INDICATORS.hurst.params.find((q) => q.key === "trend");
  assert.equal(cleanParam(t, 0.99), 0.9);
  assert.equal(paramRange(INDICATORS.hurst.params.find((q) => q.key === "cup")), null);
});

test("volume profile: volume spread over each candle's range, the point of control and a 70% value area", () => {
  const bars = [
    { time: 1, open: 10, high: 11, low: 10, close: 11, volume: 100 },
    { time: 2, open: 11, high: 12, low: 11, close: 11.5, volume: 300 },
    { time: 3, open: 11.5, high: 12, low: 11, close: 11.2, volume: 100 }
  ];
  const p = volumeProfile(bars, 4, 70);
  assert.equal(Math.round(p.total), 500);
  assert.ok(p.poc > 11 && p.poc < 12);
  assert.ok(p.val >= 10 && p.vah <= 12 && p.val < p.poc && p.vah > p.poc);
  const inside = p.bins.filter((b) => b.inValue).reduce((a, b) => a + b.volume, 0);
  assert.ok(inside >= 0.7 * p.total);
  assert.equal(volumeProfile([], 10), null);
});

test("anchored VWAP from the highest high, and relative volume against earlier days at the same time", () => {
  const bars = [
    { time: 0, high: 10, low: 9, close: 9.5, volume: 100 },
    { time: 60, high: 12, low: 11, close: 11.5, volume: 100 },
    { time: 120, high: 11, low: 10, close: 10.5, volume: 300 }
  ];
  const a = anchoredVwap(bars, "high");
  assert.equal(a[0], null);
  assert.ok(Math.abs(a[1] - 11.5) < 1e-9);
  assert.ok(Math.abs(a[2] - (11.5 * 100 + 10.5 * 300) / 400) < 1e-9);
  const day = (t) => Math.floor(t / 86400);
  const r = relativeVolume([{ time: 3600, volume: 100 }, { time: 86400 + 3600, volume: 300 }, { time: 2 * 86400 + 3600, volume: 100 }], 10, day);
  assert.deepEqual(r, [null, 3, 0.5]);
});

test("VWAP envelopes: a fixed share above and below; an anchored VWAP still gets its lines before any candle", () => {
  const def = (t, extra) => ({ id: "x", type: t, params: { ...Object.fromEntries(INDICATORS[t].params.map((p) => [p.key, p.value])), ...extra } });
  const bars = Array.from({ length: 5 }, (_, i) => ({ time: 1000 + i * 60, open: 100, high: 101, low: 99, close: 100 + i, volume: 10 }));
  const r = indicatorSeries(def("vwap", { e1: 1 }), bars, () => 0);
  const mid = r.lines[0].data.at(-1).value;
  assert.deepEqual(r.lines.map((l) => l.key), ["vwap", "eu1", "ed1"]);
  assert.ok(Math.abs(r.lines[1].data.at(-1).value - mid * 1.01) < 1e-9);
  assert.ok(Math.abs(r.lines[2].data.at(-1).value - mid * 0.99) < 1e-9);
  assert.deepEqual(indicatorSeries(def("avwap", { e1: 0.5, b1: 1 }), [], () => 0).lines.map((l) => l.key), ["avwap", "up1", "dn1", "eu0.5", "ed0.5"]);
});

test("cumulative delta as candles, wicks from inside each candle, with its moving average", () => {
  const def = (extra) => ({ id: "x", type: "cvd", params: { ...Object.fromEntries(INDICATORS.cvd.params.map((p) => [p.key, p.value])), ...extra } });
  const bars = [0, 60, 120, 180].map((t) => ({ time: t, open: 1, high: 1, low: 1, close: 1, volume: 1 }));
  const flow = { bars: [{ time: 0, delta: 10, hi: 15, lo: -2 }, { time: 60, delta: -30, hi: 5, lo: -40 }, { time: 120, delta: 4, hi: 4, lo: 0 }, { time: 180, delta: 6, hi: 6, lo: -1 }], until: 240 };
  const r = indicatorSeries(def({ style: "candles", ma: 2, matype: "sma" }), bars, () => 0, { flow });
  assert.deepEqual(r.lines[0].data.map((d) => [d.open, d.high, d.low, d.close]), [[0, 15, -2, 10], [10, 15, -30, -20], [-20, -16, -20, -16], [-16, -10, -17, -10]]);
  assert.deepEqual(r.lines[1].data.map((d) => d.value), [-5, -18, -13]);
  assert.deepEqual(indicatorSeries(def({ style: "candles", ma: 3 }), [], () => 0).lines.map((l) => l.kind), ["candles", "line"]);
});

test("bubbles by number of trades: filtered and sized by the prints joined into each", () => {
  const def = { id: "b", type: "bubbles", params: { ...Object.fromEntries(INDICATORS.bubbles.params.map((p) => [p.key, p.value])), measure: "count", min: 3, tf: null } };
  const bars = [{ time: 0, open: 1, high: 1, low: 1, close: 1, volume: 10000 }];
  const flow = { big: [{ time: 0, at: 1, price: 1, size: 9000, side: "buy", n: 1 }, { time: 0, at: 2, price: 1, size: 800, side: "sell", n: 12 }, { time: 0, at: 3, price: 1, size: 600, side: "buy", n: 4 }], stats: {} };
  const out = indicatorSeries(def, bars, () => 0, { flow, interval: "1Min" }).bubbles;
  assert.deepEqual(out.map((t) => [t.n, t.w]), [[12, 12], [4, 4]]);
  assert.equal(out[0].style.count, true);
});

test("ATR as candles: from the ATR before to its own, the wick to the candle's true range, and its moving average", () => {
  const bars = [10, 11, 13, 12, 15].map((c, i) => ({ time: i * 60, open: c, high: c + 1 + (i === 4 ? 3 : 0), low: c - 1, close: c }));
  const x = { id: "a", type: "atr", params: { period: 2, style: "candles", ma: 2, matype: "sma" } };
  const r = indicatorSeries(x, bars, () => 0);
  assert.deepEqual(r.lines.map((l) => l.kind || "line"), ["candles", "line"]);
  const vals = atr(bars, 2);
  const c = r.lines[0].data;
  assert.equal(c[0].time, 60);
  assert.equal(c[0].open, vals[1]);
  assert.equal(c[1].open, vals[1]);
  assert.equal(c[1].close, vals[2]);
  // The last candle's range (7 against a close before of 12) is above its ATR: the wick reaches it.
  assert.equal(c.at(-1).high, 7);
  assert.equal(c.at(-1).color, c.at(-1).close >= c.at(-1).open ? "#059669" : "#e11d48");
  const ma = r.lines[1].data.filter((p) => p.value !== null);
  assert.ok(Math.abs(ma[0].value - (vals[1] + vals[2]) / 2) < 1e-9);
  // With no candles yet, the chart still learns it has candles and a line.
  assert.deepEqual(indicatorSeries(x, [], () => 0).lines.map((l) => l.kind || "line"), ["candles", "line"]);
  // Drawn as a line, as before.
  assert.equal(indicatorSeries({ ...x, params: { period: 2 } }, bars, () => 0).lines.length, 1);
});

test("cumulative delta that never restarts runs on across days; by default each day starts at 0", () => {
  const def = (extra) => ({ id: "x", type: "cvd", params: { ...Object.fromEntries(INDICATORS.cvd.params.map((p) => [p.key, p.value])), ...extra } });
  const bars = [0, 60, 120, 180].map((t) => ({ time: t, open: 1, high: 1, low: 1, close: 1, volume: 1 }));
  const flow = { bars: [{ time: 0, delta: 10 }, { time: 60, delta: 5 }, { time: 120, delta: -3 }, { time: 180, delta: 7 }], until: 240 };
  const day = (t) => (t < 120 ? "d1" : "d2");
  const values = (extra) => indicatorSeries(def(extra), bars, day, { flow }).lines[0].data.map((d) => d.value);
  assert.deepEqual(values({}), [10, 15, -3, 4]);
  assert.deepEqual(values({ reset: "never" }), [10, 15, 12, 19]);
});

test("bubbles on a futures contract: the shares default reads as 25 contracts; a size set is kept", () => {
  const big = [{ time: 60, at: 61, size: 30, side: "buy", price: 100 }, { time: 60, at: 62, size: 12, side: "sell", price: 100 }];
  const bars = [{ time: 60, volume: 1000 }];
  const base = { min: 5000, measure: "shares", auto: "off" };
  assert.equal(bubblesFor(base, bars, { flow: { big }, futures: true }).length, 1);
  assert.equal(bubblesFor(base, bars, { flow: { big } }).length, 0);
  assert.equal(bubblesFor({ ...base, min: 10 }, bars, { flow: { big }, futures: true }).length, 2);
});

// 15 Jan 2026: New York is UTC-5, so 08:00 UTC is 03:00 New York, London's open.
const LON = Date.UTC(2026, 0, 15, 8, 0) / 1000;
test("developing value area: volume spread over each candle's range, POC the busiest row, grown to 70%", () => {
  const bars = [
    { time: LON - 60, open: 99, high: 99, low: 98, close: 99, volume: 500 }, // 02:59, before London
    { time: LON, open: 100, high: 102, low: 100, close: 101, volume: 30 }, // rows 100, 101, 102: 10 each
    { time: LON + 60, open: 101, high: 101, low: 101, close: 101, volume: 40 } // row 101: +40
  ];
  const d = developingValueArea(bars, { start: "03:00", end: "09:30", va: 70, step: 1 });
  assert.deepEqual([d.val[0], d.vah[0], d.poc[0]], [null, null, null]);
  // One candle: every row level, so the lowest is the POC and the area grows up to 100-103.
  assert.deepEqual([d.val[1], d.vah[1], d.poc[1]], [100, 103, 100]);
  // Row 101 now holds 50 of 70: POC 101; 70% is 49, already there.
  assert.deepEqual([d.val[2], d.vah[2], d.poc[2]], [101, 102, 101]);
});

test("developing value area: starts again each session, nothing outside it", () => {
  const day = 86400;
  const bars = [
    { time: LON, open: 100, high: 100, low: 100, close: 100, volume: 10 },
    { time: LON + 7 * 3600, open: 200, high: 200, low: 200, close: 200, volume: 10 }, // 10:00 New York: after London
    { time: LON + day, open: 300, high: 300, low: 300, close: 300, volume: 10 } // next day's 03:00
  ];
  const d = developingValueArea(bars, { start: "03:00", end: "09:30" });
  assert.equal(d.poc[0], 100);
  assert.equal(d.poc[1], null);
  assert.equal(d.poc[2], 300);
  assert.equal(d.val[2], 300);
});

test("developing value area indicator: five lines that break between sessions; the box at the middle ± half, or the area's own edges when wider", () => {
  const bars = [
    { time: LON, open: 100, high: 110, low: 100, close: 105, volume: 110 },
    { time: LON + 7 * 3600, open: 200, high: 200, low: 200, close: 200, volume: 10 }
  ];
  const x = { id: "v", type: "dva", params: { ...Object.fromEntries(INDICATORS.dva.params.map((q) => [q.key, q.value])), half: 3 } };
  const out = indicatorSeries(x, bars, () => 0);
  assert.deepEqual(out.lines.map((l) => l.key), ["VAH", "VAL", "POC", "Box top", "Box bottom"]);
  // The second candle is after London: an empty point, not a value.
  assert.deepEqual(out.lines[0].data[1], { time: LON + 7 * 3600 });
  const [vah, val] = [out.lines[0].data[0].value, out.lines[1].data[0].value];
  // Wider than 6 points: the box is the value area itself.
  assert.equal(out.lines[3].data[0].value, vah);
  assert.equal(out.lines[4].data[0].value, val);
  const wide = indicatorSeries({ ...x, params: { ...x.params, half: 65 } }, bars, () => 0);
  assert.equal(wide.lines[3].data[0].value, (vah + val) / 2 + 65);
  assert.equal(wide.lines[4].data[0].value, (vah + val) / 2 - 65);
  assert.equal(indicatorSeries({ ...x, params: { ...x.params, half: "" } }, bars, () => 0).lines[3].data.filter((q) => "value" in q).length, 0);
});

// W51-F4a (trading audit 2026-W51): at the shortest window the slope fit gave
// values outside 0..1 (down to -2 on a random walk), tinted "Mean-reverting".
test("Hurst: no reading outside 0 to 1", async () => {
  const { hurst } = await import("./indicators.js");
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const closes = [100];
  for (let i = 1; i < 3000; i++) closes.push(closes[i - 1] * Math.exp((rnd() + rnd() + rnd() - 1.5) * 0.002));
  const h = hurst(closes, 16, 20);
  assert.ok(h.some((v) => v !== null));
  assert.ok(h.every((v) => v === null || (v >= 0 && v <= 1)));
});
