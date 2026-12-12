// The futures replay's market state (12 Dec, the owner: "a probability
// detector of taking the control, areas that need to be watched that might
// not be broken or be broken based on the current market activity ... real
// time, expert-level insights"): who is in control, the odds that changes,
// the odds each nearby level holds, and what to watch next, read only from
// the minutes already played.
//
// The odds come from two logistic models fitted on 135 NQ sessions (Jun-Dec
// 2026) and checked on Oct-Dec, which they were not fitted on:
// deltamint/research/edge_live.py in the market-data repo. They are past
// frequencies, never promises.

import { cmeDay, nyClock } from "./terminal.js";

export const MODEL = {
  shift: { w: [0.7393, -0.2142, -0.1833, -0.4406, -0.1412, -0.2535, 0.0536, -0.072, 0.0087, -0.0046], base: 0.565 },
  level: { w: [0.6964, 0.0111, -1.0146, 0.1408, -0.3674, -0.0906, -1.9489, 0.1189, -0.0227, 0.0468, 0.0098, -0.1299, -0.0229], base: 0.482, groups: ["value_low", "value_high", "poc", "prior_extreme", "overnight", "vwap"] }
};

const TICK = 0.25;
const clamp = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x));
const sigmoid = (x) => 1 / (1 + Math.exp(-x));
const dot = (w, f) => w.reduce((s, x, i) => s + x * f[i], 0);
/** @param {number} x @returns {number} */
const sign = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);

/**
 * The minutes of the CME session holding `cursor` (18:00 to 17:00 New York),
 * and of the session before it, each joined with its order flow by minute.
 * Only whole minutes before the cursor are used.
 * minutes: [{ time, open, high, low, close, volume }]; flow: [{ time, buy, sell }] by the minute.
 * @param {any[]} minutes @param {any[]} flow @param {number} cursor
 */
export function sessionBars(minutes, flow, cursor) {
  const byT = new Map((flow || []).map((f) => [f.time, f]));
  const day = cmeDay(cursor - 1);
  const done = (minutes || []).filter((m) => m.time + 60 <= cursor);
  const today = [];
  let prior = [];
  let priorDay = null;
  for (let i = done.length - 1; i >= 0; i--) {
    const m = done[i];
    const d = cmeDay(m.time);
    if (d === day) { today.push(m); continue; }
    if (d > day) continue;
    if (priorDay === null) priorDay = d;
    if (d !== priorDay) break;
    prior.push(m);
  }
  const join = (m) => {
    const f = byT.get(m.time);
    return { t: m.time, o: m.open, h: m.high, l: m.low, c: m.close, v: m.volume || 0, b: f?.buy || 0, s: f?.sell || 0, m: nyClock(m.time).minutes };
  };
  prior = prior.reverse().map((m) => ({ t: m.time, h: m.high, l: m.low, c: m.close, v: m.volume || 0 }));
  return { day, bars: today.reverse().map(join), prior };
}

/** The prior session's high, low and volume profile (volume at each close, by the tick; 70% value area), as in the research. */
export function priorLevels(prior) {
  if (!prior?.length) return null;
  const px = prior.map((b) => Math.round(b.c / TICK));
  const lo = Math.min(...px);
  const hist = new Array(Math.max(...px) - lo + 1).fill(0);
  prior.forEach((b, i) => { hist[px[i] - lo] += b.v; });
  let poc = 0;
  for (let k = 1; k < hist.length; k++) if (hist[k] > hist[poc]) poc = k;
  const tot = hist.reduce((a, x) => a + x, 0);
  let a = poc, z = poc, acc = hist[poc];
  while (acc < 0.7 * tot && (a > 0 || z < hist.length - 1)) {
    const up = z + 1 < hist.length ? hist[z + 1] : -1;
    const dn = a - 1 >= 0 ? hist[a - 1] : -1;
    if (up >= dn) { z += 1; acc += up; } else { a -= 1; acc += dn; }
  }
  return {
    pdh: Math.max(...prior.map((b) => b.h)), pdl: Math.min(...prior.map((b) => b.l)),
    poc: (poc + lo) * TICK, vah: (z + lo) * TICK, val: (a + lo) * TICK
  };
}

/** The New York phase of the day at minute m (minutes after midnight). */
export function phase(m) {
  if (m >= 1080 || m < 120) return ["Asia session", "Usually quiet; ranges are small"];
  if (m < 480) return ["London session", "Europe sets the overnight range"];
  if (m < 570) return ["Before the New York open", "Data releases at 8:30 can jolt price"];
  if (m < 630) return ["New York open", "The day's most active hour; ranges are widest"];
  if (m < 720) return ["Morning", "Trends set at the open often run or fail here"];
  if (m < 810) return ["Lunch", "Volume dries up; breakouts often fail"];
  if (m < 900) return ["Afternoon", "Volume returns into the last hours"];
  return ["Last hour", "Positions are squared; moves can speed up into 16:00"];
}

const fmt = (x) => Number(x).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * A reader over one session's minutes (sessionBars().bars) and the prior
 * session's levels. Every figure at minute k uses minutes 0..k only, so a
 * reading never changes once made; notes are kept as they are made.
 * @param {any[]} B @param {any} L prior levels or null
 */
export function marketReader(B, L) {
  const N = B.length;
  let pv = 0, vv = 0;
  const vwap = B.map((x) => { pv += (x.h + x.l + x.c) / 3 * x.v; vv += x.v; return vv ? pv / vv : x.c; });
  const rth0 = B.findIndex((x) => x.m >= 570 && x.m < 1020);
  const on = rth0 > 0 ? B.slice(0, rth0) : [];
  const ONH = on.length ? Math.max(...on.map((x) => x.h)) : null;
  const ONL = on.length ? Math.min(...on.map((x) => x.l)) : null;
  const flowSeen = B.some((x) => x.b + x.s > 0);

  const avgRange = (k) => { const a = Math.max(0, k - 29); let s = 0; for (let i = a; i <= k; i++) s += B[i].h - B[i].l; return Math.max(0.25, s / (k + 1 - a)); };
  const ctlMemo = new Map();
  // Control over the n minutes ending at k: effort (who hits) and result (where price went).
  function control(k, n) {
    const key = k * 4096 + Math.min(n, 4095);
    const hit = ctlMemo.get(key);
    if (hit) return hit;
    const a = Math.max(0, k - n + 1);
    let buy = 0, sell = 0;
    for (let i = a; i <= k; i++) { buy += B[i].b; sell += B[i].s; }
    const imb = (buy - sell) / Math.max(1, buy + sell);
    const move = B[k].c - (a > 0 ? B[a - 1].c : B[a].o);
    const effort = clamp(imb / 0.12);
    const result = clamp(move / (avgRange(k) * Math.sqrt(k + 1 - a) * 0.8));
    // Price going somewhere is the stronger sign: a fast drop on even hitting means buyers stepped away.
    const raw = 0.35 * effort + 0.65 * result;
    let score = raw;
    let absorbed = false;
    if ((Math.abs(effort) > 0.5 && sign(result) !== sign(effort) && Math.abs(result) > 0.05) || (Math.abs(effort) > 0.6 && Math.abs(result) < 0.08)) {
      absorbed = true;
      score = -sign(effort) * Math.max(0.25, Math.abs(result));
    }
    const kind = score > 0.2 ? "buy" : score < -0.2 ? "sell" : "flat";
    const strength = Math.abs(score) > 0.55 ? "full" : Math.abs(score) > 0.2 ? "lean" : "";
    const c = { imb, move, score, raw, effort, result, kind, strength, absorbed, pusher: effort > 0 ? "Buyers" : "Sellers" };
    ctlMemo.set(key, c);
    return c;
  }
  const pressureAt = (j) => {
    const a5 = Math.max(0, j - 4), a120 = Math.max(0, j - 119);
    let v5 = 0, v120 = 0;
    for (let i = a5; i <= j; i++) v5 += B[i].v;
    for (let i = a120; i <= j; i++) v120 += B[i].v;
    return (v5 / (j + 1 - a5)) / Math.max(1, v120 / (j + 1 - a120));
  };
  const levelsAt = (j) => {
    const lv = [];
    if (L) lv.push(["prior high", L.pdh, "prior_extreme"], ["prior low", L.pdl, "prior_extreme"], ["prior POC", L.poc, "poc"], ["prior VAH", L.vah, "value_high"], ["prior VAL", L.val, "value_low"]);
    lv.push(["VWAP", vwap[j], "vwap"]);
    if (rth0 > 30 && j >= rth0) lv.push(["overnight high", ONH, "overnight"], ["overnight low", ONL, "overnight"]);
    return lv;
  };
  function shiftOdds(j) {
    if (!flowSeen) return null;
    const c15 = control(j, 15);
    if (Math.abs(c15.raw) <= 0.2) return null;
    const d = sign(c15.raw), p = B[j].c, c3 = control(j, 3), c60 = control(j, 60);
    const guard = levelsAt(j).filter(([, x]) => (d > 0 ? x < p - 1 : x > p + 1)).map(([, x]) => Math.abs(p - x));
    const dlev = guard.length ? Math.min(...guard) / avgRange(j) : 6;
    const f = [1, Math.abs(c15.raw), c3.effort * d, c3.result * d, c15.effort * d, c15.result * d, c60.raw * d, Math.log(Math.max(0.05, pressureAt(j))), Math.min(dlev, 6), dlev < 1 ? 1 : 0];
    const w = MODEL.shift.w;
    const prob = sigmoid(dot(w, f));
    const why = [];
    if (w[3] * f[3] > 0.08) why.push("price turned against them in the last 3 min");
    if (w[2] * f[2] > 0.05) why.push("their hitting stopped in the last 3 min");
    if (w[5] * f[5] > 0.1) why.push("the 15-min move is small");
    if (f[1] < 0.35) why.push("control is thin");
    if (w[7] * f[7] > 0.05) why.push("volume is drying up");
    return { prob, side: d > 0 ? "Buyers" : "Sellers", other: d > 0 ? "sellers" : "buyers", why };
  }
  function levelOdds(j, group, side, mins) {
    const toward = -side, c3 = control(j, 3), c15 = control(j, 15);
    const f = [1, c3.effort * toward, c3.result * toward, c15.effort * toward, c15.result * toward, Math.log(Math.max(0.05, pressureAt(j))), Math.min(mins, 10) / 10, ...MODEL.level.groups.map((g) => (g === group ? 1 : 0))];
    return sigmoid(dot(MODEL.level.w, f));
  }
  // Minutes price has sat within 2 points of p, ending at minute j, and the side it came from.
  function visit(j, p) {
    let n = 0;
    while (j - n >= 0 && B[j - n].l <= p + 2 && B[j - n].h >= p - 2) n++;
    if (!n) return null;
    const ref = B[Math.max(0, j - n + 1 - 5)].c;
    if (Math.abs(ref - p) < 3) return null;
    return { mins: n - 1, side: ref > p ? 1 : -1 };
  }
  function watchList(j) {
    const p = B[j].c, out = [];
    for (const [name, x, g] of levelsAt(j)) {
      if (!Number.isFinite(x) || Math.abs(x - p) > 120) continue;
      const v = visit(j, x), side = v ? v.side : p > x ? 1 : -1;
      out.push({ name, x, dist: x - p, at: !!v, mins: v ? v.mins : 0, side, prob: flowSeen ? levelOdds(j, g, side, v ? v.mins : 0) : null });
    }
    return out.sort((a, b) => Math.abs(a.dist) - Math.abs(b.dist)).slice(0, 4);
  }
  const label = (c) => (c.absorbed ? `${c.pusher} pushing, ${c.pusher === "Buyers" ? "sellers" : "buyers"} absorbing`
    : c.kind === "flat" ? "Balanced" : `${c.kind === "buy" ? "Buyers" : "Sellers"} ${c.strength === "full" ? "in full control" : "leaning"}`);
  // Heavy one-sided minutes in the last hour that price then went straight back through.
  function trapped(k) {
    for (let j = k - 2; j >= Math.max(1, k - 60); j--) {
      const x = B[j];
      let sv = 0;
      for (let i = Math.max(0, j - 30); i < j; i++) sv += B[i].v;
      const avgV = sv / Math.max(1, Math.min(30, j));
      const imb = (x.b - x.s) / Math.max(1, x.b + x.s);
      if (x.v < 1.8 * avgV || Math.abs(imb) < 0.2) continue;
      const prior = B.slice(Math.max(0, j - 10), j);
      const after = B.slice(j + 1, Math.min(k + 1, j + 6));
      if (imb > 0 && x.h >= Math.max(...prior.map((y) => y.h)) && after.some((y) => y.c < x.l) && B[k].c < x.l) return { side: "Buyers", price: x.h, at: x.t, bias: -1 };
      if (imb < 0 && x.l <= Math.min(...prior.map((y) => y.l)) && after.some((y) => y.c > x.h) && B[k].c > x.h) return { side: "Sellers", price: x.l, at: x.t, bias: 1 };
    }
    return null;
  }
  const notesAt = [];
  // What changed at minute j, worded for what to watch next.
  function notes(j) {
    if (notesAt[j]) return notesAt[j];
    const out = [], a = control(j, 15), b = j > 0 ? control(j - 1, 15) : a, x = B[j];
    const wl = watchList(j), sup = wl.filter((w) => w.dist < 0)[0], res = wl.filter((w) => w.dist > 0)[0];
    const lvTxt = (w) => `${w.name} ${fmt(w.x)} (${Math.abs(w.dist).toFixed(0)} pts away${w.prob != null ? `; holds ${Math.round(w.prob * 100)}% if tested now` : ""})`;
    if (flowSeen && label(a) !== label(b) && (a.kind !== "flat" || a.absorbed)) {
      if (a.absorbed) {
        const lv = a.pusher === "Buyers" ? sup : res;
        out.push(["warn", `${label(a)} near ${fmt(x.c)}. Effort without result often comes before a turn.${lv ? ` Watch ${lvTxt(lv)}.` : ""}`]);
      } else if (a.kind === "buy") out.push(["buy", `Buyers ${a.strength === "full" ? "took full control" : "are taking over"}: ${fmt(a.move)} pts in 15 min. ${sup ? `A pullback that holds ${lvTxt(sup)} would confirm them.` : "A shallow pullback that holds would confirm them."}`]);
      else out.push(["sell", `Sellers ${a.strength === "full" ? "took full control" : "are taking over"}: ${fmt(a.move)} pts in 15 min. ${res ? `A bounce that fails at ${lvTxt(res)} would confirm them.` : "A weak bounce that fails would confirm them."}`]);
    }
    const so = shiftOdds(j), sp = j > 0 ? shiftOdds(j - 1) : null;
    if (so && so.prob >= 0.65 && (!sp || sp.prob < 0.65 || sp.side !== so.side)) out.push(["warn", `${so.side} may be losing grip: ${Math.round(so.prob * 100)}% chance ${so.other} take control within 15 min${so.why.length ? `, because ${so.why.join(" and ")}` : ""}.`]);
    for (const w of wl) {
      if (!w.at || w.mins !== 0 || w.prob == null) continue;
      out.push([w.prob >= 0.55 ? "buy" : "sell", `Price reached ${w.name} ${fmt(w.x)} from ${w.side > 0 ? "above" : "below"}. In similar tests it held ${Math.round(w.prob * 100)}% of the time${w.prob < 0.45 ? ": arriving this fast usually breaks it" : w.prob >= 0.6 ? ": a calm arrival like this usually holds" : ""}.`]);
    }
    const pr = pressureAt(j), pp = j > 0 ? pressureAt(j - 1) : pr;
    if (pr > 2.5 && pp <= 2.5) out.push(["warn", `Volume surge: ${pr.toFixed(1)}× normal. Big moves start here; the first minute's close shows who won it.`]);
    notesAt[j] = out.map(([tone, text]) => ({ t: x.t, tone, text }));
    return notesAt[j];
  }

  /** Everything the panel shows at minute k (the last whole minute by default). */
  function at(k = N - 1) {
    if (k < 0 || k >= N) return null;
    const x = B[k];
    const tf = /** @type {[string, any][]} */ ([["3 min", 3], ["15 min", 15], ["60 min", 60], ["Session", k + 1]]).map(([n, w]) => ({ name: n, ...control(k, w), label: label(control(k, w)) }));
    const c15 = control(k, 15);
    let sessHi = -Infinity, sessLo = Infinity;
    for (let i = 0; i <= k; i++) { sessHi = Math.max(sessHi, B[i].h); sessLo = Math.min(sessLo, B[i].l); }
    const pr = pressureAt(k);
    const prWord = pr > 2.5 ? "Extreme" : pr > 1.5 ? "Heavy" : pr > 0.6 ? "Normal" : "Calm";
    const c5 = control(k, 5);
    // Exhaustion: a new extreme in the last 3 minutes while the push behind it faded.
    const was = control(Math.max(0, k - 15), 15);
    const last3 = B.slice(Math.max(0, k - 2), k + 1);
    let exh = null;
    if (flowSeen && Math.max(...last3.map((b) => b.h)) >= sessHi && c15.imb < was.imb - 0.06 && c15.imb < 0.05) exh = { title: "Buyers fading at the high", text: `New high, but buying behind it fell from ${(was.imb * 100).toFixed(0)}% to ${(c15.imb * 100).toFixed(0)}% net`, bias: -1 };
    if (flowSeen && Math.min(...last3.map((b) => b.l)) <= sessLo && c15.imb > was.imb + 0.06 && c15.imb > -0.05) exh = { title: "Sellers fading at the low", text: `New low, but selling behind it fell from ${(-was.imb * 100).toFixed(0)}% to ${(-c15.imb * 100).toFixed(0)}% net`, bias: 1 };
    const trap = flowSeen ? trapped(k) : null;
    const vw = vwap[k], dv = x.c - vw;
    const value = !L ? null : x.c > L.vah ? "above yesterday's value" : x.c < L.val ? "below yesterday's value" : "inside yesterday's value";
    const lv = [["VWAP", vw], ["today's high", sessHi], ["today's low", sessLo]];
    if (L) lv.push(["prior high", L.pdh], ["prior low", L.pdl], ["prior POC", L.poc], ["prior VAH", L.vah], ["prior VAL", L.val]);
    if (rth0 > 30 && k >= rth0) lv.push(["overnight high", ONH], ["overnight low", ONL]);
    const above = lv.filter(([, p]) => p > x.c + 1).sort((a, b) => a[1] - b[1])[0];
    const below = lv.filter(([, p]) => p < x.c - 1).sort((a, b) => b[1] - a[1])[0];
    let day = "Too early: the first hour sets the range";
    if (x.m >= 630 && x.m < 1020 && rth0 >= 0) {
      const ib = B.slice(rth0, rth0 + 60);
      const ibH = Math.max(...ib.map((b) => b.h)), ibL = Math.min(...ib.map((b) => b.l)), r = ibH - ibL;
      const up = sessHi > ibH + 0.25 * r, dn = sessLo < ibL - 0.25 * r;
      day = up && dn ? "Both sides of the first hour broken: rotation day"
        : up ? (x.c > ibH ? "Trend day up so far: above the first hour's range" : "Broke up, now back inside: failed breakout")
          : dn ? (x.c < ibL ? "Trend day down so far: below the first hour's range" : "Broke down, now back inside: failed breakdown")
            : `Inside the first hour's range (${fmt(ibL)}–${fmt(ibH)})`;
    } else if (x.m < 570 || x.m >= 1020) day = "Day type is read in New York hours";
    // Agreement: which side the readouts favour.
    const votes = tf.map((c) => (Math.abs(c.score) > 0.2 ? sign(c.score) : 0));
    votes.push(sign(dv), !L ? 0 : x.c > L.vah ? 1 : x.c < L.val ? -1 : 0, trap ? trap.bias : 0, exh ? exh.bias : 0);
    const bulls = votes.filter((v) => v > 0).length, bears = votes.filter((v) => v < 0).length;
    const flag = !flowSeen ? null : bears >= 5 && c15.kind === "sell" && !c15.absorbed ? "sell" : bulls >= 5 && c15.kind === "buy" && !c15.absorbed ? "buy" : null;
    const feed = [];
    for (let j = k; j >= Math.max(0, k - 240) && feed.length < 6; j--) feed.push(...notes(j));
    return {
      time: x.t, price: x.c, flowSeen, label: label(c15), c15, tf, c5,
      pressure: pr, prWord, exh, trap, vwap: vw, dv, value, above, below,
      phase: phase(x.m), day, bulls, bears, flag,
      shift: shiftOdds(k), watch: watchList(k), feed: feed.slice(0, 6)
    };
  }
  /** The 15-minute control at each minute: "buy", "sell", "absorbed" or "flat" (the ribbon). */
  const ribbon = (k = N - 1) => B.slice(0, k + 1).map((x, j) => { const c = control(j, 15); return { time: x.t, kind: c.absorbed ? "absorbed" : c.kind }; });
  const levels = () => {
    const out = [];
    if (L) out.push(["Prior high", L.pdh], ["Prior low", L.pdl], ["Prior POC", L.poc], ["Prior VAH", L.vah], ["Prior VAL", L.val]);
    if (rth0 > 30 && N > rth0) out.push(["Overnight high", ONH], ["Overnight low", ONL]);
    return out;
  };
  return { at, ribbon, levels, size: N, flowSeen };
}
