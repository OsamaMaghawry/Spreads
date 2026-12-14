import { useEffect, useMemo, useRef, useState } from "react";
import { invokeFunction } from "@/lib/functions";
import { savePref, flushPrefs, readPrefs } from "@/lib/terminalPrefs";
import { marketOf, nyClock, pxFor, sizeText } from "@/lib/terminal";
import { playFutures, futuresFigures, noteFill, rebuildChallenge } from "@/lib/futuresPlay";
import { canOrder, heldContracts, newChallenge } from "@/lib/propRules";
import { hotkeyOrder } from "@/lib/hotkeys";
import { STRATEGIES, STRATEGY_IDS, pickedSignals, nextSignal, flowMap } from "@/lib/replayStrategies";
import { nextDrawn, prevDrawn, nextOpen, candleInHours } from "@/lib/replayHours";
import { SECOND_STEPS, isSeconds, secDay, secsFromFile, secsBefore, secCandles, nextSecCursor, prevSecCursor, secsBetween } from "@/lib/futuresSecs";
import {
  stepSeconds, replayMoment, replayDate, countBefore, practiceFill, cancelFill, triggerExits, practiceExit, addTarget, removeTarget, moveTarget, targetSize, resizeTarget, newTargetSize, exitOutcome, targetVsStop, stopVsTarget, runnerOf,
  repriceFill, addOrder, cancelOrder, triggerOrders, inSession, replayCandles, REPLAY_INTERVALS,
  rollMinutes, replayClock, acctIn, bookValue, contractOf, PRACTICE_CASH
} from "@/lib/replay";

// The bar replay for the whole page: one clock, one practice book across
// symbols, and the candles of every symbol it touches. The charts follow its
// clock (components/terminal/PriceChart.jsx), the replay bar and the hotkeys
// trade its book, and the account window shows its results.
//
// 25 Oct: "Make sure that I can open muliple ticker at the same time during
// the reply or simulation." So the replay is not a chart's any more: any
// symbol on screen, in any chart, is replayed at the same moment, and a
// symbol with a practice position keeps being followed (its stop and
// take-profits keep working) when it is no longer on screen.
//
// Each symbol's candles (lib/replay.js has the rules): ten years of days, a
// month of minutes before the moment it was opened and five days after, a
// year of half hours before those (half a year for a coin); more minutes a
// week at a time as the clock runs on.

const DAY = 86400;
// Alpaca's history starts on 4 Jan 2016: no replay moment before its open.
const EARLIEST = Date.parse("2016-01-04T14:30:00Z") / 1000;
// Fifteen minutes after now is as late as the consolidated tape reaches.
const latest = () => Math.floor(Date.now() / 1000) - 16 * 60;
// A replay is kept with the account as it runs (1 Nov, the owner: "I need to
// make sure that I can also save a specific test that I can continue in later
// with its P&L and everything ... I refreshed the page. Now I have to do
// everything from the beginning"): at most every two seconds, and at once on
// leaving it or the page. Every one is kept until deleted by hand.
const SAVE_EVERY_MS = 2000;
const dayWords = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });

// A challenge's practice account starts at its account size.
const startOf = (r) => r?.challenge?.rules?.accountSize || PRACTICE_CASH;

// A futures contract's practice fills and exits are played by lib/futuresPlay
// (rolls, the challenge's rules, no regular-hours filter); a replay may carry
// a challenge (lib/propRules) from its start: { rules, state }.

export default function useReplay({ accountId, notify, futuresRef = null }) {
  const [session, setSession] = useState(null);
  const [version, setVersion] = useState(0);
  // The last replay's book when it ended, so its results stay to read.
  const [last, setLast] = useState(null);
  // The replays kept with the account, newest first (null until read).
  const [saved, setSaved] = useState(null);
  const lastRef = useRef(null);
  lastRef.current = last;
  const savedRef = useRef(null);
  savedRef.current = saved;
  const ref = useRef(null);
  ref.current = session;
  const accountRef = useRef(accountId);
  accountRef.current = accountId;
  const notifyRef = useRef(notify);
  notifyRef.current = notify;

  const api = useMemo(() => {
    const data = new Map();
    const watching = new Map();
    const active = { symbol: null, interval: "1Min", regular: true };
    let stepping = false;
    // The hours the charts draw (lib/replayHours.js): a step or play goes
    // from their close straight to their next open, the minutes between
    // played through in that one move (indicators and practice fills as ever).
    let hours = null;
    // Each move of the clock other than a step forward (a jump, a step back,
    // starting over, continuing a saved replay) takes a new number; a step or
    // a walk still on its way when another move came lands nowhere (1 Nov: a
    // jump pressed while a step was loading was undone when the step landed).
    let moveSeq = 0;
    const move = () => ++moveSeq;
    // Bumped when the candles read so far are let go (a new replay, or going
    // back), so a read still on its way is not kept.
    let gen = 0;
    const bump = () => setVersion((v) => v + 1);
    const say = (t) => notifyRef.current?.(t);
    const patch = (p) => {
      const next = { ...ref.current, ...p };
      ref.current = next;
      setSession(next);
      return next;
    };

    // A contract's days not saved yet (8 Dec, the owner: "No automatic buying
    // of course"): the replay reads only the saved days and says which are
    // missing; the owner checks their price and buys them with a press
    // (functions/terminal "futuresGap"). One symbol's gap at a time: the latest read.
    const gaps = new Map();
    const noteGap = (symbol, tf, from, to, missing) => {
      if (!contractOf(symbol) || !ref.current) return;
      const g = gaps.get(symbol) || { symbol, ranges: new Map(), days: new Set() };
      if (missing.length) {
        g.ranges.set(`${tf}|${from}|${to}`, { tf, from: new Date(from * 1000).toISOString(), to: new Date(to * 1000).toISOString() });
        for (const d of missing) g.days.add(d);
        gaps.set(symbol, g);
      }
      if (!g.days.size) return;
      const days = [...g.days].sort();
      const now = ref.current.gap;
      if (now?.symbol === symbol && now.days === days.length && now.status !== "missing") return;
      patch({ gap: { symbol, days: days.length, first: days[0], last: days.at(-1), status: "missing" } });
    };
    const gapRanges = (symbol) => [...(gaps.get(symbol)?.ranges.values() || [])].slice(-6);
    const fetchOnce = async (symbol, tf, from, to) => {
      const r = await invokeFunction("terminal", { action: "replay", accountId: accountRef.current, symbol, tf, from: new Date(from * 1000).toISOString(), to: new Date(to * 1000).toISOString() });
      if (r?.data?.error) {
        // A request the platform stopped (no message of ours): said plainly.
        const slow = /non-2xx|took too long|Failed to fetch|timed? ?out/i.test(r.data.error);
        throw Object.assign(new Error(slow ? "Reading CME candles took too long" : r.data.error), { slow });
      }
      const bars = r?.data?.bars || [];
      // A futures read cut short (functions/terminal futuresCandles): the rest comes with the next read.
      if (r?.data?.partial) bars.partial = r.data.partial;
      if (Array.isArray(r?.data?.missing)) noteGap(symbol, tf, from, to, r.data.missing);
      return bars;
    };
    // A futures contract's candles: CME data from Databento is slow the first
    // time for a span of dates (21 Nov, "heavy and not stable"), and the server
    // keeps every slice it finished, so a read cut short or too slow is simply
    // read again, up to four times, each from more of the saved copy.
    const fetchCandles = async (symbol, tf, from, to) => {
      if (!contractOf(symbol)) return fetchOnce(symbol, tf, from, to);
      let last = null;
      for (let i = 0; i < 4; i++) {
        try {
          const bars = await fetchOnce(symbol, tf, from, to);
          if (!bars.partial || i === 3) return bars;
          last = bars;
        } catch (e) {
          if (!e.slow || i === 3) {
            if (last) return last;
            throw e.slow ? new Error("CME data is slow right now: press Replay again to continue; what was read is saved") : e;
          }
        }
        if (tf === "1Min" && ref.current) patch({ note: `Reading CME candles for ${symbol}… (part saved, continuing)` });
        await new Promise((res) => setTimeout(res, 2500));
      }
      return last || [];
    };
    // How far a minute read reached: its end, or its last minute when it was cut short.
    const reached = (bars, from, to) => (bars.partial ? Math.max(from, (bars.at(-1)?.time ?? from - 60) + 60) : to);

    // A contract's one-second candles (lib/futuresSecs.js), a UTC day at a
    // time, for the seconds charts: read only while one is wanted, at most
    // three days kept. `secDays`: the days read; `secNone`: those with none.
    const secReads = new Map();
    const secFailed = new Map();
    const gunzip = async (buf) => {
      const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
      return JSON.parse(await new Response(stream).text());
    };
    const loadSecDay = (symbol, day) => {
      const d = data.get(symbol);
      if (!d?.ready || !contractOf(symbol)) return Promise.resolve(d);
      if (d.secDays?.has(day) || d.secNone?.has(day)) return Promise.resolve(d);
      const key = `${symbol}|${day}|${gen}`;
      if (secReads.has(key)) return secReads.get(key);
      // A read that failed waits 20 seconds before it is tried again, so a chart that asks on each paint cannot loop.
      if (Date.now() - (secFailed.get(key) || 0) < 20000) return Promise.resolve(d);
      const g = gen;
      const p = (async () => {
        const r = await invokeFunction("terminal", { action: "futuresSecs", symbol, day }).catch((e) => ({ data: { error: String(e?.message || e) } }));
        let bars = null;
        if (r?.data?.status === "ready" && r.data.url) {
          const res = await fetch(r.data.url);
          if (!res.ok) throw new Error(`Seconds for ${day}: ${res.status}`);
          bars = secsFromFile(await gunzip(await res.arrayBuffer()));
        } else if (r?.data?.status !== "missing") throw new Error(r?.data?.error || `Seconds for ${day} could not be read.`);
        const cur = data.get(symbol);
        if (!cur?.ready || g !== gen) return cur;
        const secNone = new Set(cur.secNone || []);
        let secDays = new Set(cur.secDays || []);
        let secs = cur.secs || [];
        if (bars) {
          secDays.add(day);
          // Three days at most: those furthest from the replay's moment go.
          const keep = [...secDays].sort((a, b) => Math.abs(Date.parse(a) / 1000 - (ref.current?.cursor ?? 0)) - Math.abs(Date.parse(b) / 1000 - (ref.current?.cursor ?? 0))).slice(0, 3);
          secDays = new Set(keep);
          secs = [...secs.filter((b) => secDays.has(secDay(b.time))), ...bars].sort((a, b) => a.time - b.time);
        } else secNone.add(day);
        const next = { ...cur, secs, secDays, secNone };
        data.set(symbol, next);
        bump();
        return next;
      })().catch((e) => {
        secFailed.set(key, Date.now());
        if (ref.current) patch({ note: e.message });
        return data.get(symbol);
      }).finally(() => secReads.delete(key));
      secReads.set(key, p);
      return p;
    };
    // The seconds the replay's moment needs: its day, then the day before (the chart's history).
    const loadSecs = async (symbol, at = ref.current?.cursor) => {
      if (!at) return data.get(symbol);
      await loadSecDay(symbol, secDay(at - 1));
      return loadSecDay(symbol, secDay(at - 86400));
    };
    // Whether the seconds cover the moment `at`.
    const secsAt = (d, at) => !!d?.secs?.length && !!d.secDays?.has(secDay(at - 1));

    // A symbol's candles around the replay's moment, read once.
    const load = (symbol) => {
      const r = ref.current;
      if (!r || !symbol) return Promise.resolve(null);
      const have = data.get(symbol);
      if (have?.promise) return have.promise;
      if (have?.ready) return Promise.resolve(have);
      const coin = marketOf(symbol);
      const g = gen;
      // A contract reads less: its day is 23 hours, its candles come from
      // Databento, and the browser carries them (21 Nov, "heavy").
      const futures = !!contractOf(symbol);
      const minuteFrom = Math.floor((r.cursor - (futures ? 10 : 30) * DAY) / 1800) * 1800;
      const to = Math.min(r.cursor + (futures ? 2 : 5) * DAY, latest());
      // A futures contract's daily candles: the two years around the replay,
      // never ten (read from hourly CME candles; 21 Nov, ten years ran the
      // function out of its limits). Their failure never costs the minutes: the
      // days are then built from the minutes and half hours (lib/replay).
      // The chart draws as soon as the minutes and half hours are in (21 Nov,
      // "Still blank": it waited minutes for the daily history); the days come
      // after, and until then are built from what is loaded (lib/replay).
      const promise = Promise.all([
        futures ? Promise.resolve([]) : fetchCandles(symbol, "1Day", r.start - 3650 * DAY, latest()),
        fetchCandles(symbol, "1Min", minuteFrom, to),
        fetchCandles(symbol, "30Min", minuteFrom - (futures ? 30 : coin ? 180 : 365) * DAY, minuteFrom).catch(() => [])
      ]).then(([days, minutes, context]) => ({
        symbol, ready: true, days, minutes, context: context.filter((b) => b.time + 1800 <= minuteFrom), loadedTo: reached(minutes, minuteFrom, to)
      })).catch((e) => ({ symbol, ready: false, error: e.message })).then((d) => {
        if (ref.current?.id === r.id && g === gen) {
          data.set(symbol, d);
          if (futures && d.ready && /Reading CME candles/.test(ref.current?.note || "")) patch({ note: null });
          bump();
        }
        return d;
      });
      if (futures) {
        fetchCandles(symbol, "1Day", r.start - 700 * DAY, Math.min(latest(), r.start + 30 * DAY)).then(async (days) => {
          await promise;
          const cur = data.get(symbol);
          if (!cur?.ready || ref.current?.id !== r.id || g !== gen || !days.length) return;
          data.set(symbol, { ...cur, days });
          bump();
          if (days.partial) patch({ note: `${symbol}: part of the daily history is still being read; it fills in on the next load.` });
        }).catch((e) => { if (ref.current?.id === r.id) patch({ note: `${symbol}: daily history not loaded (${e.message}); days are built from the minutes loaded.` }); });
      }
      data.set(symbol, { symbol, ready: false, promise });
      bump();
      return promise;
    };

    // A symbol's one-minute candles loaded through `through`, a week at a time.
    const ensure = async (symbol, through) => {
      let d = data.get(symbol);
      if (!d?.ready) d = await load(symbol);
      if (!d?.ready) return d;
      // No end but the newest data (1 Nov, the owner: "I move forward so there
      // should be no ranges").
      const end = latest();
      while (d.loadedTo < Math.min(through, end)) {
        const from = d.loadedTo;
        const to = Math.min(from + (contractOf(symbol) ? 2 : 7) * DAY, end);
        const more = await fetchCandles(symbol, "1Min", from, to);
        const cur = data.get(symbol);
        if (!cur?.ready) return cur;
        const upTo = reached(more, from, to);
        const lastT = cur.minutes.at(-1)?.time ?? 0;
        // Minutes older than the short intraday charts look back are let go,
        // kept as half-hour candles for the longer ones.
        const kept = rollMinutes(cur, (ref.current?.cursor ?? from) - (contractOf(symbol) ? 12 : 35) * DAY);
        d = { ...kept, minutes: [...kept.minutes, ...more.filter((m) => m.time > lastT)], loadedTo: upTo };
        data.set(symbol, d);
        // A read cut short with nothing new: stop for now, the next step asks again.
        if (upTo <= from) break;
      }
      return d;
    };

    // The minute buyers and sellers the strategies read (the Box fade's
    // delta): the saved CME trades, a UTC day at a time, read once; never
    // bought (8 Dec, "No automatic buying"). `missing`: days not saved.
    const flowCache = new Map();
    const strategyFlow = async (symbol, from, to) => {
      const days = [];
      for (let t = Math.floor(from / DAY) * DAY; t < to; t += DAY) days.push(new Date(t * 1000).toISOString().slice(0, 10));
      const kept = [];
      let missing = 0;
      for (const day of days) {
        const key = `${symbol}|${day}`;
        if (!flowCache.has(key)) {
          const r = await invokeFunction("terminal", { action: "futuresFlow", symbol, day }).catch(() => null);
          const f = r?.data;
          if (f && !f.error && f.status !== "later") flowCache.set(key, f.status === "missing" ? null : f);
          else if (!f || f.error) continue;
        }
        const f = flowCache.get(key);
        if (f) kept.push(f); else if (f === null) missing += 1;
      }
      return { flow: flowMap(kept), missing };
    };

    const lastPrice = (symbol, cursor = ref.current?.cursor) => {
      const d = data.get(symbol);
      const m = d?.minutes;
      if (!m) return null;
      const i = countBefore(m, cursor) - 1;
      // Seconds loaded: the last second traded (a minute's close may still be to come).
      if (secsAt(d, cursor)) {
        const j = secsBefore(d.secs, cursor) - 1;
        if (j >= 0 && (i < 0 || d.secs[j].time >= m[i].time)) return d.secs[j].close;
      }
      return i >= 0 ? m[i].close : null;
    };
    const priceOf = (symbol) => lastPrice(symbol);

    // Every symbol the clock must carry: those on screen, and those with a
    // practice position (their stop and take-profits keep working).
    const tracked = () => {
      const book = ref.current?.book || {};
      const challenge = !!ref.current?.challenge;
      return [...new Set([...watching.keys(), ...Object.keys(book).filter((s) => book[s].qty || book[s].orders?.length || (challenge && contractOf(s)))])];
    };

    // The stop and take-profits of one symbol against the minutes passed (a
    // share's in regular hours only, as the broker's orders), with a pop-up
    // for each fill.
    // ...and the practice orders at a price, minute by minute (a share's in
    // regular hours only, as the broker's).
    const working = (a) => (a.qty && (a.stop || a.targets.length)) || a.orders?.length;
    const runExits = (symbol, acct, passed) => {
      if (!working(acct) || !passed.length) return acct;
      const crypto = marketOf(symbol);
      let out = acct;
      for (const m of passed) {
        if (!crypto && !inSession(m.time)) continue;
        out = triggerExits(out, [m]);
        if (out.orders?.length) out = triggerOrders(out, m);
        if (!working(out)) break;
      }
      const WHAT = { target: "take-profit", stop: "stop", limit: "limit order", stoporder: "stop order" };
      out.trades.slice(acct.trades.length).forEach((t, i) => {
        const good = t.why === "target" || t.why === "limit";
        const exit = t.why === "target" || t.why === "stop";
        say({
          key: `rp${symbol}${t.time}-${i}`, tone: good ? "ok" : "muted", title: `${symbol}: practice ${WHAT[t.why] || "order"} filled${exit && !out.qty ? ", flat" : ""}`,
          detail: `${t.side === "sell" ? "Sold" : exit ? "Bought back" : "Bought"} ${sizeText(t.qty)} at ${pxFor(symbol, t.price)} · ${replayClock(t.time, crypto)} (replay)`
        });
      });
      return out;
    };
    // Notices for what the futures play did: each fill by a stop, a
    // take-profit or an order, and each roll, breach, lock or pass.
    const WHY = { target: "take-profit", stop: "stop", limit: "limit order", stoporder: "stop order", roll: "roll", breach: "challenge rule", flatby: "flat-by time" };
    const tellFutures = (was, book, events) => {
      for (const [s, a] of Object.entries(book)) {
        const before = was[s]?.trades.length || 0;
        a.trades.slice(before).forEach((t, i) => {
          if (t.why === "roll" || t.why === "breach" || t.why === "flatby") return;
          const good = t.why === "target" || t.why === "limit";
          say({ key: `rf${s}${t.time}-${i}`, tone: good ? "ok" : "muted", title: `${s}: practice ${WHY[t.why] || "order"} filled${!a.qty ? ", flat" : ""}`, detail: `${t.side === "sell" ? "Sold" : "Bought"} ${sizeText(t.qty)} at ${pxFor(s, t.price)} · ${replayClock(t.time, "cme")} (replay)` });
        });
      }
      for (const e of events) {
        const title = e.kind === "roll" ? `${e.symbol}: contract roll`
          : e.kind === "failed" ? "Challenge failed"
            : e.kind === "locked" ? "Challenge: locked for the day"
              : e.kind === "passed" ? "Challenge passed"
                : e.kind === "active" ? "Challenge: trading again"
                  : e.kind === "breach" ? `${e.symbol}: flattened by the challenge`
                    : e.kind === "flatby" ? `${e.symbol}: flattened at the flat-by time` : e.kind;
        say({ key: `rfe${e.kind}${e.symbol || ""}${e.time}`, tone: e.kind === "passed" || e.kind === "active" ? "ok" : e.kind === "roll" ? "muted" : "bad", title, detail: `${e.detail} · ${replayClock(e.time, "cme")} (replay)` });
      }
    };

    // The candle on the active chart that a fill at `cursor` is made in: the
    // prices it may be changed to.
    const candleRange = (symbol, cursor) => {
      const d = data.get(symbol);
      if (!d?.ready) return null;
      const coin = marketOf(symbol);
      if (isSeconds(active.interval) && secsAt(d, cursor)) {
        const step = SECOND_STEPS[active.interval];
        const start = (cursor - 1) - ((cursor - 1) % step);
        const c = secCandles(d.secs.slice(secsBefore(d.secs, start)), step, cursor).at(-1);
        return c && c.low > 0 && c.high >= c.low ? { low: c.low, high: c.high } : null;
      }
      const interval = REPLAY_INTERVALS.includes(active.interval) ? active.interval : "1Min";
      const c = replayCandles(d, interval, cursor, { crypto: coin, regular: !coin && active.regular }).at(-1);
      return c && c.low > 0 && c.high >= c.low ? { low: c.low, high: c.high } : null;
    };

    // The clock to `t`: every tracked symbol's minutes through it, and their
    // exits checked on the way.
    const advance = async (from, t, token = moveSeq) => {
      await Promise.all(tracked().map((s) => ensure(s, t).catch(() => null)));
      if (!ref.current || token !== moveSeq) return;
      let book = ref.current.book;
      const fMinutes = {};
      const fPrev = {};
      for (const [s, acct] of Object.entries(book)) {
        const m = data.get(s)?.minutes;
        if (!m) continue;
        if (contractOf(s)) {
          // Seconds loaded for the whole span: the stops and take-profits meet
          // the market second by second (a minute's high may come after the moment).
          const d = data.get(s);
          const fine = secsBetween(d?.secs, d?.secDays || new Set(), from, t);
          if (fine) {
            fMinutes[s] = fine;
            fPrev[s] = d.secs[secsBefore(d.secs, from) - 1] || null;
            continue;
          }
          const i = countBefore(m, from);
          fMinutes[s] = m.slice(i, countBefore(m, t));
          fPrev[s] = m[i - 1] || null;
          continue;
        }
        const out = runExits(s, acct, m.slice(countBefore(m, from), countBefore(m, t)));
        if (out !== acct) book = { ...book, [s]: out };
      }
      let challenge = ref.current.challenge || null;
      if (Object.keys(fMinutes).length) {
        const was = book;
        const played = playFutures({ book, minutes: fMinutes, prev: fPrev, challenge });
        book = played.book;
        challenge = played.challenge;
        tellFutures(was, book, played.events);
      }
      patch({ cursor: t, book, challenge, loading: false, note: null });
    };

    // Going back: a symbol whose minutes do not reach five days before the
    // new moment is read again from there (the half-hour candles carry the
    // longer charts further back), so a step or two back needs no new read.
    const rewind = (t) => {
      gen += 1;
      for (const [s, d] of data) {
        const first = d.minutes?.[0]?.time;
        if (!d.ready || first === undefined || first > t - 5 * DAY) data.delete(s);
      }
      for (const [s, d] of data) {
        // Kept, but nothing after the new moment's minutes may be missing.
        if (d.loadedTo < t) data.delete(s);
      }
      // moveId: the charts bring the new moment to their right edge.
      patch({ cursor: t, loading: false, moveId: (ref.current?.moveId || 0) + 1 });
      tracked().forEach((s) => load(s));
      bump();
    };

    // The replay as kept with the account: where it stands, its practice
    // book and what that book is worth at its moment.
    const snapshot = (running) => {
      const r = ref.current;
      const value = bookValue(r.book, priceOf, startOf(r));
      const fills = Object.values(r.book).reduce((n, a) => n + a.trades.length, 0);
      return {
        id: r.id, name: r.name, symbol: active.symbol || r.symbol, crypto: r.crypto || false, start: r.start, end: r.end, cursor: r.cursor, at: r.at,
        unit: r.unit, speed: r.speed, book: r.book, savedAt: Date.now(), running, challenge: r.challenge || null,
        // Fills cancelled on purpose, so the account's copy knows a smaller
        // book is meant (functions/_shared/replayKeep).
        cancelled: r.cancelled || 0,
        // Each symbol's replay price then, for what is still open when read later.
        prices: Object.fromEntries(Object.keys(r.book).map((s) => [s, lastPrice(s)])),
        summary: { equity: value.equity, realized: value.realized, unrealized: value.unrealized, fills }
      };
    };
    // When this page last saved each replay, to tell a newer copy saved from
    // another window or device.
    const wrote = new Map();
    const keep = (snap) => {
      wrote.set(snap.id, snap.savedAt);
      savePref(`replay:${snap.id}`, snap);
      // Never let go of by itself (1 Nov, the owner: "save the results. So
      // it doesn't go away ... whenever I needed to revise them"): only a
      // delete pressed and confirmed takes one away.
      setSaved((list) => [snap, ...(list || []).filter((x) => x.id !== snap.id)].sort((a, b) => b.savedAt - a.savedAt));
    };


    const say$ = {
      noPrice: (symbol) => say({ key: "rpx", tone: "bad", title: `No replay price for ${symbol} yet`, detail: data.get(symbol)?.error || "Its candles are loading, or it had not traded by this moment. Step forward once." })
    };

    const setAcct = (symbol, acct) => patch({ book: { ...ref.current.book, [symbol]: acct } });
    // A fill by hand on a contract in a challenge: its trade date counts as traded.
    const tradedNow = (r, symbol) => {
      if (r?.challenge && contractOf(symbol)) patch({ challenge: noteFill(ref.current.challenge, r.cursor - 1) });
    };
    // A challenge worked out again from the fills (lib/futuresPlay
    // rebuildChallenge), after a fill is repriced or cancelled, or the replay
    // goes back (21 Nov, the owner: fills are changed while practising, and
    // nothing in the replay is held back from him; never block these).
    const rebuilt = (challenge, book, upTo = Infinity) => (challenge ? rebuildChallenge(challenge.rules, book, upTo) : null);
    // A symbol's practice account, a futures contract's new one with the
    // commission set in the Futures settings (none when left blank).
    const acctFor = (book, symbol) => {
      if (book[symbol]) return book[symbol];
      const a = acctIn(book, symbol);
      if (!a.mult) return a;
      const f = futuresRef?.current || {};
      const fee = contractOf(symbol).micro ? f.feeMicro : f.feeFull;
      return { ...a, fee: Number.isFinite(fee) && fee >= 0 ? fee : 0 };
    };
    // Whether an order on a futures contract may go in under the challenge:
    // refused while locked, failed or passed, past the flat-by time when it
    // would add, and over the contract limit.
    const challengeRefusal = (r, symbol, side, qty) => {
      if (!r?.challenge || !contractOf(symbol)) return null;
      const positions = Object.entries(r.book).filter(([s, a]) => contractOf(s) && a.qty).map(([s, a]) => ({ root: contractOf(s).root, qty: a.qty }));
      const held = heldContracts(positions, r.challenge.rules);
      const mine = positions.find((p) => p.root === contractOf(symbol).root)?.qty || 0;
      const next = mine + (side === "buy" ? qty : -qty);
      // Working orders count as if they filled: an order cannot be placed that, with
      // the ones already waiting, could take the book past the limit.
      const waiting = Object.entries(r.book).filter(([s]) => contractOf(s)).flatMap(([s, a]) => (a.orders || []).map((o) => ({ root: contractOf(s).root, qty: o.qty })));
      const after = heldContracts([...positions.filter((p) => p.root !== contractOf(symbol).root), { root: contractOf(symbol).root, qty: next }, ...waiting], r.challenge.rules);
      const { minutes } = nyClock(r.cursor - 1);
      const ok = canOrder(r.challenge.state, r.challenge.rules, { after, held, minutes });
      return ok.ok ? null : ok.reason;
    };

    const self = {
      data, priceOf, lastPrice,
      dataFor: (symbol) => data.get(symbol),

      // A new replay: `form` { from, at } (lib/replay replayMoment says where
      // "open", "close" or a time puts it); `meta` { symbol, name }. It runs
      // on as far as the market data goes; `end` is that moment, for news.
      start(form, coin, meta = {}) {
        const at = form.at || "open";
        const start = Math.max(EARLIEST, Math.min(replayMoment(form.from, at, coin), latest()));
        const end = latest();
        move();
        data.clear();
        gaps.clear();
        if (ref.current?.gap) patch({ gap: null });
        gen += 1;
        setLast(null);
        const id = `R${Date.now().toString(36).toUpperCase()}`;
        const name = meta.name || `${meta.symbol || "Replay"} from ${dayWords(form.from)}${meta.challenge ? " · challenge" : ""}`;
        // A challenge: the rules as they were set when it started, for the whole replay.
        const challenge = meta.challenge ? { rules: meta.challenge, state: newChallenge(meta.challenge) } : null;
        patch({ id, name, symbol: meta.symbol || null, crypto: coin, start, end, cursor: start, at, playing: false, unit: "candle", speed: 1, loading: false, note: null, book: {}, cancelled: 0, moveId: 1, challenge });
        tracked().forEach((s) => load(s));
        bump();
        keep(snapshot(true));
      },
      // A replay kept with the account, where it was left, its practice book
      // as it stood. Returns the symbol it was on, for the chart.
      resume(kept) {
        if (!kept?.id) return null;
        // The replay running, if another: kept as it stands first.
        if (ref.current && ref.current.id !== kept.id) keep(snapshot(false));
        wrote.set(kept.id, Math.max(wrote.get(kept.id) || 0, kept.savedAt || 0));
        move();
        data.clear();
        gaps.clear();
        if (ref.current?.gap) patch({ gap: null });
        gen += 1;
        setLast(null);
        const end = latest();
        patch({
          id: kept.id, name: kept.name, symbol: kept.symbol, crypto: kept.crypto || false, start: kept.start, end, cursor: kept.cursor, at: kept.at || "open",
          playing: false, unit: kept.unit || "candle", speed: kept.speed || 1, loading: false, book: kept.book || {}, cancelled: kept.cancelled || 0, moveId: 1, challenge: kept.challenge || null,
          note: `Continued where you left it, ${replayClock(kept.cursor, kept.crypto || false)}.`
        });
        tracked().forEach((s) => load(s));
        bump();
        return kept.symbol;
      },
      // Leaving: kept with the account to continue later and read in Replay
      // results, and its results stay on screen.
      exit() {
        const r = ref.current;
        if (!r) return;
        // Nothing traded: no results to keep, so no empty entry in the list.
        if (Object.values(r.book).some((a) => a.trades.length)) keep(snapshot(false));
        else self.remove(r.id, false);
        flushPrefs();
        move();
        const prices = Object.fromEntries(Object.keys(r.book).map((s) => [s, lastPrice(s)]));
        if (Object.keys(r.book).length) setLast({ id: r.id, book: r.book, prices, start: r.start, end: r.cursor, challenge: r.challenge || null });
        ref.current = null;
        setSession(null);
        data.clear();
        gaps.clear();
        if (ref.current?.gap) patch({ gap: null });
        gen += 1;
        bump();
      },
      // Starting over keeps what was done: the replay so far stays saved as
      // it was, and the new run is saved on its own (1 Nov: "many days I
      // already finished because of this silly design": a start over beside
      // Play, with no question, cleared the practice book).
      restart() {
        const r = ref.current;
        if (!r) return;
        // Nothing traded yet: the same replay, back to its start.
        const traded = Object.values(r.book).some((a) => a.trades.length);
        if (traded) keep(snapshot(false));
        move();
        // A challenge starts again too, under the same rules.
        const challenge = r.challenge ? { rules: r.challenge.rules, state: newChallenge(r.challenge.rules) } : null;
        if (traded) patch({ id: `R${Date.now().toString(36).toUpperCase()}`, name: `${String(r.name || "Replay").replace(/ \(again\)$/, "")} (again)`, playing: false, book: {}, cancelled: 0, challenge, note: "Started over: the replay before is kept in Replay results." });
        else patch({ playing: false, book: {}, challenge, note: null });
        rewind(r.start);
        keep(snapshot(true));
      },
      // The replay running, brought up to date if it was saved from another
      // window or device after this page last saved it.
      async freshen() {
        const r = ref.current;
        if (!r?.id) return;
        const key = `replay:${r.id}`;
        const got = await readPrefs([key]).catch(() => null);
        const kept = got?.[key];
        if (!kept || kept.deleted || ref.current?.id !== r.id || !(kept.savedAt > (wrote.get(r.id) || 0))) return;
        self.resume(kept);
        patch({ note: `Brought up to date from your other window: ${replayClock(kept.cursor, kept.crypto || false)}.` });
      },
      // Whether a replay is running, at once (before the page draws again).
      on() { return !!ref.current; },
      // Kept now (the timer does this every two seconds while it runs).
      save(running = true) { if (ref.current) keep(snapshot(running)); },
      // A saved replay renamed, running or not.
      renameSaved(id, name) {
        const k = (savedRef.current || []).find((x) => x.id === id);
        const clean = String(name || "").slice(0, 80);
        if (!k || !clean.trim()) return;
        if (ref.current?.id === id) patch({ name: clean });
        else keep({ ...k, name: clean });
      },
      rename(name) { if (ref.current) patch({ name: String(name || "").slice(0, 80) }); },
      // A kept replay deleted from the account. `sure`: deleted by hand and
      // confirmed; otherwise the account keeps it if it has practice fills.
      remove(id, sure = true) {
        savePref(`replay:${id}`, sure ? { deleted: true, confirmed: true } : { deleted: true });
        setSaved((list) => (list || []).filter((x) => x.id !== id));
      },
      // The kept replays, read from the account.
      async readSaved() {
        const r = await invokeFunction("terminal", { action: "prefs", op: "get", prefix: "replay:" }).catch(() => null);
        const list = Object.values(r?.data?.prefs || {}).map((p) => p.value).filter((v) => v && !v.deleted && v.id && v.cursor)
          .sort((a, b) => b.savedAt - a.savedAt);
        setSaved((now) => {
          // What this page saved since is newer than what was read.
          const mine = new Map((now || []).map((x) => [x.id, x]));
          return list.map((x) => (mine.get(x.id)?.savedAt > x.savedAt ? mine.get(x.id) : x));
        });
      },
      // The missing days' price, asked of Databento (free): only on the owner's press.
      async gapPrice() {
        const g = ref.current?.gap;
        if (!g) return;
        patch({ gap: { ...g, status: "pricing", error: null } });
        const r = await invokeFunction("terminal", { action: "futuresGap", mode: "price", symbol: g.symbol, ranges: gapRanges(g.symbol) }).catch((e) => ({ data: { error: String(e?.message || e) } }));
        const d = r?.data;
        if (ref.current?.gap?.symbol !== g.symbol) return;
        if (!d || d.error) { patch({ gap: { ...g, status: "missing", error: d?.error || "The price could not be read." } }); return; }
        if (!d.days) { gaps.delete(g.symbol); patch({ gap: null }); return; }
        patch({ gap: { ...g, days: d.days, status: "priced", usd: d.usd, error: null } });
      },
      // Buys the missing days at the price shown (the server refuses a higher
      // one), a part at a time, then reads the symbol's candles again.
      async gapBuy() {
        const g = ref.current?.gap;
        if (!g || g.status !== "priced") return;
        patch({ gap: { ...g, status: "buying", error: null } });
        let d = null;
        for (let i = 0; i < 40; i++) {
          const r = await invokeFunction("terminal", { action: "futuresGap", mode: "buy", maxUsd: g.usd, symbol: g.symbol, ranges: gapRanges(g.symbol) }).catch((e) => ({ data: { error: String(e?.message || e) } }));
          d = r?.data;
          if (!d || d.error || d.note || d.done) break;
        }
        if (!ref.current) return;
        if (!d || d.error || d.note) { patch({ gap: { ...g, status: "priced", error: d?.error || d?.note || "The days could not be bought." } }); return; }
        if (!d.done) { patch({ gap: { ...g, status: "missing", error: "Part bought; check the price of the rest." } }); return; }
        gaps.delete(g.symbol);
        data.delete(g.symbol);
        patch({ gap: null, note: `Bought and saved ${g.days} day${g.days === 1 ? "" : "s"} of ${g.symbol} ($${Number(g.usd).toFixed(2)}).` });
        bump();
        load(g.symbol);
      },
      // A seconds chart on screen for `symbol`: its seconds read for the moment.
      wantSecs(symbol) { if (ref.current && contractOf(symbol)) loadSecs(symbol); },
      // The hours the charts draw, from the Terminal's setting.
      setHours(w) { hours = w || null; },
      toggle() { if (ref.current) patch({ playing: !ref.current.playing, note: null }); },
      setUnit(unit) { patch({ unit }); },
      setSpeed(speed) { patch({ speed }); },
      // The chart a "1 candle" step follows: the one last clicked.
      setActive(a) { Object.assign(active, a); },
      // A chart showing `symbol` during the replay; the returned function lets go.
      watch(symbol) {
        watching.set(symbol, (watching.get(symbol) || 0) + 1);
        if (ref.current) load(symbol);
        return () => {
          const n = (watching.get(symbol) || 1) - 1;
          if (n) watching.set(symbol, n); else watching.delete(symbol);
        };
      },

      // One step: to the end of the next candle of the step unit, on the
      // active chart's symbol.
      async step() {
        const r = ref.current;
        if (!r || stepping) return false;
        stepping = true;
        const token = moveSeq;
        try {
          const symbol = active.symbol || tracked()[0];
          if (!symbol) throw new Error("Open a chart to step through.");
          const coin = marketOf(symbol);
          const unit = r.unit === "candle" ? active.interval : r.unit;
          const opts = { crypto: coin, regular: !coin && active.regular };
          let d = await ensure(symbol, r.cursor);
          if (!d?.ready) throw new Error(d?.error || `No candles for ${symbol}.`);
          // A contract's seconds chart: to the end of the next seconds candle that traded.
          if (isSeconds(unit) && contractOf(symbol)) {
            const len = SECOND_STEPS[unit];
            let at = r.cursor;
            let next = null;
            for (let k = 0; k < 12 && next === null; k++) {
              if (hours) at = nextOpen(at, hours);
              d = await loadSecDay(symbol, secDay(at));
              if (token !== moveSeq) return false;
              if (d?.secNone?.has(secDay(at))) throw new Error(`No seconds kept for ${secDay(at)}: the seconds charts cover the days whose CME trades are saved. Use a minute chart here.`);
              const n = d?.secs ? nextSecCursor(d.secs, len, at) : null;
              // Nothing more that day: the next day's first second.
              if (n === null || secDay(n - 1) !== secDay(at)) { at = Math.floor(at / 86400) * 86400 + 86400; if (at > latest()) break; continue; }
              if (hours && !candleInHours(n - len, len, hours)) { at = n; continue; }
              next = n;
            }
            if (next === null || next > latest() + 60) {
              patch({ playing: false, loading: false, note: "No later seconds kept." });
              return false;
            }
            await ensure(symbol, next);
            if (token !== moveSeq) return false;
            await advance(r.cursor, next, token);
            return token === moveSeq;
          }
          let next = nextDrawn(d, unit, r.cursor, opts, hours);
          if ((next === null || next > d.loadedTo) && d.loadedTo < latest()) {
            patch({ loading: true });
            d = await ensure(symbol, next ?? d.loadedTo + 7 * DAY);
            next = nextDrawn(d, unit, r.cursor, opts, hours);
          }
          if (next !== null && next > d.loadedTo) d = await ensure(symbol, next);
          if (next === null || next > latest() + 60) {
            patch({ playing: false, loading: false, note: "This is the newest candle there is: market data here runs 15 minutes behind." });
            return false;
          }
          if (token !== moveSeq) return false;
          await advance(r.cursor, next, token);
          return token === moveSeq;
        } catch (e) {
          if (token === moveSeq) patch({ playing: false, loading: false, note: e.message });
          return false;
        } finally {
          stepping = false;
        }
      },
      // To a date, at its open, its close or a time (`at`; the replay's own
      // when not given): the date is always on the chart. Any date back to
      // 2016, before the replay's start too, and past its end up to fifteen
      // minutes ago. Forward with a practice stop or take-profit working, the
      // minutes between are played through so they can fill; otherwise, and
      // always going back, the charts are read again at the new moment.
      async jump(date, atIn) {
        const r = ref.current;
        if (!r || !date) return;
        const token = move();
        const coin = marketOf(active.symbol || r.symbol || "");
        const at = atIn || r.at || "open";
        const t = Math.max(EARLIEST, Math.min(replayMoment(date, at, coin), latest()));
        const end = latest();
        // A contract held plays through too: its rolls and the challenge's rules act on the way.
        const exits = Object.entries(r.book).some(([s, a]) => (a.qty && (a.stop || a.targets.length || contractOf(s))) || a.orders?.length);
        // A challenge only moves forward, and only as far as it can be played through.
        patch({ playing: false, at, end, note: null });
        try {
          if (t > r.cursor && exits && t - r.cursor <= 62 * DAY) {
            patch({ loading: true, note: `Playing through to ${replayClock(t, coin)}, so your practice stop and take-profits can fill on the way…` });
            await advance(r.cursor, t, token);
            if (token === moveSeq) patch({ moveId: (ref.current?.moveId || 0) + 1, note: null });
          } else {
            rewind(t);
            // Back: the challenge as it stood at the new moment, from the fills before it.
            if (t < r.cursor && r.challenge) patch({ challenge: rebuilt(r.challenge, r.book, t) });
            if (t < r.cursor && Object.keys(r.book).length) patch({ note: "Went back: the practice account keeps its trades." });
            else if (t > r.cursor && exits) patch({ note: "Jumped more than two months: your practice stop and take-profits were not played through." });
          }
          if (token === moveSeq && replayDate(t, coin) !== date) {
            patch({ note: `${dayWords(date)} is before 2016 or not yet in the data: at ${replayClock(t, coin)}.` });
          }
        } catch (e) { if (token === moveSeq) patch({ loading: false, note: e.message }); }
      },

      // Forward to the next signal of the ticked strategies (14 Dec, the
      // owner: "whenever the signal shows up, it stops"): the minutes ahead
      // are read and searched, and the replay goes to the close of the
      // signal's minute, the first moment it could be seen live. Practice
      // stops and take-profits fill on the way. Returns the signal, or null.
      async toSignal(symbolIn, picks) {
        const r = ref.current;
        if (!r) return null;
        const symbol = symbolIn || active.symbol || tracked()[0];
        if (!symbol) { patch({ note: "Open a chart to look for signals." }); return null; }
        if (!STRATEGY_IDS.some((id) => picks?.[id]?.on)) { patch({ note: "Tick a strategy first, under Strategies." }); return null; }
        const token = move();
        const start = r.cursor;
        patch({ playing: false, loading: true, note: "Looking for the next signal…" });
        try {
          const wantFlow = !!contractOf(symbol) && STRATEGY_IDS.some((id) => picks[id]?.on && STRATEGIES[id].flow);
          let through = start + 2 * DAY;
          let noFlow = 0;
          // Up to two months ahead, two days at a time.
          for (let k = 0; k < 31; k++) {
            const d = await ensure(symbol, through);
            if (token !== moveSeq) return null;
            if (!d?.ready) throw new Error(d?.error || `No candles for ${symbol}.`);
            const m = d.minutes.slice(countBefore(d.minutes, start - DAY));
            const closed = m.filter((b) => b.time + 60 <= d.loadedTo);
            let flow = null;
            if (wantFlow) {
              const got = await strategyFlow(symbol, start - DAY, d.loadedTo);
              if (token !== moveSeq) return null;
              flow = got.flow;
              noFlow = got.missing;
            }
            const s = nextSignal(pickedSignals(picks, closed, flow), start);
            if (s) {
              const t = s.time + 60;
              const exits = Object.values(ref.current.book).some((a) => a.qty || a.orders?.length);
              if (exits || t - start <= 3 * DAY) {
                await advance(start, t, token);
                if (token === moveSeq) patch({ moveId: (ref.current?.moveId || 0) + 1, note: null });
              } else rewind(t);
              return token === moveSeq ? s : null;
            }
            if (d.loadedTo >= latest() - 60) break;
            through = d.loadedTo + 2 * DAY;
          }
          if (token === moveSeq) {
            patch({ loading: false, note: `No signal ahead${noFlow ? ` (${noFlow} day${noFlow > 1 ? "s" : ""} without saved CME trades: the Box fade needs them)` : ""}. Try another session or strategy.` });
          }
          return null;
        } catch (e) {
          if (token === moveSeq) patch({ loading: false, note: e.message });
          return null;
        }
      },

      // One step back: the last candle of the step unit on the active chart
      // taken off, so the one before it is the last on screen.
      async stepBack() {
        const r = ref.current;
        if (!r || stepping) return false;
        stepping = true;
        try {
          const symbol = active.symbol || tracked()[0];
          if (!symbol) throw new Error("Open a chart to step through.");
          const coin = marketOf(symbol);
          const unit = r.unit === "candle" ? active.interval : r.unit;
          let d = data.get(symbol)?.ready ? data.get(symbol) : await load(symbol);
          if (!d?.ready) throw new Error(d?.error || `No candles for ${symbol}.`);
          if (isSeconds(unit) && contractOf(symbol)) {
            const len = SECOND_STEPS[unit];
            d = await loadSecs(symbol, r.cursor);
            let t = d?.secs ? prevSecCursor(d.secs, len, r.cursor) : null;
            for (let k = 0; k < 20000 && hours && t !== null && !candleInHours(t - len, len, hours); k++) {
              const back = prevSecCursor(d.secs, len, t);
              if (back === null || back >= t) break;
              t = back;
            }
            t = Math.max(EARLIEST, t ?? r.cursor - len);
            if (!(t < r.cursor)) return false;
            move();
            patch({ playing: false, cursor: t, moveId: ref.current?.moveId || 0 });
            if (r.challenge) patch({ challenge: rebuilt(r.challenge, r.book, t) });
            patch({ note: Object.keys(r.book).length ? "One candle back: the practice account keeps its trades." : null });
            return true;
          }
          // Nothing loaded before it: one candle's length back, read from there.
          const t = Math.max(EARLIEST, prevDrawn(d, unit, r.cursor, { crypto: coin, regular: !coin && active.regular }, hours) ?? r.cursor - stepSeconds(unit));
          if (!(t < r.cursor)) return false;
          move();
          patch({ playing: false });
          rewind(t);
          if (r.challenge) patch({ challenge: rebuilt(r.challenge, r.book, t) });
          patch({ note: Object.keys(r.book).length ? "One candle back: the practice account keeps its trades." : null });
          return true;
        } catch (e) {
          patch({ playing: false, loading: false, note: e.message });
          return false;
        } finally {
          stepping = false;
        }
      },

      // ---------- the practice book ----------
      value() { return ref.current ? bookValue(ref.current.book, priceOf, startOf(ref.current)) : null; },
      // The challenge's figures now: closed balance, equity, contracts held.
      challengeNow() {
        const r = ref.current;
        if (!r?.challenge) return null;
        return { ...r.challenge, figures: futuresFigures(r.book, r.challenge.rules.accountSize, (s) => lastPrice(s)) };
      },
      // A practice buy or sell: at the price now, or with `at` an order at
      // that price, working until the replay reaches it.
      trade(symbol, side, qty, why = "", at = null) {
        const r = ref.current;
        const price = lastPrice(symbol);
        if (!r) return;
        if (!price) { say$.noPrice(symbol); return; }
        if (!(qty > 0)) return;
        if (contractOf(symbol) && !Number.isInteger(qty)) { say({ key: "rpq", tone: "bad", title: "Practice order not placed", detail: "Futures contracts come whole." }); return; }
        const refused = challengeRefusal(r, symbol, side, qty);
        if (refused) { say({ key: "rpch", tone: "bad", title: "Challenge: order refused", detail: refused }); return; }
        if (at > 0 && Math.abs(at - price) > 1e-9) {
          // A price the candle on screen traded at fills now, at that price
          // (2 Nov: "I sold 30 ... and I bought again. It should be closed
          // when I bought"); only one it did not reach waits as an order.
          const range = candleRange(symbol, r.cursor);
          if (range && at >= range.low - 1e-9 && at <= range.high + 1e-9) {
            setAcct(symbol, practiceFill(acctFor(r.book, symbol), { side, qty, price: at, time: r.cursor - 1, why, range }));
            tradedNow(r, symbol);
            say({ key: `rp${Date.now()}`, tone: "ok", title: `Practice: ${side === "buy" ? "bought" : "sold"} ${sizeText(qty)} ${symbol} at ${pxFor(symbol, at)}`, detail: `Filled now: this candle traded from ${pxFor(symbol, range.low)} to ${pxFor(symbol, range.high)}. Replay only.` });
            return;
          }
          const out = addOrder(acctFor(r.book, symbol), { side, qty, price: at }, price);
          if (out.reason) { say({ key: "rpo", tone: "bad", title: "Practice order not placed", detail: out.reason }); return; }
          setAcct(symbol, out.acct);
          say({ key: `rpo${Date.now()}`, tone: "ok", title: `Practice ${side} ${out.kind} ${sizeText(qty)} ${symbol} at ${pxFor(symbol, at)}: waiting`, detail: `${range ? `This candle traded ${pxFor(symbol, range.low)} to ${pxFor(symbol, range.high)}, not ${pxFor(symbol, at)}, so it` : "It"} fills when the replay reaches ${pxFor(symbol, at)}${marketOf(symbol) ? "" : " in regular hours"}. Cancel it under Practice ▸ Working orders.` });
          return;
        }
        setAcct(symbol, practiceFill(acctFor(r.book, symbol), { side, qty, price, time: r.cursor - 1, why, range: candleRange(symbol, r.cursor) }));
        tradedNow(r, symbol);
        say({ key: `rp${Date.now()}`, tone: "ok", title: `Practice: ${side === "buy" ? "bought" : "sold"} ${sizeText(qty)} ${symbol} at ${pxFor(symbol, price)}`, detail: "Replay only. To fill at another price in that candle, change it under Practice ▸ fills." });
      },
      // The low and high of the candle on screen now: a price inside fills at once.
      rangeNow(symbol) { return ref.current ? candleRange(symbol, ref.current.cursor) : null; },
      cancelOrder(symbol, id) {
        const r = ref.current;
        if (!r) return;
        setAcct(symbol, cancelOrder(acctFor(r.book, symbol), id));
      },
      // A practice fill at another price in its candle (lib/replay
      // repriceFill): in the replay running, or the last one left and its
      // saved copy.
      repriceFill(symbol, index, price) {
        const r = ref.current;
        const book = r ? r.book : lastRef.current?.book;
        if (!book?.[symbol]) return false;
        const out = repriceFill(book[symbol], index, price);
        if (out.reason) { say({ key: "rpre", tone: "bad", title: "Price not changed", detail: out.reason }); return false; }
        const t = book[symbol].trades[index];
        say({ key: `rpre${symbol}${t.time}`, tone: "ok", title: `${symbol}: practice ${t.side === "buy" ? "buy" : "sale"} now at ${pxFor(symbol, price)}`, detail: `Was ${pxFor(symbol, t.was ?? t.price)}. The position, P&L and statistics follow.` });
        if (r) {
          const nextBook = { ...r.book, [symbol]: out.acct };
          patch({ book: nextBook, ...(r.challenge && contractOf(symbol) ? { challenge: rebuilt(r.challenge, nextBook) } : {}) });
          return true;
        }
        const was = lastRef.current;
        const nextBook = { ...was.book, [symbol]: out.acct };
        setLast({ ...was, book: nextBook, ...(was.challenge && contractOf(symbol) ? { challenge: rebuilt(was.challenge, nextBook) } : {}) });
        const kept = (savedRef.current || []).find((k) => k.id === was.id);
        if (kept) {
          const value = bookValue(nextBook, (s) => was.prices[s] ?? null, startOf(was));
          const fills = Object.values(nextBook).reduce((n, a) => n + a.trades.length, 0);
          keep({ ...kept, book: nextBook, savedAt: Date.now(), summary: { equity: value.equity, realized: value.realized, unrealized: value.unrealized, fills } });
        }
        return true;
      },
      flatten(symbol, pct = 100, why = "") {
        const q = acctIn(ref.current?.book || {}, symbol).qty;
        if (!q) return;
        let n = Math.abs(q) * pct / 100;
        if (marketOf(symbol) !== true && pct < 100) n = Math.floor(n);
        self.trade(symbol, q > 0 ? "sell" : "buy", n, why);
      },
      // The stop (kind "stop") or one take-profit for the whole position in
      // place of any others ("target", the hotkey's); null removes it.
      setExit(symbol, kind, price) {
        const r = ref.current;
        if (!r) return;
        const name = kind === "stop" ? "stop" : "take-profit";
        const out = practiceExit(acctFor(r.book, symbol), kind, price, lastPrice(symbol));
        if (out.reason) { say({ key: `rp${kind}`, tone: "bad", title: `Practice ${name} not set`, detail: out.reason }); return; }
        setAcct(symbol, out.acct);
        say(price === null
          ? { key: `rp${kind}`, tone: "muted", title: `${symbol}: practice ${name} removed`, detail: "Replay only." }
          : { key: `rp${kind}`, tone: "ok", title: [`${symbol}: practice ${name} at ${pxFor(symbol, price)}`, exitOutcome(out.acct, price)?.text, kind === "stop" ? stopVsTarget(out.acct) : ""].filter(Boolean).join(" · "), detail: "For the whole position, before fees; it fills by itself when the replay gets there. Replay only." });
      },
      // A take-profit for part of the position: its price, and its size as
      // typed (blank for all that is left, "50%", or a number).
      addTarget(symbol, price, sizeText_) {
        const r = ref.current;
        if (!r) return false;
        const acct = acctFor(r.book, symbol);
        const size = targetSize(sizeText_, acct.qty, marketOf(symbol));
        const out = size.reason ? size : addTarget(acct, { price, qty: size.qty }, lastPrice(symbol));
        if (out.reason) { say({ key: "rptarget", tone: "bad", title: "Practice take-profit not set", detail: out.reason }); return false; }
        setAcct(symbol, out.acct);
        say({ key: "rptarget", tone: "ok", title: `${symbol}: practice take-profit at ${pxFor(symbol, price)}`, detail: `${size.qty === null ? "For all that is left" : `For ${sizeText(size.qty)}`} when it fills; it fills by itself when the replay gets there. Replay only.` });
        return true;
      },
      // A take-profit dragged out on the chart: all at first, then splitting
      // what is left (lib/replay newTargetSize); its size changed after (resizeTarget).
      addTargetAt(symbol, price) {
        const r = ref.current;
        if (!r) return false;
        const acct = acctFor(r.book, symbol);
        const size = newTargetSize(acct, marketOf(symbol) !== true);
        if (!size) { say({ key: "rptarget", tone: "bad", title: "Practice take-profit not set", detail: "The take-profits already cover the whole position: make one smaller first (tap its TP handle)." }); return false; }
        const out = addTarget(acct, { price, qty: size.qty }, lastPrice(symbol));
        if (out.reason) { say({ key: "rptarget", tone: "bad", title: "Practice take-profit not set", detail: out.reason }); return false; }
        setAcct(symbol, out.acct);
        const runner = runnerOf(out.acct);
        say({ key: "rptarget", tone: "ok", title: [`${symbol}: practice take-profit at ${pxFor(symbol, price)}`, targetVsStop(out.acct, price)].filter(Boolean).join(" · "),
          detail: `${size.qty === null ? "For all that is left" : `For ${sizeText(size.qty)} of ${sizeText(Math.abs(out.acct.qty))}`}${runner ? `; ${sizeText(runner)} left to run, with no take-profit` : ""}. Tap its TP handle to change how many. Replay only.` });
        return true;
      },
      // How many a take-profit closes (8 Dec, the owner: "something it can
      // control how many contracts I want to take profit at this point").
      resizeTarget(symbol, id, qty) {
        const r = ref.current;
        if (!r) return false;
        const out = resizeTarget(acctFor(r.book, symbol), id, qty);
        if (out.reason) { say({ key: "rptarget", tone: "bad", title: "Practice take-profit not changed", detail: out.reason }); return false; }
        setAcct(symbol, out.acct);
        return true;
      },
      removeTarget(symbol, id) { if (ref.current) setAcct(symbol, removeTarget(acctIn(ref.current.book, symbol), id)); },
      // A take-profit dragged on the chart to another price, its size kept.
      moveTarget(symbol, id, price) {
        const r = ref.current;
        if (!r) return;
        const out = moveTarget(acctFor(r.book, symbol), id, price, lastPrice(symbol));
        if (out.reason) { say({ key: "rptarget", tone: "bad", title: "Practice take-profit not moved", detail: out.reason }); return; }
        setAcct(symbol, out.acct);
        const t = out.acct.targets.find((x) => x.id === id);
        say({ key: "rptarget", tone: "ok", title: `${symbol}: practice take-profit moved to ${pxFor(symbol, t.price)}`, detail: "Replay only." });
      },
      // A practice fill taken back (lib/replay cancelFill): from the replay
      // running, or from the last one left, and from the replay as saved.
      cancelFill(symbol, index) {
        const r = ref.current;
        if (r) {
          const acct = acctFor(r.book, symbol);
          const t = acct.trades[index];
          if (!t) return;
          const nextBook = { ...r.book, [symbol]: cancelFill(acct, index) };
          patch({ book: nextBook, cancelled: (r.cancelled || 0) + 1, ...(r.challenge && contractOf(symbol) ? { challenge: rebuilt(r.challenge, nextBook) } : {}) });
          say({ key: `rpcancel${symbol}${t.time}`, tone: "muted", title: `${symbol}: practice ${t.side === "buy" ? "buy" : "sale"} cancelled`, detail: `${sizeText(t.qty)} at ${pxFor(symbol, t.price)} is gone from the position, the P&L and the statistics.` });
          return;
        }
        const was = lastRef.current;
        if (!was?.book?.[symbol]?.trades[index]) return;
        const book = { ...was.book, [symbol]: cancelFill(was.book[symbol], index) };
        setLast({ ...was, book, ...(was.challenge && contractOf(symbol) ? { challenge: rebuilt(was.challenge, book) } : {}) });
        const kept = (savedRef.current || []).find((k) => k.id === was.id);
        if (kept) {
          const value = bookValue(book, (s) => was.prices[s] ?? null, startOf(was));
          const fills = Object.values(book).reduce((n, a) => n + a.trades.length, 0);
          keep({ ...kept, book, cancelled: (kept.cancelled || 0) + 1, savedAt: Date.now(), summary: { equity: value.equity, realized: value.realized, unrealized: value.unrealized, fills } });
        }
      },
      clearExits(symbol) {
        if (!ref.current) return;
        setAcct(symbol, { ...acctIn(ref.current.book, symbol), stop: null, targets: [] });
        say({ key: "rpc", tone: "muted", title: `${symbol}: practice stop and take-profits removed`, detail: "Replay only." });
      },
      // A hotkey during the replay, on the symbol in the active chart.
      hotkey(h, symbol) {
        const r = ref.current;
        const price = lastPrice(symbol);
        if (!r) return;
        if (!price) { say$.noPrice(symbol); return; }
        const acct = acctFor(r.book, symbol);
        const coin = marketOf(symbol);
        if ((h.action === "buy" || h.action === "sell") && coin === "cme") {
          // A contract: the hotkey's size when it is a number of shares, else
          // the contracts set for hotkeys in the challenge settings (1 if none).
          const n = Math.max(1, Math.floor(futuresRef?.current?.contracts || 1));
          if (!(n > 0)) { say({ key: "rph", tone: "bad", title: "Practice order not placed", detail: "The hotkey's size is under one contract." }); return; }
          self.trade(symbol, h.action, n, h.keys);
          return;
        }
        if (h.action === "buy" || h.action === "sell") {
          const equity = bookValue(r.book, priceOf, startOf(r)).equity;
          const built = hotkeyOrder(h, { symbol, crypto: coin, quote: { bid: price, ask: price, last: price }, equity, buyingPower: equity, step: coin ? 1e-9 : null, session: "regular" });
          if (built.reason) { say({ key: "rph", tone: "bad", title: "Practice order not placed", detail: built.reason }); return; }
          self.trade(symbol, built.order.side, built.order.qty, h.keys);
        } else if (h.action === "exit") self.flatten(symbol, h.percent, h.keys);
        else if (h.action === "stop" || h.action === "target") {
          const from = h.from === "entry" && acct.avg ? acct.avg : price;
          const d = h.stopMode === "pct" ? from * h.stopValue / 100 : h.stopValue;
          // A long's stop below, its target above; a short's the other way round.
          const below = (h.action === "stop") === (acct.qty > 0);
          // A contract's exit goes on its tick grid in lib/replay (practiceExit).
          const tick = coin === "cme" ? 1e8 : from >= 1 ? 100 : 1e6;
          self.setExit(symbol, h.action, Math.round((below ? from - d : from + d) * tick) / tick);
        } else self.clearExits(symbol);
      }
    };
    return self;
  }, []);

  // Playing: a step every 1/speed seconds, each after the last has landed.
  useEffect(() => {
    if (!session?.playing) return undefined;
    let alive = true;
    let timer = null;
    const tick = async () => {
      if (!alive) return;
      const ok = await api.step();
      if (alive && ok && ref.current?.playing) timer = setTimeout(tick, 1000 / (ref.current.speed || 1));
    };
    timer = setTimeout(tick, 1000 / (session.speed || 1));
    return () => { alive = false; clearTimeout(timer); };
  }, [session?.playing, session?.speed, api]);

  // Kept with the account as it runs, and the kept ones read once.
  useEffect(() => { if (accountId) api.readSaved(); }, [accountId, api]);
  const saveTimer = useRef(null);
  const savedAt = useRef(0);
  // The replay as this page last saved it: a page left open and not touched
  // saves nothing more, so it cannot write an older state over what another
  // window or device has done since.
  const done = useRef(null);
  useEffect(() => {
    if (!session) return undefined;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { savedAt.current = Date.now(); done.current = ref.current; api.save(true); }, Math.max(0, SAVE_EVERY_MS - (Date.now() - savedAt.current)));
    return undefined;
  }, [session, api]);
  useEffect(() => {
    const away = () => { if (ref.current && ref.current !== done.current) { done.current = ref.current; api.save(true); flushPrefs(); } };
    // Back on this page: the replay as saved from elsewhere since, and the list.
    const seen = () => {
      if (document.visibilityState === "hidden") away();
      else if (accountRef.current) { api.freshen(); api.readSaved(); }
    };
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("pagehide", away);
    return () => { document.removeEventListener("visibilitychange", seen); window.removeEventListener("pagehide", away); clearTimeout(saveTimer.current); };
  }, [api]);

  return { session, version, last, saved, replay: api };
}
