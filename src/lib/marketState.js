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
/** @type {[string, number][]} */
const DOT_TFS = [["5m", 5], ["10m", 10], ["15m", 15], ["30m", 30], ["1h", 60]];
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
    return { t: m.time, o: m.open, h: m.high, l: m.low, c: m.close, v: m.volume || 0, b: f?.buy || 0, s: f?.sell || 0, f: !!f, m: nyClock(m.time).minutes };
  };
  prior = prior.reverse().map((m) => ({ t: m.time, h: m.high, l: m.low, c: m.close, v: m.volume || 0 }));
  return { day, bars: today.reverse().map(join), prior };
}

/** The prior session's high, low and volume profile (volume at each close, by the tick; 70% value area), as in the research. */
export function priorLevels(prior) {
  if (!prior?.length) return null;
  const pdh = Math.max(...prior.map((b) => b.h)), pdl = Math.min(...prior.map((b) => b.l));
  const px = prior.map((b) => Math.round(b.c / TICK));
  const lo = Math.min(...px);
  const hist = new Array(Math.max(...px) - lo + 1).fill(0);
  prior.forEach((b, i) => { hist[px[i] - lo] += b.v; });
  let poc = 0;
  for (let k = 1; k < hist.length; k++) if (hist[k] > hist[poc]) poc = k;
  const tot = hist.reduce((a, x) => a + x, 0);
  // No volume, no profile: never a value area at the lowest close (W51-F3).
  if (!(tot > 0)) return { pdh, pdl, poc: null, vah: null, val: null };
  let a = poc, z = poc, acc = hist[poc];
  while (acc < 0.7 * tot && (a > 0 || z < hist.length - 1)) {
    const up = z + 1 < hist.length ? hist[z + 1] : -1;
    const dn = a - 1 >= 0 ? hist[a - 1] : -1;
    if (up >= dn) { z += 1; acc += up; } else { a -= 1; acc += dn; }
  }
  return {
    pdh, pdl,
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
  // Flow is saved by the UTC day, and a session spans two. A day not saved,
  // not read or not ready is joined as zeros, which would read as a balanced
  // tape (W51-F1): flow counts as seen only when every UTC day of the session
  // has some.
  const hasFlow = (x) => (x.f ?? x.b + x.s > 0);
  const flowDays = new Map();
  for (const x of B) { const d = Math.floor(x.t / 86400); flowDays.set(d, flowDays.get(d) || hasFlow(x)); }
  const flowSeen = N > 0 && [...flowDays.values()].every(Boolean);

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
  // The model's odds that the other side takes control within 15 minutes, for side d (+1 buyers, -1 sellers).
  function shiftOdds(j, d) {
    if (!flowSeen || !d) return null;
    const c15 = control(j, 15), p = B[j].c, c3 = control(j, 3), c60 = control(j, 60);
    const guard = levelsAt(j).filter(([, x]) => (d > 0 ? x < p - 1 : x > p + 1)).map(([, x]) => Math.abs(p - x));
    const dlev = guard.length ? Math.min(...guard) / avgRange(j) : 6;
    const f = [1, Math.max(0, c15.raw * d), c3.effort * d, c3.result * d, c15.effort * d, c15.result * d, c60.raw * d, Math.log(Math.max(0.05, pressureAt(j))), Math.min(dlev, 6), dlev < 1 ? 1 : 0];
    const w = MODEL.shift.w;
    const prob = sigmoid(dot(w, f));
    const why = [];
    if (w[3] * f[3] > 0.08) why.push("price turned against them in the last 3 min");
    if (w[2] * f[2] > 0.05) why.push("their hitting stopped in the last 3 min");
    if (w[5] * f[5] > 0.1) why.push("the 15-min move is small");
    if (f[1] < 0.35) why.push("their lead is thin");
    if (w[7] * f[7] > 0.05) why.push("volume is drying up");
    return { prob, why: why.slice(0, 2) };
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
    : c.kind === "flat" ? "Balanced" : `${c.kind === "buy" ? "Buyers" : "Sellers"} ${c.strength === "full" ? "in control" : "gaining control"}`);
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
  // The state minute by minute, read in order so it follows the move rather
  // than each minute (13 Dec, the owner: "it reacts on every minute, not the
  // over all movement"):
  // - control changes side only once the 15-minute score clearly crosses
  //   (in at 0.2, out under 0.05), and "full" needs 0.55 in, 0.35 out;
  // - the shift odds are smoothed over about five minutes;
  // - one note a minute at most, the most important, so two never contradict;
  //   counter moves and quiet stretches get a note too ("sellers still in
  //   control, no change", "this counter move looks too weak").
  const st = [];
  const mem = { out: 0, weak: 0, lastNote: -99, lastSide: { buy: -99, sell: -99 }, warned: -1, counter: -99, absorb: -99, level: new Map(), surge: -99, episode: 0, since: 0 };
  const sideName = (d) => (d > 0 ? "Buyers" : "Sellers");
  const otherName = (d) => (d > 0 ? "sellers" : "buyers");
  function stepAt(j) {
    const prev = j > 0 ? st[j - 1] : null;
    const c = control(j, 15), sc = c.score, x = B[j];
    // A side keeps control until the score has stayed below the exit line
    // for 3 minutes, or the other side clearly takes over; "full" drops the same way.
    let kind = prev?.kind || "flat";
    const pd = kind === "buy" ? 1 : kind === "sell" ? -1 : 0;
    if (!flowSeen) kind = "flat";
    else if (pd) {
      // A bounce back over the line only slows the count, so chop around it still ends control.
      mem.out = sc * pd < 0.05 ? mem.out + 1 : Math.max(0, mem.out - 0.5);
      if (sc * pd < -0.3) kind = pd > 0 ? "sell" : "buy";
      else if (mem.out >= 3) kind = sc > 0.2 ? "buy" : sc < -0.2 ? "sell" : "flat";
    } else kind = sc > 0.2 ? "buy" : sc < -0.2 ? "sell" : "flat";
    if (kind !== (prev?.kind || "flat")) mem.out = 0;
    const d = kind === "buy" ? 1 : kind === "sell" ? -1 : 0;
    const stay = prev?.kind === kind && prev.strength === "full";
    mem.weak = stay && sc * d <= 0.35 ? mem.weak + 1 : 0;
    const full = d !== 0 && (sc * d > 0.55 || (stay && mem.weak < 3));
    const strength = d ? (full ? "full" : "lean") : "";
    if (kind !== (prev?.kind || "flat")) { mem.episode += 1; mem.since = j; }
    const raw = shiftOdds(j, d);
    const odds = raw ? (prev && prev.d === d && prev.odds != null ? prev.odds * 0.7 + raw.prob * 0.3 : raw.prob) : null;
    const s = { kind, strength, d, odds, why: raw?.why || [], episode: mem.episode, since: mem.since, note: null };
    s.note = flowSeen ? noteAt(j, s, prev, c) : null;
    if (s.note) mem.lastNote = j;
    return s;
  }
  function ensure(k) { for (let j = st.length; j <= k; j++) st.push(stepAt(j)); }
  const pctTxt = (p) => `${Math.round(p * 100)}%`;
  const pts = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v))}`;
  // The one note for minute j, or null.
  function noteAt(j, s, prev, c) {
    const x = B[j], d = s.d;
    const wl = watchList(j), sup = wl.filter((w) => w.dist < 0)[0], res = wl.filter((w) => w.dist > 0)[0];
    const lvTxt = (w) => `${w.name} ${fmt(w.x)}`;
    const note = (tone, text) => ({ t: x.t, tone, text });
    const was = prev?.kind || "flat";
    // 1. Control changed hands.
    if (s.kind !== was) {
      if (!d) {
        mem.lastSide[was] = j;
        return note("warn", `${sideName(was === "buy" ? 1 : -1)} lost control. Balanced: no side in charge.`);
      }
      const back = j - mem.lastSide[s.kind] <= 10;
      mem.lastSide[s.kind] = j;
      const lv = d > 0 ? sup : res;
      const confirm = lv ? ` Confirms if ${d > 0 ? "a pullback holds" : "a bounce fails at"} ${lvTxt(lv)}.` : "";
      const now = s.strength === "full" ? "in control" : "gaining control";
      if (back) return note(d > 0 ? "buy" : "sell", `${sideName(d)} ${now} again (${pts(c.move)} pts/15m).${confirm}`);
      return note(d > 0 ? "buy" : "sell", `${sideName(d)} ${now}${was !== "flat" ? ` from the ${otherName(d)}` : ""} (${pts(c.move)} pts/15m).${confirm}`);
    }
    // 1b. The side ahead moved from gaining control to full control.
    if (d && s.strength === "full" && prev?.strength !== "full") return note(d > 0 ? "buy" : "sell", `${sideName(d)} now in control (${pts(c.move)} pts/15m).`);
    if (d) mem.lastSide[s.kind] = j;
    // 2. The side in control may be losing it (once per stretch of control, on the smoothed odds).
    if (d && s.odds != null && s.odds >= 0.65 && mem.warned !== s.episode) {
      mem.warned = s.episode;
      const young = j - s.since <= 5;
      return note("warn", `${young ? `${sideName(d)}' takeover shaky` : `${sideName(d)}' grip weakening`}: ${pctTxt(s.odds)} chance ${otherName(d)} take over.`);
    }
    if (d && s.odds != null && s.odds < 0.55 && mem.warned === s.episode) mem.warned = -1;
    // 3. Price reached a level (once per level in 15 minutes).
    for (const w of wl) {
      if (!w.at || w.mins !== 0 || w.prob == null || j - (mem.level.get(w.name) ?? -99) < 15) continue;
      mem.level.set(w.name, j);
      return note(w.prob >= 0.55 ? "buy" : w.prob < 0.45 ? "sell" : "warn", `At ${w.name} ${fmt(w.x)} from ${w.side > 0 ? "above" : "below"}: holds ${pctTxt(w.prob)}.`);
    }
    // 4. Absorption starts (once in 10 minutes).
    if (c.absorbed && !(j > 0 && control(j - 1, 15).absorbed) && j - mem.absorb >= 10) {
      mem.absorb = j;
      const lv = c.pusher === "Buyers" ? res : sup;
      return note("warn", `Absorption near ${fmt(x.c)}: ${c.pusher.toLowerCase()} hitting, price stuck.`);
    }
    // 5. A volume surge.
    const pr = pressureAt(j), pp = j > 0 ? pressureAt(j - 1) : pr;
    if (pr > 2.5 && pp <= 2.5 && j - mem.surge >= 10) {
      mem.surge = j;
      return note("warn", `Volume surge ${pr.toFixed(1)}×.`);
    }
    // 6. A counter move against the side in control (once in 5 minutes).
    const c3 = control(j, 3);
    if (d && c3.result * d < -0.4 && j - mem.counter >= 5) {
      mem.counter = j;
      // How much of the leader's own 15-minute move the counter move took back.
      const a = Math.max(0, j - 18), b = Math.max(0, j - 3);
      const gain = (B[b].c - B[a].c) * d;
      const back = (-c3.move * d) / Math.max(gain, avgRange(j));
      // The same odds the panel shows, so a note never quotes another figure.
      const odds = s.odds ?? MODEL.shift.base;
      const mv = `${pts(c3.move)} pts`;
      if (back >= 1) return note("warn", `Strong reversal ${mv}. ${sideName(d)}' move erased.`);
      if (odds < 0.55 && back < 0.5) return note(d > 0 ? "buy" : "sell", `Pullback ${mv}, weak. ${sideName(d)} still in control.`);
      return note("warn", `Pullback ${mv} (${Math.round(back * 100)}% of the move). ${pctTxt(odds)} chance ${otherName(d)} take over.`);
    }
    // 7. Nothing new for 10 minutes: say where things stand.
    if (j - mem.lastNote >= 10) {
      if (!d) {
        let hi = -Infinity, lo = Infinity;
        for (let i = Math.max(0, j - 14); i <= j; i++) { hi = Math.max(hi, B[i].h); lo = Math.min(lo, B[i].l); }
        return note("flat", `No change: balanced, range ${fmt(lo)} to ${fmt(hi)}.`);
      }
      const lv = d > 0 ? sup : res;
      return note(d > 0 ? "buy" : "sell", `No change: ${sideName(d).toLowerCase()} ${s.strength === "full" ? "in control" : "gaining control"} (${pts(c.move)} pts/15m).${lv ? ` Key level ${lvTxt(lv)}.` : ""}`);
    }
    return null;
  }

  // The delta of each higher timeframe's candle still forming at minute k
  // (13 Dec, the owner: five dots, 5, 10, 15, 30 and 60 minutes, green for
  // buyers, red for sellers). Tested on 135 NQ sessions
  // (market-data delta_dots.py): all five agreeing led the next 10 points
  // only 48-49% of the time, so they are context, not a signal.
  // The next 30-60 minutes' lean (13 Dec, the owner: "a piece of information
  // traders can use or not ... based on logic"): each reason with the odds it
  // earned in New York hours (market-data bias_next.py, delta_fade.py).
  //   heavy one-sided delta over the last hour or half hour tends to turn back;
  //   a run of over 1.5x a normal hour's move tends to pull back.
  function lean(k) {
    const x = B[k];
    if (x.m < 570 || x.m >= 960) return { side: null, items: [], note: "The lean is read in New York hours, where it was tested." };
    const items = [];
    const imb = (n) => {
      let b = 0, s = 0, v = 0;
      for (let i = Math.max(0, k - n + 1); i <= k; i++) { b += B[i].b; s += B[i].s; v += B[i].v; }
      return (b - s) / Math.max(1, v);
    };
    if (flowSeen && k >= 59 && Math.abs(imb(60)) > 0.03) {
      const i = imb(60);
      items.push({ d: -sign(i), odds: 0.55, text: `Heavy ${i > 0 ? "buying" : "selling"} last hour (${Math.abs(i * 100).toFixed(0)}% of volume): ${i > 0 ? "pulls back down" : "bounces up"} 55%`, tip: "After an hour this one-sided, price went the other way over the next hour about 55% of the time (NQ, New York hours)." });
    } else if (flowSeen && k >= 29 && Math.abs(imb(30)) > 0.05) {
      const i = imb(30);
      items.push({ d: -sign(i), odds: 0.55, text: `Heavy ${i > 0 ? "buying" : "selling"} last 30 min (${Math.abs(i * 100).toFixed(0)}% of volume): ${i > 0 ? "pulls back down" : "bounces up"} 55%`, tip: "After 30 minutes this one-sided, price went the other way over the next 30-60 minutes 54-56% of the time (NQ, New York hours)." });
    }
    if (k >= 60) {
      const mv = x.c - B[k - 60].c;
      if (Math.abs(mv) > 1.5 * avgRange(k) * Math.sqrt(60)) items.push({ d: -sign(mv), odds: 0.6, stretch: true, text: `Stretched ${mv > 0 ? "+" : "−"}${fmt(Math.abs(mv))} pts/hr: pulls back 60%`, tip: "Over 1.5x a normal hour's move. After runs like this price pulled back over the next hour about 60% of the time (rare, about 90 cases)." });
    }
    const sum = items.reduce((a, it) => a + it.d, 0);
    const side = !items.length ? null : sum > 0 ? "buy" : sum < 0 ? "sell" : "mixed";
    return { side, items, note: items.length ? null : flowSeen ? "Nothing unusual in the last hour." : "Order flow not read: only a stretched run is judged." };
  }

  function dots(k) {
    return DOT_TFS.map(([name, w]) => {
      const open = Math.floor(B[k].t / 60) % w;
      let d = 0;
      for (let i = Math.max(0, k - open); i <= k; i++) d += B[i].b - B[i].s;
      return { name, delta: d, side: d > 0 ? "buy" : d < 0 ? "sell" : "flat" };
    });
  }

  /** Everything the panel shows at minute k (the last whole minute by default). */
  function at(k = N - 1) {
    if (k < 0 || k >= N) return null;
    const x = B[k];
    const tf = /** @type {[string, any][]} */ ([["3 min", 3], ["15 min", 15], ["60 min", 60], ["Session", k + 1]]).map(([n, w]) => ({ name: n, ...control(k, w), label: label(control(k, w)) }));
    ensure(k);
    const now = st[k];
    const c15 = { ...control(k, 15), kind: now.kind, strength: now.strength };
    tf[1] = { ...tf[1], kind: now.kind, strength: now.strength };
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
    const hasVa = !!L && Number.isFinite(L.vah) && Number.isFinite(L.val);
    const value = !hasVa ? null : x.c > L.vah ? "above yesterday's value" : x.c < L.val ? "below yesterday's value" : "inside yesterday's value";
    const lv = [["VWAP", vw], ["today's high", sessHi], ["today's low", sessLo]];
    if (L) lv.push(...[["prior high", L.pdh], ["prior low", L.pdl], ["prior POC", L.poc], ["prior VAH", L.vah], ["prior VAL", L.val]].filter(([, p]) => Number.isFinite(p)));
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
            : `Inside the first hour's range (${fmt(ibL)} to ${fmt(ibH)})`;
    } else if (x.m < 570 || x.m >= 1020) day = "Day type is read in New York hours";
    // Agreement: which side the readouts favour.
    const votes = tf.map((c) => (Math.abs(c.score) > 0.2 ? sign(c.score) : 0));
    votes.push(sign(dv), !hasVa ? 0 : x.c > L.vah ? 1 : x.c < L.val ? -1 : 0, trap ? trap.bias : 0, exh ? exh.bias : 0);
    const bulls = votes.filter((v) => v > 0).length, bears = votes.filter((v) => v < 0).length;
    // Without flow the control chips are price only: not known (W51-F2).
    if (!flowSeen) tf.forEach((c, i) => { tf[i] = { ...c, kind: null, strength: "", label: "Not known" }; });
    const flag = !flowSeen ? null : bears >= 5 && now.kind === "sell" && !c15.absorbed ? "sell" : bulls >= 5 && now.kind === "buy" && !c15.absorbed ? "buy" : null;
    const feed = [];
    for (let j = k; j >= Math.max(0, k - 240) && feed.length < 6; j--) if (st[j].note) feed.push(st[j].note);
    // The condition, one tag: what kind of market this is right now.
    const ln = lean(k);
    let flips = 0;
    for (let j = Math.max(1, k - 59); j <= k; j++) if (st[j].kind !== st[j - 1].kind && st[j].kind !== "flat") flips++;
    const held = k - now.since;
    const st0 = ln.items.find((it) => it.stretch);
    // A side ahead for 15 minutes, or clearly in control for 5, and still pushing, is a trend.
    const trend = now.d && (held >= 15 || (now.strength === "full" && held >= 5)) && dv * now.d > 0 && c15.score * now.d > 0.2;
    const condition = st0 ? { name: st0.d < 0 ? "Stretched up" : "Stretched down", tone: "warn", tip: "Price ran over 1.5x a normal hour's move in the last hour." }
      : trend ? { name: now.d > 0 ? "Trending up" : "Trending down", tone: now.d > 0 ? "buy" : "sell", tip: `${sideName(now.d)} ahead and still pushing, price ${now.d > 0 ? "above" : "below"} VWAP.` }
        : flips >= 3 ? { name: "Choppy", tone: "flat", tip: `Control changed sides ${flips} times in the last hour.` }
          : now.kind === "flat" && held >= 15 ? { name: "Range", tone: "flat", tip: "No side ahead for 15+ minutes." }
            : { name: "Two-sided", tone: "flat", tip: "No clear trend or range yet." };
    const shift = now.odds == null ? null : { prob: now.odds, side: sideName(now.d), other: otherName(now.d), why: now.why };
    return {
      time: x.t, price: x.c, flowSeen, label: shift && shift.prob >= 0.65 && !c15.absorbed ? `${shift.side} ahead, grip weakening` : label(c15), c15, tf, c5, since: B[now.since].t,
      pressure: pr, prWord, exh, trap, vwap: vw, dv, value, above, below,
      phase: phase(x.m), day, bulls, bears, flag,
      shift, watch: watchList(k), feed, dots: flowSeen ? dots(k) : [], lean: ln, condition
    };
  }
  /** The 15-minute control at each minute: "buy", "sell", "absorbed" or "flat" (the ribbon). */
  const ribbon = (k = N - 1) => { ensure(k); return B.slice(0, k + 1).map((x, j) => ({ time: x.t, kind: control(j, 15).absorbed ? "absorbed" : st[j].kind })); };
  const levels = () => {
    const out = [];
    if (L) out.push(...[["Prior high", L.pdh], ["Prior low", L.pdl], ["Prior POC", L.poc], ["Prior VAH", L.vah], ["Prior VAL", L.val]].filter(([, p]) => Number.isFinite(p)));
    if (rth0 > 30 && N > rth0) out.push(["Overnight high", ONH], ["Overnight low", ONL]);
    return out;
  };
  return { at, ribbon, levels, size: N, flowSeen };
}

const signedPts = (x) => `${x >= 0 ? "+" : ""}${Number(x).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * The Pressure note and the Absorption card's words for a reading `s` from
 * marketReader().at(). Without order flow, buy/sell imbalance is zero from
 * zeros, not from a balanced tape, so neither card gives a flow verdict.
 * `trap` is the Trapped traders card's words when no trap is shown (the card
 * renders a found trap itself); without flow, "none" would be read from zeros.
 */
export function flowCards(s) {
  const c15 = s.c15;
  const price = `price ${signedPts(s.c5.move)} pts`;
  if (!s.flowSeen) {
    return {
      pressure: `No order flow: who is hitting harder is not read; ${price}`,
      absorption: { title: "Not read", text: "No order flow: absorption and exhaustion are not read", warn: false },
      trap: { title: "Not read", text: "No order flow: trapped traders are not read", warn: false },
    };
  }
  return {
    pressure: `Last 5 min: ${Math.abs(s.c5.imb) < 0.03 ? "both sides hitting about equally" : `${s.c5.imb > 0 ? "buyers" : "sellers"} hitting harder`}, ${(Math.abs(s.c5.imb) * 100).toFixed(0)}% net; ${price}`,
    absorption: {
      title: c15.absorbed ? s.label : s.exh ? s.exh.title : "None right now",
      text: c15.absorbed ? `Heavy ${c15.pusher.toLowerCase()} but price ${signedPts(c15.move)} pts in 15 min` : s.exh ? s.exh.text : "Effort and result agree",
      warn: Boolean(c15.absorbed || s.exh),
    },
    trap: s.trap ? null : { title: "None in the last hour", text: "Heavy one-sided minutes that failed show here", warn: false },
  };
}
