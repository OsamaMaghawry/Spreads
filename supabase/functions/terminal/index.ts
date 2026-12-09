import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { flowFromTrades, flowAccumulator } from "../_shared/orderFlow.js";
import { rollFlow } from "../_shared/flowRoll.js";
import { adminClient, requireUser, connectorUser } from "../_shared/supabaseClients.ts";
import { bearerToken, isConnectorToken, connectorMayRead } from "../_shared/connectorToken.ts";
import { loadAccount, alpacaFetch, tradingBase } from "../_shared/alpaca.ts";
import { readSettings } from "../_shared/settings.ts";
import { recordAttempt, updateAttempt } from "../_shared/orderAttempts.ts";
import { brokerRefusal } from "../_shared/orderWarnings.ts";
import { stockOrderBody, SYMBOL } from "../_shared/stockOrder.ts";
import { cryptoOrderBody, cryptoSymbol, isCrypto, CRYPTO } from "../_shared/cryptoOrder.ts";
import { redeemCronTicket } from "../_shared/cronTicket.ts";
import { houseDataAccount, screenerDataAccount } from "../_shared/marketData.ts";
import { decryptSecret } from "../_shared/crypto.ts";
import { relayDetail } from "../_shared/terminalRelay.ts";
import { sessionCandles } from "../_shared/sessionBars.ts";
import { currentReports } from "../_shared/earnings.ts";
import { secReports, withFigures, earningsTimeline, cikMap } from "../_shared/earningsHistory.ts";
import { dailyStats, isFundName } from "../_shared/screenStats.ts";
import { historyRow, premarket, afterHours, nyMoment } from "../_shared/screenHistory.ts";
import { usSession, usOvernight, stopPlan, stopLimitPrice, exitPlan, tradeSize, partialQty, targetPlan, existingExits, exitBody, exitSplit, replaceable, fractionalEhOf } from "../_shared/positionTools.ts";
import { inBackground } from "../_shared/background.ts";
import { allocate, splitTotal, wholeHoldings, percentSplit } from "../_shared/proRata.ts";
import { shareMoves, SHARE_EVENTS, SHARE_EVENTS_CORE } from "../_shared/shareMoves.ts";
import { cleanPlay, cleanReview, EXAMPLE_PLAYS, TRIP_KEY, keyTime } from "../_shared/playbook.js";
import { selectAllWhere } from "../_shared/paging.ts";
import { orderStream } from "../_shared/orderStream.ts";
import { isOwnerEmail, isAdminUser } from "../_shared/admin.ts";
import { handBackFired, chaseFired } from "../_shared/stopGuardRun.ts";
import { keepReplays } from "../_shared/replayKeep.ts";
import { eodhdTime } from "../_shared/eodhdTime.ts";
import { closeOf } from "../_shared/gex.js";
import { openInterestOf, quotesOf, historyChain, historySummary } from "../_shared/gexHistory.ts";
import { screenSummary, screenUniverse as gexUniverse } from "../_shared/gexScreen.js";
import { cboeOpenInterest, mergeOpenInterest } from "../_shared/openInterest.ts";
import { futuresSpec, dataRootOf, continuousOf } from "../_shared/futuresSpecs.js";
import { parseRows, byUtcDay, utcDays, rollUp, sessionDays, rollsOf } from "../_shared/futuresBars.js";

// The staging trading terminal: chart history, quotes, symbol search, the
// account's shares and orders, and share orders.
//
// The owner, 24 Oct 2026: "a full stock trading app, using alpaca prices ...
// to be like tws". Everything is read with the CALLER'S OWN account, never the
// house data account: each person sees the prices their own Alpaca account is
// entitled to (the free IEX feed), which keeps this clear of redistributing
// market data. Live prices stream through marketStream; this answers requests.
//
// Two gates, both server-side. The whole function refuses unless the database
// says terminal_lab is on, which only staging's does, so production fails
// closed with nothing to forget. And orders go to paper accounts, and to the
// owner's own live Alpaca accounts (26 Oct: "Activate the Hotkeys on Live
// accounts"; asked, the owner chose his accounts only, everything that sends
// an order; the $5,000 limit per opening order removed on 28 Oct: "Remove the
// 5k limit for live orders"). Anyone else's live account can be looked at,
// never traded.
//
// Crypto, added the same day ("I don't see Cryptos to select from ... make
// sure the order book is working and time and sales for anything that is
// available like cryptos"): Alpaca's crypto data carries what its stock feed
// does not, a full order book and the side that took each trade. A symbol with
// a slash ("BTC/USD") is crypto throughout.

const DATA = "https://data.alpaca.markets/v2";
const CRYPTO_DATA = "https://data.alpaca.markets/v1beta3/crypto/us";
const FEED = "iex";

// Which tape a share's prices come from (`stockFeed`): IEX in real time, the
// free feed, which trades only 8:00 to 17:00 New York; or the consolidated
// tape of every exchange, which an account without a paid data plan reads
// fifteen minutes late: its history up to then (feed=sip, ending 16 minutes
// ago), its latest prices delayed (feed=delayed_sip). The terminal uses the
// delayed tape while IEX is closed, so pre-market from 4:00 shows (26 Oct,
// 5:21 New York: "Premarket is open now and I don't see any execution,
// change in prices, time & sales!!"; IEX had nothing, the consolidated tape
// had AAPL at 342.79 from 5:06).
type StockFeed = "iex" | "delayed" | "overnight";
// "overnight": Alpaca's overnight venue (Blue Ocean), for a latest quote at
// night (20:00 to 4:00), when the others have stopped; history reads IEX.
const stockFeedOf = (v: unknown): StockFeed => (v === "delayed" ? "delayed" : v === "overnight" ? "overnight" : "iex");
const historyFeed = (sf: StockFeed) => (sf === "delayed" ? `feed=sip&end=${new Date(Date.now() - 16 * 60000).toISOString()}` : `feed=${FEED}`);
const latestFeed = (sf: StockFeed) => (sf === "delayed" ? "delayed_sip" : sf === "overnight" ? "overnight" : FEED);
const feedName = (sf: StockFeed) => (sf === "delayed" ? "sip-delayed" : FEED);
const TERMINAL_SYMBOL = (s: string) => SYMBOL.test(s) || CRYPTO.test(s);

// How far back each chart interval reads, and the bar size it asks for:
// Alpaca's own bars from one minute to a month ("all the time intervals ...
// from Monthly down to 5 seconds", 24 Oct). Its bars stop at one minute;
// seconds candles are built here from the trades (SECONDS, below).
// How far back a chart opens, and how much more each scroll to its left edge
// reads (`before`, 1 Nov, the owner, on a 15-minute chart that began a month
// back: "it's not loading much history ... I need to go back").
const RANGES: Record<string, { tf: string; days: number }> = {
  "1Min": { tf: "1Min", days: 8 },
  "2Min": { tf: "2Min", days: 12 },
  "3Min": { tf: "3Min", days: 16 },
  "5Min": { tf: "5Min", days: 30 },
  "10Min": { tf: "10Min", days: 50 },
  "15Min": { tf: "15Min", days: 90 },
  "30Min": { tf: "30Min", days: 150 },
  "1Hour": { tf: "1Hour", days: 365 },
  "2Hour": { tf: "2Hour", days: 540 },
  "4Hour": { tf: "4Hour", days: 900 },
  "1Day": { tf: "1Day", days: 1825 },
  "1Week": { tf: "1Week", days: 3650 },
  "1Month": { tf: "1Month", days: 7300 }
};
// Share history at Alpaca begins here; nothing is read from before it.
const HISTORY_FROM = Date.parse("2016-01-01T00:00:00Z");
const SECONDS: Record<string, number> = { "5Sec": 5, "10Sec": 10, "15Sec": 15, "30Sec": 30 };
const TRADES_FOR_SECONDS = 10000;

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// Order flow for a share's chart (_shared/orderFlow.js): its trades from
// `from` (the chart's latest session), oldest first, up to FLOW_TRADES, read
// from every exchange (15 minutes late) where the chart's history is, else
// IEX's. A busy share's day can hold more: what was read is said back.
const FLOW_TRADES = 300000;
async function orderFlow(account: any, symbol: string, input: any, sf: StockFeed) {
  const step = Math.min(3600, Math.max(60, Math.floor(Number(input?.step) || 60)));
  const from = Math.max(Math.floor(Number(input?.from) || 0), Math.floor(Date.now() / 1000) - 4 * 86400);
  // The bubbles' and delta's settings (_shared/orderFlow.js).
  const opts = {
    minTrade: Math.max(0, Math.floor(Number(input?.minTrade) || 0)), excludeOdd: input?.excludeOdd !== false, excludeLate: input?.excludeLate !== false,
    aggMs: Math.min(2000, Math.max(0, Math.floor(Number(input?.aggMs) || 0))), aggSamePrice: input?.aggSamePrice === true, top: 5000, floor: Math.max(0, Math.floor(Number(input?.minSize) || 0))
  };
  const start = new Date(from * 1000).toISOString();
  const trades: any[] = [];
  let token: string | null = null;
  let pages = 0;
  do {
    const url = `${DATA}/stocks/${encodeURIComponent(symbol)}/trades?${historyFeed(sf)}&start=${start}&limit=10000&sort=asc` + (token ? `&page_token=${encodeURIComponent(token)}` : "");
    const page = await alpacaFetch(url, account);
    for (const t of page?.trades || []) trades.push({ t: Date.parse(t.t) / 1000, p: t.p, s: t.s, c: t.c });
    token = page?.next_page_token || null;
    pages += 1;
  } while (token && trades.length < FLOW_TRADES && pages < 30);
  const flow = flowFromTrades(trades, step, opts);
  return { symbol, step, feed: feedName(sf), trades: trades.length, complete: !token, until: trades.length ? Math.floor(trades.at(-1).t) : null, ...flow };
}

// An earlier session's order flow for a share's chart (3 Dec, the owner: "The
// delta cumulative with the stocks has no history"): the day's trades from
// 4:00 to 20:00 New York, read once from Alpaca and kept (stock_flow), as one
// minute buying and selling volume, volume at each price and the day's
// biggest trades. Today's is read live by orderFlow. A day busier than
// FLOW_DAY_TRADES trades, or slower than FLOW_DAY_MS to read, is kept as far
// as it was read and marked so.
const FLOW_DAY_TRADES = 2500000;
const FLOW_DAY_MS = 110000;
async function orderFlowDay(admin: any, account: any, symbol: string, input: any, sf: StockFeed) {
  const day = String(input?.day || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Choose a day." };
  const start = nyMoment(day, "04:00");
  const end = nyMoment(day, "20:00");
  // Every exchange is 15 minutes late; a day still trading is read live, not kept.
  if (end > Date.now() - 16 * 60000) return { error: "That session is not over yet; today's trades are read live." };
  const feed = sf === "delayed" ? "sip" : "iex";
  const opts = {
    minTrade: Math.max(0, Math.floor(Number(input?.minTrade) || 0)), excludeOdd: input?.excludeOdd !== false, excludeLate: input?.excludeLate !== false,
    aggMs: Math.min(2000, Math.max(0, Math.floor(Number(input?.aggMs) || 0))), aggSamePrice: input?.aggSamePrice === true, top: 2000, floor: 0
  };
  const key = `odd${opts.excludeOdd ? 1 : 0}|late${opts.excludeLate ? 1 : 0}|min${opts.minTrade}|agg${opts.aggMs}|same${opts.aggSamePrice ? 1 : 0}`;
  const { data: kept } = await admin.from("stock_flow").select("bars, levels, big, stats, trades, complete")
    .eq("symbol", symbol).eq("day", day).eq("feed", feed).eq("opts", key).maybeSingle();
  if (kept) return { symbol, day, feed, kept: true, ...kept };
  const acc = flowAccumulator(60, opts);
  const begun = Date.now();
  let count = 0;
  let token: string | null = null;
  do {
    const url = `${DATA}/stocks/${encodeURIComponent(symbol)}/trades?feed=${feed}&start=${new Date(start).toISOString()}&end=${new Date(end).toISOString()}&limit=10000&sort=asc` +
      (token ? `&page_token=${encodeURIComponent(token)}` : "");
    const page = await alpacaFetch(url, account);
    for (const t of page?.trades || []) { acc.add({ t: Date.parse(t.t) / 1000, p: t.p, s: t.s, c: t.c }); count += 1; }
    token = page?.next_page_token || null;
  } while (token && count < FLOW_DAY_TRADES && Date.now() - begun < FLOW_DAY_MS);
  const flow = acc.result();
  const complete = !token;
  const { error } = await admin.from("stock_flow").upsert({ symbol, day, feed, opts: key, ...flow, trades: count, complete, fetched_at: new Date().toISOString() },
    { onConflict: "symbol,day,feed,opts" });
  if (error) console.error("stock_flow upsert", error.message);
  return { symbol, day, feed, kept: false, ...flow, trades: count, complete };
}

// Seconds candles: the latest trades (up to ten thousand), bucketed. On a busy
// share that is the last hour or two; on a thin coin, days. A candle exists
// only where a trade did, as on any trade-built chart.
async function secondBars(account: any, symbol: string, interval: string, sf: StockFeed = "iex") {
  const step = SECONDS[interval];
  const crypto = isCrypto(symbol);
  const start = new Date(Date.now() - 7 * 86400000).toISOString();
  const trades: any[] = [];
  let token: string | null = null;
  let pages = 0;
  do {
    const url = (crypto
      ? `${CRYPTO_DATA}/trades?symbols=${encodeURIComponent(symbol)}&start=${start}&limit=10000&sort=desc`
      : `${DATA}/stocks/${encodeURIComponent(symbol)}/trades?${historyFeed(sf)}&start=${start}&limit=10000&sort=desc`) +
      (token ? `&page_token=${encodeURIComponent(token)}` : "");
    const page = await alpacaFetch(url, account);
    trades.push(...((crypto ? page?.trades?.[symbol] : page?.trades) || []));
    token = page?.next_page_token || null;
    pages += 1;
  } while (token && trades.length < TRADES_FOR_SECONDS && pages < 10);
  const out: any[] = [];
  for (const t of trades.slice(0, TRADES_FOR_SECONDS).reverse()) {
    const price = num(t.p);
    const size = num(t.s) || 0;
    const sec = Math.floor(Date.parse(t.t) / 1000);
    if (price === null || !Number.isFinite(sec)) continue;
    const time = Math.floor(sec / step) * step;
    const last = out.at(-1);
    if (last && last.time === time) {
      last.high = Math.max(last.high, price); last.low = Math.min(last.low, price); last.close = price; last.volume += size;
    } else {
      out.push({ time, open: price, high: price, low: price, close: price, volume: size });
    }
  }
  return { symbol, interval, feed: crypto ? "crypto" : feedName(sf), bars: out, fromTrades: true };
}

// A share's hourly candles on a regular-hours chart, aligned to the session:
// 9:30-10:30, 10:30-11:30 ... 15:30-16:00, as TradingView draws them. Alpaca's
// own hourly bars run on the clock (9:00-10:00), so the first of each day
// carried half an hour of pre-market prices into a regular-hours chart: on
// 23 Oct, AAPL's 9:00 bar opened at 347.51 while the session opened at
// 349.155, and the hourly chart disagreed with the minute one ("the prices
// levels are different between the intervals", 24 Oct). Built here from
// 30-minute bars, which do start at 9:30.
const HOUR_SPANS: Record<string, number> = { "1Hour": 60, "2Hour": 120, "4Hour": 240 };

async function sessionHours(account: any, symbol: string, interval: string, sf: StockFeed = "iex", before: number | null = null) {
  const span = HOUR_SPANS[interval];
  const end = before ?? Date.now();
  const start = new Date(Math.max(HISTORY_FROM, end - RANGES[interval].days * 86400000)).toISOString();
  const halves = (await allPages(account,
    `${DATA}/stocks/${encodeURIComponent(symbol)}/bars?timeframe=30Min&start=${start}${before ? `&end=${iso(end - 1000)}` : ""}&limit=10000&${historyFeed(sf)}&adjustment=split&sort=desc`,
    (page) => page?.bars, 8)).reverse();
  const out = sessionCandles(halves, span);
  return { symbol, interval, feed: feedName(sf), bars: out, session: "regular" };
}

// How far back a coin's intraday charts read. Alpaca serves crypto history a
// week per page whatever the limit asked (measured 24 Oct: 168 one-hour
// candles, 43 four-hour, 697 fifteen-minute per page), so each week is a
// request. Read oldest first and stopped after five pages, the one-hour chart
// covered late June to late July and never reached today: its price axis sat
// near 63,000 with BTC at 80,500 ("The hourly chart still has an issue").
// Now the weeks are read together and always end now.
const CRYPTO_DAYS: Record<string, number> = {
  "1Min": 2, "2Min": 4, "3Min": 4, "5Min": 10, "10Min": 20, "15Min": 30, "30Min": 60, "1Hour": 70, "2Hour": 70, "4Hour": 70
};
const WEEK_MS = 7 * 86400000;
const iso = (ms: number) => new Date(ms).toISOString();
const candle = (b: any) => ({ time: Math.floor(Date.parse(b.t) / 1000), open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v });

// Every page of one request, following Alpaca's page token.
async function allPages(account: any, url: string, pick: (page: any) => any[], maxPages: number) {
  const out: any[] = [];
  let token: string | null = null;
  let pages = 0;
  do {
    const page = await alpacaFetch(url + (token ? `&page_token=${encodeURIComponent(token)}` : ""), account);
    out.push(...(pick(page) || []));
    token = page?.next_page_token || null;
    pages += 1;
  } while (token && pages < maxPages);
  return out;
}

// `before` (ms): the stretch that ends just before it, as long as the chart
// opens with, for a chart scrolled to its left edge; none left: no candles.
async function bars(account: any, symbol: string, interval: string, session = "", sf: StockFeed = "iex", before: number | null = null) {
  if (SECONDS[interval]) return before ? { symbol, interval, bars: [] } : secondBars(account, symbol, interval, sf);
  if (session === "regular" && HOUR_SPANS[interval] && !isCrypto(symbol)) return sessionHours(account, symbol, interval, sf, before);
  const r = RANGES[interval] || RANGES["5Min"];
  const crypto = isCrypto(symbol);
  const end = before ?? Date.now();
  if (before && before <= HISTORY_FROM) return { symbol, interval, bars: [] };

  if (crypto && CRYPTO_DAYS[r.tf]) {
    const start = end - CRYPTO_DAYS[r.tf] * 86400000;
    const windows: [number, number][] = [];
    for (let s = start; s < end; s += WEEK_MS) windows.push([s, Math.min(end, s + WEEK_MS)]);
    const chunks = await Promise.all(windows.map(([s, e]) => allPages(account,
      `${CRYPTO_DATA}/bars?symbols=${encodeURIComponent(symbol)}&timeframe=${r.tf}&start=${iso(s)}&end=${iso(e)}&limit=10000&sort=asc`,
      (page) => page?.bars?.[symbol], 4)));
    // A candle on a window's edge can come back in both; keep one of each.
    const byTime = new Map<number, any>();
    for (const b of chunks.flat()) byTime.set(Math.floor(Date.parse(b.t) / 1000), b);
    const out = [...byTime.values()].map(candle).sort((x, y) => x.time - y.time);
    return { symbol, interval, feed: "crypto", bars: out };
  }

  // Everything else newest first, then put in order: if the pages run out
  // before the start, what is missing is the oldest end, never today's.
  const start = iso(Math.max(HISTORY_FROM, end - r.days * 86400000));
  const until = before ? `&end=${iso(end - 1000)}` : "";
  const list = await allPages(account, crypto
    ? `${CRYPTO_DATA}/bars?symbols=${encodeURIComponent(symbol)}&timeframe=${r.tf}&start=${start}${until}&limit=10000&sort=desc`
    : `${DATA}/stocks/${encodeURIComponent(symbol)}/bars?timeframe=${r.tf}&start=${start}${until}&limit=10000&${historyFeed(sf)}&adjustment=split&sort=desc`,
  (page) => (crypto ? page?.bars?.[symbol] : page?.bars), 8);
  const out = list.map(candle).reverse();
  // Today after the history ends, from the always-on live feed's candles
  // (functions/liveFeed, migration 0071): EODHD's trades, every exchange,
  // bad prints left out. Only past the history's last candle; the history
  // stays as read.
  if (!crypto && !before && LIVE_STEP[interval]) {
    const live = await liveCandles(symbol, LIVE_STEP[interval], out.at(-1)?.time ?? 0);
    if (live.length) return { symbol, interval, feed: feedName(sf), live: live.length, bars: [...out, ...live] };
  }
  return { symbol, interval, feed: crypto ? "crypto" : feedName(sf), bars: out };
}

// Candle seconds for the intervals the live feed's minute candles build.
const LIVE_STEP: Record<string, number> = { "1Min": 60, "2Min": 120, "3Min": 180, "5Min": 300, "10Min": 600, "15Min": 900, "30Min": 1800, "1Hour": 3600 };
/** The live feed's minute candles after `after` (unix seconds), as `step`-second candles. */
async function liveCandles(symbol: string, step: number, after: number) {
  const since = Math.max(after + 1, Math.floor(Date.now() / 1000) - 20 * 3600);
  const { data } = await adminClient().from("live_bars").select("t, o, h, l, c, v").eq("symbol", symbol).gte("t", Math.floor(since / step) * step).order("t", { ascending: true }).limit(1500);
  const out: any[] = [];
  for (const m of data || []) {
    const time = Math.floor(Number(m.t) / step) * step;
    // A bucket the history already holds stays the history's.
    if (time <= after) continue;
    const last = out.at(-1);
    if (last && last.time === time) {
      last.high = Math.max(last.high, Number(m.h)); last.low = Math.min(last.low, Number(m.l)); last.close = Number(m.c); last.volume += Number(m.v);
    } else out.push({ time, open: Number(m.o), high: Number(m.h), low: Number(m.l), close: Number(m.c), volume: Number(m.v) });
  }
  return out;
}

async function snapshot(account: any, symbols: string[], sf: StockFeed = "iex") {
  const stocks = symbols.filter((s) => SYMBOL.test(s)).slice(0, 50);
  const coins = symbols.filter((s) => CRYPTO.test(s)).slice(0, 50);
  if (!stocks.length && !coins.length) return { quotes: {} };
  const [stockSnaps, coinSnaps] = await Promise.all([
    stocks.length ? alpacaFetch(`${DATA}/stocks/snapshots?symbols=${stocks.join(",")}&feed=${latestFeed(sf)}`, account) : null,
    coins.length ? alpacaFetch(`${CRYPTO_DATA}/snapshots?symbols=${encodeURIComponent(coins.join(","))}`, account) : null
  ]);
  const quotes: Record<string, any> = {};
  for (const s of [...stocks, ...coins]) {
    // A coin's "previous close" is the last full day in UTC: crypto has no
    // closing bell, and Alpaca's daily bars start at midnight UTC.
    const d = isCrypto(s) ? coinSnaps?.snapshots?.[s] : stockSnaps?.[s];
    if (!d) continue;
    const last = num(d.latestTrade?.p) ?? num(d.dailyBar?.c);
    const prev = num(d.prevDailyBar?.c);
    quotes[s] = {
      last, prevClose: prev,
      change: last !== null && prev ? last - prev : null,
      changePct: last !== null && prev ? (last - prev) / prev : null,
      bid: num(d.latestQuote?.bp), ask: num(d.latestQuote?.ap),
      bidSize: num(d.latestQuote?.bs), askSize: num(d.latestQuote?.as),
      open: num(d.dailyBar?.o), high: num(d.dailyBar?.h), low: num(d.dailyBar?.l), volume: num(d.dailyBar?.v),
      at: d.latestTrade?.t || null
    };
  }
  return { quotes, feed: feedName(sf) };
}

// The order book for a coin: every resting price on Alpaca's crypto venue,
// with its size. The stream keeps it live; this is the first picture, and the
// fallback when the stream is down. Shares have no book on Alpaca's feeds (see
// selftest), so for a share this answers with the best bid and ask only.
async function book(account: any, symbol: string, sf: StockFeed = "iex") {
  if (!isCrypto(symbol)) {
    const q = await alpacaFetch(`${DATA}/stocks/${encodeURIComponent(symbol)}/quotes/latest?feed=${latestFeed(sf)}`, account);
    const quote = q?.quote || {};
    return {
      symbol, levels: false,
      bids: num(quote.bp) ? [[num(quote.bp), num(quote.bs)]] : [],
      asks: num(quote.ap) ? [[num(quote.ap), num(quote.as)]] : [],
      at: quote.t || null
    };
  }
  const r = await alpacaFetch(`${CRYPTO_DATA}/latest/orderbooks?symbols=${encodeURIComponent(symbol)}`, account);
  const b = r?.orderbooks?.[symbol] || {};
  const side = (list: any[]) => (Array.isArray(list) ? list : []).map((l) => [num(l.p), num(l.s)]).filter(([p, sz]) => p !== null && sz !== null);
  return { symbol, levels: true, bids: side(b.b), asks: side(b.a), at: b.t || null };
}

// The last trades, newest first, so time & sales opens with what already
// happened rather than empty. It matters most for coins: Alpaca's crypto
// venue is thin (on 24 Oct, BTC/USD about one trade every two minutes, ETH/USD
// one every six), so a tape that waited for the stream could sit empty for
// minutes. Each coin trade says who took it; a share's does not.
async function trades(account: any, symbol: string, sf: StockFeed = "iex") {
  const crypto = isCrypto(symbol);
  const start = new Date(Date.now() - (crypto ? 1 : 5) * 86400000).toISOString();
  const r = await alpacaFetch(crypto
    ? `${CRYPTO_DATA}/trades?symbols=${encodeURIComponent(symbol)}&start=${start}&limit=50&sort=desc`
    : `${DATA}/stocks/${encodeURIComponent(symbol)}/trades?${historyFeed(sf)}&start=${start}&limit=50&sort=desc`, account);
  const list = crypto ? r?.trades?.[symbol] : r?.trades;
  return {
    symbol,
    trades: (Array.isArray(list) ? list : []).map((t: any) => ({
      price: num(t.p), size: num(t.s), at: t.t, id: t.i, exchange: t.x, conditions: t.c,
      takerSide: t.tks === "B" ? "buy" : t.tks === "S" ? "sell" : undefined
    }))
  };
}

// Every tradable US share and coin, held for the life of this function
// instance: the list is large and changes rarely, and search runs on every
// keystroke. A coin carries its own minimum order and quantity and price
// steps, which the ticket shows and the order check uses.
type Asset = {
  symbol: string; name: string; exchange: string; shortable: boolean; fractionable: boolean; assetClass: "us_equity" | "crypto";
  minOrderSize: number | null; minTradeIncrement: number | null; priceIncrement: number | null;
  options: boolean; easyToBorrow: boolean;
  // Part shares outside regular hours too (Alpaca's fractional_eh_enabled).
  fractionalEh: boolean;
};
let assets: Asset[] | null = null;
let assetsAt = 0;

const shape = (a: any): Asset => ({
  symbol: a.class === "crypto" ? cryptoSymbol(a.symbol) : a.symbol, name: a.name || "", exchange: a.exchange || "",
  shortable: !!a.shortable, fractionable: !!a.fractionable, assetClass: a.class === "crypto" ? "crypto" : "us_equity",
  minOrderSize: num(a.min_order_size), minTradeIncrement: num(a.min_trade_increment), priceIncrement: num(a.price_increment),
  options: Array.isArray(a.attributes) && a.attributes.includes("has_options"), easyToBorrow: !!a.easy_to_borrow,
  fractionalEh: fractionalEhOf(a)
});

async function assetList(account: any): Promise<Asset[]> {
  if (!assets || Date.now() - assetsAt > 6 * 3600000) {
    const base = tradingBase(account);
    const [shares, coins] = await Promise.all([
      alpacaFetch(`${base}/assets?status=active&asset_class=us_equity`, account),
      alpacaFetch(`${base}/assets?status=active&asset_class=crypto`, account).catch(() => [])
    ]);
    assets = [...(Array.isArray(coins) ? coins : []), ...(Array.isArray(shares) ? shares : [])]
      .filter((a: any) => a.tradable)
      .map(shape);
    assetsAt = Date.now();
  }
  return assets;
}

async function search(account: any, q: string) {
  const list = await assetList(account);
  const s = q.trim().toUpperCase();
  if (!s) return { results: [] };
  // "BTC", "BTCUSD" and "BTC/USD" all find Bitcoin.
  const bare = (a: Asset) => a.symbol.replace("/", "");
  const exact = list.filter((a) => a.symbol === s || bare(a) === s);
  const starts = list.filter((a) => !exact.includes(a) && (a.symbol.startsWith(s) || bare(a).startsWith(s)));
  const named = list.filter((a) => !exact.includes(a) && !starts.includes(a) && a.name.toUpperCase().includes(s));
  return { results: [...exact, ...starts.sort((a, b) => a.symbol.length - b.symbol.length), ...named].slice(0, 20) };
}

// One symbol's asset: from the whole list when this instance has it, else
// the broker's single-asset lookup. An order does not wait for the list of
// every listed share (two large reads, a second or two on a fresh instance;
// the first ETH order of 25 Oct took 2.3 s for it).
const oneAsset = new Map<string, { at: number; asset: Asset | null }>();
async function assetFor(account: any, symbol: string) {
  if (assets && Date.now() - assetsAt < 6 * 3600000) return assets.find((a) => a.symbol === symbol) || null;
  const hit = oneAsset.get(symbol);
  if (hit && Date.now() - hit.at < 3600000) return hit.asset;
  const base = tradingBase(account);
  const a = await alpacaFetch(`${base}/assets/${encodeURIComponent(symbol)}`, account)
    .catch(() => (symbol.includes("/") ? alpacaFetch(`${base}/assets/${symbol.replace("/", "")}`, account) : null))
    .catch(() => null);
  const asset = a && a.tradable ? shape(a) : null;
  oneAsset.set(symbol, { at: Date.now(), asset });
  return asset;
}

// ---------- gamma exposure ----------
//
// 7 Nov, the owner: "Can we build a powerful GEX charts or Gamma Exposure
// analysis? ... SPY, QQQ & stocks is fine. Build it on Terminal". Every
// contract of a stock or fund out to `days` (90 by default), within 20% of
// the price, with its implied volatility, open interest and today's volume,
// read with the caller's own Alpaca account. The exposure itself is worked
// out in the browser (src/lib/gex.js), so changing the expiries or the range
// costs nothing. Open interest from Cboe's file where it has the contract,
// else from the contracts list (once a day; Alpaca's is two sessions old in
// the morning); volatility and volume from the option snapshots, one request
// per expiry, eight at a time.
const GEX_SPAN = 0.2;
const gexCache = new Map<string, { at: number; body: any }>();

// Open interest from Cboe's delayed-quotes file, a session fresher than
// Alpaca's (10 Nov, the owner: "Yes, switch to Cboe for the admin terminal";
// _shared/openInterest.ts). The terminal is admin-only: the file is licensed
// for personal use, never for paying users. Read at most every 20 minutes a
// symbol (a failed read is retried after 2), so the morning screener job
// reads each once; Alpaca's figures stand in whenever it cannot be read.
const cboeCache = new Map<string, { at: number; oi: Map<string, number> | null }>();
async function cboeOi(symbol: string) {
  const hit = cboeCache.get(symbol);
  if (hit && Date.now() - hit.at < (hit.oi ? 20 : 2) * 60000) return hit.oi;
  let oi: Map<string, number> | null = null;
  try {
    const r = await fetch(`https://cdn.cboe.com/api/global/delayed_quotes/options/${encodeURIComponent(symbol)}.json`, { signal: AbortSignal.timeout(20000) });
    if (r.ok) oi = cboeOpenInterest(await r.json());
    else console.error("cboe oi", symbol, r.status);
  } catch (e) {
    console.error("cboe oi", symbol, String((e as Error)?.message || e));
  }
  cboeCache.set(symbol, { at: Date.now(), oi });
  if (cboeCache.size > 40) cboeCache.delete(cboeCache.keys().next().value!);
  return oi;
}

async function gexChain(account: any, symbol: string, days: number, sf: StockFeed) {
  const key = `${account.id}|${symbol}|${days}`;
  const hit = gexCache.get(key);
  if (hit && Date.now() - hit.at < 60000) return hit.body;
  const snap = await alpacaFetch(`${DATA}/stocks/snapshots?symbols=${encodeURIComponent(symbol)}&feed=${latestFeed(sf)}`, account);
  const d = snap?.[symbol];
  const spot = num(d?.latestTrade?.p) || num(d?.dailyBar?.c) || num(d?.prevDailyBar?.c);
  if (!spot) return { error: `No price for ${symbol}.` };
  const today = new Date().toISOString().slice(0, 10);
  const until = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  const lo = (spot * (1 - GEX_SPAN)).toFixed(2);
  const hi = (spot * (1 + GEX_SPAN)).toFixed(2);
  // Open interest, calls and puts side by side.
  const contractsOf = (type: string) => allPages(account,
    `${tradingBase(account)}/options/contracts?underlying_symbols=${encodeURIComponent(symbol)}&status=active&type=${type}` +
    `&expiration_date_gte=${today}&expiration_date_lte=${until}&strike_price_gte=${lo}&strike_price_lte=${hi}&limit=10000`,
    (page) => page?.option_contracts, 6);
  // A normal day's dollar volume, as the screener's avgDollar20 (the last 20
  // full sessions), for the hedge against volume (10 Nov, the owner: "In the
  // gamma page ... you didn't add the percentage of volume").
  const dailyOf = (f: string) => alpacaFetch(`${DATA}/stocks/bars?symbols=${encodeURIComponent(symbol)}&timeframe=1Day` +
    `&start=${iso(Date.now() - 45 * 86400000)}&end=${iso(nyMoment(nyDate(), "00:00") - 1000)}&limit=100&feed=${f}&adjustment=split`, account);
  const [calls, puts, daily, cboe] = await Promise.all([contractsOf("call"), contractsOf("put"),
    dailyOf("sip").catch(() => dailyOf(FEED)).catch(() => null), cboeOi(symbol)]);
  const sessions = ((daily?.bars?.[symbol] || []) as any[]).map((b) => String(b.t).slice(0, 10));
  const last20 = ((daily?.bars?.[symbol] || []) as any[]).filter((b) => b.c > 0 && b.v > 0).slice(-20);
  const avgDollar20 = last20.length >= 10 ? Math.round(last20.reduce((t, b) => t + b.c * b.v, 0) / last20.length) : null;
  const listed = [...calls, ...puts].filter((c) => c?.symbol && c?.expiration_date);
  if (!listed.length) return { error: `No listed options for ${symbol}.` };
  const expiries = [...new Set(listed.map((c) => String(c.expiration_date)))].sort();
  // Volatility and volume, one expiry per request.
  const snaps: Record<string, any> = {};
  let failed = 0;
  await inBatches(expiries, 8, async (expiry) => {
    let token: string | null = null;
    let pages = 0;
    try {
      do {
        const page: any = await alpacaFetch(`https://data.alpaca.markets/v1beta1/options/snapshots/${encodeURIComponent(symbol)}` +
          `?expiration_date=${expiry}&strike_price_gte=${lo}&strike_price_lte=${hi}&limit=1000` +
          (token ? `&page_token=${encodeURIComponent(token)}` : ""), account);
        Object.assign(snaps, page?.snapshots || {});
        token = page?.next_page_token || null;
        pages += 1;
      } while (token && pages < 5);
    } catch (e) {
      failed += 1;
      console.error("gex snapshots", symbol, expiry, String((e as Error)?.message || e));
    }
  });
  // [strike, expiry index, 1 for a call, open interest, implied volatility, volume]
  const index = new Map(expiries.map((e, i) => [e, i]));
  const oiFrom = mergeOpenInterest(listed, cboe, sessions);
  const rows: number[][] = [];
  let noVol = 0;
  for (const c of listed) {
    const oi = oiFrom.oiOf(c);
    const s = snaps[c.symbol];
    const vol = num(s?.dailyBar?.v) || 0;
    if (!oi && !vol) continue;
    const iv = num(s?.impliedVolatility);
    if (!iv) noVol += 1;
    rows.push([Number(c.strike_price), index.get(String(c.expiration_date))!, c.type === "call" ? 1 : 0, oi, iv ? Number(iv.toFixed(4)) : 0, vol]);
  }
  const body = {
    symbol, spot, prevClose: num(d?.prevDailyBar?.c), avgDollar20, at: new Date().toISOString(), days, span: GEX_SPAN,
    oiDate: oiFrom.date, oiSource: oiFrom.source, alpacaOiDate: oiFrom.alpacaDate,
    expiries, rows, counts: { listed: listed.length, used: rows.length, noVol, expiriesFailed: failed, cboeMatched: oiFrom.matched, cboeDiffer: oiFrom.differ }
  };
  gexCache.set(key, { at: Date.now(), body });
  if (gexCache.size > 30) gexCache.delete(gexCache.keys().next().value!);
  return body;
}

// ---------- earnings on the chart ----------
//
// Past reports from the SEC (8-K Item 2.02, with the moment filed), the next
// one from the cached calendar, and EPS from the calendar's provider where
// its free tier has it (earningsHistory.ts). None of it is price data, so it
// is held for every caller alike for a few hours.

const SEC_HEADERS = { "User-Agent": "DeltaMint support@deltamint.app", Accept: "application/json" };
const SEC_TTL = 24 * 3600000;
const EVENTS_TTL = 6 * 3600000;
let ciks: Map<string, string> | null = null;
let ciksAt = 0;
const earningsCache = new Map<string, { at: number; body: any }>();

async function secJson(url: string) {
  const r = await fetch(url, { headers: SEC_HEADERS });
  if (!r.ok) throw new Error(`SEC answered ${r.status}`);
  return r.json();
}

async function cikFor(symbol: string) {
  if (!ciks || Date.now() - ciksAt > SEC_TTL) {
    ciks = cikMap(await secJson("https://www.sec.gov/files/company_tickers.json"));
    ciksAt = Date.now();
  }
  return ciks.get(symbol) || null;
}

async function secHistory(symbol: string) {
  const cik = await cikFor(symbol);
  if (!cik) return { reports: [], note: "no SEC filer under this symbol" };
  const sub = await secJson(`https://data.sec.gov/submissions/CIK${cik}.json`);
  let reports = secReports(sub?.filings?.recent);
  // A busy filer's recent list covers about a year; a chart shows more.
  const twoYears = new Date(Date.now() - 730 * 86400000).toISOString().slice(0, 10);
  // A bank's filing pages are short (prospectuses by the hundred), so walk
  // up to three older pages until two years are covered.
  for (const file of (sub?.filings?.files || []).slice(0, 3)) {
    if (reports.length && reports[0].date <= twoYears) break;
    const more = await secJson(`https://data.sec.gov/submissions/${file.name}`).catch(() => null);
    const seen = new Set(reports.map((r) => r.date));
    reports = [...secReports(more).filter((r) => !seen.has(r.date)), ...reports].sort((a, b) => a.date.localeCompare(b.date));
  }
  return { reports, note: null };
}

const nyDate = (ms = Date.now()) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

async function earningsFor(admin: any, symbol: string) {
  const hit = earningsCache.get(symbol);
  if (hit && Date.now() - hit.at < EVENTS_TTL) return hit.body;
  const today = nyDate();
  const token = Deno.env.get("EARNINGS_API_KEY");
  const finnhub = (path: string) => (token
    ? fetch(`https://finnhub.io/api/v1${path}&token=${token}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    : Promise.resolve(null));
  const from = nyDate(Date.now() - 35 * 86400000);
  const to = nyDate(Date.now() + 120 * 86400000);
  const [sec, cached, surprises, calendar] = await Promise.all([
    secHistory(symbol).catch((e: Error) => ({ reports: [], note: e.message })),
    admin.from("earnings_calendar").select("symbol, report_date, session, fetched_at").eq("symbol", symbol),
    finnhub(`/stock/earnings?symbol=${encodeURIComponent(symbol)}`),
    finnhub(`/calendar/earnings?symbol=${encodeURIComponent(symbol)}&from=${from}&to=${to}`)
  ]);
  const rows = currentReports(cached?.data || []);
  const cal = calendar?.earningsCalendar || [];
  const reports = earningsTimeline(withFigures(sec.reports, surprises || [], cal), rows, cal, today);
  const body = {
    symbol, earnings: reports,
    sources: { sec: sec.reports.length, secNote: sec.note, calendar: rows.length, figures: Array.isArray(surprises) && surprises.length > 0 }
  };
  earningsCache.set(symbol, { at: Date.now(), body });
  return body;
}

// ---------- the stock screener ----------
//
// "Stock Screener, with some extensive filtrations like the advanced tools to
// see the stocks in play" (24 Oct). Two reads, both with the caller's own
// account. `universe`: every listed US share's snapshot, so the screen covers
// the whole market, not a list; refreshed on demand. `daily`: a year of daily
// candles for the symbols the screen asks about, reduced to the numbers that
// move once a day (screenStats.ts); the browser keeps those for the day. The
// browser combines the two and filters as the trader types (src/lib/screener.js).
//
// Volume: the free IEX feed carries IEX's own trades only, a few percent of
// the market, which would make every volume filter wrong. So volume and the
// day's candle come from the consolidated tape, fifteen minutes delayed (all
// an account without a paid data plan may read), and the price from IEX in
// real time. Daily candles are consolidated too.

const SCREEN_EXCHANGES = new Set(["NYSE", "NASDAQ", "ARCA", "AMEX", "BATS"]);
const SNAP_CHUNK = 800;
const DAILY_MAX = 200;
// 200 shares x two years of daily candles: about 100,000, ten pages.
const DAILY_PAGES = 30;

async function inBatches<T, R>(items: T[], size: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(run))));
  return out;
}

// Shares outstanding as companies state them on their latest 10-Q or 10-K
// cover (SEC XBRL frames, dei:EntityCommonStockSharesOutstanding): one file
// per quarter for every filer, the latest per company kept. Companies with
// several share classes state them per class and are left out (no market cap
// shown rather than a wrong one).
let sharesByCik: Map<string, number> | null = null;
let sharesAt = 0;
async function sharesOutstanding() {
  if (sharesByCik && Date.now() - sharesAt < SEC_TTL) return sharesByCik;
  const now = new Date();
  const frames: string[] = [];
  for (let back = 0; back < 4; back++) {
    const q = Math.floor(now.getUTCMonth() / 3) - back;
    const y = now.getUTCFullYear() + Math.floor(q / 4);
    frames.push(`CY${y}Q${((q % 4) + 4) % 4 + 1}I`);
  }
  const files = await Promise.all(frames.map((f) =>
    secJson(`https://data.sec.gov/api/xbrl/frames/dei/EntityCommonStockSharesOutstanding/shares/${f}.json`).catch(() => null)));
  const latest = new Map<string, { end: string; val: number }>();
  for (const file of files) {
    for (const row of file?.data || []) {
      const cik = String(row.cik).padStart(10, "0");
      const cur = latest.get(cik);
      if (num(row.val) && (!cur || String(row.end) > cur.end)) latest.set(cik, { end: String(row.end), val: Number(row.val) });
    }
  }
  sharesByCik = new Map([...latest].map(([k, v]) => [k, v.val]));
  sharesAt = Date.now();
  return sharesByCik;
}

// The next report within six weeks for every symbol in the cached calendar.
async function upcomingEarnings(admin: any) {
  const today = nyDate();
  const through = nyDate(Date.now() + 42 * 86400000);
  const rows: any[] = [];
  for (let page = 0; page < 10; page++) {
    const { data, error } = await admin.from("earnings_calendar").select("symbol, report_date, session, fetched_at")
      .gte("report_date", today).lte("report_date", nyDate(Date.now() + 90 * 86400000))
      .order("report_date").range(page * 1000, page * 1000 + 999);
    if (error || !data?.length) break;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  const next: Record<string, [string, string | null]> = {};
  for (const r of currentReports(rows).sort((a, b) => a.report_date.localeCompare(b.report_date))) {
    if (r.report_date > through || next[r.symbol]) continue;
    next[r.symbol] = [r.report_date, r.session];
  }
  return next;
}

async function snapsFor(account: any, symbols: string[], feed: string) {
  const chunks: string[][] = [];
  for (let i = 0; i < symbols.length; i += SNAP_CHUNK) chunks.push(symbols.slice(i, i + SNAP_CHUNK));
  const parts = await inBatches(chunks, 6, (c) => alpacaFetch(`${DATA}/stocks/snapshots?symbols=${c.join(",")}&feed=${feed}`, account));
  return Object.assign({}, ...parts.map((p) => p || {}));
}

const SCREEN_COLUMNS = [
  "symbol", "name", "exchange", "price", "priceAt", "day", "prevClose", "open", "high", "low", "close", "volume", "prevVolume", "vwap", "trades",
  "bid", "ask", "options", "shortable", "easyToBorrow", "fund", "shares", "earnDate", "earnSession", "fractionable"
];

// The screen's listed shares, every one (13,195 on 28 Oct).
async function screenList(account: any) {
  return (await assetList(account)).filter((a) => a.assetClass === "us_equity" && SCREEN_EXCHANGES.has(a.exchange) && SYMBOL.test(a.symbol));
}

// `part` of `parts`: one slice of the listed shares (every parts-th one), so
// the screen is read as a few requests side by side. Read whole, the two
// feeds' snapshots of every listed share ran past the function's two seconds
// of processor time on a fresh instance ("CPU Time exceeded", 28-29 Oct: the
// screener said "Edge Function returned a non-2xx status code"). In parts,
// the share counts come from their own request (stage "shares").
// Which of `parts` a share is read in, from its symbol alone. The parts are
// read side by side and each may be answered by a different instance, whose
// copy of the share list was read at its own time: split by position in the
// list, two copies a listing apart put the same share in several parts and
// others in none (9 Nov: MSTW four times, and the table kept rows from the
// screen before). By symbol, every instance splits the market alike.
function partOf(symbol: string, parts: number) {
  let h = 0;
  for (let i = 0; i < symbol.length; i++) h = (Math.imul(h, 31) + symbol.charCodeAt(i)) >>> 0;
  return h % parts;
}

async function screenUniverse(admin: any, account: any, part = 0, parts = 1) {
  const whole = await screenList(account);
  const list = parts > 1 ? whole.filter((a) => partOf(a.symbol, parts) === part) : whole;
  const symbols = list.map((a) => a.symbol);
  // The day's candle and volume from the delayed consolidated tape; IEX
  // alone if the account cannot read that.
  let dayFeed = "delayed_sip";
  const [iex, day, earnings, shares] = await Promise.all([
    snapsFor(account, symbols, FEED),
    snapsFor(account, symbols, "delayed_sip").catch(() => { dayFeed = FEED; return null; }),
    upcomingEarnings(admin).catch(() => ({} as Record<string, [string, string | null]>)),
    parts > 1 ? Promise.resolve(null) : sharesOutstanding().catch(() => null),
    parts > 1 ? Promise.resolve(null) : cikFor("AAPL").catch(() => null)
  ]);
  const rows: any[][] = [];
  for (const a of list) {
    const live = iex?.[a.symbol];
    const d = day?.[a.symbol] || live;
    if (!d && !live) continue;
    // The later of the two last trades: IEX's is real time but may be hours
    // old on a thin name; the consolidated one is fifteen minutes behind.
    const liveAt = live?.latestTrade?.t ? Date.parse(live.latestTrade.t) : 0;
    const dayAt = d?.latestTrade?.t ? Date.parse(d.latestTrade.t) : 0;
    const useLive = liveAt >= dayAt && num(live?.latestTrade?.p) !== null;
    const price = useLive ? num(live.latestTrade.p) : num(d?.latestTrade?.p) ?? num(d?.dailyBar?.c);
    if (price === null) continue;
    const cik = ciks?.get(a.symbol);
    rows.push([
      a.symbol, a.name, a.exchange, price, (useLive ? live?.latestTrade?.t : d?.latestTrade?.t) || null,
      // The day the day's candle belongs to (Alpaca stamps it at New York midnight).
      d?.dailyBar?.t ? nyDate(Date.parse(d.dailyBar.t) + 3600000) : null,
      num(d?.prevDailyBar?.c), num(d?.dailyBar?.o), num(d?.dailyBar?.h), num(d?.dailyBar?.l), num(d?.dailyBar?.c), num(d?.dailyBar?.v), num(d?.prevDailyBar?.v),
      num(d?.dailyBar?.vw), num(d?.dailyBar?.n),
      num(live?.latestQuote?.bp), num(live?.latestQuote?.ap),
      a.options, a.shortable, a.easyToBorrow, isFundName(a.name),
      cik && shares ? shares.get(cik) ?? null : null,
      earnings[a.symbol]?.[0] ?? null, earnings[a.symbol]?.[1] ?? null,
      a.fractionable
    ]);
  }
  return { columns: SCREEN_COLUMNS, rows, dayFeed, priceFeed: FEED, at: new Date().toISOString(), listed: list.length };
}

// Shares outstanding for every listed share the SEC has a count for, by symbol.
async function screenShares(account: any) {
  const [list, shares] = await Promise.all([screenList(account), sharesOutstanding(), cikFor("AAPL").catch(() => null)]);
  const out: Record<string, number> = {};
  for (const a of list) {
    const cik = ciks?.get(a.symbol);
    const n = cik ? shares.get(cik) : undefined;
    if (n) out[a.symbol] = n;
  }
  return { shares: out, count: Object.keys(out).length };
}

// `asOf`: a past date for the historical screen, whose daily numbers are
// those of the days before it.
async function screenDaily(account: any, symbols: string[], asOf = "") {
  const list = [...new Set(symbols.map((s) => String(s).toUpperCase()))].filter((s) => SYMBOL.test(s)).slice(0, DAILY_MAX);
  if (!list.length) return { stats: {}, feed: "sip" };
  const past = /^\d{4}-\d{2}-\d{2}$/.test(asOf) && asOf < nyDate() ? asOf : "";
  const until = past ? Date.parse(`${past}T00:00:00Z`) : Date.now();
  // Two years and a little: the standard deviation channel fits the last
  // 500 daily closes (_shared/screenStats.ts CHANNEL_DAYS); everything else
  // needs a year.
  const start = iso(until - 740 * 86400000);
  // Consolidated history ends fifteen minutes back for an account without a
  // paid data plan; finished days are all the screen uses anyway.
  const end = iso(past ? until : Date.now() - 16 * 60000);
  const read = async (feed: string) => {
    const all: Record<string, any[]> = {};
    let token: string | null = null;
    let pages = 0;
    do {
      const page = await alpacaFetch(`${DATA}/stocks/bars?symbols=${list.join(",")}&timeframe=1Day&start=${start}&end=${end}&limit=10000&feed=${feed}&adjustment=split` +
        (token ? `&page_token=${encodeURIComponent(token)}` : ""), account);
      for (const [s, bars] of Object.entries(page?.bars || {})) (all[s] = all[s] || []).push(...(bars as any[]));
      token = page?.next_page_token || null;
      pages += 1;
    } while (token && pages < DAILY_PAGES);
    // A read cut short would leave the last symbols' recent days out (pages
    // run symbol by symbol) and their figures wrong: refuse it instead.
    if (token) throw new Error(`Daily candles for ${list.length} shares ran past ${DAILY_PAGES} pages`);
    return all;
  };
  let feed = "sip";
  const bars = await read("sip").catch(() => { feed = FEED; return read(FEED); });
  const today = past || nyDate();
  const stats: Record<string, any> = {};
  for (const s of list) stats[s] = dailyStats(bars[s] || [], today);
  return { stats, feed };
}

// ---------- the historical screen ----------
//
// "Historical screener to filter stock in history to get the criteria for
// the stocks in play at that period" (25 Oct). Every listed share's daily
// candles from six weeks before a past date through it, read in slices of
// symbols together and reduced to one row each as they arrive
// (_shared/screenHistory.ts); at the open, the pre-market of the shares that
// gapped most, from their one-minute candles (stage "premarket", for the
// symbols the screen picks). The market comes in parts (`part` of `parts`):
// a function has about two seconds of processor time a request, and the
// whole market's candles in one request took more (25 Oct, "CPU Time
// exceeded"). Each part is kept by the instance a few hours per account and
// date: the past does not change.
//
// The universe is the shares listed today: a company delisted since is
// missing (survivorship), and names, shares outstanding and options are
// today's.

const HISTORY_COLUMNS = [
  "symbol", "name", "exchange", "price", "priceAt", "day", "prevClose", "open", "high", "low", "close", "volume", "prevVolume", "vwap", "trades",
  "bid", "ask", "options", "shortable", "easyToBorrow", "fund", "shares", "earnDate", "earnSession",
  "lastDate", "lastClose", "avgVol20", "avgDollar20", "atr14", "sma20", "d5", "d21", "pmVolume", "pmHigh", "pmLow", "pmLast", "fractionable"
];
const HISTORY_CHUNK = 300;
const PM_CANDIDATES = 300;
const PM_CHUNK = 25;
const historyCache = new Map<string, { at: number; value: any }>();

const pastDateProblem = (date: string) => (!/^\d{4}-\d{2}-\d{2}$/.test(date) ? "Pick a date."
  : date < "2016-01-04" ? "Alpaca's history starts in 2016."
    : date >= nyDate() ? "Pick a day before today: today is the live screen." : null);

async function screenHistory(account: any, date: string, asOf: "open" | "close", partIn = 0, partsIn = 1) {
  const problem = pastDateProblem(date);
  if (problem) return { error: problem };
  const parts = Math.min(8, Math.max(1, Math.floor(partsIn) || 1));
  const part = Math.min(parts - 1, Math.max(0, Math.floor(partIn) || 0));
  const key = `${account.id}|${date}|${asOf}|${part}/${parts}`;
  const hit = historyCache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600000) return hit.value;

  const everyone = (await assetList(account)).filter((a) => a.assetClass === "us_equity" && SCREEN_EXCHANGES.has(a.exchange) && SYMBOL.test(a.symbol));
  // By symbol, as screenUniverse (partOf): never by position in this instance's list.
  const list = parts > 1 ? everyone.filter((a) => partOf(a.symbol, parts) === part) : everyone;
  const [shares] = await Promise.all([sharesOutstanding().catch(() => null), cikFor("AAPL").catch(() => null)]);
  const start = iso(Date.parse(`${date}T00:00:00Z`) - 45 * 86400000);
  const end = iso(Date.parse(`${date}T23:59:59Z`));
  let feed = "sip";
  const readDaily = async (symbols: string[], f: string) => {
    const all: Record<string, any[]> = {};
    let token: string | null = null;
    let pages = 0;
    do {
      const page = await alpacaFetch(`${DATA}/stocks/bars?symbols=${symbols.join(",")}&timeframe=1Day&start=${start}&end=${end}&limit=10000&feed=${f}&adjustment=split` +
        (token ? `&page_token=${encodeURIComponent(token)}` : ""), account);
      for (const [sym, bars] of Object.entries(page?.bars || {})) (all[sym] = all[sym] || []).push(...(bars as any[]));
      token = page?.next_page_token || null;
      pages += 1;
    } while (token && pages < 8);
    return all;
  };
  const chunks: Asset[][] = [];
  for (let i = 0; i < list.length; i += HISTORY_CHUNK) chunks.push(list.slice(i, i + HISTORY_CHUNK));
  const found: { a: Asset; r: NonNullable<ReturnType<typeof historyRow>> }[] = [];
  await inBatches(chunks, 6, async (c) => {
    const symbols = c.map((a) => a.symbol);
    const bars = await readDaily(symbols, feed).catch(() => { feed = FEED; return readDaily(symbols, FEED); });
    for (const a of c) {
      // A day's candle is stamped at New York midnight (4:00 or 5:00 UTC),
      // the same calendar date in UTC: read straight from the stamp.
      const r = historyRow(bars[a.symbol] || [], date, asOf);
      if (r) found.push({ a, r });
    }
    return null;
  });
  const rows = found.map(({ a, r }) => {
    const cik = ciks?.get(a.symbol);
    return [
      a.symbol, a.name, a.exchange, asOf === "close" ? r.close : r.open, null, r.day, r.prevClose, r.open, r.high, r.low, r.close, r.volume, r.prevVolume, r.vwap, r.trades,
      null, null, a.options, a.shortable, a.easyToBorrow, isFundName(a.name), cik && shares ? shares.get(cik) ?? null : null, null, null,
      r.lastDate, r.lastClose, r.avgVol20, r.avgDollar20, r.atr14, r.sma20, r.d5, r.d21,
      null, null, null, null, a.fractionable
    ];
  });
  const value = { columns: HISTORY_COLUMNS, rows, history: true, date, asOf, part, parts, dayFeed: feed, priceFeed: feed, at: new Date().toISOString(), listed: everyone.length };
  historyCache.set(key, { at: Date.now(), value });
  if (historyCache.size > 40) historyCache.delete(historyCache.keys().next().value!);
  return value;
}

// A day's pre-market, 4:00 to 9:30 New York, for the symbols asked (the
// screen asks for the biggest moves among liquid shares). A past day's, or
// today's for the live screen (26 Oct, before the open: "Screener is not
// working", every screen on today's volume empty): the consolidated tape up
// to sixteen minutes ago, as far as an account without a paid data plan may
// read it. `through` is where it reaches; `complete` once that is 9:30.
async function screenPremarket(account: any, date: string, symbolsIn: string[]) {
  const today = date === nyDate();
  const problem = today ? null : pastDateProblem(date);
  if (problem) return { error: problem };
  const symbols = [...new Set(symbolsIn.map((x) => String(x).toUpperCase()))].filter((x) => SYMBOL.test(x)).slice(0, PM_CANDIDATES);
  const open = nyMoment(date, "09:30") - 1000;
  const until = today ? Math.min(open, Date.now() - 16 * 60000) : open;
  if (until <= nyMoment(date, "04:00")) return { date, pm: {}, feed: "sip", through: null, complete: false };
  const from = iso(nyMoment(date, "04:00"));
  const to = iso(until);
  const groups: string[][] = [];
  for (let i = 0; i < symbols.length; i += PM_CHUNK) groups.push(symbols.slice(i, i + PM_CHUNK));
  const pm: Record<string, ReturnType<typeof premarket>> = {};
  let feed = "sip";
  const read = async (g: string[], f: string) => {
    const all: Record<string, any[]> = {};
    let token: string | null = null;
    let pages = 0;
    do {
      const page = await alpacaFetch(`${DATA}/stocks/bars?symbols=${g.join(",")}&timeframe=1Min&start=${from}&end=${to}&limit=10000&feed=${f}` +
        (token ? `&page_token=${encodeURIComponent(token)}` : ""), account);
      for (const [sym, bars] of Object.entries(page?.bars || {})) (all[sym] = all[sym] || []).push(...(bars as any[]));
      token = page?.next_page_token || null;
      pages += 1;
    } while (token && pages < 6);
    return all;
  };
  await inBatches(groups, 6, async (g) => {
    const all = await read(g, feed).catch(() => { feed = FEED; return read(g, FEED); });
    for (const sym of g) pm[sym] = premarket(all[sym] || []);
    return null;
  });
  return { date, pm, feed, through: to, complete: until === open };
}

// A session's after hours, 16:00 to 20:00 New York (29 Oct: "Does the scanner
// have pre open and after market hours in the filter"): each symbol's volume,
// high, low and last price after the close (from 16:01: the 16:00 minute holds
// the closing auction, screenHistory afterHours), and the close they are
// measured against, from consolidated minute candles (today's up to fifteen
// minutes ago).
async function screenAfterHours(account: any, date: string, symbolsIn: string[]) {
  const today = date === nyDate();
  const problem = today ? null : pastDateProblem(date);
  if (problem) return { error: problem };
  const symbols = [...new Set(symbolsIn.map((x) => String(x).toUpperCase()))].filter((x) => SYMBOL.test(x)).slice(0, PM_CANDIDATES);
  // After hours runs to the next pre-market (11 Nov, the owner: "Aftermarket
  // goes until the pre-market. So everything before the pre-market, it's
  // considered aftermarket"): 16:01 to 20:00 on the consolidated tape, then
  // the night to 4:00 on the next weekday from Blue Ocean, Alpaca's overnight
  // venue ("boats"; the consolidated tape holds next to none of it: NVDA,
  // 9-10 Nov, 466 minutes there against 1), when the account's plan has it.
  const close = nyMoment(date, "16:00");
  const evening = nyMoment(date, "20:00");
  const end = nyMoment(nextWeekday(date), "04:00");
  const until = Math.min(end, Date.now() - 16 * 60000);
  if (until <= close + 60000) return { date, ah: {}, feed: "sip", overnight: false, through: null, complete: false };
  const groups: string[][] = [];
  for (let i = 0; i < symbols.length; i += PM_CHUNK) groups.push(symbols.slice(i, i + PM_CHUNK));
  const ah: Record<string, ReturnType<typeof afterHours>> = {};
  let feed = "sip";
  let overnight = until > evening;
  const read = async (g: string[], f: string, from: number, to: number) => {
    const all: Record<string, any[]> = {};
    let token: string | null = null;
    let pages = 0;
    do {
      const page = await alpacaFetch(`${DATA}/stocks/bars?symbols=${g.join(",")}&timeframe=1Min&start=${iso(from)}&end=${iso(to)}&limit=10000&feed=${f}` +
        (token ? `&page_token=${encodeURIComponent(token)}` : ""), account);
      for (const [sym, bars] of Object.entries(page?.bars || {})) (all[sym] = all[sym] || []).push(...(bars as any[]));
      token = page?.next_page_token || null;
      pages += 1;
    } while (token && pages < 10);
    return all;
  };
  const eveningTo = Math.min(until, evening);
  await inBatches(groups, 6, async (g) => {
    const [day, night] = await Promise.all([
      read(g, feed, close - 60000, eveningTo).catch(() => { feed = FEED; return read(g, FEED, close - 60000, eveningTo); }),
      overnight ? read(g, "boats", evening, until).catch(() => { overnight = false; return {} as Record<string, any[]>; }) : ({} as Record<string, any[]>)
    ]);
    for (const sym of g) ah[sym] = afterHours([...(day[sym] || []), ...(night[sym] || [])], iso(close));
    return null;
  });
  return { date, ah, feed, overnight, through: iso(until), complete: until === end };
}

/** The weekday after `date` ("YYYY-MM-DD"). */
function nextWeekday(date: string) {
  let d = new Date(`${date}T12:00:00Z`);
  do { d = new Date(d.getTime() + 86400000); } while ([0, 6].includes(d.getUTCDay()));
  return d.toISOString().slice(0, 10);
}

// One order as the terminal shows it, finished or not: what was asked, what
// filled and at what average price, and when.
function orderView(o: any) {
  return {
    id: o.id, symbol: o.asset_class === "crypto" ? cryptoSymbol(o.symbol) : o.symbol, assetClass: o.asset_class,
    side: o.side, type: o.type, tif: o.time_in_force, status: o.status,
    qty: num(o.qty), notional: num(o.notional), filled: num(o.filled_qty), avgPrice: num(o.filled_avg_price),
    limit: num(o.limit_price), stop: num(o.stop_price),
    submittedAt: o.submitted_at || o.created_at || null, filledAt: o.filled_at || null,
    updatedAt: o.updated_at || null, orderClass: o.order_class || "simple",
    // A price change makes a new order at Alpaca; the old one ends "replaced"
    // and names it, so whatever follows the order carries on with the new one.
    replacedBy: o.replaced_by || null
  };
}

// The ticket follows its order to the end: sent, accepted, filled (or
// cancelled, or refused), with the fill price, rather than showing the first
// status and stopping. The attempt record follows too.
async function orderStatus(admin: any, account: any, orderId: string) {
  const o = await alpacaFetch(`${tradingBase(account)}/orders/${encodeURIComponent(orderId)}`, account);
  inBackground(updateAttempt(admin, o.id, o.status, o.filled_qty, o.filled_avg_price));
  return { order: orderView(o) };
}

async function accountView(account: any) {
  const base = tradingBase(account);
  // Working orders, and the last week's finished ones (filled, cancelled,
  // rejected): a filled order leaves the working list at once, and a trader
  // looks for it next ("I bought. I see them on Alpaca. Not here", 24 Oct).
  const week = new Date(Date.now() - 7 * 86400000).toISOString();
  const [acct, positions, orders, closed] = await Promise.all([
    alpacaFetch(`${base}/account`, account),
    alpacaFetch(`${base}/positions`, account),
    alpacaFetch(`${base}/orders?status=open&nested=true&limit=200`, account),
    alpacaFetch(`${base}/orders?status=closed&after=${week}&limit=100&direction=desc`, account).catch(() => [])
  ]);
  return {
    paper: !!account.is_paper,
    buyingPower: num(acct?.buying_power), cash: num(acct?.cash), equity: num(acct?.equity),
    dayTradeCount: num(acct?.daytrade_count), patternDayTrader: !!acct?.pattern_day_trader,
    // The account summary tab ("a snapshot of the account summary ... including
    // options buying power", 24 Oct): the broker's own figures, as it reports
    // them, nothing derived here except today's change in equity.
    summary: {
      accountNumber: acct?.account_number || null, status: acct?.status || null, currency: acct?.currency || "USD",
      equity: num(acct?.equity), lastEquity: num(acct?.last_equity),
      dayChange: num(acct?.equity) !== null && num(acct?.last_equity) !== null ? num(acct?.equity)! - num(acct?.last_equity)! : null,
      cash: num(acct?.cash), longMarketValue: num(acct?.long_market_value), shortMarketValue: num(acct?.short_market_value),
      buyingPower: num(acct?.buying_power), regtBuyingPower: num(acct?.regt_buying_power),
      daytradingBuyingPower: num(acct?.daytrading_buying_power), optionsBuyingPower: num(acct?.options_buying_power),
      nonMarginableBuyingPower: num(acct?.non_marginable_buying_power),
      initialMargin: num(acct?.initial_margin), maintenanceMargin: num(acct?.maintenance_margin), sma: num(acct?.sma),
      multiplier: num(acct?.multiplier), optionsApprovedLevel: num(acct?.options_approved_level), optionsTradingLevel: num(acct?.options_trading_level),
      dayTradeCount: num(acct?.daytrade_count), patternDayTrader: !!acct?.pattern_day_trader,
      shortingEnabled: acct?.shorting_enabled ?? null, cryptoStatus: acct?.crypto_status || null,
      tradingBlocked: !!acct?.trading_blocked, accountBlocked: !!acct?.account_blocked,
      accruedFees: num(acct?.accrued_fees), pendingTransferIn: num(acct?.pending_transfer_in)
    },
    positions: positionsView(positions),
    recent: (Array.isArray(closed) ? closed : []).map(orderView),
    orders: workingView(orders)
  };
}

function positionsView(positions: any) {
  return (Array.isArray(positions) ? positions : [])
    .filter((p: any) => p.asset_class === "us_equity" || p.asset_class === "crypto")
    .map((p: any) => ({
      symbol: p.asset_class === "crypto" ? cryptoSymbol(p.symbol) : p.symbol, assetClass: p.asset_class,
      // The quantity exactly as the broker holds it, for selling all of it:
      // a coin after fees is rarely a round number (0.498749999 ETH).
      qty: num(p.qty), qtyText: String(p.qty_available ?? p.qty ?? ""), side: p.side, avgPrice: num(p.avg_entry_price), last: num(p.current_price),
      marketValue: num(p.market_value), unrealized: num(p.unrealized_pl), unrealizedPct: num(p.unrealized_plpc),
      today: num(p.unrealized_intraday_pl)
    }));
}

function workingView(orders: any) {
  return (Array.isArray(orders) ? orders : []).map((o: any) => ({
    id: o.id, symbol: o.asset_class === "crypto" ? cryptoSymbol(o.symbol) : o.symbol, assetClass: o.asset_class,
    side: o.side, qty: num(o.qty), notional: num(o.notional), filled: num(o.filled_qty), type: o.type,
    limit: num(o.limit_price), stop: num(o.stop_price), tif: o.time_in_force, status: o.status,
    orderClass: o.order_class || "simple", submittedAt: o.submitted_at, extendedHours: !!o.extended_hours,
    legs: (o.legs || []).map((l: any) => ({ id: l.id, side: l.side, type: l.type, limit: num(l.limit_price), stop: num(l.stop_price), status: l.status }))
  }));
}

// What Alpaca's live feeds actually send, read from the server: run from the
// database with a scheduler ticket (no user), through the house data account,
// market data only. It opens the crypto and the stock stream at the same time,
// as marketStream does for a watchlist of both, and for a few seconds counts
// what arrives: trades, quotes, order-book messages, and whether the stock
// feed accepts an order-book subscription at all. The terminal's Level 2 and
// time & sales are built on these answers rather than on memory.
async function feedCheck(url: string, auth: { key: string; secret: string }, subscribe: Record<string, string[]>, seconds: number) {
  const report: any = { url, authenticated: false, subscription: null, errors: [], counts: {}, firstBook: null, firstTrade: null };
  await new Promise<void>((resolve) => {
    let ws: WebSocket;
    try { ws = new WebSocket(url); } catch (e) { report.errors.push(String(e)); resolve(); return; }
    const done = () => { try { ws.close(); } catch { /* closed */ } resolve(); };
    const timer = setTimeout(done, seconds * 1000);
    ws.onopen = () => ws.send(JSON.stringify({ action: "auth", ...auth }));
    ws.onmessage = (e) => {
      let msgs: any[] = [];
      try { msgs = JSON.parse(String(e.data)); } catch { return; }
      for (const m of Array.isArray(msgs) ? msgs : []) {
        report.counts[m.T] = (report.counts[m.T] || 0) + 1;
        if (m.T === "success" && m.msg === "authenticated") {
          report.authenticated = true;
          ws.send(JSON.stringify({ action: "subscribe", ...subscribe }));
        }
        if (m.T === "subscription") report.subscription = m;
        if (m.T === "error") report.errors.push(`${m.code}: ${m.msg}`);
        if (m.T === "o" && !report.firstBook) report.firstBook = { symbol: m.S, reset: !!m.r, bids: m.b?.length ?? 0, asks: m.a?.length ?? 0, bestBid: m.b?.[0], bestAsk: m.a?.[0] };
        if (m.T === "t" && !report.firstTrade) report.firstTrade = m;
      }
    };
    ws.onerror = () => report.errors.push("socket error");
    ws.onclose = (e) => { report.closed = { code: e.code, reason: e.reason }; clearTimeout(timer); resolve(); };
  });
  return report;
}

// The terminal's own relay (the code marketStream runs), against the live
// feeds with a stand-in browser: it opens on BTC/USD's book, then switches to
// ETH/USD's, as the terminal does when another coin is picked, and counts what
// comes back. Proves the book arrives whole, keeps updating, and follows the
// selected coin; and that shares and coins stream side by side.
async function relayCheck(auth: { key: string; secret: string }, seconds: number, extra: string[] = []) {
  const got: { at: number; m: any }[] = [];
  const client: any = {
    readyState: WebSocket.OPEN,
    send: (d: string) => got.push({ at: Date.now(), m: JSON.parse(d) }),
    close: () => { client.readyState = WebSocket.CLOSED; }
  };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  // More coins give a thin tape more chances to print while the check listens.
  const more = extra.filter((c) => CRYPTO.test(c)).slice(0, 20);
  // "EODHD" among the extras: shares from EODHD's stream, as the owner's terminal has them.
  const eodhdKey = extra.includes("EODHD") ? Deno.env.get("EODHD_API_KEY") || null : null;
  relayDetail(client, auth, ["BTC/USD", "ETH/USD", "SPY", "AAPL", ...more], "BTC/USD", eodhdKey ? "eodhd" : "iex", eodhdKey);
  client.onopen?.();
  await wait(seconds * 500);
  const switchedAt = Date.now();
  client.onmessage?.({ data: JSON.stringify({ action: "set", symbols: ["BTC/USD", "ETH/USD", "SOL/USD", "SPY", ...more], book: "ETH/USD" }) });
  await wait(seconds * 500);
  client.onclose?.();
  const count = (f: (m: any, at: number) => boolean) => got.filter((g) => f(g.m, g.at)).length;
  const firstEth = got.find((g) => g.m.type === "book" && g.m.symbol === "ETH/USD" && g.m.reset)?.m;
  // How long after Alpaca's own timestamp each kind of message reached this
  // server: the delay before anything is drawn. Median and 95th percentile, ms.
  const delay = (type: string) => {
    const d = got.filter((g) => g.m.type === type && g.m.at).map((g) => g.at - Date.parse(g.m.at)).filter(Number.isFinite).sort((a, b) => a - b);
    return d.length ? { n: d.length, median: d[Math.floor(d.length / 2)], p95: d[Math.floor(d.length * 0.95)] } : null;
  };
  return {
    delayMs: { trade: delay("trade"), quote: delay("quote"), book: delay("book") },
    ready: got.filter((g) => g.m.type === "ready").map((g) => g.m.feed || "set"),
    problems: got.filter((g) => g.m.type === "error" || g.m.type === "feed").map((g) => g.m),
    btcBook: { whole: count((m) => m.type === "book" && m.symbol === "BTC/USD" && m.reset), changes: count((m) => m.type === "book" && m.symbol === "BTC/USD" && !m.reset) },
    // A second's grace for what was already on its way when the switch was sent.
    btcBookAfterSwitch: count((m, at) => m.type === "book" && m.symbol === "BTC/USD" && at > switchedAt + 1000),
    ethBook: { whole: count((m) => m.type === "book" && m.symbol === "ETH/USD" && m.reset), changes: count((m) => m.type === "book" && m.symbol === "ETH/USD" && !m.reset), levels: firstEth ? { bids: firstEth.bids.length, asks: firstEth.asks.length } : null },
    quotes: Object.fromEntries(["BTC/USD", "ETH/USD", "SOL/USD", "SPY", "AAPL"].map((s) => [s, count((m) => m.type === "quote" && m.symbol === s)])),
    shareSource: eodhdKey ? "eodhd" : "iex",
    trades: got.filter((g) => g.m.type === "trade").slice(0, 40).map((g) => ({ symbol: g.m.symbol, price: g.m.price, size: g.m.size, takerSide: g.m.takerSide, session: g.m.session, at: g.m.at })),
    bars: count((m) => m.type === "bar")
  };
}

// How an account signs in to Alpaca's data streams: its key pair, or, for an
// account connected by OAuth, the word "oauth" and the user's token (Alpaca's
// streaming docs; the token, never the app's client secret). OAuth first, as
// authHeaders does for REST.
const streamAuth = (a: any) =>
  a?.oauth_access_token ? { key: "oauth", secret: a.oauth_access_token }
    : a?.api_key && a?.api_secret ? { key: a.api_key, secret: a.api_secret } : null;

// `only` runs one feed ("stocks" or "crypto"), to tell a per-feed connection
// limit from one shared across feeds; `seconds` listens longer, for a thin
// tape; `accountId` signs in with another account, when the house account's
// one connection per feed is in use (a terminal open on it, say).
// Read-only checks the owner's reports call for, 24 Oct: "the price levels are
// different between the intervals" and "today's order is not showing".
// `bars`: one stock day's minute candles combined (all hours, and regular hours
// only) against Alpaca's hourly and daily candles for the same day.
// `account`: the account's positions with their exact quantities, and its
// working and finished orders as Alpaca returns them.
async function diagnose(account: any, mode: string, symbol: string, day: string) {
  if (mode === "account") {
    const base = tradingBase(account);
    const week = new Date(Date.now() - 7 * 86400000).toISOString();
    const [positions, open, closed] = await Promise.all([
      alpacaFetch(`${base}/positions`, account),
      alpacaFetch(`${base}/orders?status=open&limit=50`, account),
      alpacaFetch(`${base}/orders?status=closed&after=${week}&limit=100&direction=desc`, account).catch((e: Error) => ({ error: e.message }))
    ]);
    return {
      positions: (positions || []).map((p: any) => ({ symbol: p.symbol, qty: p.qty, qtyAvailable: p.qty_available, cls: p.asset_class })),
      open: (open || []).map((o: any) => ({ symbol: o.symbol, side: o.side, qty: o.qty, status: o.status, type: o.type })),
      // Enough of each to tell who placed it and why it ended: its type, price,
      // duration, extended hours, the client id (TERM_ for the terminal's).
      closed: Array.isArray(closed) ? closed.slice(0, 25).map((o: any) => ({
        symbol: o.symbol, side: o.side, qty: o.qty, notional: o.notional, filled: o.filled_qty, avg: o.filled_avg_price, status: o.status,
        type: o.type, limit: o.limit_price, stop: o.stop_price, tif: o.time_in_force, ext: o.extended_hours, cls: o.order_class, client: String(o.client_order_id || "").slice(0, 12),
        submitted: o.submitted_at, canceled: o.canceled_at, expired: o.expired_at, at: o.filled_at || o.updated_at
      })) : closed,
      closedCount: Array.isArray(closed) ? closed.length : null,
      // Every order cancelled in the last three hours, whenever it was placed.
      cancelledLately: Array.isArray(closed) ? closed.filter((o: any) => o.canceled_at && Date.parse(o.canceled_at) > Date.now() - 3 * 3600000).map((o: any) => ({
        symbol: o.symbol, side: o.side, qty: o.qty, filled: o.filled_qty, type: o.type, limit: o.limit_price, stop: o.stop_price, tif: o.time_in_force, cls: o.order_class,
        client: String(o.client_order_id || "").slice(0, 14), submitted: o.submitted_at, canceled: o.canceled_at
      })) : null
    };
  }
  const start = `${day}T00:00:00Z`;
  const end = `${day}T23:59:59Z`;
  const get = async (tf: string) => {
    const r = await alpacaFetch(`${DATA}/stocks/${encodeURIComponent(symbol)}/bars?timeframe=${tf}&start=${start}&end=${end}&limit=10000&feed=${FEED}&adjustment=split`, account);
    return r?.bars || [];
  };
  const [m1, h1, d1] = await Promise.all([get("1Min"), get("1Hour"), get("1Day")]);
  const agg = (list: any[]) => list.length ? { open: list[0].o, high: Math.max(...list.map((b) => b.h)), low: Math.min(...list.map((b) => b.l)), close: list.at(-1).c, volume: list.reduce((a, b) => a + b.v, 0), first: list[0].t, last: list.at(-1).t } : null;
  const ny = (t: string) => { const d = new Date(t); const m = Number(d.toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false })) * 60 + d.getUTCMinutes(); return m; };
  const regular = m1.filter((b: any) => { const m = ny(b.t); return m >= 570 && m < 960; });
  return {
    symbol, day,
    minutesAllHours: agg(m1), minutesRegular: agg(regular), hoursAll: agg(h1),
    dailyBar: d1[0] ? { open: d1[0].o, high: d1[0].h, low: d1[0].l, close: d1[0].c, volume: d1[0].v, t: d1[0].t } : null,
    firstHours: h1.slice(0, 3).map((b: any) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c }))
  };
}

// Gamma exposure on past days (lib: _shared/gexHistory.ts), kept in
// gex_history. For each weekday from `from` to `to` not yet kept: the
// options' open interest as OPRA published it at 6:30 New York, and their
// best bid and offer in the minute before the close (Databento, read through
// the project's DATABENTO_API_KEY), with the stock's price that minute
// (EODHD's one-minute candles). Each day is priced first and the run stops
// before the total charged for the symbol over the range would pass `budget`
// dollars, or after about 100 seconds; called again, it carries on.
// Gamma for the screener (8 Nov, the owner, approving the design: "let's try
// this combination and see"; lib: _shared/gexScreen.js). From 7:00 New York
// on weekdays, after the 6:30 open interest: the first run lists the day's
// shares, the optionable ones that traded the most dollars in the last full
// session; each run after works out one of them (its chain is most of a
// request's processor time) and keeps it in gex_daily.
const GEX_SCREEN_COUNT = 300;
async function gexScreenJob(admin: any, force = false, count = GEX_SCREEN_COUNT) {
  const now = Date.now();
  const day = nyDate(now);
  const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
  if (!force && (dow === 0 || dow === 6 || now < nyMoment(day, "07:00"))) return { day, wait: "weekdays from 7:00 New York" };
  const house = await houseDataAccount(admin);
  if (!house) return { error: "No account to read market data with." };
  const { count: listed, error } = await admin.from("gex_daily").select("symbol", { count: "exact", head: true }).eq("day", day);
  if (error) return { error: error.message };
  if (!listed) {
    const symbols = (await screenList(house)).filter((a: any) => a.options).map((a: any) => a.symbol);
    const start = iso(Date.parse(`${day}T00:00:00Z`) - 8 * 86400000);
    const end = iso(Math.min(now - 16 * 60000, Date.parse(`${day}T00:00:00Z`)));
    const bars: Record<string, any[]> = {};
    const chunks: string[][] = [];
    for (let i = 0; i < symbols.length; i += 400) chunks.push(symbols.slice(i, i + 400));
    await inBatches(chunks, 4, async (list) => {
      let token: string | null = null;
      let pages = 0;
      do {
        const page = await alpacaFetch(`${DATA}/stocks/bars?symbols=${list.join(",")}&timeframe=1Day&start=${start}&end=${end}&limit=10000&feed=sip&adjustment=raw` +
          (token ? `&page_token=${encodeURIComponent(token)}` : ""), house);
        for (const [sym, b] of Object.entries(page?.bars || {})) (bars[sym] = bars[sym] || []).push(...(b as any[]).map((x: any) => ({ t: nyDate(Date.parse(x.t) + 3600000), c: x.c, v: x.v })));
        token = page?.next_page_token || null;
        pages += 1;
      } while (token && pages < 6);
    });
    const top = gexUniverse(bars, day, Math.max(1, Math.min(1000, count)));
    if (!top.length) return { error: "No daily candles to rank the shares by.", optionable: symbols.length };
    const { error: e } = await admin.from("gex_daily").upsert(
      top.map((x, i) => ({ symbol: x.symbol, day, rank: i + 1, dollar_vol: Math.round(x.dollarVol) })),
      { onConflict: "symbol,day", ignoreDuplicates: true }
    );
    if (e) return { error: e.message };
    await admin.from("gex_daily").delete().lt("day", nyDate(now - 10 * 86400000));
    return { day, listed: top.length, optionable: symbols.length };
  }
  const { data: claimed, error: ce } = await admin.rpc("gex_daily_claim", { p_day: day, p_n: 1 });
  if (ce) return { error: ce.message };
  const symbol = (claimed || []).map((r: any) => (typeof r === "string" ? r : r?.gex_daily_claim))[0];
  if (!symbol) return { day, left: 0 };
  try {
    const chain: any = await gexChain(house, symbol, 90, "iex");
    if (chain?.error) throw new Error(chain.error);
    const summary = screenSummary(chain, Date.now());
    const { error: ue } = await admin.from("gex_daily").update({
      status: summary ? "done" : "error", at: new Date().toISOString(), summary, error: summary ? null : "No contracts open within 30 days."
    }).eq("symbol", symbol).eq("day", day);
    if (ue) return { error: ue.message, symbol };
    return { day, symbol, done: !!summary, contracts: summary?.contracts ?? 0 };
  } catch (e) {
    const message = String((e as Error)?.message || e).slice(0, 300);
    await admin.from("gex_daily").update({ status: "error", at: new Date().toISOString(), error: message }).eq("symbol", symbol).eq("day", day);
    return { day, symbol, error: message };
  }
}

// Each share's latest figures from the morning runs, and how today's run is
// going, for the screener.
async function gexScreenRead(admin: any) {
  const day = nyDate();
  const [{ data, error }, total, done] = await Promise.all([
    admin.rpc("gex_daily_latest"),
    admin.from("gex_daily").select("symbol", { count: "exact", head: true }).eq("day", day),
    admin.from("gex_daily").select("symbol", { count: "exact", head: true }).eq("day", day).eq("status", "done")
  ]);
  if (error) return { error: error.message };
  const rows = (data || []).map((r: any) => [r.symbol, r.day, r.at, r.summary]);
  return { day, today: { listed: total.count ?? 0, done: done.count ?? 0 }, columns: ["symbol", "day", "at", "summary"], rows };
}

// The symbols with past days kept, and one symbol's days: each day's price at
// 3:59 p.m. New York and its net gamma, flip and walls for every expiry window
// (as gexBackfill kept them), for the Gamma page's History view (8 Nov, the
// owner: "build it inside the Gamma page").
async function gexHistoryList(admin: any, symbol: string) {
  const { data: symbols, error } = await admin.rpc("gex_history_symbols");
  if (error) return { error: error.message };
  const list = (symbols || []).map((r: any) => ({ symbol: r.symbol, days: r.days, from: r.first_day, to: r.last_day }));
  const sym = list.some((x: any) => x.symbol === symbol) ? symbol : list[0]?.symbol;
  if (!sym) return { symbols: [], symbol: null, days: [] };
  const { data, error: e } = await admin.from("gex_history")
    .select("day, spot, at, oi_published, windows:summary->windows, nearest:summary->expiries->0, nextWindows:summary->next->windows, nextNearest:summary->next->expiries->0")
    .eq("symbol", sym).order("day").limit(5000);
  if (e) return { error: e.message };
  const slim = (w: any) => (w ? { netGex: w.netGex ?? null, flip: w.flip ?? null, callWall: w.callWall ?? null, putWall: w.putWall ?? null } : null);
  return {
    symbols: list, symbol: sym,
    days: (data || []).map((r: any) => ({
      day: r.day, spot: Number(r.spot), at: r.at, oiPublished: r.oi_published,
      windows: { nearest: slim(r.windows?.nearest), week: slim(r.windows?.week), month: slim(r.windows?.month), all: slim(r.windows?.all) },
      nearest: r.nearest ? { expiry: r.nearest.expiry, share: r.nearest.share } : null,
      // Without the options expiring at that day's close.
      next: r.nextWindows ? { nearest: slim(r.nextWindows.nearest), week: slim(r.nextWindows.week), month: slim(r.nextWindows.month), all: slim(r.nextWindows.all) } : null,
      nextNearest: r.nextNearest ? { expiry: r.nextNearest.expiry, share: r.nextNearest.share } : null
    }))
  };
}

// One kept day's chain, in the live Gamma page's shape, for its charts.
async function gexHistoryDay(admin: any, symbol: string, day: string) {
  if (!SYMBOL.test(symbol) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Which symbol and day?" };
  const { data, error } = await admin.from("gex_history").select("chain, oi_published").eq("symbol", symbol).eq("day", day).maybeSingle();
  if (error) return { error: error.message };
  if (!data) return { error: `No ${symbol} gamma kept for ${day}.` };
  return { ...data.chain, oiPublished: data.oi_published, day };
}

// `only`: that one day of the range, so several calls can run side by side;
// the budget still counts everything kept over the range.
async function gexBackfill(admin: any, symbol: string, from: string, to: string, budget: number, only = "") {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (!SYMBOL.test(symbol)) return { error: "Which symbol?" };
  if (!day.test(from) || !day.test(to) || from > to) return { error: "from and to, YYYY-MM-DD." };
  if (!(budget > 0)) return { error: "A budget in dollars is required." };
  const key = Deno.env.get("DATABENTO_API_KEY");
  const eod = Deno.env.get("EODHD_API_KEY");
  if (!key || !eod) return { error: "DATABENTO_API_KEY and EODHD_API_KEY are both needed." };
  const auth = { Authorization: `Basic ${btoa(`${key}:`)}` };
  const started = Date.now();
  const { data: kept, error } = await admin.from("gex_history").select("day, usd").eq("symbol", symbol).gte("day", from).lte("day", to);
  if (error) return { error: error.message };
  const done = new Set((kept || []).map((r: any) => String(r.day)));
  let spent = (kept || []).reduce((t: number, r: any) => t + (Number(r.usd) || 0), 0);

  const days: string[] = [];
  for (let t = Date.parse(`${from}T12:00:00Z`); t <= Date.parse(`${to}T12:00:00Z`); t += 86400000) {
    const d = new Date(t);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) days.push(d.toISOString().slice(0, 10));
  }
  if (only) days.splice(0, days.length, ...days.filter((d) => d === only));
  // The stock's price at the end of the minute the quotes are read in: its
  // one-minute candle from EODHD, else that day's close.
  const eodhd = async (path: string) => {
    const r = await fetch(`https://eodhd.com/api/${path}&api_token=${encodeURIComponent(eod)}&fmt=json`);
    return r.ok ? await r.json() : [];
  };
  const priceAt = async (d: string, ms: number) => {
    const [minutes, daily] = await Promise.all([
      eodhd(`intraday/${symbol}.US?interval=1m&from=${ms / 1000 - 120}&to=${ms / 1000 + 120}`),
      eodhd(`eod/${symbol}.US?from=${d}&to=${d}`)
    ]);
    const m = (Array.isArray(minutes) ? minutes : []).find((b: any) => Number(b.timestamp) * 1000 === ms);
    if (m && Number(m.close) > 0) return { spot: Number(m.close), from: "minute" };
    const day = (Array.isArray(daily) ? daily : []).find((b: any) => String(b.date) === d);
    return day && Number(day.close) > 0 ? { spot: Number(day.close), from: "daily" } : null;
  };

  const db = (path: string, q: Record<string, string>) => fetch(`https://hist.databento.com/v0/${path}?${new URLSearchParams(q)}`, { headers: auth });
  const cost = async (q: Record<string, string>) => {
    const r = await db("metadata.get_cost", q);
    const v = Number(await r.text());
    return r.ok && Number.isFinite(v) ? v : null;
  };
  const csv = async (q: Record<string, string>) => {
    const r = await db("timeseries.get_range", { ...q, encoding: "csv", pretty_px: "true", pretty_ts: "true", map_symbols: "true" });
    const text = await r.text();
    if (!r.ok) throw new Error(`Databento ${r.status}: ${text.slice(0, 200)}`);
    return text;
  };

  const out: any[] = [];
  // One day read per call: a day's parsing uses most of a call's computing
  // time (8 Nov: ten in one call stopped at the eighth, WORKER_RESOURCE_LIMIT).
  let read = 0;
  for (const d of days) {
    if (done.has(d)) continue;
    if (read >= 1) { out.push({ day: d, left: "next call" }); break; }
    const close = closeOf(d);
    const base = { dataset: "OPRA.PILLAR", symbols: `${symbol}.OPT`, stype_in: "parent" };
    // 5:30 to 7:30 New York, around the 6:30 publication; the minute 15:58.
    const qOi = { ...base, schema: "statistics", start: iso(close - 10.5 * 3600000), end: iso(close - 8.5 * 3600000) };
    const qQuotes = { ...base, schema: "cbbo-1m", start: iso(close - 120000), end: iso(close - 60000) };
    const [c1, c2] = await Promise.all([cost(qOi), cost(qQuotes)]);
    if (c1 === null || c2 === null) { out.push({ day: d, error: "Databento would not price the day." }); break; }
    const usd = c1 + c2;
    if (usd === 0) { out.push({ day: d, skipped: "no data (a market holiday?)" }); continue; }
    if (spent + usd > budget) { out.push({ day: d, stopped: "budget", usd: Math.round(usd * 1e4) / 1e4, spent: Math.round(spent * 1e4) / 1e4 }); break; }
    try {
      const [statText, quoteText] = await Promise.all([csv(qOi), csv(qQuotes)]);
      spent += usd;
      read += 1;
      const { oi, published, records } = openInterestOf(statText);
      const quotes = quotesOf(quoteText);
      const px = await priceAt(d, close - 120000);
      const spot = px?.spot || null;
      if (!oi.size || !spot) { out.push({ day: d, error: !oi.size ? "no open interest in the window" : "no stock price", usd }); continue; }
      const chain = historyChain({ symbol, spot, at: close - 60000, oi, quotes, published });
      const summary: any = historySummary(chain);
      const m = summary.windows.month || summary.windows.all || {};
      const row = {
        symbol, day: d, spot, at: chain.at, oi_published: published, net_gex: m.netGex ?? null, flip: m.flip ?? null,
        call_wall: m.callWall ?? null, put_wall: m.putWall ?? null, summary, chain,
        counts: { ...chain.counts, oiRecords: records, quoteRecords: quotes.size, spotFrom: px?.from },
        source: "databento", usd
      };
      const { error: e } = await admin.from("gex_history").upsert(row);
      if (e) { out.push({ day: d, error: e.message, usd }); continue; }
      out.push({ day: d, usd: Math.round(usd * 1e4) / 1e4, spot, contracts: chain.rows.length, netGex: row.net_gex, flip: row.flip, callWall: row.call_wall, putWall: row.put_wall });
    } catch (e) {
      out.push({ day: d, error: String((e as Error)?.message || e) });
      break;
    }
  }
  return { symbol, from, to, budget, spent: Math.round(spent * 1e4) / 1e4, ms: Date.now() - started, days: out };
}

async function selftest(admin: any, only = "", seconds = 8, accountId = "", extra: string[] = []) {
  let house = await houseDataAccount(admin);
  if (accountId) {
    const { data } = await admin.from("trading_accounts").select("*").eq("id", accountId).maybeSingle();
    house = data && {
      ...data,
      api_key: await decryptSecret(data.api_key), api_secret: await decryptSecret(data.api_secret),
      oauth_access_token: await decryptSecret(data.oauth_access_token)
    };
  }
  if (only === "bars" || only === "account") return diagnose(house, only, extra[0] || "SPY", extra[1] || "2026-10-23");
  if (only === "history") {
    // Every interval's history as the chart receives it: how many candles,
    // the first and last, and the last close, for a coin and a share.
    const rows: any[] = [];
    for (const sym of [extra[0] || "BTC/USD", extra[1] || "AAPL"]) {
      for (const tf of ["1Min", "5Min", "15Min", "30Min", "1Hour", "2Hour", "4Hour", "1Day", "1Week", "1Month"]) {
        try {
          const r = await bars(house, sym, tf);
          const list = r.bars;
          rows.push({ sym, tf, n: list.length, first: list[0] ? iso(list[0].time * 1000) : null, last: list.at(-1) ? iso(list.at(-1).time * 1000) : null, close: list.at(-1)?.close ?? null });
        } catch (e) { rows.push({ sym, tf, error: String((e as Error).message || e) }); }
      }
    }
    return { rows };
  }
  if (only === "events") {
    // Earnings as the chart receives them, for a US filer, a bank that
    // reports before the open, a foreign filer and a fund.
    const out: Record<string, any> = {};
    for (const sym of extra.length ? extra : ["AAPL", "JPM", "NVDA", "TSM", "SPY"]) {
      try {
        const r = await earningsFor(admin, sym);
        out[sym] = { sources: r.sources, reports: r.earnings.slice(-6).map((e: any) => [e.date, e.session, e.source, e.upcoming, e.epsActual ?? null, e.epsEstimate ?? null, e.at ? iso(e.at * 1000) : null]) };
      } catch (e) { out[sym] = { error: String((e as Error).message || e) }; }
    }
    return out;
  }
  if (only === "screen") {
    // The screener's two reads, timed, with a sample of what comes back.
    if (extra[0] === "PARTS") {
      // The screen in four parts and the share counts, each timed, as the screener reads them.
      const timed = async (f: () => Promise<any>) => { const t = Date.now(); const r = await f(); return { ms: Date.now() - t, r }; };
      const got = await Promise.all([0, 1, 2, 3].map((p) => timed(() => screenUniverse(admin, house, p, 4))));
      const sh = await timed(() => screenShares(house));
      return { parts: got.map((g) => ({ ms: g.ms, rows: g.r.rows.length, listed: g.r.listed, bytes: JSON.stringify(g.r).length })), shares: { ms: sh.ms, count: sh.r.count } };
    }
    if (extra[0] === "PART") {
      // One part of four on its own, as the screener asks for it (PART, 0-3).
      const t = Date.now();
      const r = await screenUniverse(admin, house, Number(extra[1]) || 0, 4);
      const col = r.columns.indexOf("fractionable");
      return { ms: Date.now() - t, rows: r.rows.length, bytes: JSON.stringify(r).length, fractionable: r.rows.filter((x) => x[col]).length };
    }
    if (extra[0] === "AH") {
      // One session's after hours (AH, date, symbols...), timed, as the screener reads it.
      const t = Date.now();
      const r = await screenAfterHours(house, extra[1] || nyDate(), extra.length > 2 ? extra.slice(2) : ["AAPL", "NVDA", "TSLA"]);
      return { ms: Date.now() - t, ...r };
    }
    const t0 = Date.now();
    const u = await screenUniverse(admin, house);
    const t1 = Date.now();
    const col = (name: string) => u.columns.indexOf(name);
    const pick = (s: string) => u.rows.find((r) => r[0] === s);
    const names = (extra.length ? extra : ["AAPL", "NVDA", "SPY", "TSLA", "PLTR"]);
    const d = await screenDaily(house, names);
    const t2 = Date.now();
    return {
      universe: { ms: t1 - t0, bytes: JSON.stringify(u).length, listed: u.listed, rows: u.rows.length, dayFeed: u.dayFeed, withShares: u.rows.filter((r) => r[col("shares")]).length, withEarnings: u.rows.filter((r) => r[col("earnDate")]).length, withOptions: u.rows.filter((r) => r[col("options")]).length, funds: u.rows.filter((r) => r[col("fund")]).length },
      sample: Object.fromEntries(names.map((s) => [s, pick(s) ? Object.fromEntries(u.columns.map((c, i) => [c, pick(s)![i]])) : null])),
      daily: { ms: t2 - t1, feed: d.feed, stats: d.stats }
    };
  }
  if (only === "latency") {
    // How long each kind of request takes from wherever this instance runs:
    // the database, the broker's trading and data servers.
    const time = async (f: () => Promise<unknown>) => { const t = performance.now(); try { await f(); } catch { /* timed anyway */ } return Math.round(performance.now() - t); };
    const runs = async (f: () => Promise<unknown>, n = 4) => { const out: number[] = []; for (let i = 0; i < n; i++) out.push(await time(f)); return out; };
    return {
      region: Deno.env.get("SB_REGION") || null,
      db: await runs(() => admin.from("app_settings").select("key").limit(1)),
      settings: await runs(() => readSettings(admin), 2),
      account: await runs(() => loadAccount(admin, house.id, house.user_id), 2),
      tradingClock: await runs(() => alpacaFetch(`${tradingBase(house)}/clock`, house)),
      positions: await runs(() => alpacaFetch(`${tradingBase(house)}/positions`, house)),
      openOrders: await runs(() => alpacaFetch(`${tradingBase(house)}/orders?status=open&limit=5`, house)),
      quote: await runs(() => alpacaFetch(`${DATA}/stocks/AAPL/quotes/latest?feed=${FEED}`, house))
    };
  }
  if (only === "replay") {
    // A replay's two reads, as the chart receives them: counts, first and
    // last candle, the feed.
    const sym = extra[0] || "AAPL";
    const from = extra[1] || "2026-03-02T00:00:00Z";
    const out: Record<string, any> = {};
    const at = (days: number) => new Date(Date.parse(from) + days * 86400000).toISOString();
    for (const [tf, f, t] of [["1Min", at(-30), at(5)], ["30Min", at(-30 - (isCrypto(sym) ? 180 : 365)), at(-30)], ["1Day", at(-3650), at(366)]]) {
      const t0 = Date.now();
      const r: any = await replayData(house, sym, tf, f, t);
      // The longest stretch without a candle, in days: a short read shows here.
      const gap = r.bars ? Math.max(0, ...r.bars.slice(1).map((b: any, i: number) => b.time - r.bars[i].time)) / 86400 : null;
      out[tf] = r.error ? r : { ms: Date.now() - t0, feed: r.feed, n: r.bars.length, first: r.bars[0] && iso(r.bars[0].time * 1000), last: r.bars.at(-1) && iso(r.bars.at(-1).time * 1000), lastClose: r.bars.at(-1)?.close, maxGapDays: Math.round(gap * 10) / 10 };
    }
    return { symbol: sym, from, ...out };
  }
  if (only === "databento") {
    // Databento, for gamma history (8 Nov, the owner: "I added Databento key.
    // Test it ... This is for the Gamma historical"): whether the key works,
    // how far back OPRA's options data reaches and in which forms, and what
    // open interest and daily prices for a symbol's options would cost over a
    // day, a year and two. Metadata only: nothing is downloaded or billed.
    // The key is the project's DATABENTO_API_KEY secret, never returned.
    const key = Deno.env.get("DATABENTO_API_KEY");
    if (!key) return { error: "No DATABENTO_API_KEY secret on this project yet." };
    const auth = `Basic ${btoa(`${key}:`)}`;
    const get = async (path: string, q: Record<string, string> = {}) => {
      const t = Date.now();
      try {
        const r = await fetch(`https://hist.databento.com/v0/${path}?${new URLSearchParams(q)}`, { headers: { Authorization: auth } });
        const text = await r.text();
        let body: any;
        try { body = JSON.parse(text); } catch { body = text.slice(0, 300); }
        return { status: r.status, ms: Date.now() - t, body };
      } catch (e) {
        return { status: 0, ms: Date.now() - t, body: String((e as Error)?.message || e) };
      }
    };
    const datasets = await get("metadata.list_datasets");
    if (datasets.status !== 200) return { key: "refused", datasets };
    const [range, schemas] = await Promise.all([
      get("metadata.get_dataset_range", { dataset: "OPRA.PILLAR" }),
      get("metadata.list_schemas", { dataset: "OPRA.PILLAR" })
    ]);
    const end = String(range.body?.end || "").slice(0, 10) || nyDate();
    const back = (days: number) => nyDate(Date.parse(`${end}T12:00:00Z`) - days * 86400000);
    const symbols = extra.filter((x) => /^[A-Z]{1,5}$/.test(x));
    const asks: any[] = [];
    for (const sym of extra.includes("SAMPLE") || extra.includes("WINDOWS") ? [] : symbols.length ? symbols : ["SPY", "QQQ"]) {
      for (const schema of ["statistics", "ohlcv-1d", "definition"]) {
        for (const days of [1, 365, 730]) {
          const q = { dataset: "OPRA.PILLAR", symbols: `${sym}.OPT`, stype_in: "parent", schema, start: back(days), end };
          asks.push(Promise.all([get("metadata.get_cost", q), get("metadata.get_billable_size", q)]).then(([c, b]) => ({
            symbol: sym, schema, days, start: q.start, end,
            usd: c.status === 200 ? c.body : { status: c.status, error: c.body },
            mb: b.status === 200 && typeof b.body === "number" ? Math.round(b.body / 1e4) / 100 : { status: b.status, error: b.body }
          })));
        }
      }
    }
    // "SAMPLE": a few thousand statistics records from the start and the end
    // of one day, each first priced and read only under five cents, to see
    // which figures the statistics carry (stat_type), when each is published,
    // and so how narrow a daily read of open interest alone can be.
    const sample = !extra.includes("SAMPLE") ? null : await Promise.all([["00:00", "14:00"], ["19:30", "23:59"]].map(async ([from, to]) => {
      const day = back(1);
      const q = {
        dataset: "OPRA.PILLAR", symbols: `${symbols[0] || "SPY"}.OPT`, stype_in: "parent", schema: "statistics",
        start: `${day}T${from}:00Z`, end: `${day}T${to}:00Z`, limit: "3000"
      };
      const cost = await get("metadata.get_cost", q);
      if (cost.status !== 200 || !(Number(cost.body) < 0.05)) return { window: [from, to], skipped: "cost", cost };
      const t = Date.now();
      const r = await fetch(`https://hist.databento.com/v0/timeseries.get_range?${new URLSearchParams({ ...q, encoding: "json", pretty_px: "true", pretty_ts: "true", map_symbols: "true" })}`, { headers: { Authorization: auth } });
      const text = await r.text();
      if (r.status !== 200) return { window: [from, to], status: r.status, body: text.slice(0, 300) };
      const rows = text.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
      const byType: Record<string, any> = {};
      for (const x of rows) {
        const k = String(x.stat_type);
        const at = x.hd?.ts_event || x.ts_recv;
        const b = byType[k] || (byType[k] = { n: 0, first: at, last: at, example: x });
        b.n += 1;
        if (at < b.first) b.first = at;
        if (at > b.last) b.last = at;
      }
      return { window: [from, to], usd: cost.body, ms: Date.now() - t, records: rows.length, byType };
    }));
    // "WINDOWS": what gamma history needs, priced for one day (free): open
    // interest alone (its 6:30 New York burst), and each contract's best bid
    // and offer in one minute before the close (cbbo-1m) or one second
    // (cbbo-1s), from which its implied volatility is worked out.
    const windows = !extra.includes("WINDOWS") ? null : await Promise.all([
      ["open interest burst", "statistics", "T11:00:00Z", "T12:30:00Z"],
      ["quotes, one minute before the close", "cbbo-1m", "T20:58:00Z", "T20:59:00Z"],
      ["quotes, one second before the close", "cbbo-1s", "T20:59:00Z", "T20:59:01Z"]
    ].map(async ([what, schema, from, to]) => {
      const day = back(1);
      const q = { dataset: "OPRA.PILLAR", symbols: `${symbols[0] || "SPY"}.OPT`, stype_in: "parent", schema, start: `${day}${from}`, end: `${day}${to}` };
      const [c, n, b] = await Promise.all([get("metadata.get_cost", q), get("metadata.get_record_count", q), get("metadata.get_billable_size", q)]);
      return { what, schema, day, usd: c.status === 200 ? c.body : c, records: n.status === 200 ? n.body : n, mb: typeof b.body === "number" ? Math.round(b.body / 1e4) / 100 : b };
    }));
    return {
      key: "works",
      windows,
      datasets: datasets.body,
      opra: { range: range.status === 200 ? range.body : range, schemas: schemas.status === 200 ? schemas.body : schemas },
      costs: asks.length ? await Promise.all(asks) : "skipped",
      sample
    };
  }
  if (only === "eodhd") {
    // EODHD, a data vendor the owner holds a plan with (26 Oct: "Check EODHD
    // api i already have for real-time data and extended hours. See if it
    // works and how much it covers"): the plan, how far behind its latest
    // prices are, whether today's one-minute candles include the pre-market,
    // and how quickly its live trades and quotes arrive. The key is the
    // project's EODHD_API_KEY secret; it never leaves this function, and
    // nothing here returns it, nor the account's name or email.
    const key = Deno.env.get("EODHD_API_KEY");
    if (!key) return { error: "No EODHD_API_KEY secret on this project yet." };
    const secs = Math.min(30, Math.max(5, Number(seconds) || 15));
    const historyOnly = extra.includes("HISTORY");
    const extraSymbol = extra.find((x) => x !== "HISTORY" && /^[A-Z]{1,5}$/.test(x)) || "AAPL";
    // The weekday before today, New York.
    const lastSessionDay = () => {
      for (let back = 1; back < 8; back++) {
        const d = nyDate(Date.now() - back * 86400000);
        if (![0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay())) return d;
      }
      return nyDate(Date.now() - 86400000);
    };
    const get = async (path: string) => {
      const t = Date.now();
      try {
        const r = await fetch(`https://eodhd.com/api/${path}${path.includes("?") ? "&" : "?"}api_token=${encodeURIComponent(key)}&fmt=json`);
        const text = await r.text();
        let body: any;
        try { body = JSON.parse(text); } catch { body = text.slice(0, 200); }
        return { status: r.status, ms: Date.now() - t, body };
      } catch (e) { return { status: 0, ms: Date.now() - t, body: String(e) }; }
    };
    const now = Date.now() / 1000;
    const user = await get("user");
    const u = user.body && typeof user.body === "object" ? user.body : null;
    const plan = u ? { subscriptionType: u.subscriptionType, dailyRateLimit: u.dailyRateLimit, apiRequests: u.apiRequests, apiRequestsDate: u.apiRequestsDate, extraLimit: u.extraLimit } : { status: user.status, body: user.body };
    const rt = await get("real-time/AAPL.US?s=SPY.US,TSLA.US,NVDA.US");
    const quotes = (Array.isArray(rt.body) ? rt.body : rt.body && typeof rt.body === "object" ? [rt.body] : []).map((q: any) => ({
      code: q.code, price: q.close, prevClose: q.previousClose, changePct: q.change_p, volume: q.volume,
      at: Number(q.timestamp) ? new Date(q.timestamp * 1000).toISOString() : null, behindMin: Number(q.timestamp) ? Math.round((now - q.timestamp) / 60) : null
    }));
    const from = Math.floor(nyMoment(nyDate(), "04:00") / 1000);
    const intra = await get(`intraday/AAPL.US?interval=1m&from=${from}&to=${Math.floor(now)}`);
    const candles = Array.isArray(intra.body) ? intra.body : [];
    const intraday = {
      status: intra.status, n: candles.length, first: candles[0]?.datetime ?? null, last: candles.at(-1)?.datetime ?? null, lastClose: candles.at(-1)?.close ?? null,
      behindMin: candles.length ? Math.round((now - candles.at(-1).timestamp) / 60) : null, error: Array.isArray(intra.body) ? null : intra.body
    };
    const listenTo = (endpoint: string, symbols: string) => new Promise<any>((resolve) => {
      const rep: any = { endpoint, opened: false, messages: 0, first: null, said: [], errors: [], lag: [] as number[] };
      const finish = () => {
        const lag = [...rep.lag].sort((a: number, b: number) => a - b);
        resolve({ ...rep, lag: undefined, lagMs: lag.length ? { min: lag[0], median: lag[Math.floor(lag.length / 2)], max: lag.at(-1) } : null });
      };
      let sock: WebSocket;
      try { sock = new WebSocket(`wss://ws.eodhistoricaldata.com/ws/${endpoint}?api_token=${encodeURIComponent(key)}`); } catch (e) { rep.errors.push(String(e)); finish(); return; }
      const timer = setTimeout(() => { try { sock.close(); } catch { /* closed */ } finish(); }, secs * 1000);
      sock.onopen = () => { rep.opened = true; sock.send(JSON.stringify({ action: "subscribe", symbols })); };
      sock.onmessage = (e) => {
        let m: any;
        try { m = JSON.parse(String(e.data)); } catch { return; }
        if (m.status_code !== undefined || m.message) { rep.said.push({ status: m.status_code, message: m.message }); return; }
        rep.messages += 1;
        if (!rep.first) rep.first = m;
        if (m.t !== undefined) rep.lag.push(Date.now() - eodhdTime(m.t));
      };
      sock.onerror = () => rep.errors.push("socket error");
      sock.onclose = (e) => { clearTimeout(timer); rep.closed = { code: e.code, reason: e.reason }; finish(); };
    });
    // History EODHD could draw a chart's past from, as its stream draws the
    // present (26 Oct: "Where is the history for the already passed trades or
    // candles"): its tick data for the last 30 minutes, and its one-minute
    // candles for the last session. "history" alone runs just these.
    const ticksFrom = Math.floor(now) - 1800;
    const tk = await get(`ticks/?s=${extraSymbol}&from=${ticksFrom}&to=${Math.floor(now)}&limit=5000`);
    const tb: any = tk.body && typeof tk.body === "object" ? tk.body : null;
    const tts: number[] = Array.isArray(tb?.ts) ? tb.ts : [];
    const ticks = {
      status: tk.status, ms: tk.ms, n: tts.length,
      first: tts.length ? new Date(Math.min(...tts)).toISOString() : null, last: tts.length ? new Date(Math.max(...tts)).toISOString() : null,
      behindSec: tts.length ? Math.round(Date.now() / 1000 - Math.max(...tts) / 1000) : null,
      sample: tts.length ? Object.fromEntries(Object.keys(tb).map((k) => [k, Array.isArray(tb[k]) ? tb[k].slice(-3) : tb[k]])) : null,
      error: tts.length ? null : (typeof tk.body === "string" ? tk.body : JSON.stringify(tk.body).slice(0, 300))
    };
    const yFrom = Math.floor(nyMoment(lastSessionDay(), "04:00") / 1000);
    const yi = await get(`intraday/${extraSymbol}.US?interval=1m&from=${yFrom}&to=${yFrom + 16 * 3600}`);
    const yc = Array.isArray(yi.body) ? yi.body : [];
    const lastSession = { status: yi.status, n: yc.length, first: yc[0]?.datetime ?? null, last: yc.at(-1)?.datetime ?? null, error: Array.isArray(yi.body) ? null : yi.body };
    const recent = await get(`intraday/${extraSymbol}.US?interval=1m&from=${Math.floor(now) - 3 * 3600}&to=${Math.floor(now)}`);
    const rc = Array.isArray(recent.body) ? recent.body : [];
    const today = { status: recent.status, n: rc.length, last: rc.at(-1)?.datetime ?? null, behindMin: rc.length ? Math.round((now - rc.at(-1).timestamp) / 60) : null, error: Array.isArray(recent.body) ? null : recent.body };
    if (historyOnly) return { at: new Date().toISOString(), symbol: extraSymbol, plan, ticks, lastSession, today };
    const [trades, bidAsk] = await Promise.all([listenTo("us", "AAPL,SPY,TSLA,NVDA"), listenTo("us-quote", "AAPL,SPY,TSLA,NVDA")]);
    return { at: new Date().toISOString(), plan, realtime: { status: rt.status, ms: rt.ms, quotes, error: quotes.length ? null : rt.body }, intraday, ticks, lastSession, today, stream: { trades, quotes: bidAsk } };
  }
  if (only === "news") {
    // A share's news between two moments, as the news tab and the screen read it.
    const t0 = Date.now();
    const r: any = await newsFor(house, [extra[0] || "AAPL"], extra[1] || new Date(Date.now() - 3 * 86400000).toISOString(), extra[2] || "", "desc", 20);
    if (r.error) return r;
    return { ms: Date.now() - t0, n: r.news.length, truncated: r.truncated, first: r.news.slice(0, 6).map((n: any) => ({ at: n.at, source: n.source, headline: n.headline.slice(0, 120), symbols: n.symbols.slice(0, 6) })) };
  }
  if (only === "pastScreen") {
    // The historical screen as the screener receives it: how long, how many,
    // and the biggest gaps with their pre-market.
    const date = extra[0] || "2026-10-23";
    // The self-test's words come upper-cased, as symbols.
    const asOf = String(extra[1] || "").toLowerCase() === "close" ? "close" : "open";
    const part = Number(extra[2] || 0);
    const parts = Number(extra[3] || 4);
    const t0 = Date.now();
    const r: any = await screenHistory(house, date, asOf, part, parts);
    if (r.error) return r;
    const msHistory = Date.now() - t0;
    const at = (row: any[], c: string) => row[r.columns.indexOf(c)];
    const gap = (row: any[]) => (at(row, "prevClose") ? at(row, "open") / at(row, "prevClose") - 1 : 0);
    const ranked = [...r.rows].filter((row) => at(row, "prevClose") >= 1 && at(row, "avgDollar20") >= 1e6).sort((a, b) => gap(b) - gap(a));
    const t1 = Date.now();
    const pm: any = asOf === "open" ? await screenPremarket(house, date, ranked.slice(0, 100).map((row) => at(row, "symbol"))) : { pm: {} };
    const top = ranked.slice(0, 8)
      .map((row) => ({ s: at(row, "symbol"), prevClose: at(row, "prevClose"), open: at(row, "open"), gap: Math.round(gap(row) * 1000) / 10, pm: pm.pm?.[at(row, "symbol")] || null, close: at(row, "close"), volume: at(row, "volume"), avgVol20: Math.round(at(row, "avgVol20") || 0) }));
    return { date, asOf, part, parts, msHistory, msPremarket: Date.now() - t1, listed: r.listed, rows: r.rows.length, premarket: Object.keys(pm.pm || {}).length, feed: r.dayFeed, top };
  }
  if (only === "gapDay") {
    // One day of a pre-market gap strategy, for its backtest (10 Nov, the
    // owner: "I want to play only the gaps that has no news for the past
    // certain days ... would be good if you can test it for me on a couple of
    // days"). GAPDAY: date, scan time HHMM, then either
    //   SCAN, min |gap| %, max |gap| %, min previous volume, max price, news days:
    //     every fractionable share's previous close and volume and its last
    //     trade before the scan time (5-minute bars from 4:00), kept when the
    //     gap is within the range, with how many hours before the scan it was
    //     last named in the news (roundups naming more than five shares aside);
    //   BARS, symbols...: their minutes from 9:30 to 9:45.
    // For a longer test (10 Nov, the owner: "extend the period", and hold the
    // trade "till the ema crossing", the 9 EMA on five-minute candles):
    //   dates joined by commas in place of one date runs SCAN for each in turn;
    //   DAYBARS, then "date:SYMBOL,SYMBOL..." per day: each day's minutes from
    //     9:30 to 9:45 and its five-minute candles from 4:00 to 16:00.
    // Consolidated (SIP) data through the house account; read-only.
    const dates = String(extra[0] || "").split(",").filter(Boolean);
    const hhmm = String(extra[1] || "0925");
    const phase = String(extra[2] || "SCAN");
    const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
    if ((phase !== "DAYBARS" && (!dates.length || !dates.every(isDate))) || !/^\d{4}$/.test(hhmm)) return { error: "GAPDAY: date(s), HHMM, SCAN or BARS; or -, HHMM, DAYBARS, date:symbols..." };
    const multiBars = async (symbols: string[], tf: string, start: number, end: number) => {
      const out: Record<string, any[]> = {};
      const chunks: string[][] = [];
      for (let i = 0; i < symbols.length; i += 100) chunks.push(symbols.slice(i, i + 100));
      await inBatches(chunks, 6, async (c) => {
        let token: string | null = null;
        let pages = 0;
        do {
          const page: any = await alpacaFetch(`${DATA}/stocks/bars?symbols=${c.map(encodeURIComponent).join(",")}&timeframe=${tf}&start=${iso(start)}&end=${iso(end)}&limit=10000&feed=sip&adjustment=raw` +
            (token ? `&page_token=${encodeURIComponent(token)}` : ""), house);
          for (const [s, list] of Object.entries(page?.bars || {})) (out[s] = out[s] || []).push(...(list as any[]));
          token = page?.next_page_token || null;
          pages += 1;
        } while (token && pages < 20);
        return null;
      });
      return out;
    };
    const fromOpen = (open: number, got: Record<string, any[]>) => {
      const bars: Record<string, number[][]> = {};
      for (const [s, list] of Object.entries(got)) bars[s] = list.map((b: any) => [Math.round((Date.parse(b.t) - open) / 60000), b.o, b.h, b.l, b.c, b.v]);
      return bars;
    };
    if (phase === "BARS") {
      const date = dates[0];
      const open = nyMoment(date, "09:30");
      const symbols = extra.slice(3).filter((s) => SYMBOL.test(s)).slice(0, 200);
      return { date, bars: fromOpen(open, await multiBars(symbols, "1Min", open, nyMoment(date, "09:45"))) };
    }
    if (phase === "DAYBARS") {
      const days: Record<string, any> = {};
      for (const entry of extra.slice(3)) {
        const [date, list] = entry.split(":");
        if (!isDate(date || "")) continue;
        const symbols = String(list || "").split(",").filter((s) => SYMBOL.test(s)).slice(0, 200);
        const open = nyMoment(date, "09:30");
        const [one, five] = await Promise.all([
          multiBars(symbols, "1Min", open, nyMoment(date, "09:45")),
          multiBars(symbols, "5Min", nyMoment(date, "04:00"), nyMoment(date, "15:55")),
        ]);
        days[date] = { bars: fromOpen(open, one), bars5: fromOpen(open, five) };
      }
      return { days };
    }
    const [minGap, maxGap, minVol, maxPrice, newsDays] = [Number(extra[3] ?? 1), Number(extra[4] ?? 1.99), Number(extra[5] ?? 500000), Number(extra[6] ?? 1000), Number(extra[7] ?? 10)];
    const universe = (await assetList(house)).filter((a) => a.assetClass === "us_equity" && a.fractionable && SYMBOL.test(a.symbol));
    const assetOf = new Map(universe.map((a) => [a.symbol, a]));
    const scanDay = async (date: string) => {
      const t0 = Date.now();
      const scanAt = nyMoment(date, `${hhmm.slice(0, 2)}:${hhmm.slice(2)}`);
      const open = nyMoment(date, "09:30");
      // The session before: the last daily candle stamped before this date.
      const daily = await multiBars(universe.map((a) => a.symbol), "1Day", Date.parse(`${date}T00:00:00Z`) - 10 * 86400000, nyMoment(date, "00:00") - 1000);
      const prev: Record<string, { c: number; v: number }> = {};
      for (const [s, list] of Object.entries(daily)) {
        const last = list.at(-1);
        if (last && last.v >= minVol) prev[s] = { c: last.c, v: last.v };
      }
      // The last trade before the scan: the latest 5-minute bar that ended by then.
      const pre = await multiBars(Object.keys(prev), "5Min", nyMoment(date, "04:00"), scanAt);
      const rows: any[] = [];
      for (const [s, list] of Object.entries(pre)) {
        const done = list.filter((b: any) => Date.parse(b.t) + 300000 <= scanAt);
        const last = done.at(-1);
        if (!last || !prev[s]) continue;
        const gap = (last.c / prev[s].c - 1) * 100;
        if (last.c > maxPrice || Math.abs(gap) < minGap || Math.abs(gap) > maxGap) continue;
        const a = assetOf.get(s);
        rows.push({ s, prevClose: prev[s].c, prevVol: prev[s].v, pm: last.c, pmAt: Math.round((Date.parse(last.t) - open) / 60000), etb: a?.easyToBorrow ? 1 : 0, shortable: a?.shortable ? 1 : 0, newsH: null as number | null });
      }
      // The news: the latest article naming each, newest first; a batch that ran
      // past its limit before naming a share asks about it again in a smaller one.
      const since = iso(scanAt - newsDays * 86400000);
      let left = rows.map((r) => r.s);
      const latest: Record<string, number> = {};
      for (const size of [50, 10, 2, 1]) {
        if (!left.length) break;
        const again: string[] = [];
        const batches: string[][] = [];
        for (let i = 0; i < left.length; i += size) batches.push(left.slice(i, i + size));
        await inBatches(batches, 4, async (batch) => {
          const r: any = await newsFor(house, batch, since, iso(scanAt), "desc", 500);
          if (r.error) return null;
          for (const n of r.news) {
            if ((n.symbols || []).length > 5) continue;
            for (const s of n.symbols || []) if (batch.includes(s) && !(s in latest)) latest[s] = Date.parse(n.at);
          }
          if (r.truncated) again.push(...batch.filter((s) => !(s in latest)));
          return null;
        });
        left = again;
      }
      for (const r of rows) r.newsH = r.s in latest ? Math.round((scanAt - latest[r.s]) / 360000) / 10 : null;
      return { date, scan: hhmm, ms: Date.now() - t0, universe: universe.length, liquid: Object.keys(prev).length, newsUnsettled: left.length, rows };
    };
    if (dates.length === 1) return await scanDay(dates[0]);
    const days: any[] = [];
    for (const date of dates) days.push(await scanDay(date));
    return { days };
  }
  if (only === "minutes") {
    // One symbol's consolidated one-minute bars between two moments, and what
    // traded in the minutes asked about: count, size, the price path in
    // ten-second steps, the biggest prints with their exchange and condition
    // codes (MINUTES: symbol, from ISO, to ISO, then minutes as ISO). 9 Nov,
    // the owner: TSLA "went down heavily on a very heavy volume from 382 down
    // to 377 ... in just 1 minute".
    const sym = String(extra[0] || "SPY").toUpperCase();
    const [from, to] = [extra[1], extra[2]];
    const page = async (path: string) => {
      const out: any[] = [];
      let token: string | null = null;
      let pages = 0;
      do {
        const r: any = await alpacaFetch(`${DATA}/stocks/${sym}/${path}&limit=10000&feed=sip` + (token ? `&page_token=${encodeURIComponent(token)}` : ""), house);
        out.push(...(r?.bars || r?.trades || []));
        token = r?.next_page_token || null;
        pages += 1;
      } while (token && pages < 20);
      return out;
    };
    const bars = await page(`bars?timeframe=1Min&start=${encodeURIComponent(from)}&end=${encodeURIComponent(to)}&adjustment=raw`);
    const minutes: any[] = [];
    for (const m of extra.slice(3, 6)) {
      const end = new Date(Date.parse(m) + 60000).toISOString();
      const list = await page(`trades?start=${encodeURIComponent(m)}&end=${encodeURIComponent(end)}`);
      const sum = (f: (t: any) => boolean) => list.filter(f).reduce((a, t) => a + t.s, 0);
      const by = (key: (t: any) => string) => {
        const o: Record<string, number> = {};
        for (const t of list) o[key(t)] = (o[key(t)] || 0) + t.s;
        return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 12);
      };
      const steps: any[] = [];
      for (let s = 0; s < 60; s += 10) {
        const lo = Date.parse(m) + s * 1000;
        const part = list.filter((t) => Date.parse(t.t) >= lo && Date.parse(t.t) < lo + 10000);
        if (part.length) steps.push({ s, first: part[0].p, low: Math.min(...part.map((t) => t.p)), high: Math.max(...part.map((t) => t.p)), last: part.at(-1).p, volume: part.reduce((a, t) => a + t.s, 0), trades: part.length });
      }
      minutes.push({
        minute: m, trades: list.length, volume: sum(() => true), first: list[0]?.p, last: list.at(-1)?.p,
        low: list.length ? Math.min(...list.map((t) => t.p)) : null, high: list.length ? Math.max(...list.map((t) => t.p)) : null,
        steps, byCondition: by((t) => (t.c || []).join("") || "-"), byExchange: by((t) => t.x),
        biggest: [...list].sort((a, b) => b.s - a.s).slice(0, 20).map((t) => ({ t: t.t, p: t.p, s: t.s, x: t.x, c: t.c }))
      });
    }
    return { symbol: sym, from, to, bars: bars.map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v, n: b.n, vw: b.vw })), minutes };
  }
  if (only === "lasttrade") {
    // One symbol's latest trade as the screener reads it (both feeds, with
    // each trade's condition codes) and the consolidated tape's trades since
    // `from` (LASTTRADE: symbol, from ISO), for a price that looks wrong.
    const sym = String(extra[0] || "SPY").toUpperCase();
    const from = extra[1] || new Date(Date.now() - 86400000).toISOString();
    const snap = async (feed: string) => {
      const s = await alpacaFetch(`${DATA}/stocks/snapshots?symbols=${sym}&feed=${feed}`, house).catch((e: Error) => ({ error: e.message }));
      const x = (s as any)?.[sym];
      return x ? { latestTrade: x.latestTrade, latestQuote: x.latestQuote, minuteBar: x.minuteBar, dailyBar: x.dailyBar, prevDailyBar: x.prevDailyBar } : s;
    };
    const end = new Date(Date.now() - 16 * 60000).toISOString();
    const trades = await alpacaFetch(`${DATA}/stocks/${sym}/trades?start=${encodeURIComponent(from)}&end=${encodeURIComponent(end)}&limit=10000&feed=sip`, house)
      .catch((e: Error) => ({ error: e.message }));
    const list = (trades as any)?.trades || [];
    return {
      symbol: sym, from, end, iex: await snap(FEED), delayedSip: await snap("delayed_sip"),
      trades: { count: list.length, error: (trades as any)?.error, last: list.slice(-25).map((t: any) => ({ t: t.t, p: t.p, s: t.s, x: t.x, c: t.c, z: t.z })) }
    };
  }
  if (only === "feeds") {
    // Which of Alpaca's feeds hold which part of the day, overnight included
    // (10 Nov, the owner: "certain stocks are traded 24 hours. So I need to
    // make sure that every time or every session I can filter correctly"):
    // FEEDS, from ISO, to ISO, symbols... — each feed's one-minute candles in
    // the window by New York hour (count and volume), each feed's latest
    // trade, and the first symbol's asset record (its attributes). Read-only.
    const [from, to] = [extra[0], extra[1]];
    const syms = extra.slice(2).filter((s) => SYMBOL.test(s)).slice(0, 5);
    const hourOf = (t: string) => new Date(t).toLocaleString("en-US", { timeZone: "America/New_York", hour: "2-digit", hourCycle: "h23", day: "2-digit" });
    const bars: Record<string, any> = {};
    const latest: Record<string, any> = {};
    for (const f of ["sip", "iex", "boats", "overnight", "delayed_sip"]) {
      try {
        const page: any = await alpacaFetch(`${DATA}/stocks/bars?symbols=${syms.join(",")}&timeframe=1Min&start=${encodeURIComponent(from)}&end=${encodeURIComponent(to)}&limit=10000&feed=${f}`, house);
        bars[f] = Object.fromEntries(syms.map((s) => {
          const list: any[] = page?.bars?.[s] || [];
          const byHour: Record<string, [number, number]> = {};
          for (const b of list) { const h = hourOf(b.t); byHour[h] = [(byHour[h]?.[0] || 0) + 1, (byHour[h]?.[1] || 0) + b.v]; }
          return [s, { candles: list.length, volume: list.reduce((a, b) => a + b.v, 0), first: list[0]?.t || null, last: list.at(-1)?.t || null, byHour, more: !!page?.next_page_token }];
        }));
      } catch (e) {
        bars[f] = { error: String((e as Error)?.message || e).slice(0, 200) };
      }
      try {
        const s: any = await alpacaFetch(`${DATA}/stocks/snapshots?symbols=${syms.join(",")}&feed=${f}`, house);
        latest[f] = Object.fromEntries(syms.map((x) => [x, s?.[x]?.latestTrade ? { t: s[x].latestTrade.t, p: s[x].latestTrade.p, x: s[x].latestTrade.x } : null]));
      } catch (e) {
        latest[f] = { error: String((e as Error)?.message || e).slice(0, 200) };
      }
    }
    const asset = syms[0] ? await alpacaFetch(`${tradingBase(house)}/assets/${syms[0]}`, house).catch((e: Error) => ({ error: e.message })) : null;
    return { from, to, bars, latest, asset };
  }
  if (only === "assets") {
    // What Alpaca allows on each symbol given, and whether the account takes
    // part shares at all (its configuration), for the ticket's badges and switch.
    const [config, list] = await Promise.all([
      alpacaFetch(`${tradingBase(house)}/account/configurations`, house).catch((e: Error) => ({ error: e.message })),
      Promise.all(extra.map(async (sym) => ({ sym, asset: await assetFor(house, cryptoSymbol(String(sym).toUpperCase())).catch(() => null) })))
    ]);
    return { account: house.name, paper: !!house.is_paper, fractionalTrading: (config as any)?.fractional_trading ?? null, config, assets: list };
  }
  if (only === "orderstream") {
    // Whether Alpaca's trading stream takes this account's sign-in, and what
    // it says in a few seconds (nothing is sent but the sign-in and "listen").
    const said: string[] = [];
    const seen: any[] = [];
    const feed = orderStream(!!house.is_paper, { token: house.oauth_access_token, key: house.api_key, secret: house.api_secret }, (m) => seen.push(m), said);
    feed.start();
    await new Promise((r) => setTimeout(r, Math.min(10, Math.max(2, Number(seconds) || 4)) * 1000));
    feed.close();
    return { account: house.name, paper: !!house.is_paper, signIn: house.oauth_access_token ? "oauth" : "key pair", said, updates: seen.slice(0, 5) };
  }
  if (only === "allocate") {
    // Each group account's share of an order, without sending it:
    // [SYMBOL, SIDE, QTY, groupId...], the account given leading.
    const [sym, side, qty, ...ids] = extra;
    const owner = { id: house.user_id, email: await emailOf(admin, house.user_id) };
    const { accounts: _held, ...plan } = await allocation(admin, owner, house, ids.map((x) => x.toLowerCase()),
      { symbol: sym || "AAPL", side: side === "SELL" ? "sell" : "buy", qty: Number(qty) || 1 });
    return plan;
  }
  if (only === "guard") {
    // The minute job's view without firing: which stops it guards and from what.
    return await guardStops(admin, true);
  }
  if (only === "fills") {
    // The Demo P/L's read for an account (accountId), since New York midnight
    // today or the moment given: how many fills, a few of them, and the closes.
    const r: any = await accountFills(house, extra[0] || iso(nyMoment(nyDate(), "00:00")));
    if (r.error) return r;
    return { start: r.start, fills: r.fills.length, first: r.fills.slice(0, 6), positions: r.positions, marks: r.marks, options: r.options, truncated: r.truncated };
  }
  if (only === "ledger") {
    // An account's record since a moment, as Alpaca keeps it (11 Nov: fills
    // overnight that the positions do not hold): every activity of every
    // kind, the positions and the account now, and each order of the period
    // read again by its id (status, filled quantity and price, last change).
    const base = tradingBase(house);
    const after = extra[0] || iso(nyMoment(nyDate(), "00:00"));
    const acts: any[] = [];
    let token: string | null = null;
    for (let page = 0; page < 5; page++) {
      const list = await alpacaFetch(`${base}/account/activities?after=${encodeURIComponent(after)}&direction=asc&page_size=100` + (token ? `&page_token=${encodeURIComponent(token)}` : ""), house);
      const rows = Array.isArray(list) ? list : [];
      acts.push(...rows);
      token = rows.length === 100 ? rows.at(-1)?.id || null : null;
      if (!token) break;
    }
    const [positions, acct, orders] = await Promise.all([
      alpacaFetch(`${base}/positions`, house),
      alpacaFetch(`${base}/account`, house),
      alpacaFetch(`${base}/orders?status=all&after=${encodeURIComponent(after)}&limit=200&direction=asc`, house)
    ]);
    return {
      after,
      activities: acts.map((a) => [a.activity_type, a.type || null, a.symbol || null, a.side || null, a.qty || null, a.price || null, a.net_amount || null, a.transaction_time || a.date || null, a.order_status || null, a.description || null]),
      positions: (positions || []).map((p: any) => [p.symbol, p.qty, p.avg_entry_price, p.current_price, p.lastday_price]),
      account: { cash: acct?.cash, equity: acct?.equity, last_equity: acct?.last_equity, long: acct?.long_market_value, short: acct?.short_market_value },
      orders: (Array.isArray(orders) ? orders : []).filter((o: any) => Number(o.filled_qty) > 0).map((o: any) => [o.symbol, o.side, o.filled_qty, o.filled_avg_price, o.status, o.extended_hours, o.filled_at, o.updated_at])
    };
  }
  if (only === "pmToday") {
    // Today's pre-market as the live screen reads it before the open: the
    // biggest moves since the last close among shares that traded $1M then,
    // timed, with the busiest of them.
    const t0 = Date.now();
    const u = await screenUniverse(admin, house);
    const at = (row: any[], c: string) => row[u.columns.indexOf(c)];
    const move = (row: any[]) => Math.abs(at(row, "price") / at(row, "close") - 1);
    const ranked = u.rows.filter((row) => at(row, "price") >= 1 && at(row, "close") > 0 && at(row, "close") * (at(row, "volume") || 0) >= 1e6).sort((a, b) => move(b) - move(a));
    const t1 = Date.now();
    const pm: any = await screenPremarket(house, nyDate(), ranked.slice(0, 100).map((row) => at(row, "symbol")));
    const busiest = Object.entries(pm.pm || {}).sort((a: any, b: any) => b[1].pmVolume - a[1].pmVolume).slice(0, 10)
      .map(([s, v]: any) => { const row = ranked.find((r) => at(r, "symbol") === s)!; return { s, close: at(row, "close"), price: at(row, "price"), change: Math.round((at(row, "price") / at(row, "close") - 1) * 1000) / 10, ...v }; });
    return { msUniverse: t1 - t0, msPremarket: Date.now() - t1, day: u.rows[0] ? at(u.rows[0], "day") : null, through: pm.through, complete: pm.complete, feed: pm.feed, read: Object.keys(pm.pm || {}).length, withVolume: Object.values(pm.pm || {}).filter((v: any) => v.pmVolume > 0).length, busiest };
  }
  if (only === "hours") {
    // The regular-hours hourly candles the chart now asks for, as served.
    const r = await sessionHours(house, extra[0] || "AAPL", "1Hour");
    const day = extra[1] || "2026-10-23";
    return { symbol: r.symbol, day, candles: r.bars.filter((b: any) => new Date(b.time * 1000).toISOString().startsWith(day)).map((b: any) => ({ t: new Date(b.time * 1000).toISOString(), o: b.open, h: b.high, l: b.low, c: b.close })) };
  }
  const auth = streamAuth(house);
  if (!auth) return { error: "That account has no way to sign in to the streams." };
  const listen = Math.min(only === "relay" ? 120 : 60, Math.max(3, Number(seconds) || 8));
  if (only === "relay") return { at: new Date().toISOString(), signIn: auth.key === "oauth" ? "oauth" : "key pair", relay: await relayCheck(auth, listen, extra) };
  const coins = ["BTC/USD", "ETH/USD", "SOL/USD", "DOGE/USD", "LTC/USD"];
  const [crypto, stocks, coinAssets] = await Promise.all([
    only === "stocks" ? null : feedCheck("wss://stream.data.alpaca.markets/v1beta3/crypto/us", auth,
      { trades: coins, quotes: coins, bars: coins, orderbooks: ["BTC/USD"] }, listen),
    // Which stock feed to listen to: IEX (real time), the delayed consolidated
    // tape, or the real-time one a paid data plan opens ("stocks" with extra
    // DELAYED_SIP or SIP).
    only === "crypto" ? null : feedCheck(`wss://stream.data.alpaca.markets/v2/${["DELAYED_SIP", "SIP"].includes(extra[0] || "") ? extra[0].toLowerCase() : FEED}`, auth,
      { trades: ["SPY", "AAPL"], quotes: ["SPY", "AAPL"], orderbooks: ["AAPL"] }, listen),
    alpacaFetch(`${tradingBase(house)}/assets?status=active&asset_class=crypto`, house).catch((e: Error) => ({ error: e.message }))
  ]);
  const sample = Array.isArray(coinAssets)
    ? coinAssets.filter((a: any) => coins.includes(a.symbol)).map((a: any) => ({
      symbol: a.symbol, tradable: a.tradable, min_order_size: a.min_order_size, min_trade_increment: a.min_trade_increment, price_increment: a.price_increment
    }))
    : coinAssets;
  return { at: new Date().toISOString(), signIn: auth.key === "oauth" ? "oauth" : "key pair", crypto, stocks, cryptoAssets: { count: Array.isArray(coinAssets) ? coinAssets.length : null, sample } };
}

// ---------- the person's terminal settings ----------
//
// Watchlist, each symbol's drawings, indicators, chart events and hotkeys,
// kept with the person rather than the browser (public.terminal_prefs), so
// another device or a cleared browser finds them as left. One row per key;
// a symbol's drawings are a key of their own ("drawings:AAPL").

const PREF_KEY = /^[a-z]+(:[A-Z0-9./]{1,24})?$/;
const PREF_MAX_BYTES = 256 * 1024;

async function prefs(admin: any, userId: string, body: any): Promise<[any, number?]> {
  const table = admin.from("terminal_prefs");
  if (body.op === "set") {
    const entries = Array.isArray(body.entries) ? body.entries : [{ key: body.key, value: body.value }];
    const rows = [];
    for (const e of entries.slice(0, 50)) {
      const key = String(e?.key || "");
      if (!PREF_KEY.test(key)) return [{ error: `Not a setting: ${key}` }, 400];
      if (e.value === undefined) return [{ error: "Nothing to save." }, 400];
      if (JSON.stringify(e.value).length > PREF_MAX_BYTES) return [{ error: `${key} is too large to save.` }, 413];
      rows.push({ user_id: userId, key, value: e.value, updated_at: new Date().toISOString() });
    }
    // A replay's results are never lost by a save (_shared/replayKeep).
    const replayKeys = rows.map((r) => r.key).filter((k) => k.startsWith("replay:"));
    let stored = new Map<string, any>();
    if (replayKeys.length) {
      const { data, error } = await admin.from("terminal_prefs").select("key, value").eq("user_id", userId).in("key", replayKeys);
      if (error) return [{ error: error.message }, 500];
      stored = new Map((data || []).map((r: any) => [r.key, r.value]));
    }
    const toSave = keepReplays(rows, stored);
    if (!toSave.length) return [{ saved: [] }];
    const { error } = await table.upsert(toSave, { onConflict: "user_id,key" });
    if (error) return [{ error: error.message }, 500];
    return [{ saved: toSave.map((r) => r.key) }];
  }
  // Reading: named keys, or every key under a prefix ("drawings:").
  let q = admin.from("terminal_prefs").select("key, value, updated_at").eq("user_id", userId);
  const keys = (Array.isArray(body.keys) ? body.keys : []).map(String).filter((k: string) => PREF_KEY.test(k)).slice(0, 50);
  if (keys.length) q = q.in("key", keys);
  else if (/^[a-z]+:$/.test(String(body.prefix || ""))) q = q.like("key", `${body.prefix}%`);
  else return [{ error: "Which settings?" }, 400];
  const { data, error } = await q;
  if (error) return [{ error: error.message }, 500];
  return [{ prefs: Object.fromEntries((data || []).map((r: any) => [r.key, { value: r.value, at: r.updated_at }])) }];
}

// The live accounts the terminal trades: the owner's own Alpaca accounts.
const canTrade = (user: any, account: any) => account.is_paper || (isOwnerEmail(user?.email) && account.provider !== "snaptrade");
const NOT_LIVE = "Orders from the terminal go to paper accounts only during this test. Choose a paper account.";

// A buy or sell key's own orders carry this label.
const KEY_ORDER = "TERM_K_";

// ---------- the Playbook (_shared/playbook.js; migration 0069) ----------
//
// 20 Nov, the owner: "I need to implement the Playbook too", then "Yes start
// phase 1, load the four example plays". What an order was for is written
// after the broker's answer goes back, never before it, and nothing about the
// order depends on it: an entry sent while a play was active (that play, and
// its bracket's stop), or a stop on a position (for its trade's initial stop).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const playShape = (p: any) => ({
  id: p.id, code: p.code, name: p.name, side: p.side, timeframe: p.timeframe, checklist: Array.isArray(p.checklist) ? p.checklist : [],
  entry: p.entry, stop: p.stop, exit: p.exit, risk: p.risk, invalid: p.invalid, notes: p.notes, archived: !!p.archived
});

async function writeMark(admin: any, row: Record<string, unknown>) {
  const { error } = await admin.from("terminal_order_marks").upsert(row, { onConflict: "account_id,order_id" });
  if (error) console.warn("order mark", error.message);
}

async function markOrder(admin: any, user: any, account: any, input: any, body: any, orderId: string, sym: string) {
  const playId = typeof input?.play === "string" && UUID.test(input.play) ? input.play : null;
  const stopType = body.type === "stop" || body.type === "stop_limit";
  // A bracket's stop is its trade's initial stop, play or none (20 Nov review).
  const bracket = num(body.stop_loss?.stop_price);
  if (!playId && !stopType && !bracket) return;
  if (stopType && num(body.stop_price)) {
    // A stop that closes a holding is that position's stop; one that opens a position is an entry.
    const pos = await positionOf(account, sym).catch(() => null);
    const closes = pos && ((body.side === "sell" && pos.side === "long") || (body.side === "buy" && pos.side === "short"));
    // Or a stop sent while its entry still works (20 Nov review): an order the
    // other way, not a stop itself, waiting on the symbol.
    const pending = !closes && !pos
      ? (await openOrdersFor(account, sym).catch(() => [])).some((o: any) => o.id !== orderId && o.side !== body.side && !/stop/.test(String(o.type || "")))
      : false;
    if (closes || pending) return writeMark(admin, { account_id: account.id, order_id: orderId, user_id: user.id, symbol: sym, kind: "stop", stop: num(body.stop_price), play_id: null });
  }
  let play: string | null = null;
  if (playId) {
    const { data } = await admin.from("terminal_plays").select("id").eq("id", playId).eq("user_id", user.id).maybeSingle();
    play = data?.id || null;
  }
  if (!play && !bracket) return;
  await writeMark(admin, { account_id: account.id, order_id: orderId, user_id: user.id, symbol: sym, kind: "entry", play_id: play, stop: bracket });
}

// The person's plays: listed (the four examples put in first, for one who has
// none), saved, archived or restored. Archived plays stay on their trades.
async function plays(admin: any, userId: string, body: any): Promise<[any, number?]> {
  const table = () => admin.from("terminal_plays");
  if (body.op === "save") {
    const c = cleanPlay(body.play);
    if (c.error) return [{ error: c.error }, 400];
    if (body.play?.id !== undefined && body.play?.id !== null && !(typeof body.play.id === "string" && UUID.test(body.play.id))) return [{ error: "No such play." }, 400];
    const id = typeof body.play?.id === "string" ? body.play.id : null;
    const row = { ...c.play, user_id: userId, updated_at: new Date().toISOString() };
    // A checklist item renamed in place (same count, same position): the
    // reviews that answered it keep their answer under its new words.
    let renames: [string, string][] = [];
    if (id) {
      const { data: old } = await table().select("checklist").eq("id", id).eq("user_id", userId).maybeSingle();
      const before: string[] = Array.isArray(old?.checklist) ? old.checklist : [];
      const after = c.play!.checklist as string[];
      // Only new words for words gone (a typo fixed), never an item that was already there (20 Nov review).
      if (before.length === after.length) renames = before.map((b, i) => [b, after[i]] as [string, string]).filter(([b, a]) => b !== a && !after.includes(b) && !before.includes(a));
    }
    const { data, error } = id
      ? await table().update(row).eq("id", id).eq("user_id", userId).select().maybeSingle()
      : await table().insert(row).select().single();
    if (error) return [{ error: /duplicate|unique/i.test(error.message) ? `The code ${c.play!.code} is already used by another play.` : error.message }, /duplicate|unique/i.test(error.message) ? 409 : 500];
    if (!data) return [{ error: "No such play." }, 404];
    if (renames.length) {
      const map = new Map(renames);
      let failed = 0;
      const revs = await selectAllWhere(admin, "terminal_trade_reviews", "account_id, trip_key, checks", "trip_key", (q: any) => q.eq("user_id", userId).eq("checks_play", id)).catch(() => null);
      if (revs === null) failed = -1;
      for (const v of revs || []) {
        const checks = (Array.isArray(v.checks) ? v.checks : []).map((x: string) => map.get(x) ?? x);
        const { error: uerr } = await admin.from("terminal_trade_reviews").update({ checks }).eq("account_id", v.account_id).eq("trip_key", v.trip_key);
        if (uerr) failed += 1;
      }
      if (failed) return [{ play: playShape(data), warning: "Saved, but the renamed checklist items' answers on past trades could not all be carried over." }];
    }
    return [{ play: playShape(data) }];
  }
  if (body.op === "archive") {
    const id = typeof body.id === "string" && UUID.test(body.id) ? body.id : null;
    if (!id) return [{ error: "Which play?" }, 400];
    const { data, error } = await table().update({ archived: body.archived !== false, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId).select().maybeSingle();
    if (error) return [{ error: error.message }, 500];
    if (!data) return [{ error: "No such play." }, 404];
    return [{ play: playShape(data) }];
  }
  const list = async () => table().select("*").eq("user_id", userId).order("created_at").order("code");
  let { data, error } = await list();
  if (error) return [{ error: error.message }, 500];
  if (!data?.length) {
    const seed = EXAMPLE_PLAYS.map((p: any, i: number) => ({ ...cleanPlay(p).play, user_id: userId, created_at: new Date(Date.now() + i).toISOString() }));
    const put = await table().upsert(seed, { onConflict: "user_id,code", ignoreDuplicates: true });
    if (put.error) return [{ error: put.error.message }, 500];
    ({ data, error } = await list());
    if (error) return [{ error: error.message }, 500];
  }
  return [{ plays: (data || []).map(playShape) }];
}

// One account's trades for the Playbook: the period's fills, as the P/L tab
// reads them, with the marks of the orders they came from, the stops placed on
// those symbols, and the person's reviews. Or a review saved.
async function playbook(admin: any, user: any, account: any, body: any): Promise<[any, number?]> {
  // Only the play (picked from the Trades table): the review's other answers
  // stay as they are, but the old play's checklist and "followed" no longer apply.
  if (body.op === "setplay") {
    const key = String(body.key || "");
    if (!TRIP_KEY.test(key)) return [{ error: "Which trade?" }, 400];
    const play = body.play === "none" ? "none" : typeof body.play === "string" && UUID.test(body.play) ? body.play : null;
    if (!play) return [{ error: "Which play?" }, 400];
    if (play !== "none") {
      const { data } = await admin.from("terminal_plays").select("id").eq("id", play).eq("user_id", user.id).maybeSingle();
      if (!data) return [{ error: "No such play." }, 400];
    }
    const cols = { play_id: play === "none" ? null : play, play_none: play === "none", followed: null, checks: [], checks_play: null, updated_at: new Date().toISOString() };
    const { data: upd, error } = await admin.from("terminal_trade_reviews").update(cols).eq("account_id", account.id).eq("trip_key", key).eq("user_id", user.id).select("trip_key");
    if (error) return [{ error: error.message }, 500];
    if (!upd?.length) {
      const ins = await admin.from("terminal_trade_reviews").insert({ ...cols, account_id: account.id, trip_key: key, user_id: user.id, opened_at: new Date(keyTime(key) * 1000).toISOString() });
      if (ins.error) return [{ error: ins.error.message }, 500];
    }
    return [{ saved: key }];
  }
  if (body.op === "review") {
    const key = String(body.key || "");
    if (!TRIP_KEY.test(key)) return [{ error: "Which trade?" }, 400];
    const c = cleanReview(body.review);
    if (c.error) return [{ error: c.error }, 400];
    const r = c.review!;
    if (r.play && r.play !== "none") {
      const { data } = await admin.from("terminal_plays").select("id").eq("id", r.play).eq("user_id", user.id).maybeSingle();
      if (!data) return [{ error: "No such play." }, 400];
    }
    const { error } = await admin.from("terminal_trade_reviews").upsert({
      account_id: account.id, trip_key: key, user_id: user.id, opened_at: new Date(keyTime(key) * 1000).toISOString(),
      play_id: r.play && r.play !== "none" ? r.play : null, play_none: r.play === "none",
      stop: r.stop, followed: r.followed, mistakes: r.mistakes, checks: r.checks, checks_play: r.checksFor, notes: r.notes, updated_at: new Date().toISOString()
    }, { onConflict: "account_id,trip_key" });
    if (error) return [{ error: error.message }, 500];
    return [{ saved: key }];
  }
  const read: any = await accountFills(account, String(body.start || ""), String(body.end || ""), body.custom === true ? FILL_PAGES_CUSTOM : FILL_PAGES);
  if (read.error) return [read, 400];
  const ids = [...new Set((read.fills as any[]).map((f) => f.orderId).filter(Boolean))] as string[];
  const symbols = [...new Set((read.fills as any[]).map((f) => f.symbol))] as string[];
  const marks: Record<string, { play: string | null; stop: number | null }> = {};
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await admin.from("terminal_order_marks").select("order_id, play_id, stop").eq("account_id", account.id).eq("kind", "entry").in("order_id", ids.slice(i, i + 200));
    if (error) return [{ error: error.message }, 500];
    for (const m of data || []) marks[m.order_id] = { play: m.play_id, stop: m.stop === null ? null : Number(m.stop) };
  }
  // Every stop and review in the period, a thousand rows at a time (a read is
  // capped at a thousand, without a word: 20 Nov review).
  const since = new Date(Date.parse(read.start) - 2 * 86400000).toISOString();
  const until = read.end ? new Date(Date.parse(read.end) + 86400000).toISOString() : null;
  const stops: { symbol: string; stop: number; at: number }[] = [];
  let revs: any[] = [];
  try {
    for (let i = 0; i < symbols.length; i += 100) {
      const chunk = symbols.slice(i, i + 100);
      const rows = await selectAllWhere(admin, "terminal_order_marks", "order_id, symbol, stop, at", "order_id",
        (q: any) => q.eq("account_id", account.id).eq("kind", "stop").in("symbol", chunk).gte("at", since));
      for (const m of rows) if (Number(m.stop) > 0) stops.push({ symbol: m.symbol, stop: Number(m.stop), at: Math.floor(Date.parse(m.at) / 1000) });
    }
    revs = await selectAllWhere(admin, "terminal_trade_reviews", "*", "trip_key", (q: any) => {
      const r = q.eq("account_id", account.id).eq("user_id", user.id).gte("opened_at", since);
      return until ? r.lte("opened_at", until) : r;
    });
  } catch (e) {
    return [{ error: String((e as Error)?.message || e) }, 500];
  }
  const reviews: Record<string, any> = {};
  for (const v of revs) {
    reviews[v.trip_key] = {
      play: v.play_none ? "none" : v.play_id, stop: v.stop === null ? null : Number(v.stop), followed: v.followed,
      mistakes: Array.isArray(v.mistakes) ? v.mistakes : [], checks: Array.isArray(v.checks) ? v.checks : [], checksFor: v.checks_play || null, notes: v.notes || ""
    };
  }
  // `marks` stays the closes the trips are built from; the orders' are `orderMarks`.
  return [{ ...read, orderMarks: marks, stops, reviews }];
}

async function placeOrder(admin: any, user: any, account: any, input: any) {
  if (!canTrade(user, account)) return { status: 403, body: { error: NOT_LIVE } };
  const crypto = isCrypto(cryptoSymbol(input?.symbol));
  const fromKey = input?.fromKey === true;
  const clientId = `${fromKey ? KEY_ORDER : "TERM_"}${Date.now()}`;
  let built;
  if (crypto) {
    const symbol = cryptoSymbol(input.symbol);
    // What is held, for the no-short-sales check: Alpaca's positions write the
    // coin without its slash.
    // A buy needs no holding check; a sale reads the holding alongside the asset.
    const [asset, positions] = await Promise.all([
      assetFor(account, symbol),
      input.side === "sell" ? alpacaFetch(`${tradingBase(account)}/positions`, account) : Promise.resolve([])
    ]);
    const held = (Array.isArray(positions) ? positions : []).find((p: any) => p.asset_class === "crypto" && cryptoSymbol(p.symbol) === symbol);
    built = cryptoOrderBody(input, clientId, asset, num(held?.qty) || 0);
  } else {
    built = stockOrderBody(input, clientId);
  }
  if (!built.ok) return { status: 400, body: { error: built.reason } };
  const body = built.body as any;
  const sym = body.symbol.includes("/") || crypto ? cryptoSymbol(body.symbol) : body.symbol;
  // A sell key pressed again replaces this account's earlier sell of the
  // same symbol still waiting (28 Oct, ELPW: a sell at 3.57 not yet
  // filled held 78 of 85 shares, and each lower sell after it was refused;
  // the owner: "Replace it"). The earlier one is cancelled first, which frees
  // its shares, and the new one goes for its full size, never more than is
  // then held: part of the earlier one may have filled meanwhile.
  // Reduce-only (a ticket's review that closed holdings, 18 Nov review): the
  // holding read again right before sending, never more than it, and nothing
  // sent where it is gone, rather than open the other way.
  if (input?.reduceOnly === true && body.qty) {
    // A read that fails is a refusal with its own reason (never "no longer
    // holds": that would tell the trader he is flat when he may not be).
    const now = await positionOf(account, sym);
    const closes = now && ((body.side === "sell" && now.side === "long") || (body.side === "buy" && now.side === "short")) && Math.abs(now.qty) > 0;
    if (!closes) return { status: 200, body: { skipped: `No longer holds ${sym} ${body.side === "sell" ? "long" : "short"}: nothing sent.` } };
    if (Number(body.qty) > Math.abs(now!.qty)) body.qty = String(now!.qtyText).replace(/^-/, "");
  }
  let replaced = 0;
  if (fromKey && body.side === "sell" && body.qty) {
    const waiting = (await openOrdersFor(account, sym)).filter(replaceable);
    if (waiting.length) {
      const gone = await cancelAndWait(account, sym, waiting.map((o: any) => o.id));
      if (!gone) return { status: 409, body: { error: `The earlier ${sym} sell is still being cancelled by the broker. Press again in a moment.` } };
      replaced = waiting.length;
      const now = await positionOf(account, sym).catch(() => null);
      const held = now && now.side === "long" ? Math.abs(now.qty) : 0;
      if (!(held > 0)) return { status: 422, body: { error: `Nothing left to sell: the earlier ${sym} sell filled before it could be replaced.` } };
      if (Number(body.qty) > held) body.qty = String(Number(held.toFixed(9)));
    }
  }
  const attempt = {
    userId: user.id, accountId: account.id, intent: "open", ticker: body.symbol,
    legs: [{ symbol: body.symbol, side: body.side, ratio: 1 }], qty: body.qty ? Number(body.qty) : null, orderType: body.type,
    limitPrice: body.limit_price ?? null,
    quote: input.reference || body.notional ? { reference: input.reference ?? null, notional: body.notional ?? null } : null
  };
  try {
    const order = await alpacaFetch(`${tradingBase(account)}/orders`, account, { method: "POST", body: JSON.stringify(body) });
    // The record is written after the answer goes back, not before it: the
    // trader hears about the order a database write sooner.
    inBackground(recordAttempt(admin, { ...attempt, brokerOrderId: order.id, status: order.status }));
    inBackground(markOrder(admin, user, account, input, body, String(order.id), sym));
    return { status: 200, body: { orderId: order.id, status: order.status, replaced } };
  } catch (e) {
    const message = brokerRefusal(String((e as Error)?.message || e), body.symbol);
    inBackground(recordAttempt(admin, { ...attempt, error: message }));
    return { status: 422, body: { error: message } };
  }
}

// ---------- one order, several accounts ----------
//
// 27 Oct: "I need to select the account I want to work on ... and the order
// setup goes for all of them proportionately. Like a pro rata." The order is
// set up on the account on screen (the lead); the accounts picked beside it
// get their share of it (proRata.ts has the rules). Each account's order goes
// through the same checks as one sent on its own, the live limit included,
// and each answers for itself: one refused does not hold up the others.
const GROUP_MAX = 10;
// The group: account ids, or { id, mode, value } where an account has its own size.
const groupKey = (x: any) => String(x && typeof x === "object" ? x.id || "" : x || "");
const groupIds = (ids: unknown, lead: any) =>
  [...new Set((Array.isArray(ids) ? ids : []).map(groupKey))].filter((id) => id && id !== lead.id).slice(0, GROUP_MAX);
const groupRule = (ids: unknown, id: string) => {
  const x: any = (Array.isArray(ids) ? ids : []).find((g) => groupKey(g) === id);
  return x && typeof x === "object" && x.mode ? { mode: String(x.mode), value: num(x.value) } as any : null;
};

async function groupAccounts(admin: any, user: any, lead: any, ids: unknown) {
  return await Promise.all(groupIds(ids, lead).map(async (id) => ({
    id, account: await loadAccount(admin, id, user.id, { cacheMs: 30000, staleMs: 600000 }).catch(() => null)
  })));
}

// A field of the order as sent: null when left out or empty. (`num` reads
// null as 0, which made a hotkey too small on the account on screen, sent with
// no quantity, read as "0 shares" and refused there with "Enter how many
// shares." instead of skipped, 28 Oct.)
const given = (v: unknown) => (v === null || v === undefined || v === "" ? null : num(v));

const groupRow = (id: string, account: any, extra: Record<string, unknown>) =>
  ({ accountId: id, name: account?.name || "an account", live: account ? !account.is_paper : null, ...extra });

// The account's size and what it holds of the symbol, for its share.
async function bookOf(account: any, symbol: string) {
  const [acct, pos] = await Promise.all([alpacaFetch(`${tradingBase(account)}/account`, account), positionOf(account, symbol)]);
  return {
    id: account.id, name: account.name, equity: num(acct?.equity), buyingPower: num(acct?.buying_power),
    held: pos ? (pos.side === "short" ? -Math.abs(pos.qty) : Math.abs(pos.qty)) : 0, qtyText: pos ? String(pos.qtyText).replace(/^-/, "") : null
  };
}

// Each account's share of an order, without sending anything (the ticket's
// review shows it), and what sending needs to place each.
async function allocation(admin: any, user: any, lead: any, ids: unknown, input: any) {
  const crypto = isCrypto(cryptoSymbol(input?.symbol));
  const symbol = crypto ? cryptoSymbol(input?.symbol) : String(input?.symbol || "").toUpperCase().trim();
  const side = input?.side === "sell" ? "sell" as const : "buy" as const;
  const group = await groupAccounts(admin, user, lead, ids);
  // The account on screen as the browser has it, where it says (so its own
  // order can go at once, before the others' shares are worked out); read
  // here otherwise.
  const screen = input?.leadBook && typeof input.leadBook === "object" ? input.leadBook : null;
  const known = screen && given(screen.held) !== null && (given(screen.equity) !== null || given(screen.buyingPower) !== null)
    ? { id: lead.id, name: lead.name, equity: given(screen.equity), buyingPower: given(screen.buyingPower), held: given(screen.held) || 0, qtyText: null }
    : null;
  // Whether the stock trades in part shares, read alongside the books (3 Nov:
  // a buy under one share of a fractionable stock takes the part share).
  const fractionable = crypto ? Promise.resolve(false) : assetFor(lead, symbol).then((a) => !!a?.fractionable).catch(() => false);
  const [leadBook, ...books] = await Promise.all([
    known ? Promise.resolve(known) : bookOf(lead, symbol),
    ...group.map((g) => (g.account && canTrade(user, g.account) ? bookOf(g.account, symbol).catch((e: Error) => ({ error: brokerRefusal(String(e?.message || e)) })) : Promise.resolve(null)))
  ]);
  const ready = (books.filter((b: any) => b && !b.error) as any[]).map((b) => ({ ...b, rule: groupRule(ids, b.id) }));
  // The order's own price, for a size set in dollars or percent.
  const price = given(input?.limitPrice) ?? given(input?.stopPrice) ?? given(input?.reference);
  // The ticket's total shared by portfolio value over every account it goes
  // to, the one on screen too when ticked (18 Nov, _shared/proRata.ts
  // splitTotal): each part is shown in the review and sent as it stands.
  // `split: "holdings"`: Close, Stop or Max on a position: each account's
  // whole holding, as before the total was shared out (18 Nov review).
  // `split: "percent"` (19 Nov, the owner: "add in the ticker percentage of
  // the equity account ... and when writing a percentage, it should go pro
  // rata"): each account its own `pct` of its own equity, as a % hotkey sizes
  // it (_shared/proRata.ts allocate; lib/terminal.js percentQty on screen),
  // never more than it holds when it closes a holding; the accounts' own
  // hotkey sizes play no part.
  if (input?.split === "total" || input?.split === "holdings" || input?.split === "percent") {
    const onScreen = input?.leadOff !== true;
    const taking = [...(onScreen ? [leadBook] : []), ...ready];
    const pct = given(input?.pct);
    if (input.split === "percent" && !(pct !== null && pct > 0 && pct <= 100)) throw new Error("Enter a percent of equity between 0 and 100.");
    if (input.split === "percent" && !(price !== null && price > 0)) throw new Error("No price to size the percent at.");
    // Whole shares unless the number itself is in part shares, or the ticket's
    // Part shares switch is on (19 Nov, the owner: "turn on part shares for
    // the ticket too"; the ticket then holds the order to Alpaca's part-share
    // rules: for the day, no bracket, no trailing stop). `price`: for the $1
    // smallest part share.
    const fr = await fractionable;
    const partShares = input?.parts === true && !crypto && fr;
    const closes = (held: number) => (side === "sell" && held > 0) || (side === "buy" && held < 0);
    const parts = input.split === "holdings" ? wholeHoldings(side, taking, { symbol })
      : input.split === "percent" ? percentSplit(side, taking, { pct: pct!, price: price!, crypto, symbol, fractionable: fr, parts: partShares })
        : splitTotal({ side, qty: given(input?.qty), notional: given(input?.notional) }, taking,
          { crypto, symbol, parts: partShares ? true : undefined, price });
    const partOf = (id: string) => parts.find((x) => x.id === id);
    const row = (b: any, sh: any) => ({
      qty: sh.all ? (b.qtyText ? Number(b.qtyText) : sh.qty) : sh.qty, qtyText: sh.all ? b.qtyText ?? null : null, notional: sh.notional, all: sh.all, basis: sh.basis, skip: sh.skip,
      equity: b.equity, buyingPower: b.buyingPower, held: b.held
    });
    const mine = onScreen ? partOf(lead.id) : null;
    return {
      symbol, side, split: input.split,
      // Whether it closes holdings: the ticket then sends it reduce-only, so
      // an account that no longer holds at sending opens nothing.
      // A percent buy goes reduce-only only when every account is covering a short.
      closing: input.split === "percent" && side === "buy"
        ? taking.length > 0 && taking.every((b: any) => closes(Number(b.held) || 0))
        : taking.some((b: any) => closes(Number(b.held) || 0)),
      lead: { accountId: lead.id, name: lead.name, equity: leadBook.equity, buyingPower: leadBook.buyingPower, held: leadBook.held, ...(mine ? { part: row(leadBook, mine) } : {}) },
      group: group.map((g, i) => {
        const b: any = books[i];
        if (!g.account) return groupRow(g.id, null, { skip: "not an account the terminal can trade" });
        if (!canTrade(user, g.account)) return groupRow(g.id, g.account, { skip: "a live account the terminal does not trade" });
        if (b?.error) return groupRow(g.id, g.account, { skip: `could not be read: ${b.error}` });
        return groupRow(g.id, g.account, row(b, partOf(g.id)!));
      }),
      accounts: group
    };
  }
  // The account on screen not ticked (input.leadOff, 3 Nov): whether the
  // order closes a holding is read from the accounts it goes to.
  const shares = allocate({ side, qty: given(input?.qty), notional: given(input?.notional) }, leadBook, ready,
    {
      basis: input?.basis === "buyingPower" ? "buyingPower" : "equity", crypto, symbol, price, pct: given(input?.pct),
      // The ticket sending a percent review's parts as shown (`asShown`): each
      // account's closing read on its own, as the review sized it (19 Nov review).
      closing: input?.asShown === true ? "each" : input?.leadOff === true ? "group" : "lead",
      fractionable: await fractionable, parts: typeof input?.parts === "boolean" ? input.parts : undefined
    });
  const rows = group.map((g, i) => {
    const b: any = books[i];
    if (!g.account) return groupRow(g.id, null, { skip: "not an account the terminal can trade" });
    if (!canTrade(user, g.account)) return groupRow(g.id, g.account, { skip: "a live account the terminal does not trade" });
    if (b?.error) return groupRow(g.id, g.account, { skip: `could not be read: ${b.error}` });
    const sh = shares.find((x) => x.id === g.id)!;
    // Reduce-only (a ticket's review that closed holdings): an account that no
    // longer holds the symbol on that side is sent nothing, rather than open
    // the other way (18 Nov review: a review left open while a stop filled).
    const held = Number(b.held) || 0;
    if (input?.reduceOnly === true && !((side === "sell" && held > 0) || (side === "buy" && held < 0))) {
      return groupRow(g.id, g.account, { skip: `no longer holds ${symbol} ${side === "sell" ? "long" : "short"}: nothing sent` });
    }
    return groupRow(g.id, g.account, { qty: sh.all ? Number(b.qtyText) : sh.qty, qtyText: sh.all ? b.qtyText : null, notional: sh.notional, all: sh.all, basis: sh.basis, skip: sh.skip });
  });
  return { symbol, side, lead: { accountId: lead.id, name: lead.name, equity: leadBook.equity, buyingPower: leadBook.buyingPower, held: leadBook.held }, group: rows, accounts: group };
}

async function orderForGroup(admin: any, user: any, lead: any, ids: unknown, input: any) {
  // Every share is worked out from the books as they stand before anything is
  // sent: the lead's own sale must not change what the others' shares read.
  // With the lead's book from the browser, its order goes at once, alongside
  // the reading of the others'; without it, after.
  // Not sent on the account on screen: it is not ticked (input.leadOff, 3
  // Nov: orders go to the ticked accounts only), or its size there came to
  // nothing.
  const notTicked = input?.leadOff === true;
  const leadOff = notTicked || (given(input?.qty) === null && given(input?.notional) === null);
  // Its own trouble stays its own: a throw here is its refusal, not the group's.
  const own = () => placeOrder(admin, user, lead, input).catch((e: Error) => ({ status: 422, body: { error: String(e?.message || e) } as any }));
  const early = input?.leadBook && !leadOff ? own() : null;
  let plan: Awaited<ReturnType<typeof allocation>>;
  try {
    plan = await allocation(admin, user, lead, ids, input);
  } catch (e) {
    if (!early) throw e;
    // This account's order went already: said, with why the others' did not.
    const r = await early;
    const why = `not sent: ${String((e as Error)?.message || e)}`;
    return { status: r.status, body: { ...r.body, group: groupIds(ids, lead).map((id) => ({ ...groupRow(id, null, { skip: why }), status: "skipped" })) } };
  }
  const send = (row: any) => {
    const account = plan.accounts.find((g) => g.id === row.accountId)?.account;
    if (row.skip || !account) return Promise.resolve({ ...row, status: "skipped" });
    // Part of a share on this account (its part, or its whole holding on a
    // Close or Stop): Alpaca takes it for the day only, without exits
    // attached; an account in whole shares keeps the order as asked (19 Nov review).
    const q = Number(row.qtyText ?? row.qty);
    const part = !isCrypto(cryptoSymbol(input?.symbol)) && row.notional == null && Number.isFinite(q) && !Number.isInteger(q);
    return placeOrder(admin, user, account, { ...input, qty: row.qtyText ?? row.qty, notional: row.notional, ...(part ? { timeInForce: "day", takeProfit: null, stopLoss: null } : {}) })
      // Sent nothing there (reduce-only, no longer held): a skip, which the ticket reports.
      .then((r) => ({ ...row, ...(r.body as any), ...((r.body as any)?.skipped ? { skip: (r.body as any).skipped, orderId: undefined } : {}), ok: r.status === 200 }))
      .catch((e: Error) => ({ ...row, ok: false, error: String(e?.message || e) }));
  };
  // Too small on the account on screen alone (a hotkey's size there under one
  // share): nothing sent there, the others still take theirs.
  // Reduce-only, the account on screen as read just now (the browser's book,
  // when it sent one, is the review's own, under 30 seconds old).
  const leadHeld = Number(plan.lead?.held) || 0;
  const leadGone = !early && input?.reduceOnly === true && !((plan.side === "sell" && leadHeld > 0) || (plan.side === "buy" && leadHeld < 0));
  const [r, ...group] = await Promise.all([
    notTicked ? Promise.resolve({ status: 200, body: { leadOff: true } as any })
      : leadOff ? Promise.resolve({ status: 200, body: { skipped: String(input?.leadSkip || "Too small on this account.") } as any })
        : leadGone ? Promise.resolve({ status: 200, body: { skipped: `This account no longer holds ${plan.symbol} ${plan.side === "sell" ? "long" : "short"}: nothing sent.` } as any }) : early ?? own(),
    ...plan.group.map(send)
  ]);
  return { status: r.status, body: { ...r.body, group } };
}

// An action run on each account of the group as it is on the lead.
async function forGroup(admin: any, user: any, lead: any, ids: unknown, run: (account: any) => Promise<{ status: number; body: any }>) {
  if (!groupIds(ids, lead).length) return null;
  const group = await groupAccounts(admin, user, lead, ids);
  return await Promise.all(group.map(async (g) => {
    if (!g.account) return groupRow(g.id, null, { ok: false, skip: "not an account the terminal can trade" });
    const r = await run(g.account).catch((e: Error) => ({ status: 500, body: { error: String(e?.message || e) } }));
    // Nothing of it held is not a failure, just nothing to do there.
    const none = r.status === 400 && /^No .* position to /.test(String(r.body?.error || ""));
    return groupRow(g.id, g.account, { ...r.body, ok: r.status === 200, ...(none ? { skip: "holds none", error: undefined } : {}) });
  }));
}

// ---------- the account's own trades ----------
//
// The demo account's results, as the replay has its own (26 Oct: "You gave
// me some insights on the replay for the today's position and not on the
// Demo!"): its share and coin fills since a moment, what it holds now, and
// each symbol's last close before that moment, the price shares held from
// before start counting at. The round trips are built in the browser
// (lib/demoTrades.js), the same way as the replay's.
const OCC_SYMBOL = /^[A-Z]{1,6}\d{6}[CP]\d{8}$/;
// A fill names a coin with or without its slash; no share's symbol is six letters ending in USD.
const fillSymbol = (s: string) => (s.includes("/") || (s.length >= 6 && /(USD|USDT|USDC)$/.test(s)) ? cryptoSymbol(s) : s);
const FILL_PAGES = 10;

// A custom period (19 Nov, the owner: "for the P/L, I need custom period
// too"): what was held at its start is today's holdings less every fill since,
// so more of them are read.
const FILL_PAGES_CUSTOM = 30;

// `endIso`: a period that ended (a custom one, before now): the fills are
// still read up to now, for what was held at the start, and each symbol's
// close at the end comes back too (`endMarks`), to value what was still held
// then, as Alpaca's day does (19 Nov, the owner: "So the close same as Alpaca").
async function accountFills(account: any, startIso: string, endIso = "", pages = FILL_PAGES) {
  const start = Date.parse(startIso);
  if (!Number.isFinite(start) || start > Date.now()) return { error: "Pick when to start." };
  if (Date.now() - start > 92 * 86400000) return { error: "At most 92 days at a time." };
  // An end must be after the start and not ahead of now, give or take a
  // browser clock a little ahead of this one (its close, at 16:00, is four
  // hours before). Refused rather than dropped, so the screen never takes a
  // live read for an ended one (19 Nov review).
  const endMs = endIso ? Date.parse(endIso) : NaN;
  if (endIso && !(Number.isFinite(endMs) && endMs > start && endMs <= Date.now() + 15 * 60000)) return { error: "Pick when the period ends." };
  const end = endIso ? endMs : null;
  const base = tradingBase(account);
  // The fills, and the share movements that are not fills (shareMoves.ts),
  // read side by side.
  const readFills = async () => {
    const raw: any[] = [];
    let token: string | null = null;
    for (let page = 0; page < pages; page++) {
      const list = await alpacaFetch(`${base}/account/activities/FILL?after=${encodeURIComponent(iso(start))}&direction=asc&page_size=100` +
        (token ? `&page_token=${encodeURIComponent(token)}` : ""), account);
      const rows = Array.isArray(list) ? list : [];
      raw.push(...rows);
      token = rows.length === 100 ? rows.at(-1)?.id || null : null;
      if (!token) return { raw, truncated: false };
    }
    return { raw, truncated: true };
  };
  const [{ raw, truncated }, events] = await Promise.all([readFills(), nonTradeEvents(account, base, start)]);
  const options = raw.filter((a) => OCC_SYMBOL.test(String(a.symbol || "")) && !(end && Date.parse(a.transaction_time) >= end)).length;
  const fills = raw.filter((a) => a.symbol && !OCC_SYMBOL.test(String(a.symbol)) && num(a.qty) && num(a.price)).map((a) => ({
    symbol: fillSymbol(String(a.symbol)), side: (a.side === "buy" ? "buy" : "sell") as "buy" | "sell", qty: Number(a.qty), price: Number(a.price),
    time: Math.floor(Date.parse(a.transaction_time) / 1000), orderId: a.order_id || null, delivery: false
  }));
  const moves = events ? shareMoves(events, fills, start, fillSymbol) : { deliveries: [], fees: [], heldBack: [] };
  fills.push(...moves.deliveries);
  fills.sort((a, b) => a.time - b.time);
  const held = await alpacaFetch(`${base}/positions`, account);
  const positions: Record<string, { qty: number; last: number | null; avg: number | null }> = {};
  for (const p of Array.isArray(held) ? held : []) {
    if (p.asset_class === "us_option" || OCC_SYMBOL.test(String(p.symbol))) continue;
    positions[ownSymbol(p)] = { qty: num(p.qty) || 0, last: num(p.current_price), avg: num(p.avg_entry_price) };
  }
  // The last close before the start (and before a past end), for every symbol in play.
  const symbols = [...new Set([...fills.map((f) => f.symbol), ...Object.keys(positions)])];
  const marks: Record<string, number> = {};
  const endMarks: Record<string, number> = {};
  const closeDays: string[] = [];
  const readMarks = async (list: string[], crypto: boolean, at: number, into: Record<string, number>, adjustment = "raw") => {
    const from = iso(at - 12 * 86400000);
    // The day's close is in by 16:00, four hours before a period's start or end (20:00): asking only
    // up to then keeps a read made just after 20:00 off the consolidated feed's most recent
    // 15 minutes, which an account without the paid data plan may not read (16 Nov review).
    const until = iso(at - 4 * 3600000);
    for (let i = 0; i < list.length; i += 100) {
      const chunk = list.slice(i, i + 100).join(",");
      const url = (feed: string) => crypto
        ? `${CRYPTO_DATA}/bars?symbols=${encodeURIComponent(chunk)}&timeframe=1Day&start=${from}&end=${until}&limit=10000`
        : `${DATA}/stocks/bars?symbols=${chunk}&timeframe=1Day&start=${from}&end=${until}&limit=10000&feed=${feed}&adjustment=${adjustment}`;
      const page = await alpacaFetch(url("sip"), account).catch(() => alpacaFetch(url(FEED), account)).catch(() => null);
      // Closes as they printed, as the fills did (19 Nov review); a split
      // since the start holds the symbol back (below).
      // A day's close counts once it has happened by then: a share's at
      // 16:00 New York, a coin's at the end of its UTC day.
      const closedBy = (b: any) => (crypto ? Date.parse(b.t) + 86400000 : nyMoment(nyDate(Date.parse(b.t)), "16:00")) <= at;
      for (const [sym, bars] of Object.entries(page?.bars || {})) {
        const before = (bars as any[]).filter(closedBy);
        if (!before.length) continue;
        into[crypto ? cryptoSymbol(sym) : sym] = Number(before.at(-1).c);
        if (into === endMarks && !crypto) closeDays.push(nyDate(Date.parse(before.at(-1).t)));
      }
    }
  };
  const shares = symbols.filter((s) => !isCrypto(s));
  const coins = symbols.filter((s) => isCrypto(s));
  const adjusted: Record<string, number> = {};
  await Promise.all([
    readMarks(shares, false, start, marks), readMarks(shares, false, start, adjusted, "split"), readMarks(coins, true, start, marks),
    ...(end ? [readMarks(shares, false, end, endMarks), readMarks(coins, true, end, endMarks)] : [])
  ]);
  // A split since the start (19 Nov review): the close before it, adjusted,
  // no longer is the close as it printed. Fills before the split and the
  // holding after it are then in different shares, and an account that held
  // none at the split has no split entry to say so: the symbol is held back.
  for (const sym of shares) {
    const raw = marks[sym];
    const adj = adjusted[sym];
    if (raw > 0 && adj > 0 && Math.abs(adj - raw) > 1e-6 * raw && !moves.heldBack.some((e) => e.symbol === sym)) {
      moves.heldBack.push({ symbol: sym, type: "SPLIT_SINCE", date: nyDate(start) });
    }
  }
  // The day of the latest close read for the end, to name it (a holiday's is the day before).
  const endClose = end ? closeDays.sort().at(-1) || null : null;
  return {
    start: iso(start), fills, positions, marks, options, truncated, fees: moves.fees, heldBack: moves.heldBack, eventsRead: events !== null,
    ...(end ? { end: iso(end), endMarks, endClose } : {})
  };
}

// The share-moving entries that are not fills (shareMoves.ts), from two days
// before `start` on (they are dated, and `after` reads when they were
// entered); null when they could not all be read. If Alpaca refuses the list
// of types (it accepts only some as filters), the shorter documented one.
const EVENT_PAGES = 10;
async function nonTradeEvents(account: any, base: string, start: number) {
  const read = async (types: string) => {
    const out: any[] = [];
    let token: string | null = null;
    for (let page = 0; page < EVENT_PAGES; page++) {
      const list = await alpacaFetch(`${base}/account/activities?activity_types=${types}&after=${nyDate(start - 2 * 86400000)}&direction=asc&page_size=100` +
        (token ? `&page_token=${encodeURIComponent(token)}` : ""), account);
      if (!Array.isArray(list)) return null;
      out.push(...list);
      token = list.length === 100 ? list.at(-1)?.id || null : null;
      if (!token) return out;
    }
    // More than the pages read: the newest, the ones that matter most after a period, are missing.
    return null;
  };
  try {
    return await read(SHARE_EVENTS);
  } catch (e) {
    console.warn("non-trade activities", String((e as Error)?.message || e).slice(0, 200));
    try { return await read(SHARE_EVENTS_CORE); } catch (e2) {
      console.warn("non-trade activities (core)", String((e2 as Error)?.message || e2).slice(0, 200));
      return null;
    }
  }
}

// ---------- stops: what earlier fires left ----------
//
// Stops and targets are Alpaca's own orders and nothing else (30 Oct, the
// owner: "It has to be in the market not just WILL WHEN situation", after a
// live AMZN stop the terminal fired before the open sent nothing). The
// terminal no longer fires them itself outside regular hours; Alpaca works
// them from 9:30 to 16:00. The minute job only finishes what fires before
// that left: a sale still following the bid, an unfilled limit handed back
// as the stop it was.
async function emailOf(admin: any, userId: string) {
  const { data } = await admin.auth.admin.getUserById(userId).catch(() => ({ data: null }));
  return data?.user?.email || "";
}

async function guardStops(admin: any, dryRun = false) {
  const report: any = { at: iso(Date.now()), firing: "off: stops are Alpaca's own orders" };
  if (dryRun) return report;
  report.handedBack = await handBackFired(admin);
  report.chasing = await chaseFired(admin);
  return report;
}

// ---------- bar replay ----------
//
// "stock replay where I can set the date from to ... for training purposes.
// and make sure to be accurate accross all time frames" (25 Oct). The replay
// builds every interval from one-minute candles and finished days from daily
// ones (src/lib/replay.js), so it reads just those two, in the ranges it asks
// for. Shares come from the consolidated tape: history older than fifteen
// minutes is open to an account without a paid data plan, and it is the same
// tape every interval is drawn from. Half-hour candles reach the hourly
// charts further back than the minutes ("when i change the time frames.
// everything thing looks normal during the replay mode so i can have a look
// on the bigger pic", 25 Oct), and the daily candles go back ten years.

// The chart asks for ten years of days up to a year past the start, and a
// year of half hours. Each is read in slices, together: a long read in one
// request came back short (a year of AAPL's half hours stopped in September),
// and a coin's intraday history comes a week per page.
const REPLAY_MAX_DAYS: Record<string, number> = { "1Min": 45, "30Min": 400, "1Day": 4400 };
const REPLAY_NAMES: Record<string, string> = { "1Min": "one-minute", "30Min": "half-hour", "1Day": "daily" };
const REPLAY_SLICE_DAYS: Record<string, number> = { "1Min": 7, "30Min": 30, "1Day": 730 };

async function replayData(account: any, symbol: string, tf: string, from: string, to: string) {
  if (!REPLAY_MAX_DAYS[tf]) return { error: "Replay reads one-minute, half-hour or daily candles." };
  const crypto = isCrypto(symbol);
  const start = Date.parse(from);
  const end = Math.min(Date.parse(to), Date.now() - 16 * 60000);
  if (!Number.isFinite(start) || !Number.isFinite(end) || !(start < end)) return { symbol, tf, bars: [] };
  if (end - start > REPLAY_MAX_DAYS[tf] * 86400000) return { error: `At most ${REPLAY_MAX_DAYS[tf]} days of ${REPLAY_NAMES[tf]} candles at a time.` };
  const slice = (crypto && tf !== "1Day" ? 7 : REPLAY_SLICE_DAYS[tf]) * 86400000;
  const windows: [number, number][] = [];
  for (let w = start; w < end; w += slice) windows.push([w, Math.min(end, w + slice)]);
  const readAll = (url: (a: number, b: number) => string, pick: (page: any) => any[]) =>
    inBatches(windows, 8, ([a, b]) => allPages(account, url(a, b), pick, 12));
  let feed = crypto ? "crypto" : "sip";
  const chunks = crypto
    ? await readAll((a, b) => `${CRYPTO_DATA}/bars?symbols=${encodeURIComponent(symbol)}&timeframe=${tf}&start=${iso(a)}&end=${iso(b)}&limit=10000&sort=asc`, (page) => page?.bars?.[symbol])
    : await (async () => {
      const stockUrl = (f: string) => (a: number, b: number) =>
        `${DATA}/stocks/${encodeURIComponent(symbol)}/bars?timeframe=${tf}&start=${iso(a)}&end=${iso(b)}&limit=10000&feed=${f}&adjustment=split&sort=asc`;
      return readAll(stockUrl("sip"), (page) => page?.bars).catch(() => { feed = FEED; return readAll(stockUrl(FEED), (page) => page?.bars); });
    })();
  // A candle on a slice's edge can come back in both; keep one of each.
  const byTime = new Map<number, any>();
  for (const b of chunks.flat()) byTime.set(Math.floor(Date.parse(b.t) / 1000), b);
  return { symbol, tf, feed, bars: [...byTime.values()].map(candle).sort((x, y) => x.time - y.time) };
}

// ---------- futures practice candles ----------
//
// 21 Nov, the owner: "I need to do some training on Futures ... simulate the
// futures as is even with the contract sizes and points values". Alpaca has
// no futures, so a "/ES" replay reads Databento's CME data (GLBX.MDP3), the
// continuous front contract by volume, with the project's DATABENTO_API_KEY
// (never returned). One-minute candles serve the minutes and the half hours;
// one-hour candles the daily history, rolled into CME sessions (18:00 New
// York). Each finished UTC day is kept in futures_bars, so it is bought once;
// a request that would cost more than FUTURES_MAX_USD is refused before
// anything is bought.

const FUTURES_MAX_USD = 2;
// Daily candles reach two years back: built from hourly candles, which ten years of was too much to read.
const FUTURES_DAYS: Record<string, number> = { "1Min": 45, "30Min": 60, "1Day": 730 };
let futuresRange: { at: number; end: number } | null = null;

// One Databento read may take no more than this: a slow one is given up and
// read again later, so a request never outruns the function's own limit
// (21 Nov: one read of a month of minutes took over a minute, and the request
// died with 546).
const DATABENTO_TIMEOUT_MS = 45000;

async function databento(path: string, q: Record<string, string>) {
  const key = Deno.env.get("DATABENTO_API_KEY");
  if (!key) throw new Error("No DATABENTO_API_KEY secret on this project yet.");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), DATABENTO_TIMEOUT_MS);
  let r: Response;
  let text: string;
  try {
    r = await fetch(`https://hist.databento.com/v0/${path}?${new URLSearchParams(q)}`, { headers: { Authorization: `Basic ${btoa(`${key}:`)}` }, signal: ctl.signal });
    text = await r.text();
  } catch (e) {
    if (ctl.signal.aborted) throw new Error("Databento took too long to answer.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
  if (r.status !== 200) {
    let msg: any = text.slice(0, 300);
    try { const j = JSON.parse(text); msg = j?.detail?.message || j?.detail || msg; } catch { /* the body as it came */ }
    throw new Error(`Databento ${r.status}: ${typeof msg === "string" ? msg : JSON.stringify(msg).slice(0, 300)}`);
  }
  return text;
}

// The newest moment CME data can be read to (Databento's historical end), kept ten minutes.
async function futuresEnd() {
  if (futuresRange && Date.now() - futuresRange.at < 600000) return futuresRange.end;
  const body = JSON.parse(await databento("metadata.get_dataset_range", { dataset: "GLBX.MDP3" }));
  const end = Date.parse(body?.end || body?.schema?.["ohlcv-1m"]?.end || "");
  if (!Number.isFinite(end)) throw new Error("Databento did not say how recent its CME data is.");
  futuresRange = { at: Date.now(), end };
  return end;
}

// Candles of one schema between two moments (ms), from the cache where kept
// and Databento for the rest. The days missing are read in slices (21 Nov: ten
// years of hourly candles in one read ran the function out of its limits and
// the chart stayed blank), each priced, read and kept before the next; a slice
// that fails leaves what was read so far, and says why (`error`).
// Databento's time is per request more than per row (21 Nov: 30 to 60 s a
// read), so hours come a year a slice; and no slice starts after
// FUTURES_BUDGET_MS, so a request ends well inside the function's limit and
// the next one goes on from what was kept.
const FUTURES_SLICE_DAYS: Record<string, number> = { "1m": 7, "1h": 365 };
const FUTURES_BUDGET_MS = 40000;
const FUTURES_UPSERT_ROWS = 150;

// `bars: false` (the preload): only which days are kept is read, never their
// candles, and none are returned; `left` is how many days are still missing.
// 8 Dec, the owner: "No automatic buying of course". Without `buy`, only the
// kept days are read and Databento is never called; `missing` lists the past
// days not kept (today's is never offered: it is kept only once it is over).
// `buy: true` is only ever an explicit purchase (futuresGap, the preload).
async function futuresCandles(admin: any, root: string, continuous: string, schema: "1m" | "1h", start: number, end: number, { bars: withBars = true, buy = false } = {}) {
  const days = utcDays(Math.floor(start / 1000), Math.floor((end - 1) / 1000));
  // Read by range, a thousand days a page: years of days by name is too long a query.
  const have = new Map<string, any[]>();
  for (let from = 0; ; from += 1000) {
    const { data: kept, error } = await admin.from("futures_bars").select(withBars ? "day, bars" : "day").eq("root", root).eq("schema", schema)
      .gte("day", days[0]).lte("day", days[days.length - 1]).order("day").range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of kept || []) have.set(String(r.day).slice(0, 10), withBars ? r.bars || [] : []);
    if (!kept || kept.length < 1000) break;
  }
  if (!buy) {
    const s0 = Math.floor(start / 1000);
    const t0 = Math.floor(end / 1000);
    const missing = days.filter((d) => !have.has(d) && Date.parse(`${d}T00:00:00Z`) + 86400000 <= Date.now());
    return { candles: withBars ? days.flatMap((d) => have.get(d) || []).filter((c: any) => c.time >= s0 && c.time < t0) : [], error: null, left: missing.length, missing };
  }
  // The missing days in runs of consecutive days, each cut to the slice size.
  const slices: string[][] = [];
  for (const d of days) {
    if (have.has(d)) continue;
    const run = slices[slices.length - 1];
    const prev = run?.[run.length - 1];
    if (run && prev && Date.parse(`${d}T00:00:00Z`) - Date.parse(`${prev}T00:00:00Z`) === 86400000 && run.length < FUTURES_SLICE_DAYS[schema]) run.push(d);
    else slices.push([d]);
  }
  let error: string | null = null;
  let left = slices.reduce((n, run) => n + run.length, 0);
  const began = Date.now();
  for (const run of slices) {
    if (Date.now() - began > FUTURES_BUDGET_MS) { error = "More CME candles are still to be read: they come with the next load."; break; }
    const from = Math.max(start, Date.parse(`${run[0]}T00:00:00Z`));
    const to = Math.min(end, Date.parse(`${run[run.length - 1]}T00:00:00Z`) + 86400000);
    if (!(from < to)) continue;
    try {
      const q = { dataset: "GLBX.MDP3", symbols: continuous, stype_in: "continuous", schema: `ohlcv-${schema}`, start: new Date(from).toISOString(), end: new Date(to).toISOString() };
      const usd = Number(await databento("metadata.get_cost", q));
      if (!(usd <= FUTURES_MAX_USD)) throw new Error(`Those CME candles would cost $${usd.toFixed(2)} from Databento, over the $${FUTURES_MAX_USD} allowed at once.`);
      const fresh = byUtcDay(parseRows(await databento("timeseries.get_range", { ...q, encoding: "json", pretty_px: "true", pretty_ts: "true" })));
      const keep: any[] = [];
      for (const d of run) {
        const bars = fresh.get(d) || [];
        if (withBars) have.set(d, bars);
        // Only a day wholly read and wholly past is kept: it can no longer change.
        const dayStart = Date.parse(`${d}T00:00:00Z`);
        if (dayStart >= from && dayStart + 86400000 <= to) keep.push({ root, schema, day: d, bars, fetched_at: new Date().toISOString() });
      }
      for (let i = 0; i < keep.length; i += FUTURES_UPSERT_ROWS) {
        const { error: e } = await admin.from("futures_bars").upsert(keep.slice(i, i + FUTURES_UPSERT_ROWS), { onConflict: "root,schema,day" });
        if (e) console.error("futures_bars", e.message);
      }
      left -= keep.length;
    } catch (e) {
      error = String((e as Error)?.message || e);
      console.error("futures", JSON.stringify({ root, schema, from: new Date(from).toISOString(), to: new Date(to).toISOString(), error }));
      break;
    }
  }
  const s = Math.floor(start / 1000);
  const t = Math.floor(end / 1000);
  if (!withBars) return { candles: [], error, left, missing: [] as string[] };
  return { candles: days.flatMap((d) => have.get(d) || []).filter((c: any) => c.time >= s && c.time < t), error, left, missing: [] as string[] };
}

// ---------- futures preload ----------
//
// 21 Nov, the owner: "Does it have to load everytime. Can't we just save or
// cache it?" Each day is kept once read; the preload reads a span ahead of
// time so no replay waits on Databento. Priced first, free (Databento's
// get_cost); bought only when the owner presses Preload for that price, a
// slice at a time inside the time budget, the browser calling again until
// it is done. Whole UTC days only, up to the last whole day Databento has.

const FUTURES_PRELOAD_YEARS = [1, 2, 3];

async function futuresSpan(years: number) {
  const end = Math.floor((await futuresEnd()) / 86400000) * 86400000;
  return { start: end - years * 365 * 86400000, end };
}

// Days kept, and missing, for one data root and schema over a span.
async function futuresKept(admin: any, root: string, schema: string, start: number, end: number) {
  const days = utcDays(Math.floor(start / 1000), Math.floor((end - 1) / 1000));
  const kept = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("futures_bars").select("day").eq("root", root).eq("schema", schema)
      .gte("day", days[0]).lte("day", days[days.length - 1]).order("day").range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of data || []) kept.add(String(r.day).slice(0, 10));
    if (!data || data.length < 1000) break;
  }
  return { days: days.length, kept: kept.size, missing: days.filter((d) => !kept.has(d)) };
}

// What a preload of `roots` over `years` would buy: per data root and schema,
// days kept, days missing, and Databento's price for the missing span (at most:
// the price from the first missing day to the last).
async function futuresPrice(admin: any, rootsIn: string[], years: number) {
  if (!FUTURES_PRELOAD_YEARS.includes(years)) return { error: "Preload 1, 2 or 3 years." };
  const specs = [...new Map(rootsIn.map((r) => futuresSpec(r)).filter(Boolean).map((sp: any) => [dataRootOf(sp), sp])).values()];
  if (!specs.length) return { error: "Choose a futures contract." };
  try {
    const { start, end } = await futuresSpan(years);
    const out: any[] = [];
    for (const sp of specs.slice(0, 8)) {
      const root = dataRootOf(sp);
      const row: any = { root, years, from: new Date(start).toISOString().slice(0, 10), to: new Date(end - 86400000).toISOString().slice(0, 10), usd: 0, days: 0, kept: 0, missing: 0 };
      for (const schema of ["1m", "1h"]) {
        const k = await futuresKept(admin, root, schema, start, end);
        row[schema] = { days: k.days, kept: k.kept, missing: k.missing.length };
        row.days += k.days;
        row.kept += k.kept;
        row.missing += k.missing.length;
        if (k.missing.length) {
          const q = { dataset: "GLBX.MDP3", symbols: continuousOf(sp), stype_in: "continuous", schema: `ohlcv-${schema}`, start: `${k.missing[0]}T00:00:00Z`, end: new Date(Date.parse(`${k.missing[k.missing.length - 1]}T00:00:00Z`) + 86400000).toISOString() };
          const usd = Number(await databento("metadata.get_cost", q));
          row[schema].usd = Math.round(usd * 100) / 100;
          row.usd += usd;
        } else row[schema].usd = 0;
      }
      row.usd = Math.round(row.usd * 100) / 100;
      out.push(row);
    }
    return { prices: out, usd: Math.round(out.reduce((a, r) => a + r.usd, 0) * 100) / 100 };
  } catch (e) {
    return { error: String((e as Error)?.message || e) };
  }
}

// One step of a preload for one contract: hours first, then minutes, as far as
// the time budget goes; refused when its price is now above what the owner agreed.
async function futuresPreload(admin: any, rootIn: string, years: number, maxUsd: number, first: boolean) {
  const sp: any = futuresSpec(rootIn);
  if (!sp) return { error: "Choose a futures contract." };
  if (!FUTURES_PRELOAD_YEARS.includes(years)) return { error: "Preload 1, 2 or 3 years." };
  // Priced again at the first step (Databento's metadata is slow too, so not at every step).
  if (first) {
    const priced: any = await futuresPrice(admin, [sp.root], years);
    if (priced.error) return priced;
    if (!(priced.usd <= maxUsd + 0.01)) return { error: `The price is now $${priced.usd.toFixed(2)}, above the $${Number(maxUsd || 0).toFixed(2)} agreed: check the price again.` };
  }
  const root = dataRootOf(sp);
  try {
    const { start, end } = await futuresSpan(years);
    const hours = await futuresCandles(admin, root, continuousOf(sp), "1h", start, end, { bars: false, buy: true });
    const minutes = hours.left > 0 ? { left: null, error: hours.error } : await futuresCandles(admin, root, continuousOf(sp), "1m", start, end, { bars: false, buy: true });
    const [h, m] = await Promise.all([futuresKept(admin, root, "1h", start, end), futuresKept(admin, root, "1m", start, end)]);
    const missing = h.missing.length + m.missing.length;
    const stuck = [hours.error, minutes.error].find((e) => e && !/still to be read/.test(e)) || null;
    return { root, days: h.days + m.days, kept: h.kept + m.kept, missing, done: missing === 0, note: stuck };
  } catch (e) {
    return { error: String((e as Error)?.message || e) };
  }
}

async function futuresReplay(admin: any, symbolIn: string, tf: string, from: string, to: string) {
  const spec = futuresSpec(symbolIn);
  if (!spec) return { error: "That is not a futures contract the practice account trades." };
  // Only the front contract is read (continuous, by volume); a dated one would quietly be something else.
  if (String(symbolIn).trim().toUpperCase().replace(/^\//, "") !== spec.root) return { error: `The replay trades the front contract: /${spec.root}.` };
  if (!FUTURES_DAYS[tf]) return { error: "Replay reads one-minute, half-hour or daily candles." };
  try {
    let start = Date.parse(from);
    // Read from the kept days only: Databento is not asked anything here (8 Dec).
    const end = Math.min(Date.parse(to), Date.now());
    const symbol = `/${spec.root}`;
    if (!Number.isFinite(start) || !Number.isFinite(end)) return { symbol, tf, bars: [] };
    // Half hours further back than 60 days are left out rather than bought by the minute.
    if (tf === "30Min") start = Math.max(start, end - FUTURES_DAYS[tf] * 86400000);
    // Daily candles two years back at most; a daily candle's session starts at 18:00 New York the evening before.
    if (tf === "1Day") start = Math.max(start, end - FUTURES_DAYS[tf] * 86400000) - 86400000;
    if (!(start < end)) return { symbol, tf, bars: [] };
    if (end - start > (FUTURES_DAYS[tf] + 1) * 86400000) return { error: `At most ${FUTURES_DAYS[tf]} days of candles at a time.` };
    const schema = tf === "1Day" ? "1h" : "1m";
    // A mini or micro reads and keeps its full-size contract's prices (futuresSpecs dataRootOf).
    const read = await futuresCandles(admin, dataRootOf(spec), continuousOf(spec), schema, start, end);
    const candles = read.candles;
    // Nothing read at all: the reason. Some read: the candles, and the reason the rest is missing.
    if (!candles.length && read.error) return { error: read.error };
    const bars = tf === "1Day" ? sessionDays(candles) : tf === "30Min" ? rollUp(candles, 1800) : candles;
    // Rolls from the one-minute candles: where the replay closes a held position (lib/replay practiceRoll).
    return { symbol, tf, feed: "cme", contract: spec, bars, missing: read.missing, ...(tf === "1Min" ? { rolls: rollsOf(candles) } : {}) };
  } catch (e) {
    return { error: String((e as Error)?.message || e) };
  }
}

// The replay's missing days, priced or bought only when the owner presses for
// it (8 Dec, "No automatic buying of course"). `ranges`: the spans the replay
// reads, each { tf, from, to } as the replay asks them. "price" asks Databento
// what the missing whole days cost (free); "buy" prices them again and buys
// them only at or under `maxUsd`, the price the owner was shown, a slice at a
// time inside the time budget: the browser calls again while `left` > 0.
async function futuresGap(admin: any, symbolIn: string, rangesIn: unknown, mode: string, maxUsd: number) {
  const spec: any = futuresSpec(symbolIn);
  if (!spec) return { error: "That is not a futures contract the practice account trades." };
  const root = dataRootOf(spec);
  const continuous = continuousOf(spec);
  const today = Math.floor(Date.now() / 86400000) * 86400000;
  // Missing whole past days per schema.
  const want = new Map<string, Set<string>>([["1m", new Set()], ["1h", new Set()]]);
  for (const r of (Array.isArray(rangesIn) ? rangesIn : []).slice(0, 6)) {
    const tf = String(r?.tf || "");
    if (!FUTURES_DAYS[tf]) continue;
    const schema = tf === "1Day" ? "1h" : "1m";
    const start = Date.parse(String(r?.from || ""));
    const end = Math.min(Date.parse(String(r?.to || "")), today);
    if (!(start < end) || end - start > 800 * 86400000) continue;
    const read = await futuresCandles(admin, root, continuous, schema, start, end, { bars: false });
    for (const d of read.missing) want.get(schema)!.add(d);
  }
  const runs = (days: string[]) => {
    const out: string[][] = [];
    for (const d of [...days].sort()) {
      const run = out[out.length - 1];
      if (run && Date.parse(`${d}T00:00:00Z`) - Date.parse(`${run[run.length - 1]}T00:00:00Z`) === 86400000) run.push(d);
      else out.push([d]);
    }
    return out;
  };
  const missing = { "1m": [...want.get("1m")!].sort(), "1h": [...want.get("1h")!].sort() };
  const count = missing["1m"].length + missing["1h"].length;
  if (!count) return { root, missing, days: 0, usd: 0, left: 0, done: true };
  try {
    // The price of exactly the missing days, run by run.
    let usd = 0;
    for (const schema of ["1m", "1h"] as const) {
      for (const run of runs(missing[schema])) {
        const q = { dataset: "GLBX.MDP3", symbols: continuous, stype_in: "continuous", schema: `ohlcv-${schema}`, start: `${run[0]}T00:00:00Z`, end: new Date(Date.parse(`${run[run.length - 1]}T00:00:00Z`) + 86400000).toISOString() };
        usd += Number(await databento("metadata.get_cost", q));
      }
    }
    usd = Math.round(usd * 100) / 100;
    if (mode !== "buy") return { root, missing, days: count, usd, left: count, done: false };
    if (!(usd <= Number(maxUsd || 0) + 0.01)) return { error: `The price is now $${usd.toFixed(2)}, above the $${Number(maxUsd || 0).toFixed(2)} agreed: check the price again.`, usd };
    let error: string | null = null;
    const began = Date.now();
    for (const schema of ["1m", "1h"] as const) {
      for (const run of runs(missing[schema])) {
        if (Date.now() - began > FUTURES_BUDGET_MS) { error = "More CME candles are still to be read."; break; }
        const start = Date.parse(`${run[0]}T00:00:00Z`);
        const read = await futuresCandles(admin, root, continuous, schema, start, start + run.length * 86400000, { bars: false, buy: true });
        if (read.error) { error = read.error; break; }
      }
      if (error) break;
    }
    // What is still missing after this step.
    let left = 0;
    for (const schema of ["1m", "1h"] as const) {
      for (const run of runs(missing[schema])) {
        const start = Date.parse(`${run[0]}T00:00:00Z`);
        left += (await futuresCandles(admin, root, continuous, schema, start, start + run.length * 86400000, { bars: false })).missing.length;
      }
    }
    const stuck = error && !/still to be read/.test(error) ? error : null;
    return { root, days: count, usd, left, done: left === 0, note: stuck };
  } catch (e) {
    return { error: String((e as Error)?.message || e) };
  }
}


// ---------- futures order flow (the replay's big trades) ----------
//
// 2 Dec, the owner: "Can we have the big trade on the futures replay?" One UTC
// day of the front contract's CME trades from Databento ("trades": each with
// the side that hit, so buys and sells are exact), worked into the same flow
// a share's chart gets (_shared/orderFlow.js) and kept in futures_flow, so a
// day is bought once. The replay shows only what had printed by its moment
// (src/lib/futuresFlow.js). Priced first: a day over FLOW_MAX_USD is refused
// with its price, nothing bought. The trades stream in and are counted as
// they come; a day is too many to hold.
const FLOW_MAX_USD = 2;
const FLOW_TIMEOUT_MS = 120000;
// Trades under this many contracts are counted, not kept as big ones.
const FLOW_KEEP_FROM = 3;

// 8 Dec, the owner: "No automatic buying of course". A kept day is returned;
// otherwise `status: "missing"` and Databento is not asked. `mode: "price"`
// asks the price (free); `mode: "buy"` buys at or under `maxUsd`, the price the
// owner was shown. Only whole past days are offered, so a day is bought once.
async function futuresFlow(admin: any, symbolIn: string, dayIn: string, mode = "", maxUsd = 0) {
  const spec: any = futuresSpec(symbolIn);
  if (!spec) return { error: "That is not a futures contract the practice account trades." };
  const day = String(dayIn || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Choose a day." };
  const root = dataRootOf(spec);
  const start = Date.parse(`${day}T00:00:00Z`);
  try {
    // A read that failed is said as failed, never as a day not saved (9 Dec:
    // a slow read of a kept day came back "missing" and its delta stayed blank).
    const { data: kept, error: keptError } = await admin.from("futures_flow").select("bars, levels, big, stats, trades").eq("root", root).eq("day", day).maybeSingle();
    if (keptError) return { error: `Reading the saved CME trades for ${day} failed: ${keptError.message}` };
    if (kept) return { symbol: `/${spec.root}`, root, day, kept: true, ...kept };
    const none = { symbol: `/${spec.root}`, root, day };
    // A day the market was shut (its minute candles kept, and none): nothing to buy.
    const { data: shut, error: shutError } = await admin.from("futures_bars").select("bars").eq("root", root).eq("schema", "1m").eq("day", day).maybeSingle();
    if (shutError) return { error: `Reading the saved CME candles for ${day} failed: ${shutError.message}` };
    if (shut && Array.isArray(shut.bars) && !shut.bars.length) return { ...none, kept: true, bars: [], levels: [], big: [], stats: {}, trades: 0 };
    if (mode !== "price" && mode !== "buy") return { ...none, status: "missing" };
    if (start + 86400000 > Date.now()) return { ...none, status: "later" };
    const end = Math.min(start + 86400000, await futuresEnd());
    if (end < start + 86400000) return { ...none, status: "later" };
    const whole = true;
    const q = { dataset: "GLBX.MDP3", symbols: continuousOf(spec), stype_in: "continuous", schema: "trades", start: new Date(start).toISOString(), end: new Date(end).toISOString() };
    const usd = Math.round(Number(await databento("metadata.get_cost", q)) * 100) / 100;
    if (mode === "price") return { ...none, status: "priced", usd, over: !(usd <= FLOW_MAX_USD) };
    if (!(usd <= FLOW_MAX_USD)) {
      return { error: `${spec.root} trades for ${day} cost $${usd.toFixed(2)} at Databento, over the $${FLOW_MAX_USD} a day allowed. Nothing was bought.`, usd };
    }
    if (!(usd <= Number(maxUsd || 0) + 0.01)) return { error: `The price is now $${usd.toFixed(2)}, above the $${Number(maxUsd || 0).toFixed(2)} agreed: check the price again.`, usd };
    const key = Deno.env.get("DATABENTO_API_KEY");
    if (!key) return { error: "No DATABENTO_API_KEY secret on this project yet." };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), FLOW_TIMEOUT_MS);
    const acc = flowAccumulator(60, { sameInstant: true, keepFrom: FLOW_KEEP_FROM, top: 5000 });
    let count = 0;
    try {
      const r = await fetch(`https://hist.databento.com/v0/timeseries.get_range?${new URLSearchParams({ ...q, encoding: "csv", pretty_px: "true", compression: "none" })}`,
        { headers: { Authorization: `Basic ${btoa(`${key}:`)}` }, signal: ctl.signal });
      if (r.status !== 200 || !r.body) return { error: `Databento ${r.status}: ${(await r.text()).slice(0, 200)}` };
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      let col: Record<string, number> | null = null;
      const line = (row: string) => {
        if (!row) return;
        const f = row.split(",");
        if (!col) { col = Object.fromEntries(f.map((name, i) => [name.trim(), i])); return; }
        // When Databento received it: the order the trades come in, so the minutes never go back.
        const ts = f[col.ts_recv] || f[col.ts_event];
        const sec = Number(ts.slice(0, -9)) + Number(`0.${ts.slice(-9)}`);
        const sd = f[col.side];
        acc.add({ t: sec, p: Number(f[col.price]), s: Number(f[col.size]), side: sd === "B" ? "buy" : sd === "A" ? "sell" : "none" });
        count += 1;
      };
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        rest += value;
        const rows = rest.split("\n");
        rest = rows.pop() || "";
        for (const row of rows) line(row);
      }
      line(rest.trim());
    } catch (e) {
      if (ctl.signal.aborted) return { error: "Databento took too long to send the day's trades. Try again." };
      throw e;
    } finally {
      clearTimeout(timer);
    }
    const flow = acc.result();
    // Kept once the day is over; today's so far is sent, not kept.
    if (whole) {
      const { error } = await admin.from("futures_flow").upsert({ root, day, ...flow, trades: count, usd, fetched_at: new Date().toISOString() }, { onConflict: "root,day" });
      if (error) console.error("futures_flow", error.message);
    }
    return { symbol: `/${spec.root}`, root, day, kept: false, usd, trades: count, ...flow };
  } catch (e) {
    return { error: String((e as Error)?.message || e) };
  }
}

// Every kept day's flow the chart shows besides the replay's own two (8 Dec,
// the owner: "I don't see the delta ... in all prices"): the minutes' buys and
// sells rolled to `step` seconds and the day's biggest trades, never the
// price levels (only the latest day's profile splits buys and sells). Kept
// days only: Databento is never asked. At most 200 days a call.
async function futuresFlowSpan(admin: any, symbolIn: string, daysIn: unknown, stepIn: unknown, bigIn: unknown) {
  const spec: any = futuresSpec(symbolIn);
  if (!spec) return { error: "That is not a futures contract the practice account trades." };
  const root = dataRootOf(spec);
  const days = [...new Set((Array.isArray(daysIn) ? daysIn : []).map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(0, 200);
  const step = [60, 300, 900, 1800, 3600].includes(Number(stepIn)) ? Number(stepIn) : 60;
  const top = Math.max(0, Math.min(2000, Number(bigIn) || 0));
  const out: any[] = [];
  try {
    // A few days a read: a day's trades are large.
    for (let i = 0; i < days.length; i += 8) {
      const { data, error } = await admin.from("futures_flow").select("day, bars, big, stats").eq("root", root).in("day", days.slice(i, i + 8));
      if (error) return { error: error.message };
      for (const r of data || []) out.push({ day: String(r.day).slice(0, 10), step, ...rollFlow(r, step, top) });
    }
    return { symbol: `/${spec.root}`, root, days: out };
  } catch (e) {
    return { error: String((e as Error)?.message || e) };
  }
}

// ---------- futures order book (the replay's heatmap) ----------
//
// 2 Dec, the owner: "Go ahead, build it with MBO and $5 cap". A day of the
// front contract's CME book (Databento "mbo", every order) is priced here; at
// $5 or less it is ordered (futures_depth "wanted"), over that refused with its
// price and nothing bought. The owner's PythonAnywhere process
// (scripts/depth/depthjob.py) reads ordered days, rebuilds the book and keeps
// a snapshot a second, an hour per file (format: src/lib/depthFile.js), in
// the private "futures-depth" bucket. A ready day's hours come back here as
// links good for an hour. Today's book is not offered until the day is over.
const DEPTH_MAX_USD = 5;

// A UTC day's one-second candles (each with its buyers and sellers) for the
// replay's seconds charts: a short-lived link to futures-secs/<root>/<day>.json.gz,
// built from the raw CME trades in the private market-data repo
// (deltamint/build_futures_secs.py). Nothing is bought here.
async function futuresSecs(admin: any, symbolIn: string, dayIn: string) {
  const spec: any = futuresSpec(symbolIn);
  if (!spec) return { error: "That is not a futures contract the practice account trades." };
  const day = String(dayIn || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Choose a day." };
  const root = dataRootOf(spec);
  const { data, error } = await admin.storage.from("futures-secs").createSignedUrl(`${root}/${day}.json.gz`, 3600);
  if (error || !data?.signedUrl) {
    // Not there: no seconds kept for that day.
    if (/not.?found|does not exist|404/i.test(String(error?.message || "")) || !error) return { root, day, status: "missing" };
    return { error: `Reading ${root}'s seconds for ${day} failed: ${error.message}` };
  }
  return { root, day, status: "ready", url: data.signedUrl };
}

async function futuresDepth(admin: any, symbolIn: string, dayIn: string, hoursIn: unknown, order: boolean, price = false) {
  const spec: any = futuresSpec(symbolIn);
  if (!spec) return { error: "That is not a futures contract the practice account trades." };
  const day = String(dayIn || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Choose a day." };
  const root = dataRootOf(spec);
  try {
    const { data: row } = await admin.from("futures_depth").select("status, usd, hours, note, requested_at").eq("root", root).eq("day", day).maybeSingle();
    if (row?.status === "ready") {
      const want = (Array.isArray(hoursIn) ? hoursIn : []).map((h) => String(h).padStart(2, "0")).filter((h) => (row.hours || []).includes(h)).slice(0, 4);
      const urls: Record<string, string> = {};
      for (const h of want) {
        const { data } = await admin.storage.from("futures-depth").createSignedUrl(`${root}/${day}/${h}.bin.gz`, 3600);
        if (data?.signedUrl) urls[h] = data.signedUrl;
      }
      return { root, day, status: "ready", hours: row.hours || [], urls };
    }
    if (row) return { root, day, status: row.status, usd: row.usd, note: row.note, requestedAt: row.requested_at };
    const start = Date.parse(`${day}T00:00:00Z`);
    // Not priced unless asked (8 Dec, "No automatic buying"): Databento is not called on a replay's open.
    if (!order && !price) return { root, day, status: start + 86400000 > Date.now() ? "later" : "missing", note: start + 86400000 > Date.now() ? "A day's book is read once the day is over." : null };
    if (start + 86400000 > await futuresEnd()) return { root, day, status: "later", note: "A day's book is read once the day is over." };
    const q = { dataset: "GLBX.MDP3", symbols: continuousOf(spec), stype_in: "continuous", schema: "mbo", start: new Date(start).toISOString(), end: new Date(start + 86400000).toISOString() };
    const usd = Math.round(Number(await databento("metadata.get_cost", q)) * 100) / 100;
    const over = !(usd <= DEPTH_MAX_USD);
    const note = over ? `${root}'s book for ${day} costs $${usd.toFixed(2)} at Databento, over the $${DEPTH_MAX_USD} a day agreed. Nothing was bought.` : null;
    // Priced only, until the trader presses to order it (a day costs money).
    if (!over && !order) return { root, day, status: "priced", usd };
    // The first to ask orders it; a second at the same moment finds it ordered.
    const { error } = await admin.from("futures_depth").insert({ root, day, status: over ? "refused" : "wanted", usd, note });
    if (error && !/duplicate|unique/i.test(error.message)) return { error: error.message };
    return { root, day, status: over ? "refused" : "wanted", usd, note };
  } catch (e) {
    return { error: String((e as Error)?.message || e) };
  }
}

// ---------- news ----------
//
// "I want to add news tab per stock I am on or seeing whether Demo or Replay
// ... in the gap, I need to see if there was any piece of news" (25 Oct).
// The account's own Alpaca news (Benzinga's wire, back to 2015) for one
// symbol or up to a hundred, between two moments, newest or oldest first.
// Headlines, summaries and links only; the article itself opens at its
// source. A coin is asked for by its pair without the slash ("BTCUSD").

const NEWS = "https://data.alpaca.markets/v1beta1/news";
const NEWS_MAX = 500;
const newsCache = new Map<string, { at: number; value: any }>();

const shapeNews = (n: any) => ({
  id: n.id, headline: String(n.headline || ""), summary: String(n.summary || ""), source: String(n.source || ""), author: String(n.author || ""),
  url: String(n.url || ""), at: n.created_at || null, updated: n.updated_at || null,
  symbols: Array.isArray(n.symbols) ? n.symbols : [],
  image: (Array.isArray(n.images) ? n.images.find((i: any) => i?.size === "thumb") || n.images[0] : null)?.url || null
});

async function newsFor(account: any, symbolsIn: string[], startIn: string, endIn: string, sortIn: string, maxIn: number) {
  const symbols = [...new Set(symbolsIn.map((x) => String(x).toUpperCase().trim()))].filter((x) => TERMINAL_SYMBOL(x)).slice(0, 100);
  if (!symbols.length) return { error: "Which symbol?" };
  const end = Math.min(endIn ? Date.parse(endIn) : Date.now(), Date.now());
  const start = Date.parse(startIn);
  if (!Number.isFinite(start) || !Number.isFinite(end) || !(start < end)) return { news: [], truncated: false };
  if (start < Date.parse("2015-01-01T00:00:00Z")) return { error: "News goes back to 2015." };
  const sort = sortIn === "asc" ? "asc" : "desc";
  const max = Math.min(NEWS_MAX, Math.max(1, Math.floor(maxIn) || 50));
  const key = `${account.id}|${symbols.join(",")}|${start}|${end}|${sort}|${max}`;
  const hit = newsCache.get(key);
  // A window that ended a while ago does not change; a live one is read again after a minute.
  if (hit && Date.now() - hit.at < (end < Date.now() - 3600000 ? 6 * 3600000 : 60000)) return hit.value;
  const ask = symbols.map((x) => encodeURIComponent(x.replace("/", ""))).join(",");
  const news: any[] = [];
  let token: string | null = null;
  let pages = 0;
  do {
    const page = await alpacaFetch(`${NEWS}?symbols=${ask}&start=${iso(start)}&end=${iso(end)}&limit=50&sort=${sort}&include_content=false` +
      (token ? `&page_token=${encodeURIComponent(token)}` : ""), account);
    for (const n of page?.news || []) news.push(shapeNews(n));
    token = page?.next_page_token || null;
    pages += 1;
  } while (token && news.length < max && pages < 10);
  const value = { news: news.slice(0, max), truncated: !!token || news.length > max };
  newsCache.set(key, { at: Date.now(), value });
  if (newsCache.size > 200) newsCache.delete(newsCache.keys().next().value!);
  return value;
}

// ---------- one-key actions on a position (hotkeys) ----------
//
// "exiting full position has a key. Partial exit has a key with its default
// percentage of position ... stop loss order in general; with keys" (25 Oct).
// Each is several broker requests that must happen in order, so they run
// here rather than in the browser: what is held, which orders are in the way,
// cancel them and wait, then send. The rules are positionTools.ts.

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ownSymbol = (o: any) => (o?.asset_class === "crypto" ? cryptoSymbol(o.symbol) : o?.symbol);

async function positionOf(account: any, symbol: string) {
  const list = await alpacaFetch(`${tradingBase(account)}/positions`, account);
  const p = (Array.isArray(list) ? list : []).find((x: any) => ownSymbol(x) === symbol);
  if (!p) return null;
  return {
    // The size as the broker writes it, without a short's minus sign (27 Nov:
    // a target alone on 21 NVDA short went as qty "-21", refused "qty must be > 0").
    qty: num(p.qty) || 0, qtyText: String(p.qty_available ?? p.qty).replace(/^-/, ""), available: Math.abs(num(p.qty_available ?? p.qty) || 0),
    side: p.side === "short" ? "short" as const : "long" as const, avgPrice: num(p.avg_entry_price), last: num(p.current_price)
  };
}

async function openOrdersFor(account: any, symbol: string) {
  const list = await alpacaFetch(`${tradingBase(account)}/orders?status=open&nested=true&limit=200&symbols=${encodeURIComponent(symbol)}`, account);
  return (Array.isArray(list) ? list : []).filter((o: any) => ownSymbol(o) === symbol);
}

// Cancel, then wait until the broker no longer lists them as working (it
// releases the shares they held only then), for up to ten seconds (1 Dec:
// three was too short before the open, "The old exit is still being
// cancelled; press again in a moment").
async function cancelAndWait(account: any, symbol: string, ids: string[]) {
  if (!ids.length) return true;
  await Promise.all(ids.map((id) => alpacaFetch(`${tradingBase(account)}/orders/${id}`, account, { method: "DELETE" }).catch(() => null)));
  for (let i = 0; i < 33; i++) {
    const open = await openOrdersFor(account, symbol);
    if (!open.some((o: any) => ids.includes(o.id))) return true;
    await pause(300);
  }
  return false;
}

async function sendBody(admin: any, user: any, account: any, intent: string, body: any) {
  const attempt = {
    userId: user.id, accountId: account.id, intent, ticker: body.symbol, legs: [{ symbol: body.symbol, side: body.side, ratio: 1 }],
    qty: body.qty ? Number(body.qty) : null, orderType: body.type, limitPrice: body.limit_price ?? null, quote: { stop: body.stop_price ?? null }
  };
  try {
    const order = await alpacaFetch(`${tradingBase(account)}/orders`, account, { method: "POST", body: JSON.stringify(body) });
    inBackground(recordAttempt(admin, { ...attempt, brokerOrderId: order.id, status: order.status }));
    return { order };
  } catch (e) {
    const message = brokerRefusal(String((e as Error)?.message || e), body.symbol);
    inBackground(recordAttempt(admin, { ...attempt, error: message }));
    return { error: message };
  }
}

async function stopBody(account: any, symbol: string, plan: any, qtyText: string, held: number) {
  if (isCrypto(symbol)) {
    return cryptoOrderBody({ symbol, side: plan.side, qty: qtyText, type: "stop_limit", stopPrice: plan.stopPrice, limitPrice: plan.limitPrice, timeInForce: "gtc" },
      `TERM_${Date.now()}`, await assetFor(account, symbol), held);
  }
  return stockOrderBody({ symbol, side: plan.side, qty: plan.qty, type: plan.type, stopPrice: plan.stopPrice, limitPrice: plan.limitPrice, timeInForce: plan.timeInForce }, `TERM_${Date.now()}`);
}

// A stop or a take-profit for the whole position (kind "stop" or "target"),
// kept together with the other one if it is already working: both go as one
// one-cancels-other order (positionTools.ts exitBody), since two separate
// orders could not both hold the same shares at the broker.
async function protect(admin: any, user: any, account: any, input: any) {
  const symbol = cryptoSymbol(String(input?.symbol || "").toUpperCase());
  const crypto = isCrypto(symbol);
  // "both": a stop and a target at once, at the two prices given, from the
  // ticket's exits for a position (26 Oct, 521 RENT held: "the take profit or
  // any check boxes don't work").
  const kind = input.kind === "target" ? "target" : input.kind === "both" ? "both" : "stop";
  const [pos, open] = await Promise.all([positionOf(account, symbol), openOrdersFor(account, symbol)]);
  if (!pos) return { status: 400, body: { error: `No ${symbol} position to ${kind === "target" ? "take profit on" : "protect"}.` } };
  const closing = pos.side === "short" ? "buy" : "sell";
  const have = existingExits(open, closing);
  const from = input.from === "entry" ? "entry" as const : "last" as const;
  const measure = { mode: input.mode, value: Number(input.value), from };
  let stop = have.stop;
  let target = have.target;
  let note: string | null = null;
  let warning: string | null = null;
  if (kind !== "target") {
    const plan = stopPlan(pos, kind === "both" ? { mode: "price" as const, value: Number(input.stopPrice), from } : measure, crypto);
    if (!plan.ok) return { status: 400, body: { error: plan.reason } };
    stop = plan.stopPrice;
    note = plan.note;
  }
  if (kind !== "stop") {
    const plan = targetPlan(pos, kind === "both" ? { mode: "price" as const, value: Number(input.targetPrice), from } : measure);
    if (!plan.ok) return { status: 400, body: { error: plan.reason } };
    target = plan.targetPrice;
  }
  // Checked before anything is cancelled, so a refusal leaves the old exits working.
  const held = Math.abs(pos.qty);
  // Part of a share with a stop and a target (27 Nov, TQQQ: "exits not
  // changed"): Alpaca pairs whole shares only, so the whole shares take the
  // pair and the part share left over takes the stop alone (for today, as a
  // part-share stop is). Under one share, one exit only: said, nothing cancelled.
  const wholeHeld = Math.floor(held + 1e-9);
  const partLeft = !crypto && stop && target ? Number((held - wholeHeld).toFixed(9)) : 0;
  if (partLeft > 0 && wholeHeld < 1) {
    return { status: 400, body: { error: `Under one share of ${symbol}, Alpaca holds one exit order: a stop or a target. Keep one; your current exits are unchanged.` } };
  }
  if (stop && target) {
    const check = exitBody(symbol, closing, partLeft > 0 ? wholeHeld : held, { stop, target }, "check", { crypto });
    if (!check.ok) return { status: 400, body: { error: check.reason } };
  }
  if (!(await cancelAndWait(account, symbol, have.ids))) {
    return { status: 409, body: { error: "The old exit is still being cancelled; press again in a moment." } };
  }
  // What is free to cover: read again only if an exit was just released.
  const now = have.ids.length ? await positionOf(account, symbol) : pos;
  if (!now || now.available + 1e-9 < held) {
    const busy = now ? held - now.available : held;
    return { status: 409, body: { error: `${busy} of ${held} are held by other working orders on ${symbol}. Cancel them first, or exit.` } };
  }
  let built;
  // The stop's limit, said back with it: a stop-limit alone or in the pair.
  let limitPrice: number | null = stop && !crypto ? stopLimitPrice(closing, stop) : null;
  if (stop && !target) {
    const plan = stopPlan(now, { mode: "price", value: stop }, crypto);
    if (!plan.ok) return { status: 400, body: { error: plan.reason } };
    limitPrice = plan.limitPrice;
    built = await stopBody(account, symbol, plan, now.qtyText, now.available);
  } else if (partLeft > 0) {
    built = exitBody(symbol, closing, wholeHeld, { stop, target }, `TERM_${Date.now()}`, { crypto });
  } else {
    built = exitBody(symbol, closing, held, { stop, target }, `TERM_${Date.now()}`, { crypto, qtyText: now.qtyText });
  }
  if (!built.ok) return { status: 400, body: { error: built.reason } };
  const sent = await sendBody(admin, user, account, "protect", built.body);
  if (sent.error) return { status: 422, body: { error: sent.error } };
  // The part share left over: its own stop, after the pair is in.
  if (partLeft > 0) {
    const sign = pos.side === "short" ? -1 : 1;
    const partText = partLeft.toFixed(9).replace(/0+$/, "").replace(/\.$/, "");
    const part = stopPlan({ ...now, qty: sign * partLeft, qtyText: partText }, { mode: "price", value: stop! }, false);
    const partBuilt = part.ok ? await stopBody(account, symbol, { ...part, qty: Number(partText) }, partText, partLeft) : { ok: false as const, reason: part.reason };
    const partSent: any = partBuilt.ok ? await sendBody(admin, user, account, "protect", partBuilt.body) : { error: partBuilt.reason };
    // The pair's stop is good till cancelled: only the part share's lasts for today.
    if (partSent.error) warning = `${symbol}: the ${partText} part share has no stop (${partSent.error}). Set it again.`;
    note = [partSent.error
      ? `the stop and target cover ${wholeHeld} shares; the ${partText} part share has no stop: ${partSent.error}`
      : `the stop and target cover ${wholeHeld} shares; the ${partText} part share has the stop alone, for today`].filter(Boolean).join("; ");
  }
  // A pair set outside regular hours (1 Dec, NVDA short: "even I put a TP and
  // price came and never executed"): Alpaca works a one-cancels-other pair
  // from 9:30 to 16:00 only, the take profit included. Said, not hidden.
  if (!crypto && stop && target && usSession(Date.now()) !== "regular") {
    const idle = `Alpaca works a stop-and-target pair from 9:30 to 16:00 only: until then neither the take profit at ${target} nor the stop at ${stop} can fill. For a take profit that fills now, set the target alone.`;
    note = note ? `${note}; ${idle}` : idle;
    warning = warning || `${symbol}: ${idle}`;
  }
  // The position's stop, for its trade's initial stop (the Playbook).
  if (stop) inBackground(writeMark(admin, { account_id: account.id, order_id: String(sent.order.id), user_id: user.id, symbol, kind: "stop", stop, play_id: null }));
  return {
    status: 200,
    body: { orderId: sent.order.id, status: sent.order.status, kind, stopPrice: stop, targetPrice: target, limitPrice, qty: partLeft > 0 ? wholeHeld : held, side: closing, replaced: have.ids.length, paired: !!(stop && target), note, warning }
  };
}

async function exitPosition(admin: any, user: any, account: any, input: any) {
  const symbol = cryptoSymbol(String(input?.symbol || "").toUpperCase());
  const crypto = isCrypto(symbol);
  const percent = Number(input.percent ?? 100);
  const session = usSession(Date.now());
  const overnight = !crypto && usOvernight(Date.now());
  const partial = percent < 100;
  // Everything the exit needs, read together: the position, the orders
  // holding it, the fills that say how big the trade was (a partial exit is a
  // share of the trade, not of what is left), the coin's steps, the quote.
  const [pos, open, fills, asset, quote] = await Promise.all([
    positionOf(account, symbol),
    openOrdersFor(account, symbol),
    partial ? alpacaFetch(`${tradingBase(account)}/account/activities/FILL?direction=desc&page_size=100`, account).catch(() => []) : Promise.resolve([]),
    // A coin's steps; a share's part-share rule outside regular hours.
    (partial && crypto) || (!crypto && session !== "regular") ? assetFor(account, symbol) : Promise.resolve(null),
    // Overnight, the quote from Alpaca's overnight venue only; the
    // consolidated one stops at 20:00, so it is never a stand-in
    // (head-of-trading W46-F3).
    crypto || session === "regular" ? Promise.resolve({}) : (async () => {
      const latest = (feed: string) => alpacaFetch(`${DATA}/stocks/${encodeURIComponent(symbol)}/quotes/latest?feed=${feed}`, account).then((r: any) => r?.quote || {});
      return (overnight ? latest("overnight") : latest(FEED)).catch(() => ({}));
    })()
  ]);
  if (!pos) return { status: 400, body: { error: `No ${symbol} position to exit.` } };
  const held = Math.abs(pos.qty);
  const closing = pos.side === "short" ? "buy" : "sell";
  // A market sale already on its way is left alone, and what it still has to
  // sell is not sold twice (positionTools.ts exitSplit).
  const split = exitSplit(open, closing);
  const free = Math.max(0, held - split.selling);
  if (free < 1e-9) {
    return { status: 409, body: { error: `All ${held} ${symbol} are already being sold at market; that order is still filling.` } };
  }
  const base = partial ? tradeSize(fills, pos.qty, (s) => cryptoSymbol(s) === symbol) : held;
  const wanted = partial
    ? partialQty(held, base, percent, { whole: !crypto && Number.isInteger(held), step: crypto ? asset?.minTradeIncrement : 1e-9, min: crypto ? asset?.minOrderSize : 0 })
    : { qty: held, all: true };
  const amount = split.selling > 0 ? { qty: Math.min(wanted.qty, free), all: false } : wanted;
  // Outside regular hours the limit is priced against the broker's own mark
  // and the screen's quote as well as IEX's (positionTools.ts exitPlan).
  const plan = exitPlan(pos, amount, session, {
    // Overnight the screen's quote is the one from 20:00, so only the overnight venue's counts.
    bid: num((quote as any).bp), ask: num((quote as any).ap), ref: pos.last, live: overnight ? {} : { bid: num(input?.bid), ask: num(input?.ask) }, overnight
  }, crypto, !crypto && !!asset?.fractionalEh);
  if (!plan.ok) return { status: 400, body: { error: plan.reason } };
  // Every other working order on the symbol holds shares the exit needs. A
  // partial exit hands the old stop's price back, for the browser to put the
  // stop back on what remains once the exit has filled; and whatever stop and
  // target the exit takes off go back on at once if the broker refuses it, so
  // a refused exit never leaves the position bare (27 Oct, AIOK).
  const working = existingExits(open, closing);
  const kept = partial && !amount.all ? working : { stop: null, target: null };
  if (!(await cancelAndWait(account, symbol, split.cancel.map((o: any) => o.id)))) {
    return { status: 409, body: { error: `${symbol}'s working orders are still being cancelled; press again in a moment.` } };
  }
  const refused = async (message: string) => ({
    status: 422, body: { error: `${message}${await putBack(admin, user, account, symbol, working)}`, cancelled: split.cancel.length }
  });
  let order: any;
  if (plan.how === "close") {
    const sym = encodeURIComponent(symbol.replace("/", ""));
    const how = plan.all ? "percentage=100" : `qty=${Number(plan.qty.toFixed(9))}`;
    try {
      order = await alpacaFetch(`${tradingBase(account)}/positions/${sym}?${how}`, account, { method: "DELETE" });
    } catch (e) {
      const message = brokerRefusal(String((e as Error)?.message || e), symbol);
      inBackground(recordAttempt(admin, { userId: user.id, accountId: account.id, intent: "close", ticker: symbol, error: message }));
      return await refused(message);
    }
    inBackground(recordAttempt(admin, { userId: user.id, accountId: account.id, intent: "close", ticker: symbol, legs: [{ symbol, side: closing, ratio: 1 }], qty: order?.qty ?? null, orderType: "market", brokerOrderId: order?.id, status: order?.status, quote: { percent, tradeSize: base } }));
  } else {
    const built = stockOrderBody({ symbol, side: plan.side, qty: plan.qty, type: "limit", limitPrice: plan.limitPrice, timeInForce: "day", extendedHours: true }, `TERM_${Date.now()}`);
    if (!built.ok) return await refused(built.reason);
    const sent = await sendBody(admin, user, account, "close", built.body);
    if (sent.error) return await refused(sent.error);
    order = sent.order;
  }
  if (order?.status === "rejected") {
    const what = plan.how === "limit" ? `${plan.side} ${plan.qty} ${symbol} at ${plan.limitPrice}` : `close ${symbol}`;
    return await refused(`Alpaca rejected the exit (${what}) without saying why.`);
  }
  return {
    status: 200,
    body: {
      orderId: order?.id, status: order?.status, how: plan.how, percent, side: closing, tradeSize: base, all: plan.how === "close" ? plan.all : false,
      limitPrice: plan.how === "limit" ? plan.limitPrice : null, qty: plan.how === "limit" ? plan.qty : num(order?.qty) ?? plan.qty,
      note: [plan.how === "limit" ? plan.note : null, split.selling > 0 ? `${split.selling} already being sold at market` : null].filter(Boolean).join("; ") || null,
      cancelled: split.cancel.length, restopPrice: kept.stop, retargetPrice: kept.target,
      // What the exit took off, for the browser to put back if the exit ends unfilled.
      heldStop: working.stop, heldTarget: working.target
    }
  };
}

// The stop and target an exit took off, put back on the whole position after
// the exit was refused. Returns the words to add to the refusal.
async function putBack(admin: any, user: any, account: any, symbol: string, held: { stop: number | null; target: number | null }) {
  const { stop, target } = held;
  if (!stop && !target) return "";
  const kind = stop && target ? "both" : stop ? "stop" : "target";
  const r = await protect(admin, user, account, { symbol, kind, mode: "price", value: stop ?? target, stopPrice: stop, targetPrice: target })
    .catch((e: Error) => ({ status: 500, body: { error: String(e?.message || e) } }));
  const names = [stop ? `stop ${stop}` : null, target ? `target ${target}` : null].filter(Boolean).join(" and ");
  return r.status === 200 ? ` Your ${names} ${stop && target ? "are" : "is"} back on.` : ` Your ${names} could not be put back (${(r.body as any)?.error}): set ${stop && target ? "them" : "it"} again now.`;
}

async function cancelOrders(account: any, symbol: string) {
  if (!symbol) {
    const r = await alpacaFetch(`${tradingBase(account)}/orders`, account, { method: "DELETE" });
    return { cancelled: Array.isArray(r) ? r.length : 0 };
  }
  const open = await openOrdersFor(account, symbol);
  await cancelAndWait(account, symbol, open.map((o: any) => o.id));
  return { cancelled: open.length };
}

// Every request first asks whether the terminal is switched on and who is
// calling: two round trips before the broker hears anything (25 Oct: "is
// there anyway to make it a little faster"). Both are read at the same time
// now, and kept for a short while by this instance: the switch for 30
// seconds, a caller's token for 60. The account and its credentials are still
// read for each request and never kept.
let lab = { at: 0, on: false };
async function labOn(admin: any) {
  const age = Date.now() - lab.at;
  const read = async () => { lab = { at: Date.now(), on: (await readSettings(admin)).terminalLab }; return lab.on; };
  if (age < 30000) return lab.on;
  // Known within the last ten minutes: answered at once, read again behind it.
  if (age < 600000) { read().catch(() => {}); return lab.on; }
  return await read();
}
const callers = new Map<string, { at: number; user: any; isAdmin: boolean }>();
// The caller, and whether they are an administrator: the terminal is an
// admin-only tool (27 Oct: "Make sure all the terminal and stocks thing an
// admin-only features. No one should see it"). Kept a minute with the token.
async function caller(req: Request, admin: any) {
  const token = req.headers.get("Authorization") || "";
  // The Claude connector's token is answered by connectorUser alone, and only
  // for the read actions (checked where the action is known, below).
  const viaConnector = isConnectorToken(bearerToken(token));
  const check = async () => {
    const user = viaConnector ? await connectorUser(req) : await requireUser(req);
    if (!user) { callers.delete(token); return null; }
    const { isAdmin } = await isAdminUser(user, admin);
    const seen = { at: Date.now(), user, isAdmin };
    if (callers.size > 500) callers.clear();
    callers.set(token, seen);
    return seen;
  };
  const hit = callers.get(token);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < 60000) return hit;
  // Checked within the last ten minutes and not yet run out: let through at
  // once and checked again behind it, so an order never waits on the sign-in check.
  if (hit && age < 600000 && expiresAt(token) > Date.now()) { check().catch(() => callers.delete(token)); return hit; }
  return await check();
}
// When the sign-in token says it runs out (0 when it cannot be read).
function expiresAt(token: string) {
  try {
    const part = (token.replace(/^Bearer\s+/i, "").split(".")[1] || "").replace(/-/g, "+").replace(/_/g, "/");
    const exp = Number(JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "="))).exp);
    return Number.isFinite(exp) ? exp * 1000 : 0;
  } catch { return 0; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = adminClient();
    const [on, body] = await Promise.all([labOn(admin), req.json().catch(() => ({}))]);
    if (!on) return jsonResponse({ error: "The trading terminal is not available here." }, 404);
    // What depth data would cost, read only (2 Dec, the owner: "price ES" for a
    // heatmap): Databento's price, rows and size for each schema and day asked,
    // nothing bought. Asked from the database with a one-time ticket.
    if (body?.action === "depthPrice") {
      if (!(await redeemCronTicket(admin, body.ticket, "depth_price"))) return jsonResponse({ error: "not authorised" }, 401);
      const roots = (Array.isArray(body.roots) ? body.roots : ["ES"]).map(String).slice(0, 4);
      const schemas = (Array.isArray(body.schemas) ? body.schemas : ["mbp-10"]).map(String).slice(0, 6);
      const days = (Array.isArray(body.days) ? body.days : []).map(String).filter((d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 5);
      const out: any[] = [];
      for (const root of roots) for (const schema of schemas) for (const day of days) {
        const q = { dataset: "GLBX.MDP3", symbols: `${root}.v.0`, stype_in: "continuous", schema, start: `${day}T00:00:00Z`, end: new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString() };
        const row: any = { root, schema, day };
        try {
          const [usd, rows, bytes] = await Promise.all([databento("metadata.get_cost", q), databento("metadata.get_record_count", q), databento("metadata.get_billable_size", q)]);
          Object.assign(row, { usd: Math.round(Number(usd) * 100) / 100, rows: Number(rows), mb: Math.round(Number(bytes) / 1e6) });
        } catch (e) { row.error = String((e as Error)?.message || e).slice(0, 200); }
        out.push(row);
      }
      return jsonResponse({ prices: out });
    }
    if (body?.action === "guardStops") {
      if (!(await redeemCronTicket(admin, body.ticket, "terminal_stop_guard"))) return jsonResponse({ error: "not authorised" }, 401);
      return jsonResponse(await guardStops(admin));
    }
    // Gamma on past days from Databento (8 Nov, the owner: "let's go with
    // just 1 month of TSLA"): server only, with a scheduler ticket.
    if (body?.action === "gexBackfill") {
      if (!(await redeemCronTicket(admin, body.ticket, "gex_backfill"))) return jsonResponse({ error: "not authorised" }, 401);
      const report = await gexBackfill(admin, String(body.symbol || "").toUpperCase(), String(body.from || ""), String(body.to || ""), Number(body.budget) || 0, String(body.day || ""));
      console.log(`gex backfill: ${JSON.stringify(report)}`);
      return jsonResponse(report);
    }
    // Gamma for the screener, each weekday morning (gex_daily, 0068): the
    // database's minute job starts one run per share left.
    if (body?.action === "gexScreenJob") {
      if (!(await redeemCronTicket(admin, body.ticket, "gex_screen"))) return jsonResponse({ error: "not authorised" }, 401);
      const report = await gexScreenJob(admin, body.force === true, Number(body.count) || GEX_SCREEN_COUNT);
      if ((report as any).error) console.error(`gex screen: ${JSON.stringify(report)}`);
      return jsonResponse(report);
    }
    // Days already kept, summarised again from their own chains (no new read
    // from Databento): adds the figures without that day's own expiry.
    if (body?.action === "gexResummarize") {
      if (!(await redeemCronTicket(admin, body.ticket, "gex_backfill"))) return jsonResponse({ error: "not authorised" }, 401);
      const symbol = String(body.symbol || "").toUpperCase();
      let q = admin.from("gex_history").select("day, chain").eq("symbol", symbol).is("summary->next", null);
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(body.day || ""))) q = q.eq("day", String(body.day));
      const { data, error } = await q.order("day").limit(8);
      if (error) return jsonResponse({ error: error.message }, 400);
      const done: string[] = [];
      for (const r of data || []) {
        const { error: e } = await admin.from("gex_history").update({ summary: historySummary(r.chain) }).eq("symbol", symbol).eq("day", r.day);
        if (e) return jsonResponse({ error: e.message, done }, 400);
        done.push(r.day);
      }
      const { count } = await admin.from("gex_history").select("day", { count: "exact", head: true }).eq("symbol", symbol).is("summary->next", null);
      return jsonResponse({ symbol, done, left: count ?? null });
    }
    if (body?.action === "selftest") {
      if (!(await redeemCronTicket(admin, body.ticket, "terminal_selftest"))) return jsonResponse({ error: "not authorised" }, 401);
      const report = await selftest(admin, String(body.only || ""), Number(body.seconds) || 8, String(body.accountId || ""),
        (Array.isArray(body.coins) ? body.coins : []).map((c: unknown) => String(c).toUpperCase()));
      console.log(`terminal selftest: ${JSON.stringify(report).slice(0, 20000)}`);
      return jsonResponse(report);
    }

    // A connector token reads, and nothing else (connectorToken.ts TERMINAL_READS).
    if (isConnectorToken(bearerToken(req.headers.get("Authorization"))) && !connectorMayRead(body?.action)) {
      return jsonResponse({ error: "Read-only through the Claude connector: orders, exits, stops and settings are made in DeltaMint." }, 403);
    }
    const who = await caller(req, admin);
    if (!who) return jsonResponse({ error: "Unauthorized" }, 401);
    // Anyone else is told nothing exists here, as when the lab is off.
    if (!who.isAdmin) return jsonResponse({ error: "The trading terminal is not available here." }, 404);
    const user = who.user;
    const { action, accountId } = body || {};
    if (action === "prefs") return jsonResponse(...(await prefs(admin, user.id, body)));
    if (action === "plays") return jsonResponse(...(await plays(admin, user.id, body)));
    // Which share tapes this person can stream: EODHD's real-time one only for
    // the owner, whose plan it is, while the project holds its key.
    // And whether this person's live accounts trade from the terminal (the owner's only).
    if (action === "feeds") return jsonResponse({ eodhd: isOwnerEmail(user.email) && !!Deno.env.get("EODHD_API_KEY"), liveTrading: isOwnerEmail(user.email) });
    // Gamma for the screener: each share's latest morning figures.
    if (action === "gexScreen") {
      const r = await gexScreenRead(admin);
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    // Gamma on past days (gex_history), for the Gamma page's History view.
    if (action === "gexHistory") {
      const r = await gexHistoryList(admin, String(body.symbol || "").toUpperCase());
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "gexHistoryDay") {
      const r = await gexHistoryDay(admin, String(body.symbol || "").toUpperCase(), String(body.day || ""));
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    // A futures contract's practice candles ("/ES"): CME data, no account needed.
    // The futures preload: priced (free), then read on the owner's press.
    // Databento data is bought only on the owner's own press, never by itself (8 Dec).
    const buys = (action === "futuresPreload") || (action === "futuresDepth" && body.order === true) || (["futuresFlow", "futuresGap"].includes(action) && body.mode === "buy");
    if (buys && !isOwnerEmail(user.email)) return jsonResponse({ error: "Only the account owner buys market data." }, 403);
    if (action === "futuresPrice") {
      const r = await futuresPrice(admin, Array.isArray(body.roots) ? body.roots.map(String) : [], Number(body.years));
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "futuresPreload") {
      const r = await futuresPreload(admin, String(body.root || ""), Number(body.years), Number(body.maxUsd), body.first === true);
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "futuresDepth") {
      const r = await futuresDepth(admin, String(body.symbol || ""), String(body.day || ""), body.hours, body.order === true, body.mode === "price");
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "futuresFlow") {
      const r = await futuresFlow(admin, String(body.symbol || ""), String(body.day || ""), String(body.mode || ""), Number(body.maxUsd) || 0);
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "futuresFlowSpan") {
      const r = await futuresFlowSpan(admin, String(body.symbol || ""), body.days, body.step, body.big);
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "futuresSecs") {
      const r = await futuresSecs(admin, String(body.symbol || ""), String(body.day || ""));
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "futuresGap") {
      const r = await futuresGap(admin, String(body.symbol || ""), body.ranges, String(body.mode || "price"), Number(body.maxUsd) || 0);
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "replay" && String(body.symbol || "").trim().startsWith("/")) {
      const r = await futuresReplay(admin, String(body.symbol), String(body.tf || "1Min"), String(body.from || ""), String(body.to || ""));
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (!accountId) return jsonResponse({ error: "Choose an account." }, 400);
    // The account's row (credentials still encrypted) kept 30 seconds by this
    // instance: a burst of key presses reads the database once.
    const account = await loadAccount(admin, accountId, user.id, { cacheMs: 30000, staleMs: 600000 });

    const symbol = String(body.symbol || "").toUpperCase().trim();
    if (action === "bars") {
      if (!TERMINAL_SYMBOL(symbol)) return jsonResponse({ error: "Choose a symbol." }, 400);
      // Charted: the live feed follows it (functions/liveFeed).
      if (SYMBOL.test(symbol)) inBackground(admin.from("live_symbols").upsert({ symbol, last_seen: new Date().toISOString() }).then(() => null, () => null));
      const before = Date.parse(String(body.before || ""));
      return jsonResponse(await bars(account, symbol, String(body.interval || "5Min"), String(body.session || ""), stockFeedOf(body.stockFeed), Number.isFinite(before) ? before : null));
    }
    if (action === "snapshot") {
      const list = (Array.isArray(body.symbols) ? body.symbols : [symbol]).map((s: string) => String(s).toUpperCase().trim());
      return jsonResponse(await snapshot(account, list, stockFeedOf(body.stockFeed)));
    }
    if (action === "search") return jsonResponse(await search(account, String(body.q || "")));
    if (action === "asset") {
      if (!TERMINAL_SYMBOL(symbol)) return jsonResponse({ error: "Choose a symbol." }, 400);
      return jsonResponse({ asset: await assetFor(account, symbol) });
    }
    if (action === "account") return jsonResponse(await accountView(account));
    // The other accounts picked beside this one, as they stand: what each
    // holds and its working orders (28 Oct: sells refused or unfilled on two
    // of three accounts while their buys filled, unseen, "I keep stacking").
    if (action === "groupView") {
      const rows = await forGroup(admin, user, account, body.group, async (acct) => {
        if (!canTrade(user, acct)) return { status: 403, body: { error: NOT_LIVE } };
        const base = tradingBase(acct);
        // `recent`: the last week's finished orders too, asked for less often
        // (18 Nov: every ticked account's orders in the Orders tab).
        const week = new Date(Date.now() - 7 * 86400000).toISOString();
        const [positions, orders, closed] = await Promise.all([
          alpacaFetch(`${base}/positions`, acct),
          alpacaFetch(`${base}/orders?status=open&nested=true&limit=200`, acct),
          body.recent === true ? alpacaFetch(`${base}/orders?status=closed&after=${week}&limit=100&direction=desc`, acct).catch(() => null) : Promise.resolve(null)
        ]);
        return {
          status: 200,
          body: { positions: positionsView(positions), orders: workingView(orders), ...(Array.isArray(closed) ? { recent: closed.map(orderView) } : {}) }
        };
      });
      return jsonResponse({ group: rows || [] });
    }
    if (action === "flowDay") {
      if (!SYMBOL.test(symbol)) return jsonResponse({ error: "Order flow history is for shares." }, 400);
      const r = await orderFlowDay(admin, account, symbol, body, stockFeedOf(body.stockFeed));
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "flow") {
      if (!SYMBOL.test(symbol)) return jsonResponse({ error: "Order flow is for shares here; futures take theirs from the replay." }, 400);
      return jsonResponse(await orderFlow(account, symbol, body, stockFeedOf(body.stockFeed)));
    }
    if (action === "trades") {
      if (!TERMINAL_SYMBOL(symbol)) return jsonResponse({ error: "Choose a symbol." }, 400);
      return jsonResponse(await trades(account, symbol, stockFeedOf(body.stockFeed)));
    }
    if (action === "gex") {
      if (!SYMBOL.test(symbol)) return jsonResponse({ error: "Gamma exposure is for shares and funds, not coins." }, 400);
      const days = Math.min(400, Math.max(1, Math.floor(Number(body.days) || 90)));
      const r = await gexChain(account, symbol, days, stockFeedOf(body.stockFeed));
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "book") {
      if (!TERMINAL_SYMBOL(symbol)) return jsonResponse({ error: "Choose a symbol." }, 400);
      return jsonResponse(await book(account, symbol, stockFeedOf(body.stockFeed)));
    }
    if (action === "news") {
      const list = Array.isArray(body.symbols) ? body.symbols : [symbol];
      const r = await newsFor(account, list, String(body.start || ""), String(body.end || ""), String(body.sort || "desc"), Number(body.max) || 50);
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "guardFires") {
      const { data } = await admin.from("terminal_stop_fires").select("order_id, symbol, side, qty, kind, stop_price, target_price, trigger_price, via, status, note, created_at")
        .eq("user_id", user.id).gt("created_at", iso(Date.now() - 24 * 3600000)).order("created_at", { ascending: false }).limit(50);
      return jsonResponse({ fires: data || [] });
    }
    if (action === "fills") {
      const r = await accountFills(account, String(body.start || ""), String(body.end || ""), body.custom === true ? FILL_PAGES_CUSTOM : FILL_PAGES);
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "playbook") return jsonResponse(...(await playbook(admin, user, account, body)));
    if (action === "events") {
      if (!SYMBOL.test(symbol)) return jsonResponse({ symbol, earnings: [], sources: { note: "no earnings for coins" } });
      return jsonResponse(await earningsFor(admin, symbol));
    }
    if (action === "screen") {
      // Every stage through the screener's own data account when one is set
      // (SCREENER_DATA_ACCOUNT, the user's own; Alton Live on staging, whose
      // plan holds the overnight), else the account on screen. Market data only.
      const data = (await screenerDataAccount(admin, user.id).catch(() => null)) || account;
      if (body.stage === "daily") return jsonResponse(await screenDaily(data, Array.isArray(body.symbols) ? body.symbols : [], String(body.asOf || "")));
      if (body.stage === "history") {
        const r = await screenHistory(data, String(body.date || ""), body.asOf === "close" ? "close" : "open", Number(body.part) || 0, Number(body.parts) || 1);
        return jsonResponse(r, (r as any).error ? 400 : 200);
      }
      if (body.stage === "premarket") {
        const r = await screenPremarket(data, String(body.date || ""), Array.isArray(body.symbols) ? body.symbols : []);
        return jsonResponse(r, (r as any).error ? 400 : 200);
      }
      if (body.stage === "shares") return jsonResponse(await screenShares(data));
      if (body.stage === "afterhours") {
        const r = await screenAfterHours(data, String(body.date || ""), Array.isArray(body.symbols) ? body.symbols : []);
        return jsonResponse(r, (r as any).error ? 400 : 200);
      }
      const parts = Math.min(8, Math.max(1, Math.floor(Number(body.parts) || 1)));
      const part = Math.min(parts - 1, Math.max(0, Math.floor(Number(body.part) || 0)));
      return jsonResponse(await screenUniverse(admin, data, part, parts));
    }
    if (action === "orderStatus") {
      if (!body.orderId) return jsonResponse({ error: "Which order?" }, 400);
      return jsonResponse(await orderStatus(admin, account, String(body.orderId)));
    }
    // One order, several accounts (body.group: the other accounts' ids).
    if (action === "allocate") {
      // The shares only: the loaded accounts (their keys) never leave the server.
      const { accounts: _held, ...plan } = await allocation(admin, user, account, body.group, body.order || {});
      return jsonResponse(plan);
    }
    if (action === "order") {
      if (groupIds(body.group, account).length) {
        const r = await orderForGroup(admin, user, account, body.group, body.order || {});
        return jsonResponse(r.body, r.status);
      }
      // Never on the account on screen when it is not ticked.
      if (body.order?.leadOff === true) return jsonResponse({ error: "No account ticked: nothing sent." }, 400);
      const r = await placeOrder(admin, user, account, body.order || {});
      return jsonResponse(r.body, r.status);
    }
    if (action === "replay") {
      if (!TERMINAL_SYMBOL(symbol)) return jsonResponse({ error: "Choose a symbol." }, 400);
      const r = await replayData(account, symbol, String(body.tf || "1Min"), String(body.from || ""), String(body.to || ""));
      return jsonResponse(r, (r as any).error ? 400 : 200);
    }
    if (action === "protect" || action === "exit" || action === "cancelOrders") {
      // The account on screen not ticked (3 Nov): only the ticked accounts act.
      const leadOff = body.leadOff === true;
      if (!leadOff && !canTrade(user, account)) return jsonResponse({ error: NOT_LIVE }, 403);
      // Each on its own account: an exit of its own trade, a stop on its own
      // position, its own working orders cancelled. The group's run alongside.
      const run = async (acct: any) => {
        if (!canTrade(user, acct)) return { status: 403, body: { error: NOT_LIVE } };
        if (action === "cancelOrders") return { status: 200, body: await cancelOrders(acct, symbol ? cryptoSymbol(symbol) : "") };
        return action === "protect" ? await protect(admin, user, acct, body) : await exitPosition(admin, user, acct, body);
      };
      const [r, group] = await Promise.all([
        leadOff ? Promise.resolve({ status: 200, body: { leadOff: true } as any }) : run(account),
        forGroup(admin, user, account, body.group, run)
      ]);
      // Nothing of it held on the account on screen, with others picked: that
      // one is skipped and the others still answer (28 Oct: "put the SL and TP
      // ... for all accounts at once").
      if (group && r.status === 400 && /^No .* position to /.test(String(r.body?.error || ""))) {
        return jsonResponse({ skipped: r.body.error, group }, 200);
      }
      return jsonResponse(group ? { ...r.body, group } : r.body, r.status);
    }
    return jsonResponse({ error: `Unknown action "${action}"` }, 400);
  } catch (error) {
    return jsonResponse({ error: brokerRefusal(String((error as Error)?.message || error)) }, 500);
  }
});
