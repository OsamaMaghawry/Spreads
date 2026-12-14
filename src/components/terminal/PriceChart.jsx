import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import TradeLines from "./TradeLines";
import { withHeader, pngOf, shotName } from "@/lib/chartShot";
import IndicatorWindow from "./IndicatorWindow";
import ContextMenu, { longPress } from "./ContextMenu";
import { createChart, createSeriesMarkers, createTextWatermark, CandlestickSeries, HistogramSeries, LineSeries, LineStyle, LineType, CrosshairMode } from "lightweight-charts";
import { Settings2, MousePointer2, Slash, MoveUpRight, Minus, SeparatorVertical, RectangleHorizontal, Rows3, Ruler, Trash2, Eraser, Activity, X, Type, CalendarDays, History, Pencil, ArrowUpDown, Eye, EyeOff, Magnet, Camera, Maximize2, Minimize2 } from "lucide-react";
import { invokeFunction } from "@/lib/functions";
import { INTERVALS, applyTrade, applyMinuteBar, isFutures, marketOf, priceFormatFor, inRegularHours, sessionDay, sessionOf, px, pxFor, sizeText, legendBar, valueAt } from "@/lib/terminal";
import { INDICATORS, LINE_COLORS, MAX_INDICATORS, cleanIndicators, defaultParams, dotName, dotsAt, indicatorLabel, indicatorSeries } from "@/lib/indicators";
import { TOOLS, COLORS, pointsFor, logicalToTime, hitTest, moveDrawing, readDrawings, writeDrawings, cleanDrawings } from "@/lib/chartDrawings";
import { EVENT_KINDS, econEvents, earningsEvent, placeEvents, cleanShown, nextOfEach, eventWhen, badgeAt } from "@/lib/marketEvents";
import { readPrefs, savePref, settle } from "@/lib/terminalPrefs";
import useAccountSetting from "@/components/terminal/useAccountSetting";
import { contractOf, replayCandles, REPLAY_INTERVALS, newTargetSize, exitOutcome, targetVsStop, stopVsTarget, runnerOf } from "@/lib/replay";
import { flowAt, flowDays, flowOnCandles } from "@/lib/futuresFlow";
import { MODEL as STATE_MODEL, marketReader, priorLevels, sessionBars } from "@/lib/marketState";
import { DeltaDots, MarketStateCards, MarketStateLine } from "./MarketStatePanel";
import { candleInHours, cutToShown, hoursText, inHours } from "@/lib/replayHours";
import { STRATEGIES, STRATEGY_IDS, pickedSignals, flowMap } from "@/lib/replayStrategies";
import { SECOND_STEPS, isSeconds, secCandles, secFlow, secDay } from "@/lib/futuresSecs";
import { liveStore, keepLiveTrade, withLiveTail } from "@/lib/liveFlow";
import { DrawingLayer } from "./drawingLayer";
import { ChannelLayer } from "./channelLayer";
import { ProfileLayer } from "./profileLayer";
import { BubbleLayer } from "./bubbleLayer";
import { HeatmapLayer } from "./heatmapLayer";
import { SessionLayer } from "./sessionLayer";
import { BandLayer } from "./bandLayer";
import { PaneLabel } from "./paneLabel";
import { logicalAtX } from "./chartCoords";
import { readDepthGz, depthHours } from "@/lib/depthFile";
import { chartGamma, gexLines as gexLineList, GEX_LINE_KINDS, anyGexLine, hedgePct } from "@/lib/gexChart";
import { money } from "@/lib/gex";
import { CALL, PUT, FLIP, INK, at as gexAt, dist as gexDist } from "@/components/terminal/gexParts";

// The chart: TradingView Lightweight Charts (Apache-2.0), drawn from the
// account's own Alpaca bars and kept live from its trade stream. The library's
// TradingView attribution stays visible on the chart, as its licence asks.
//
// Drawing tools (the owner, 24 Oct 2026: "Stay on Lightweight and add drawing
// tools"): pick a tool, click once (horizontal or vertical line) or twice
// (everything else). With the pointer tool, click a drawing to select it, drag
// its handles or its body to move it, Delete to remove it. Drawings are saved
// per symbol in this browser and stay put across intervals, because they are
// stored as moments and prices (lib/chartDrawings.js).
//
// Sessions and indicators (24 Oct: "change between Market hours and Extended
// hours"; "indicators EMA, MA, VWAP, MACD, RSI, Bollinger bands, etc."). A
// share's intraday chart shows regular hours (9:30 to 16:00 New York) or all
// hours, with pre-market and after hours shaded; coins trade around the clock
// and have no switch. Indicators are computed from the candles on screen
// (lib/indicators.js): averages, VWAP and Bollinger Bands on the price, RSI,
// MACD, Stochastic and ATR each in a pane below. The list is kept in this
// browser and applies to every symbol, as on a desk platform.
//
// Events (24 Oct: "earnings sign or something ... CPI, PMI, FOMC etc...
// Having the option to add them or hide them"): a badge along the foot of the
// chart for each of the company's earnings reports and each scheduled
// economic release (lib/marketEvents.js), each kind shown or hidden from the
// Events menu; hover a badge for what it was and when.
//
// Bar replay (25 Oct: "stock replay where I can set the date from to ... for
// training purposes. and make sure to be accurate accross all time frames"):
// the chart rewound to a chosen moment and played forward, every interval
// built from the same one-minute candles (lib/replay.js), with a practice
// account that the replay bar and the hotkeys trade. The live feed is set
// aside until the replay ends. The replay belongs to the page
// (components/terminal/useReplay.js), so every chart on screen follows the
// same clock, each with its own symbol (25 Oct: "open muliple ticker at the
// same time during the reply"). The practice stop and take-profit are lines on
// the chart and fill by themselves when the replay reaches them; the replay's
// date sits behind the candles and every date on the axis carries its month
// or year (25 Oct: "The date and year don't show in the time axis so I don't
// know where year i am").

const UP = "#059669";
// How many earlier sessions a share's order flow reads (functions/terminal "flowDay").
const FLOW_HISTORY_DAYS = 3;
const DOWN = "#e11d48";
const DRAW_KEY = "dm.terminal.drawings";
const SESSION_KEY = "dm.terminal.session";
const IND_KEY = "dm.terminal.indicators";
const EVENTS_KEY = "dm.terminal.events";
// Your own trades on the chart, each part shown or hidden (26 Oct: "give me
// the opiotn to remove the positions or order annotation from the chart as
// it gets noisy sometimes"): the arrows for buys and sells, their labels,
// and the replay position's average, stop and take-profit lines.
// How often a share's fifteen-minute-old history is read again.
const REFILL_MS = 60000;
const TRADES_KEY = "dm.terminal.chartTrades";
const TRADE_MARKS = { arrows: true, labels: true, lines: true };
const cleanMarks = (v) => Object.fromEntries(Object.entries(TRADE_MARKS).map(([k, d]) => [k, typeof v?.[k] === "boolean" ? v[k] : d]));
// Every chart on the page follows a change made on any of them.
const marksCharts = new Set();
const ECON = econEvents();
const read = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private window */ } };
const ICONS = { trend: Slash, ray: MoveUpRight, hline: Minus, vline: SeparatorVertical, rect: RectangleHorizontal, fib: Rows3, measure: Ruler, text: Type };
const STEP = Object.fromEntries(INTERVALS.map((i) => [i.id, i.seconds]));
const CALENDAR = ["1Day", "1Week", "1Month"];
const SECONDS_INTERVALS = ["5Sec", "10Sec", "15Sec", "30Sec"];
const HOURLY = ["1Hour", "2Hour", "4Hour"];

// The replay has its own drawings and indicators, apart from the live
// chart's (2 Nov, the owner: "if I wanted to go back and do some stuff on the
// replay part, I don't want to mess with the lines ... So I need to separate
// them"). The first time a symbol or the indicators are used in the replay,
// they start as a copy of the live ones, so nothing drawn before is lost on
// either side; from then on each keeps its own.
const SPACE = {
  live: { draw: DRAW_KEY, drawPref: "drawings", ind: IND_KEY, indPref: "indicators" },
  replay: { draw: `${DRAW_KEY}.replay`, drawPref: "rpdrawings", ind: `${IND_KEY}.replay`, indPref: "rpindicators" }
};
// A symbol's drawings in this browser: null when that space has none kept.
const loadDrawings = (symbol, space = "live") => {
  try {
    const all = JSON.parse(localStorage.getItem(SPACE[space].draw) || "{}");
    return Object.prototype.hasOwnProperty.call(all || {}, symbol) ? readDrawings(localStorage.getItem(SPACE[space].draw), symbol) : null;
  } catch { return null; }
};
const saveDrawings = (symbol, drawings, space = "live") => {
  const k = SPACE[space].draw;
  try { localStorage.setItem(k, writeDrawings(localStorage.getItem(k), symbol, drawings)); } catch { /* private window */ }
};
// Sent when a chart's indicators change, for the other charts on the page.
const IND_EVENT = "dm:indicators";
const loadIndicators = (space) => {
  const raw = read(SPACE[space].ind, null);
  if (raw === null) return null;
  try { return cleanIndicators(JSON.parse(raw)); } catch { return null; }
};
// On a touch screen a finger dragged up or down scrolls the page and one
// dragged sideways moves the chart (1 Nov, the owner, on the phone: "I cannot
// scroll, control the chart correctly. When I try to drag the chart down, it
// takes all the lines with that"); pinch still zooms.
const TOUCH = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
// A finger on the price axis still stretches or squeezes it, and with the
// chart full screen (nothing to scroll behind it) up and down moves the chart
// too (1 Nov: "I cannot control the right axis ... I cannot see what's below
// this price").
const SCROLL = { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: !TOUCH };

const newId = () => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// A candle's moment: New York time, whatever the viewer's clock says. A
// coin's day, week and month start at midnight UTC: read in New York time
// they would show the evening before, so they are dated in UTC. With the
// weekday and year, so a replayed moment is never in doubt.
function momentText(t, crypto, interval) {
  const day = CALENDAR.includes(interval);
  return new Date(t * 1000).toLocaleString("en-US", {
    timeZone: crypto && day ? "UTC" : "America/New_York", weekday: "short", year: "numeric", month: "short", day: "numeric",
    ...(day ? {} : { hour: "2-digit", minute: "2-digit", hour12: false })
  });
}

// An indicator's value: a price on the candles, two places (four when small) in a pane of its own.
const indicatorValue = (type, v) => (v === null || v === undefined ? "—" : typeof v === "string" ? v : type === "rvol" ? `${v.toFixed(2)}×` : INDICATORS[type].pane === "price" ? px(v) : v.toFixed(Math.abs(v) < 1 ? 4 : 2));

/**
 * Top left of the chart: the candle under the pointer (the latest without
 * one), its open, high, low, close, change and volume, and each indicator with
 * its value there and buttons to hide or remove it (10 Nov, the owner: "When
 * I hover on any bar, I see the high and low, close ... all the information
 * above"; "not to delete the moving average or the indicator, just to hide
 * it"). Its own state, so the chart is not drawn again as the pointer moves.
 */
function ChartLegend({ subscribe, read, indicators, onToggle, onRemove, crypto, interval, folded = false, open = false, setOpen = (v) => void v, onSettings = (id) => void id, onMenu = (x, cx, cy) => void [x, cx, cy] }) {
  const [, setTick] = useState(0);
  const atRef = useRef(null);
  useEffect(() => subscribe((t) => { atRef.current = t; setTick((n) => n + 1); }), [subscribe]);
  // Without a pointer on the chart, the latest candle as it trades.
  useEffect(() => {
    const id = setInterval(() => { if (atRef.current === null) setTick((n) => n + 1); }, 1000);
    return () => clearInterval(id);
  }, []);
  const got = read(atRef.current);
  const tone = got && got.bar.close < got.bar.open ? "text-rose-600" : "text-emerald-600";
  const changeTone = got?.change < 0 ? "text-rose-600" : "text-emerald-600";
  return (
    <div className="pointer-events-none absolute left-2 top-1 z-10 flex max-w-[calc(100%-5rem)] flex-col gap-0.5 text-[11px] tabular-nums">
      {got && (
        <div className="flex flex-wrap items-baseline gap-x-2 rounded bg-white/80 px-1">
          <span className="text-slate-500">{momentText(got.bar.time, crypto, interval)}</span>
          {[["O", got.bar.open], ["H", got.bar.high], ["L", got.bar.low], ["C", got.bar.close]].map(([k, v]) => (
            <span key={k}><span className="text-slate-400">{k}</span> <span className={tone}>{px(v)}</span></span>
          ))}
          {got.change !== null && <span className={changeTone}>{got.change >= 0 ? "+" : ""}{px(got.change)} ({got.change >= 0 ? "+" : ""}{(got.changePct * 100).toFixed(2)}%)</span>}
          {Number.isFinite(got.bar.volume) && <span><span className="text-slate-400">Vol</span> <span className="text-slate-700">{sizeText(got.bar.volume)}</span></span>}
        </div>
      )}
      {folded && indicators.length > 0 && (
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
          className="pointer-events-auto self-start rounded-full border border-slate-200 bg-white/90 px-2 py-1 text-[11px] font-medium text-slate-600">
          Indicators ({indicators.length}) {open ? "▴" : "▾"}
        </button>
      )}
      {indicators.length > 0 && (!folded || open) && (
        <div className="flex flex-wrap gap-x-3 gap-y-0.5">
          {indicators.map((x) => {
            const values = got?.values[x.id] || [];
            return (
              <span key={x.id} className={`group pointer-events-auto flex items-center gap-1 rounded bg-white/80 px-1 ${x.hidden ? "text-slate-400" : "text-slate-600"}`}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onMenu(x, e.clientX, e.clientY); }} onDoubleClick={() => onSettings(x.id)}>
                <span className={`h-0.5 w-3 ${x.hidden ? "opacity-40" : ""}`} style={{ backgroundColor: INDICATORS[x.type].pane === "price" ? x.color : "#94a3b8" }} />
                <span>{indicatorLabel(x)}</span>
                {!x.hidden && values.map((v, i) => (
                  <span key={i} className="font-semibold" style={{ color: v.color }}>{indicatorValue(x.type, v.value)}</span>
                ))}
                <span className={`flex items-center gap-1 ${x.hidden || TOUCH ? "" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}>
                  <button type="button" title={x.hidden ? "Show" : "Hide"} aria-label={`${x.hidden ? "Show" : "Hide"} ${indicatorLabel(x)}`} onClick={() => onToggle(x.id)}>
                    {x.hidden ? <EyeOff className="h-3 w-3 text-slate-400 hover:text-slate-700" /> : <Eye className="h-3 w-3 text-slate-500 hover:text-slate-900" />}
                  </button>
                  <button type="button" title="Settings" aria-label={`Settings for ${indicatorLabel(x)}`} onClick={() => onSettings(x.id)}><Settings2 className="h-3 w-3 text-slate-500 hover:text-slate-900" /></button>
                  <button type="button" title="Remove" aria-label={`Remove ${indicatorLabel(x)}`} onClick={() => onRemove(x.id)}><X className="h-3 w-3 text-slate-400 hover:text-rose-600" /></button>
                </span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * `replay`: the page's replay (useReplay), with `replayOn`, its moment
 * (`replayCursor`), a count that moves when candles arrive (`replayVersion`)
 * and this symbol's practice account (`replayAcct`). `active`: the chart a
 * "1 candle" step follows. `label`: show the symbol (several charts at once).
 */
function PriceChart({
  accountId, symbol, interval, onInterval, listen, fills = [],
  replay = null, replayOn = false, replayCursor = null, replayVersion = 0, replayMove = 0, replayAcct = null, replayHours = null, replayStrategies = null, onReplayButton = () => {}, active = true, label = false,
  stockFeed = "iex", liveSource = "iex", onSearch = null, fullView = false, gexLines = null, onGexLines = null,
  tradeLines = null, onLineMove = null, phone = false,
  onChartAction = null, alerts = null
}) {
  const boxRef = useRef(null);
  const chartRef = useRef(null);
  const candlesRef = useRef(null);
  const volumeRef = useRef(null);
  const layerRef = useRef(null);
  // The standard deviation channels' own layer (channelLayer.js).
  const channelRef = useRef(null);
  const profileRef = useRef(null);
  const bubbleRef = useRef(null);
  // A share's order flow from its trades (functions/terminal "flow"), for Delta, Cumulative delta and the bubbles.
  const flowRef = useRef(null);
  // The futures replay's order flow: whole UTC days from CME's trades
  // (functions/terminal "futuresFlow"), by "root|day", cut at the replay's moment when drawn.
  const futFlowRef = useRef(new Map());
  const futSpanRef = useRef(new Map());
  const futFlowList = (sym) => {
    const whole = [...futFlowRef.current.entries()].filter(([k]) => k.startsWith(`${sym}|`)).map(([, d]) => d);
    const have = new Set(whole.map((d) => d.day));
    const rest = [...futSpanRef.current.entries()].filter(([k, d]) => d && k.startsWith(`${sym}|`) && !have.has(d.day)).map(([, d]) => d);
    return [...rest, ...whole];
  };
  const heatRef = useRef(null);
  const sessionLayerRef = useRef(null);
  const bandRef = useRef(null);
  // The indicator under a point (indicatorAt, below), and the one the pointer is over.
  const indAtRef = useRef((_x, _y) => null);
  const hoverIndRef = useRef(null);
  const openSettingsRef = useRef((_id) => {});
  const zoomSeen = useRef(null);
  const zoomSaveRef = useRef((_w) => {});
  const userZoomAt = useRef(0);
  const rawFor = useRef(null);
  const futOnRef = useRef(false);
  const lastRef = useRef(null);
  // The first candle built from live trades since the history was read: what
  // the history read again is joined to, never drawn over.
  const liveFrom = useRef(null);
  const markersRef = useRef(null);
  const [state, setState] = useState({ loading: true, error: null, count: 0 });
  // A futures contract ("/ES") is "cme": truthy where a coin and a contract
  // agree (no regular-hours session, no earnings, no gamma), its own clock in
  // the replay (lib/replay dayOf). It has no live chart: futures are practice only.
  const crypto = marketOf(symbol);

  // Every bar read (rawRef) and the ones on screen (barsRef): a regular-hours
  // chart leaves out pre-market and after-hours bars without reading again.
  const rawRef = useRef([]);
  // Earlier candles read as the chart is scrolled to its left edge (1 Nov,
  // the owner: "it's not loading much history ... I need to go back"): one
  // read at a time, until the symbol's history runs out.
  const olderRef = useRef({ busy: false, done: false });
  const loadOlderRef = useRef(() => {});
  const [older, setOlder] = useState(null);
  // Full screen on a touch screen: up and down move the chart (nothing to scroll).
  const fullRef = useRef(fullView);
  fullRef.current = fullView;
  const scrollNow = () => ({ ...SCROLL, vertTouchDrag: !TOUCH || fullRef.current });
  // Whether the price scale still fits the candles; once moved by hand, an
  // Auto button puts it back.
  const [fitted, setFitted] = useState(true);
  const barsRef = useRef([]);
  // A replay showing chosen hours only (lib/replayHours.js): every candle,
  // which the indicators are worked out on, while barsRef holds those drawn.
  // null when every candle is drawn.
  const calcRef = useRef(null);
  const hoursRef = useRef(replayHours);
  hoursRef.current = replayHours;
  const replayRef = useRef(replay);
  replayRef.current = replay;
  const extRef = useRef([]);
  // Regular or all hours, kept with the account (useAccountSetting.js).
  // The indicator list folded under one chip, off the candles (27 Nov, the
  // owner: "the terminal now became so noisy, specially the chart"); open or
  // closed as last left, kept with the account.
  const [legendOpen, setLegendOpen] = useAccountSetting("legendopen", { localKey: "terminal.legendopen", initial: () => false, clean: (v) => v === true });
  const [session, setSession] = useAccountSetting("chartsession", {
    localKey: SESSION_KEY, initial: () => "regular", clean: (v) => (v === "all" ? "all" : "regular"), fromLocal: (raw) => raw, toLocal: (v) => v
  });
  const sessionRef = useRef(session);
  sessionRef.current = session;
  // Live or replay (see SPACE): which drawings and indicators are on screen.
  const space = replayOn ? "replay" : "live";
  const spaceRef = useRef(space);
  spaceRef.current = space;
  // Each space's indicators; the replay's is null until it has its own.
  const [indBy, setIndBy] = useState(() => ({ live: loadIndicators("live") || [], replay: loadIndicators("replay") }));
  const indicators = (space === "replay" ? indBy.replay : null) ?? indBy.live;
  const setIndicators = useCallback((next) => setIndBy((b) => {
    const sp = spaceRef.current;
    const cur = (sp === "replay" ? b.replay : null) ?? b.live;
    return { ...b, [sp]: typeof next === "function" ? next(cur) : next };
  }), []);
  const indicatorsRef = useRef(indicators);
  indicatorsRef.current = indicators;
  const indSeriesRef = useRef([]);
  // One pane filling the chart: "price", an indicator's id, or null for all
  // (13 Dec, the owner: "Maximize the panel itself whether the price panel
  // area or the indicators panel").
  const [maxPane, setMaxPane] = useState(null);
  const maxPaneRef = useRef(null);
  maxPaneRef.current = maxPane;
  // Each pane's top and height on screen, for its maximize button.
  const [paneBoxes, setPaneBoxes] = useState([]);
  // Fit every axis to what it shows again: the candles' and each indicator
  // pane's. A drag on an axis turns its fitting off, and it stayed off on a new
  // timeframe, so a 1-minute delta's range left a 10-second delta off screen
  // (12 Dec, the owner: "it gets blank, so I have to resize the scale").
  const fitScales = () => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.priceScale("right").applyOptions({ autoScale: true });
    for (const { series } of indSeriesRef.current) for (const x of series || []) { try { x.priceScale().applyOptions({ autoScale: true }); } catch { /* gone */ } }
  };
  // Each indicator's lines as last drawn, by id, for the legend's values.
  const indDataRef = useRef({});
  const legendAt = useRef(null);
  const legendFns = useRef(new Set());
  const onLegend = useCallback((f) => {
    legendFns.current.add(f);
    return () => legendFns.current.delete(f);
  }, []);
  const indTimer = useRef(null);
  // Events: which kinds show, the company's reports, and the badge under the pointer.
  const [shown, setShown] = useState(() => {
    try { return cleanShown(JSON.parse(read(EVENTS_KEY, "null"))); } catch { return cleanShown(null); }
  });
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const [earnings, setEarnings] = useState({ symbol: null, list: [], sources: null });
  const earningsRef = useRef([]);
  const placedRef = useRef([]);
  const hoverIdRef = useRef(null);
  const [hover, setHover] = useState(null);
  const [eventsMenu, setEventsMenu] = useState(false);
  const [marks, setMarks] = useState(() => { try { return cleanMarks(JSON.parse(read(TRADES_KEY, "null"))); } catch { return cleanMarks(null); } });
  const marksRef = useRef(marks);
  marksRef.current = marks;
  const [tradesMenu, setTradesMenu] = useState(false);
  const [gammaMenu, setGammaMenu] = useState(false);
  // Several charts at once: one row of controls, the drawing tools behind a button.
  // A phone: one row too, the time frames and a Tools button; the rest under Tools.
  const compact = label || phone;
  const [phoneTools, setPhoneTools] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  // The replay's moment while one runs (null when live), the faint date
  // behind the candles, and the practice position's lines.
  const cursorRef = useRef(null);
  cursorRef.current = replayOn ? replayCursor : null;
  const markRef = useRef(null);
  const exitLinesRef = useRef([]);
  const readyFor = useRef(null);
  const cryptoRef = useRef(crypto);
  cryptoRef.current = crypto;
  const intervalRef = useRef(interval);
  intervalRef.current = interval;

  // Drawing state lives in refs, read by the layer at paint time and by the
  // pointer handlers; React state mirrors what the toolbar shows.
  const drawingsRef = useRef([]);
  const draftRef = useRef(null);
  const selectedRef = useRef(null);
  const timesRef = useRef([]);
  const stepRef = useRef(STEP[interval] || 300);
  const toolRef = useRef("cursor");
  const colorRef = useRef(COLORS[0]);
  const symbolRef = useRef(symbol);
  const [drawings, setDrawings] = useState([]);
  const [tool, setToolState] = useState("cursor");
  const [color, setColorState] = useState(COLORS[0]);
  const [selected, setSelectedState] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [drafting, setDrafting] = useState(false);
  // A text note being typed: where its box sits and what it says so far.
  const [editing, setEditing] = useState(null);
  symbolRef.current = symbol;

  // Every pane's drawings: the price's layer and each indicator pane's.
  const redrawAll = () => {
    layerRef.current?.update();
    indSeriesRef.current.forEach((e) => e.layer?.update());
  };
  const repaint = redrawAll;
  // The panes as they sit in the chart's box (3 Dec, the owner: "allow to draw
  // on any window"): each one's top and bottom, the series its prices map
  // through, its drawing layer, and the indicator it holds (none: the price).
  const panesNow = () => {
    const chart = chartRef.current;
    const box = boxRef.current;
    if (!chart || !box) return [];
    const br = box.getBoundingClientRect();
    const own = indSeriesRef.current.filter(({ ind }) => INDICATORS[ind.type].pane === "own");
    let top = 0;
    return chart.panes().map((p, i) => {
      const r = p.getHTMLElement()?.getBoundingClientRect();
      const t = r ? r.top - br.top : top;
      const h = r ? r.height : p.getHeight();
      top = t + h + 1;
      const e = i === 0 ? null : own[i - 1];
      return i === 0
        ? { top: t, bottom: t + h, pane: undefined, series: candlesRef.current, layer: layerRef.current }
        : { top: t, bottom: t + h, pane: e?.ind.id, series: e?.series[0] || null, layer: e?.layer || null };
    });
  };
  const paneAtY = (y) => panesNow().find((w) => y >= w.top && y < w.bottom && w.series && w.layer) || null;
  const paneOf = (id) => panesNow().find((w) => w.pane === id && w.series && w.layer) || null;
  /** The drawing under a point of the box, in whichever pane it is: { hit, where } or null. */
  const drawingAt = (x, y) => {
    const where = paneAtY(y);
    if (!where) return null;
    const list = drawingsRef.current.filter((d) => (d.pane || undefined) === where.pane);
    const hit = hitTest(list, (pt) => where.layer.xy(pt), x, y - where.top);
    return hit ? { hit, where } : null;
  };
  const setTool = (t) => { toolRef.current = t; setToolState(t); draftRef.current = null; setDrafting(false); repaint(); };
  const select = (id) => { selectedRef.current = id; setSelectedState(id); repaint(); };
  // Drawings are saved per symbol, in this browser and with the account
  // ("drawings:AAPL"), so each ticker keeps its own wherever it is opened.
  const drawVersion = useRef(0);
  const commit = useCallback((next) => {
    drawingsRef.current = next;
    drawVersion.current += 1;
    setDrawings(next);
    saveDrawings(symbolRef.current, next, spaceRef.current);
    savePref(`${SPACE[spaceRef.current].drawPref}:${symbolRef.current}`, cleanDrawings(next));
    redrawAll();
  }, []);

  // The chart itself, once, with the drawing layer on the candles.
  useEffect(() => {
    const chart = createChart(boxRef.current, {
      autoSize: true,
      layout: { background: { color: "#ffffff" }, textColor: "#475569", attributionLogo: true },
      grid: { vertLines: { color: "#f1f5f9" }, horzLines: { color: "#f1f5f9" } },
      // The pointer's price on the right axis and its time on the bottom one
      // (13 Dec, the owner: "when I hover to see price and time to the area
      // am standing at"), in indigo rather than the black boxes taken off on
      // 10 Nov. The library draws them over every other tag on the axis.
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { labelVisible: true, labelBackgroundColor: "#4f46e5" },
        horzLine: { labelVisible: true, labelBackgroundColor: "#4f46e5" }
      },
      rightPriceScale: { borderColor: "#e2e8f0" },
      timeScale: { borderColor: "#e2e8f0", timeVisible: true, secondsVisible: false, rightOffset: 8 },
      handleScroll: SCROLL,
      localization: {
        // New York time on the crosshair, whatever the viewer's clock says.
        // A coin's day, week and month start at midnight UTC: read in New
        // York time they would show the evening before, so they are dated in
        // UTC. Everything else is New York time.
        // With the weekday and year, so a replayed moment is never in doubt.
        timeFormatter: (t) => momentText(t, cryptoRef.current, intervalRef.current)
      }
    });
    // And on the time axis: the library labels its ticks in UTC unless told
    // otherwise, which put the axis four or five hours off the crosshair.
    const nyTick = (t, type) => {
      const d = new Date(t * 1000);
      const zone = cryptoRef.current && CALENDAR.includes(intervalRef.current) ? "UTC" : "America/New_York";
      const f = (o) => d.toLocaleString("en-US", { timeZone: zone, ...o });
      // A month's tick carries its year and a day's its month.
      if (type === 0) return f({ year: "numeric" });
      if (type === 1) return f({ month: "short", year: "numeric" });
      if (type === 2) return f({ month: "short", day: "numeric" });
      return f({ hour: "2-digit", minute: "2-digit", hour12: false, ...(type === 4 ? { second: "2-digit" } : {}) });
    };
    chart.applyOptions({ timeScale: { tickMarkFormatter: nyTick, tickMarkMaxCharacterLength: 8 } });
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN
    });
    // The futures replay's heatmap and line views, under everything else drawn (heatmapLayer.js).
    const heat = new HeatmapLayer();
    heat.set({ timeAt: (x) => {
      const l = logicalAtX(chart.timeScale(), x);
      return l === null ? null : logicalToTime(timesRef.current, l, stepRef.current);
    } });
    candles.attachPrimitive(/** @type {any} */ (heat));
    heatRef.current = heat;
    // The Sessions indicator's shading and lines (sessionLayer.js).
    const sessionsLayer = new SessionLayer();
    candles.attachPrimitive(/** @type {any} */ (sessionsLayer));
    sessionLayerRef.current = sessionsLayer;
    // The Market State's value area shading (bandLayer.js).
    const bands = new BandLayer();
    candles.attachPrimitive(/** @type {any} */ (bands));
    bandRef.current = bands;
    // Volume: no label on the price axis, where its number would read as a price.
    volumeRef.current = chart.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "volume", lastValueVisible: false, priceLineVisible: false });
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    const layer = new DrawingLayer(() => ({
      drawings: drawingsRef.current.filter((d) => !d.pane), draft: draftRef.current?.pane ? null : draftRef.current, selected: selectedRef.current, times: timesRef.current, step: stepRef.current,
      events: placedRef.current, hover: hoverIdRef.current,
      // A futures chart's contract, for what a measured move is worth per contract.
      contract: cryptoRef.current === "cme" ? symbolRef.current : null,
      // Pre-market and after hours shaded on an all-hours share chart.
      extended: !cryptoRef.current && sessionRef.current === "all" && !["1Day", "1Week", "1Month"].includes(intervalRef.current) ? extRef.current : null
    }));
    candles.attachPrimitive(layer);
    const channels = new ChannelLayer();
    candles.attachPrimitive(channels);
    channelRef.current = channels;
    const profile = new ProfileLayer();
    candles.attachPrimitive(profile);
    profileRef.current = profile;
    const bubbles = new BubbleLayer();
    candles.attachPrimitive(bubbles);
    bubbleRef.current = bubbles;
    markersRef.current = createSeriesMarkers(candles, []);
    candlesRef.current = candles;
    layerRef.current = layer;
    chartRef.current = chart;

    // A pane position as a stored point: the moment under x, the price under y.
    // In a given pane (`where`, from panesNow), or the one under y.
    const pointAt = (x, y, where = paneAtY(y)) => {
      if (!where) return null;
      const logical = logicalAtX(chart.timeScale(), x);
      const price = where.series.coordinateToPrice(y - where.top);
      const time = logical === null ? null : logicalToTime(timesRef.current, logical, stepRef.current);
      return time === null || price === null ? null : { time, price };
    };

    const box = boxRef.current;
    const local = (e) => {
      const r = box.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    // Inside a pane, the price's or an indicator's, not on the price or time axis.
    const inPane = (x, y) => x >= 0 && x <= chart.timeScale().width() && !!paneAtY(y);

    // The second point follows the pointer until it is placed.
    const onMove = (param) => {
      // The legend follows the candle under the pointer.
      const at = param.time ?? null;
      heat.point(param.point ? { x: param.point.x, y: param.point.y } : null);
      // An indicator under the pointer: its lines drawn thicker and the pointer
      // a hand, as on TradingView. Read on a real move of the mouse only: the
      // chart also reports a "move" whenever a series changes (new candles, a
      // line made thicker), and answering those changed the lines again inside
      // the chart's own report, without end, until the page froze (3 Dec).
      if (param.sourceEvent || !param.point) {
        const paneAt = param.paneIndex ?? 0;
        let n = 0;
        const over = !param.point || toolRef.current !== "cursor" ? null
          : paneAt > 0 ? indSeriesRef.current.find(({ ind }) => INDICATORS[ind.type].pane === "own" && ++n === paneAt)?.ind || null
            : indAtRef.current(param.point.x, param.point.y);
        const was = hoverIndRef.current;
        const now = over?.id || null;
        if (now !== was) {
          hoverIndRef.current = now;
          if (boxRef.current && toolRef.current === "cursor") boxRef.current.style.cursor = now ? "pointer" : "";
          // After this report, never inside it.
          requestAnimationFrame(() => {
            const width = (id, on) => {
              const entry = indSeriesRef.current.find((k) => k.ind.id === id);
              entry?.series.forEach((x, i) => {
                const w = entry.widths?.[i];
                if (w) { try { x.applyOptions({ lineWidth: on ? w + 1.5 : w }); } catch { /* gone */ } }
              });
            };
            if (was) width(was, false);
            if (now && hoverIndRef.current === now) width(now, true);
          });
        }
      }
      if (at !== legendAt.current) {
        legendAt.current = at;
        legendFns.current.forEach((f) => f(at));
      }
      // The badge under the pointer, for its card.
      const badge = param.point ? badgeAt(layer.badges, param.point.x, param.point.y) : null;
      const id = badge?.event.id || null;
      if (id !== hoverIdRef.current) {
        hoverIdRef.current = id;
        setHover(badge ? { event: badge.event, x: badge.dot ? badge.x : badge.x + badge.w / 2, y: badge.y } : null);
        repaint();
      }
    };
    // The second point follows the pointer, in the pane the drawing began in.
    const onDraftMove = (e) => {
      if (!draftRef.current) return;
      const { x, y } = local(e);
      const where = paneOf(draftRef.current.pane);
      const p = where && pointAt(x, y, where);
      if (!p) return;
      draftRef.current = { ...draftRef.current, points: [draftRef.current.points[0], p] };
      repaint();
    };
    chart.subscribeCrosshairMove(onMove);
    // Near the left edge: the stretch before the first candle.
    const onRange = (r) => {
      if (r && r.from < 40) loadOlderRef.current();
      // The candles' width, kept when the trader changed it (below).
      const w = chart.timeScale().options().barSpacing;
      if (w !== zoomSeen.current) { zoomSeen.current = w; zoomSaveRef.current(w); }
    };
    chart.timeScale().subscribeVisibleLogicalRangeChange(onRange);

    // Presses are read here rather than through the chart's click event: the
    // chart drops a second click that follows the first quickly (it waits to
    // see whether it was a double-click), which lost the second point of a
    // line drawn at speed. Caught before the chart sees the press, so the
    // chart does not pan underneath a drawing being placed or dragged.
    let drag = null;
    let press = null;
    let swallow = false;
    const hold = () => { swallow = true; chart.applyOptions({ handleScroll: false, handleScale: false }); };
    const release = () => { swallow = false; chart.applyOptions({ handleScroll: scrollNow(), handleScale: true }); };
    const place = (d) => {
      commit([...drawingsRef.current, d]);
      select(d.id);
      setTool("cursor");
    };

    // Placing: one click for a line across; for the rest, two clicks, or
    // press at the first point, drag and let go at the second.
    const onPlaceUp = (e) => {
      window.removeEventListener("pointerup", onPlaceUp);
      release();
      const { x, y } = local(e);
      const moved = press && Math.hypot(x - press.x, y - press.y) > 4;
      const started = press?.startedDraft;
      const pressedIn = press?.where;
      press = null;
      const t = toolRef.current;
      const where = draftRef.current ? paneOf(draftRef.current.pane) : pressedIn;
      const p = where && pointAt(Math.min(Math.max(x, 0), chart.timeScale().width()), y, where);
      if (!p || t === "cursor") return;
      const pane = where.pane ? { pane: where.pane } : {};
      if (t === "text") {
        // Placed empty, then typed into where it sits (Enter keeps it).
        const d = { id: newId(), type: "text", points: [p], color: colorRef.current, text: "", ...pane };
        place(d);
        setEditing({ id: d.id, x, y, value: "" });
        return;
      }
      if (pointsFor(t) === 1) {
        place({ id: newId(), type: t, points: [p], color: colorRef.current, ...pane });
        return;
      }
      if (!draftRef.current || (started && !moved)) return; // a click at the first point: wait for the second
      const d = { ...draftRef.current, id: newId(), points: [draftRef.current.points[0], p] };
      draftRef.current = null;
      setDrafting(false);
      place(d);
    };

    // Dragging a drawing (pointer tool): a handle moves one point, the body
    // moves the whole drawing.
    const onDragMove = (e) => {
      if (!drag) return;
      const { x, y } = local(e);
      const p = pointAt(x, y, drag.where);
      if (!p) return;
      drawingsRef.current = drawingsRef.current.map((d) => (d.id === drag.id ? moveDrawing(drag.original, drag.handle, drag.start, p, { times: timesRef.current, step: stepRef.current }) : d));
      repaint();
    };
    const onDragEnd = () => {
      window.removeEventListener("pointermove", onDragMove);
      if (drag) commit([...drawingsRef.current]);
      drag = null;
      release();
    };

    const onDown = (e) => {
      if (e.button > 0) return;
      const { x, y } = local(e);
      if (!inPane(x, y)) return;
      const t = toolRef.current;
      if (t !== "cursor") {
        const where = draftRef.current ? paneOf(draftRef.current.pane) : paneAtY(y);
        const p = where && pointAt(x, y, where);
        if (!p) return;
        e.stopPropagation();
        hold();
        let startedDraft = false;
        if (pointsFor(t) === 2 && !draftRef.current) {
          draftRef.current = { id: "draft", type: t, points: [p, p], color: colorRef.current, ...(where.pane ? { pane: where.pane } : {}) };
          setDrafting(true);
          repaint();
          startedDraft = true;
        }
        press = { x, y, startedDraft, where };
        window.addEventListener("pointerup", onPlaceUp);
        return;
      }
      const found = drawingAt(x, y);
      const hit = found?.hit;
      const start = hit && pointAt(x, y, found.where);
      // A finger near a drawing that is not chosen yet chooses it and the
      // chart moves as usual; only a chosen one is dragged by a finger.
      if (hit && e.pointerType === "touch" && selectedRef.current !== hit.id) {
        select(hit.id);
        return;
      }
      if (!hit || !start) {
        // A click on empty chart lets go of the selection; a drag pans as usual.
        window.addEventListener("pointerup", (up) => {
          const l = local(up);
          if (Math.hypot(l.x - x, l.y - y) <= 4) select(null);
        }, { once: true });
        return;
      }
      e.stopPropagation();
      hold();
      select(hit.id);
      drag = { id: hit.id, handle: hit.handle, start, where: found.where, original: drawingsRef.current.find((d) => d.id === hit.id) };
      window.addEventListener("pointermove", onDragMove);
      window.addEventListener("pointerup", onDragEnd, { once: true });
    };
    // Double-click a note to change its words.
    const onDouble = (e) => {
      const { x, y } = local(e);
      const found = drawingAt(x, y);
      const d = found && drawingsRef.current.find((k) => k.id === found.hit.id);
      if (!d && toolRef.current === "cursor") {
        // An indicator's line: its settings, as on TradingView.
        const ind = indAtRef.current(x, y);
        if (ind) { e.stopPropagation(); openSettingsRef.current(ind.id); }
        return;
      }
      if (!d || d.type !== "text") return;
      e.stopPropagation();
      const at = found.where.layer.xy(d.points[0]);
      if (at) setEditing({ id: d.id, x: at.x, y: at.y + found.where.top, value: d.text || "" });
    };
    box.addEventListener("dblclick", onDouble, true);
    // The same press, as the mouse and touch events the chart also listens to.
    const swallowIfHeld = (e) => { if (swallow) e.stopPropagation(); };
    // A finger on the price axis: up and down stretch or squeeze it, for as
    // long as that finger is down; and whether the scale is still fitted is
    // read again when it lifts.
    const axisTouch = (e) => {
      if (swallow || !TOUCH || fullRef.current) return;
      const t = e.touches?.[0];
      if (!t || e.touches.length > 1) return;
      const r = box.getBoundingClientRect();
      if (t.clientX - r.left > chart.timeScale().width()) chart.applyOptions({ handleScroll: { ...SCROLL, vertTouchDrag: true } });
    };
    const lifted = () => {
      if (TOUCH && !swallow) chart.applyOptions({ handleScroll: scrollNow() });
      setTimeout(() => setFitted(chart.priceScale("right").options().autoScale !== false), 0);
    };
    box.addEventListener("touchstart", axisTouch, true);
    box.addEventListener("touchend", lifted, true);
    box.addEventListener("touchcancel", lifted, true);
    box.addEventListener("mouseup", lifted, true);
    box.addEventListener("wheel", lifted, { capture: true, passive: true });
    box.addEventListener("pointerdown", onDown, true);
    box.addEventListener("pointermove", onDraftMove);
    box.addEventListener("mousedown", swallowIfHeld, true);
    box.addEventListener("touchstart", swallowIfHeld, true);

    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      box.removeEventListener("pointerdown", onDown, true);
      box.removeEventListener("pointermove", onDraftMove);
      box.removeEventListener("dblclick", onDouble, true);
      box.removeEventListener("mousedown", swallowIfHeld, true);
      box.removeEventListener("touchstart", swallowIfHeld, true);
      box.removeEventListener("touchstart", axisTouch, true);
      box.removeEventListener("touchend", lifted, true);
      box.removeEventListener("touchcancel", lifted, true);
      box.removeEventListener("mouseup", lifted, true);
      box.removeEventListener("wheel", lifted, { capture: true });
      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", onPlaceUp);
      chart.remove();
      chartRef.current = null;
      candlesRef.current = null;
      layerRef.current = null;
    };
    // Created once; the handlers read everything through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Each symbol has its own drawings: this browser's at once, then the
  // account's copy, which wins unless a drawing changed in the meantime.
  useEffect(() => {
    const sp = space;
    const own = loadDrawings(symbol, sp);
    // The replay's first look at a symbol: the live drawings, as a copy.
    const list = own ?? (sp === "replay" ? loadDrawings(symbol, "live") || [] : []);
    drawingsRef.current = list;
    draftRef.current = null;
    selectedRef.current = null;
    setDrafting(false);
    setDrawings(list);
    setSelectedState(null);
    setConfirmClear(false);
    redrawAll();
    const key = `${SPACE[sp].drawPref}:${symbol}`;
    const liveKey = `drawings:${symbol}`;
    const version = drawVersion.current;
    let alive = true;
    readPrefs(sp === "replay" ? [key, liveKey] : [key]).then((p) => {
      if (!alive || drawVersion.current !== version) return;
      let fromAccount = Array.isArray(p[key]) ? cleanDrawings(p[key]) : null;
      // Nothing kept for the replay yet: it starts from the live drawings.
      if (sp === "replay" && fromAccount === null && own === null) {
        const seed = Array.isArray(p[liveKey]) ? cleanDrawings(p[liveKey]) : list;
        saveDrawings(symbol, seed, sp);
        savePref(key, seed);
        fromAccount = seed;
      }
      const s = settle(fromAccount, own ?? (sp === "live" ? list : null));
      if (s.upload) { if (list.length) savePref(key, cleanDrawings(list)); return; }
      if (!s.value || JSON.stringify(s.value) === JSON.stringify(list)) return;
      drawingsRef.current = s.value;
      setDrawings(s.value);
      saveDrawings(symbol, s.value, sp);
      redrawAll();
    }).catch(() => {});
    return () => { alive = false; };
  }, [symbol, space]);

  // Indicators and the chart events shown, from the account once read.
  const chartPrefsSynced = useRef(false);
  const [indSynced, setIndSynced] = useState(false);
  // The replay's first use of indicators: the live ones, as a copy of its own.
  useEffect(() => {
    if (space === "replay" && indSynced && indBy.replay == null) setIndBy((b) => (b.replay == null ? { ...b, replay: b.live } : b));
  }, [space, indSynced, indBy.replay]);
  // Each space's list kept in this browser and with the account, and passed to
  // the other charts open on the page (panes, the phone's and full view), so
  // one doesn't hold an older list and save it over the newer one.
  useEffect(() => {
    write(IND_KEY, JSON.stringify(indBy.live));
    if (indSynced) savePref("indicators", indBy.live);
    window.dispatchEvent(new CustomEvent(IND_EVENT, { detail: { sp: "live", list: indBy.live } }));
  }, [indBy.live, indSynced]);
  useEffect(() => {
    if (indBy.replay == null) return;
    write(SPACE.replay.ind, JSON.stringify(indBy.replay));
    if (indSynced) savePref("rpindicators", indBy.replay);
    window.dispatchEvent(new CustomEvent(IND_EVENT, { detail: { sp: "replay", list: indBy.replay } }));
  }, [indBy.replay, indSynced]);
  useEffect(() => {
    const on = (e) => {
      const { sp, list } = e.detail || {};
      if (sp !== "live" && sp !== "replay") return;
      setIndBy((b) => (JSON.stringify(b[sp]) === JSON.stringify(list) ? b : { ...b, [sp]: list }));
    };
    window.addEventListener(IND_EVENT, on);
    return () => window.removeEventListener(IND_EVENT, on);
  }, []);
  useEffect(() => {
    let alive = true;
    readPrefs(["indicators", "rpindicators", "events", "trades"]).then((p) => {
      if (!alive) return;
      chartPrefsSynced.current = true;
      const liveNow = loadIndicators("live") || [];
      const ind = settle(Array.isArray(p.indicators) ? cleanIndicators(p.indicators) : null, liveNow);
      if (ind.upload) savePref("indicators", ind.value);
      const rp = settle(Array.isArray(p.rpindicators) ? cleanIndicators(p.rpindicators) : null, loadIndicators("replay"));
      if (rp.upload) savePref("rpindicators", rp.value);
      setIndBy((b) => ({ live: ind.value || b.live, replay: rp.value ?? b.replay }));
      setIndSynced(true);
      if (Array.isArray(p.events)) setShown(cleanShown(p.events));
      else savePref("events", shownRef.current);
      if (p.trades && typeof p.trades === "object") setMarks(cleanMarks(p.trades));
      else savePref("trades", marksRef.current);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // Delete removes the selected drawing; Escape lets go of a half-drawn one.
  useEffect(() => {
    const onKey = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || "") || e.target?.isContentEditable) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selectedRef.current) {
        e.preventDefault();
        commit(drawingsRef.current.filter((d) => d.id !== selectedRef.current));
        select(null);
      } else if (e.key === "Escape") {
        setTool("cursor");
        select(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commit]);

  // Which bars belong on screen: all of them for a coin or a daily chart;
  // for a share's intraday chart, regular hours only unless all hours is on.
  const keep = useCallback((bar) => cryptoRef.current || sessionRef.current === "all" || CALENDAR.includes(intervalRef.current) ||
    inRegularHours(bar.time, STEP[intervalRef.current] || 300), []);

  // The indicators' lines, from the bars on screen. Throttled: a busy tape
  // updates the last candle many times a second, the lines twice.
  // A futures replay's seconds chart: its delta from the seconds' own buyers
  // and sellers (lib/futuresSecs.js); the big trades and levels as ever.
  const secondsFlow = (flow) => {
    const d = isSeconds(intervalRef.current) ? replayRef.current?.dataFor(symbolRef.current) : null;
    if (!d?.secs?.length || !flow) return flow;
    return { ...flow, bars: secFlow(d.secs, cursorRef.current) };
  };
  // The delta dots' flow: every minute read before the seconds loaded, then the
  // seconds, so a daily or weekly row on a seconds chart counts its whole candle.
  const dotsFlow = (cursor) => {
    const flow = flowAt(futFlowList(symbolRef.current), cursor, 60);
    const d = isSeconds(intervalRef.current) ? replayRef.current?.dataFor(symbolRef.current) : null;
    if (!d?.secs?.length || !flow) return flow?.bars || [];
    const first = d.secs[0].time - (d.secs[0].time % 60);
    return [...(flow.bars || []).filter((b) => b.time < first), ...secFlow(d.secs, cursor)];
  };
  const paintIndicators = useCallback(() => {
    indTimer.current = null;
    // With chosen hours, worked out on every candle and cut to those drawn after.
    const all = calcRef.current;
    const bars = all || barsRef.current;
    const calcTimes = all ? all.map((b) => b.time) : timesRef.current;
    const day = (t) => sessionDay(t, cryptoRef.current);
    const data = {};
    let channels = [];
    let profiles = [];
    let naked = [];
    let nakedColor = "#7c3aed";
    let bubbles = [];
    let sessions = [];
    // What the settings read besides the candles: the trades, the hours, the timeframe, what is on screen.
    const range = chartRef.current?.timeScale().getVisibleRange?.() || null;
    const extra = {
      // Read a minute at a time, put on the chart's own candles (lib/futuresFlow.js flowOnCandles).
      flow: flowOnCandles(futOnRef.current && cursorRef.current
        ? secondsFlow(flowAt(futFlowList(symbolRef.current), cursorRef.current, 60))
        : flowRef.current, calcTimes, stepRef.current),
      // The delta dots read the flow itself, not put on candles: a row's candle starts before the chart's first.
      flowRaw: futOnRef.current && cursorRef.current ? dotsFlow(cursorRef.current) : flowRef.current?.bars || [],
      interval: intervalRef.current, step: stepRef.current, futures: cryptoRef.current === "cme",
      isExt: (t) => !cryptoRef.current && sessionOf(t) !== "regular",
      visibleFrom: range ? Number(range.from) : null, visibleTo: range ? Number(range.to) : null,
      // The replay's moment, or now: what the session clock counts from.
      now: cursorRef.current ?? Math.floor(Date.now() / 1000), live: cursorRef.current === null
    };
    let cut = null;
    for (const { ind, series } of indSeriesRef.current) {
      const out = indicatorSeries(ind, bars, day, extra);
      cut = all ? cutToShown({ lines: (out.lines.length ? out.lines : out.legend || []).map((l) => l.data) }, timesRef.current, calcTimes).lines : null;
      if (out.bubbles) bubbles = bubbles.concat(out.bubbles);
      if (out.sessions) sessions.push(out.sessions);
      out.lines.forEach((l, i) => series[i]?.setData(cut ? cut[i] : l.data));
      // A channel has no lines of its own: the legend reads its centre line.
      data[ind.id] = cut || (out.lines.length ? out.lines : out.legend || []).map((l) => l.data);
      if (out.channel) channels.push(out.channel);
      if (out.profiles) { profiles = profiles.concat(out.profiles); naked = naked.concat(out.naked || []); nakedColor = out.nakedColor || nakedColor; }
    }
    if (all) ({ bubbles, channels, profiles, naked, sessions } = cutToShown({ bubbles, channels, profiles, naked, sessions }, timesRef.current, calcTimes));
    indDataRef.current = data;
    channelRef.current?.set(channels);
    profileRef.current?.set(profiles, naked, nakedColor);
    bubbleRef.current?.set(bubbles);
    sessionLayerRef.current?.set(sessions);
  }, []);
  const scheduleIndicators = useCallback(() => {
    if (!indTimer.current) indTimer.current = setTimeout(paintIndicators, 500);
  }, [paintIndicators]);

  // The events among the candles on screen: placed again whenever the
  // candles, the kinds shown or the company's reports change.
  const placeAll = useCallback(() => {
    // In a replay, nothing that had not happened yet.
    const until = cursorRef.current;
    const all = [...ECON, ...earningsRef.current].filter((e) => !until || e.time < until);
    placedRef.current = placeEvents(all, shownRef.current, timesRef.current, stepRef.current);
    redrawAll();
  }, []);

  const show = useCallback(() => {
    const kept = rawRef.current.filter(keep);
    // A replay showing chosen hours: the others are not drawn (they still count; see paintIndicators).
    const hours = cursorRef.current !== null && !CALENDAR.includes(intervalRef.current) ? hoursRef.current : null;
    const step = STEP[intervalRef.current] || 300;
    const bars = hours ? kept.filter((b) => candleInHours(b.time, step, hours)) : kept;
    calcRef.current = hours ? kept : null;
    barsRef.current = bars;
    timesRef.current = bars.map((b) => b.time);
    heatRef.current?.set({ bars, cursor: cursorRef.current, step: stepRef.current });
    extRef.current = bars.map((b) => !cryptoRef.current && sessionOf(b.time) !== "regular");
    stepRef.current = STEP[intervalRef.current] || 300;
    chartRef.current?.applyOptions({ timeScale: { secondsVisible: stepRef.current < 60 } });
    candlesRef.current?.applyOptions({ priceFormat: priceFormatFor(bars.at(-1)?.close ?? 1, symbolRef.current) });
    candlesRef.current?.setData(bars);
    volumeRef.current?.setData(bars.map((b) => ({ time: b.time, value: b.volume, color: b.close >= b.open ? "#05966933" : "#e11d4833" })));
    lastRef.current = rawRef.current.at(-1) || null;
    placeAll();
    paintIndicators();
    return bars.length;
  }, [keep, paintIndicators, placeAll]);

  // A replay's candles at its moment, at the chart's interval (the replay
  // itself is further down).
  const regularNow = () => !cryptoRef.current && sessionRef.current === "regular";
  const renderReplay = useCallback((cursor) => {
    const data = replay?.dataFor(symbolRef.current);
    // While a step back reads its candles again, the ones already shown stay, up to the new moment.
    const same = rawFor.current === `${symbolRef.current}|${intervalRef.current}`;
    // A contract's seconds chart: from its one-second candles (lib/futuresSecs.js), read for the moment.
    const secs = cryptoRef.current === "cme" && isSeconds(intervalRef.current);
    let secNote = null;
    if (secs && data?.ready) {
      const day = secDay(cursor - 1);
      if (!data.secDays?.has(day)) replay?.wantSecs?.(symbolRef.current);
      if (data.secNone?.has(day)) secNote = `No seconds kept for ${day}: the seconds charts cover the days whose CME trades are saved. Use a minute chart here.`;
    }
    rawRef.current = secs ? (data?.secs?.length ? secCandles(data.secs, SECOND_STEPS[intervalRef.current], cursor) : [])
      : data?.ready ? replayCandles(data, intervalRef.current, cursor, { crypto: cryptoRef.current, regular: regularNow() })
        : same && !data?.error ? rawRef.current.filter((b) => b.time + (stepRef.current || 60) <= cursor) : [];
    rawFor.current = data?.ready || (same && !data?.error) ? `${symbolRef.current}|${intervalRef.current}` : null;
    const count = show();
    const waitingSecs = secs && data?.ready && !secNote && !data.secDays?.has(secDay(cursor - 1));
    setState({ loading: (!data?.ready && !data?.error) || waitingSecs, error: data?.error ? `Replay: ${data.error}` : secNote, count });
    // The first candles of this symbol: the replay's moment at the right edge.
    if (data?.ready && readyFor.current !== symbolRef.current) {
      readyFor.current = symbolRef.current;
      chartRef.current?.timeScale().scrollToRealTime();
    }
    // The replay's date, faint behind the candles.
    const pane = chartRef.current?.panes()[0];
    if (!pane) return;
    const date = new Date((cursor - 1) * 1000).toLocaleDateString("en-US", { timeZone: cryptoRef.current === true ? "UTC" : "America/New_York", weekday: "short", month: "short", day: "numeric", year: "numeric" });
    const lines = [{ text: `Replay · ${date}`, color: "rgba(217, 119, 6, 0.16)", fontSize: 28, fontStyle: "bold" }];
    // Chosen hours: which, and when the clock is outside them (a jump or a
    // start there), that the next step goes on to their open.
    const hours = !CALENDAR.includes(intervalRef.current) ? hoursRef.current : null;
    if (hours) lines.push({ text: inHours(cursor - 60, hours) ? hoursText(hours) : `Outside ${hoursText(hours)}: the next step goes to its open`, color: "rgba(217, 119, 6, 0.22)", fontSize: 13, fontStyle: "bold" });
    if (markRef.current) markRef.current.applyOptions({ lines });
    else markRef.current = createTextWatermark(pane, { horzAlign: "center", vertAlign: "center", lines });
  }, [show, replay]);

  // History for the symbol and interval.
  const alignedSession = !crypto && HOURLY.includes(interval) && session === "regular" ? "regular" : "";
  useEffect(() => {
    if (!accountId || !symbol) return undefined;
    readyFor.current = null;
    // Another symbol or interval: the price axis fits its candles again. A
    // drag on the axis turns its fitting off, and it stayed off, so a $30
    // stock's axis kept SPY's 700 off screen (1 Nov, the owner: "I have to
    // scroll over and over ... until I get the 700 mark on the right axis").
    fitScales();
    setFitted(true);
    if (cursorRef.current !== null) {
      // Another interval or symbol in a replay: built again, with the replay's moment at the right edge.
      renderReplay(cursorRef.current);
      chartRef.current?.timeScale().scrollToRealTime();
      return undefined;
    }
    let alive = true;
    liveFrom.current = null;
    olderRef.current = { busy: false, done: false };
    setOlder(null);
    if (isFutures(symbol)) {
      rawRef.current = [];
      show();
      setState({ loading: false, error: `${symbol} is a futures contract: it is practised in the replay only (Alpaca has no futures). Press Replay to start one.`, count: 0 });
      return undefined;
    }
    setState({ loading: true, error: null, count: 0 });
    // A share's hourly candles on a regular-hours chart come aligned to the
    // 9:30 open (functions/terminal sessionHours); all other charts use
    // Alpaca's bars as they are and filter them by session here.
    invokeFunction("terminal", { action: "bars", accountId, symbol, interval, session: alignedSession || undefined, stockFeed: crypto ? undefined : stockFeed }).then((r) => {
      if (!alive) return;
      if (r?.data?.error) { setState({ loading: false, error: r.data.error, count: 0 }); return; }
      rawRef.current = r?.data?.bars || [];
      const count = show();
      chartRef.current?.timeScale().scrollToRealTime();
      setState({ loading: false, error: null, count });
    });
    // A share's history from every exchange ends fifteen minutes ago while
    // its live trades (EODHD's, or the delayed tape's) start from now: read
    // again every minute until it reaches the first candle built live, then
    // no more. Only the stretch before that candle is filled; the candles
    // built live stay as they were drawn (26 Oct: "The chart keeps changing.
    // Some candles get disappeared after few seconds": every minute the
    // history was drawn over them).
    let refill = null;
    if (!crypto && stockFeed === "delayed" && !SECONDS_INTERVALS.includes(interval)) {
      refill = setInterval(() => {
        if (document.visibilityState === "hidden") return;
        invokeFunction("terminal", { action: "bars", accountId, symbol, interval, session: alignedSession || undefined, stockFeed }).then((r) => {
          const past = r?.data?.bars;
          if (!alive || !Array.isArray(past) || !past.length) return;
          const from = liveFrom.current;
          // Earlier candles read by scrolling back stay.
          const earlier = rawRef.current.filter((b) => b.time < past[0].time);
          rawRef.current = from === null ? [...earlier, ...past] : [...earlier, ...past.filter((b) => b.time < from), ...rawRef.current.filter((b) => b.time >= from)];
          // Joined: the history reaches the candle before the first live one.
          if (from !== null && past.at(-1).time >= from - (STEP[interval] || 60)) { clearInterval(refill); refill = null; }
          setState((st) => ({ ...st, count: show() }));
        }).catch(() => {});
      }, REFILL_MS);
    }
    return () => { alive = false; if (refill) clearInterval(refill); };
  }, [accountId, symbol, interval, show, alignedSession, replayOn, renderReplay, stockFeed, crypto]);

  useEffect(() => { if (TOUCH) chartRef.current?.applyOptions({ handleScroll: { ...SCROLL, vertTouchDrag: fullView } }); }, [fullView]);

  // The stretch before the first candle, added on the left with the view
  // kept where it was (functions/terminal "bars" with `before`).
  loadOlderRef.current = () => {
    const o = olderRef.current;
    const first = rawRef.current[0]?.time;
    if (o.busy || o.done || cursorRef.current !== null || !first || SECONDS_INTERVALS.includes(interval) || !accountId) return;
    o.busy = true;
    setOlder("loading");
    invokeFunction("terminal", { action: "bars", accountId, symbol, interval, session: alignedSession || undefined, stockFeed: crypto ? undefined : stockFeed, before: new Date(first * 1000).toISOString() })
      .then((r) => {
        if (olderRef.current !== o || cursorRef.current !== null) return;
        if (r?.data?.error) { setOlder(null); return; }
        const got = (r?.data?.bars || []).filter((b) => b.time < (rawRef.current[0]?.time ?? first));
        if (!got.length) { o.done = true; setOlder("done"); return; }
        const ts = chartRef.current?.timeScale();
        const range = ts?.getVisibleLogicalRange();
        const before = barsRef.current.length;
        rawRef.current = [...got, ...rawRef.current];
        const count = show();
        const added = barsRef.current.length - before;
        if (range && added > 0) ts.setVisibleLogicalRange({ from: range.from + added, to: range.to + added });
        setState((st) => ({ ...st, count }));
        setOlder(null);
      })
      .catch(() => setOlder(null))
      .finally(() => { o.busy = false; });
  };

  // Regular or all hours: the same bars, filtered again (in a replay, built again).
  useEffect(() => {
    if (cursorRef.current !== null) renderReplay(cursorRef.current);
    else if (rawRef.current.length) setState((st) => ({ ...st, count: show() }));
  }, [session, show, renderReplay]);

  // Live: each trade extends the last candle; the feed's minute bar corrects it.
  useEffect(() => {
    if (!listen) return undefined;
    return listen((m) => {
      if (cursorRef.current !== null || m.symbol !== symbol || state.loading || (m.type !== "trade" && m.type !== "bar")) return;
      const next = m.type === "trade" ? applyTrade(lastRef.current, m, interval, crypto) : applyMinuteBar(lastRef.current, m, interval);
      if (!next) return;
      const raw = rawRef.current;
      if (!lastRef.current || next.time > lastRef.current.time) raw.push(next);
      else raw[raw.length - 1] = next;
      if (liveFrom.current === null) liveFrom.current = next.time;
      lastRef.current = next;
      if (!keep(next)) return;
      const bars = barsRef.current;
      if (!bars.length || next.time > bars.at(-1).time) {
        bars.push(next);
        timesRef.current = [...timesRef.current, next.time];
        extRef.current = [...extRef.current, !crypto && sessionOf(next.time) !== "regular"];
        placeAll();
      } else {
        bars[bars.length - 1] = next;
      }
      candlesRef.current?.update(next);
      volumeRef.current?.update({ time: next.time, value: next.volume, color: next.close >= next.open ? "#05966933" : "#e11d4833" });
      scheduleIndicators();
    });
  }, [listen, symbol, interval, state.loading, crypto, keep, scheduleIndicators, placeAll]);

  // The company's earnings reports, past and next (functions/terminal
  // "events"); a coin has none.
  useEffect(() => {
    earningsRef.current = [];
    setEarnings({ symbol, list: [], sources: null });
    placeAll();
    if (!accountId || !symbol || crypto) return undefined;
    let alive = true;
    invokeFunction("terminal", { action: "events", accountId, symbol }).then((r) => {
      if (!alive) return;
      const list = (r?.data?.earnings || []).map(earningsEvent);
      earningsRef.current = list;
      setEarnings({ symbol, list, sources: r?.data?.sources || null, error: r?.data?.error || null });
      placeAll();
    }).catch(() => {});
    return () => { alive = false; };
  }, [accountId, symbol, crypto, placeAll]);

  // Which of your trades' marks show: every chart on the page, kept in this
  // browser and with the account.
  useEffect(() => {
    marksCharts.add(setMarks);
    return () => { marksCharts.delete(setMarks); };
  }, []);
  const changeMarks = (next) => {
    for (const set of marksCharts) set(next);
    write(TRADES_KEY, JSON.stringify(next));
    if (chartPrefsSynced.current) savePref("trades", next);
  };

  // The kinds shown, kept in this browser.
  useEffect(() => {
    write(EVENTS_KEY, JSON.stringify(shown));
    if (chartPrefsSynced.current) savePref("events", shown);
    placeAll();
  }, [shown, placeAll]);

  // The indicators' series and panes, rebuilt when the list changes: averages
  // and bands on the price, each oscillator in a pane of its own.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    for (const { series } of indSeriesRef.current) series.forEach((x) => { try { chart.removeSeries(x); } catch { /* gone */ } });
    for (let i = chart.panes().length - 1; i >= 1; i--) { try { chart.removePane(i); } catch { /* gone */ } }
    let pane = 0;
    hoverIndRef.current = null;
    // A hidden indicator: no lines and no pane, its settings kept.
    indSeriesRef.current = indicators.filter((ind) => !ind.hidden).map((ind) => {
      const own = INDICATORS[ind.type].pane === "own";
      const at = own ? ++pane : 0;
      const sample = indicatorSeries(ind, [], () => 0);
      const series = sample.lines.map((l) => {
        if (l.kind === "histogram") return chart.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, at);
        // Cumulative delta as candles: each one coloured by itself.
        if (l.kind === "candles") return chart.addSeries(CandlestickSeries, { priceLineVisible: false, lastValueVisible: true, borderVisible: true }, at);
        // The delta dots: a row of coloured dots, no line.
        if (l.kind === "dots") return chart.addSeries(LineSeries, { lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: 3, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, color: l.color,
          autoscaleInfoProvider: () => ({ priceRange: { minValue: 0.4, maxValue: 6.4 } }), priceFormat: { type: "custom", formatter: (v) => sample.lines[5 - Math.round(v)]?.key || "" } }, at);
        return chart.addSeries(LineSeries, {
          color: l.color, lineWidth: l.width || 1.5, lineStyle: l.dotted ? LineStyle.Dotted : l.dashed ? LineStyle.Dashed : LineStyle.Solid,
          // A level that moves in steps (the developing value area), drawn as steps.
          ...(l.step ? { lineType: LineType.WithSteps } : {}),
          priceLineVisible: false, crosshairMarkerVisible: false, lastValueVisible: true,
          ...(sample.range ? { autoscaleInfoProvider: () => ({ priceRange: { minValue: sample.range[0], maxValue: sample.range[1] } }) } : {})
        }, at);
      });
      for (const level of sample.levels || []) {
        series[0]?.createPriceLine({ price: level, color: "#94a3b8", lineStyle: LineStyle.Dashed, lineWidth: 1, axisLabelVisible: false });
      }
      // Its pane's name and settings at the top left (paneLabel.js).
      const label = own && series[0] ? new PaneLabel(indicatorLabel(ind)) : null;
      if (label) series[0].attachPrimitive(/** @type {any} */ (label));
      // Its pane's drawings, on its first series' scale (drawingLayer.js).
      let layer = null;
      if (own && series[0]) {
        const id = ind.id;
        layer = new DrawingLayer(() => ({
          drawings: drawingsRef.current.filter((d) => d.pane === id), draft: draftRef.current?.pane === id ? draftRef.current : null,
          selected: selectedRef.current, times: timesRef.current, step: stepRef.current
        }));
        series[0].attachPrimitive(layer);
      }
      return { ind, series, layer, label, widths: sample.lines.map((l) => (l.kind === "histogram" || l.kind === "candles" || l.kind === "dots" ? 0 : l.width || 1.5)), colors: (sample.lines.length ? sample.lines : sample.legend || []).map((l) => l.color || "#94a3b8") };
    });
    sizePanes();
    paintIndicators();
  }, [indicators, paintIndicators, phone]);
  // Which pane each is: 0 the price, then each indicator with a pane of its own, in order.
  const paneKeys = () => ["price", ...indSeriesRef.current.filter(({ ind }) => INDICATORS[ind.type].pane === "own").map(({ ind }) => ind.id)];
  // The panes' heights: one maximized takes the chart, the rest all but vanish;
  // otherwise the price gets more of it (more still on a phone).
  function sizePanes() {
    const chart = chartRef.current;
    if (!chart) return;
    const keys = paneKeys();
    const at = maxPaneRef.current ? keys.indexOf(maxPaneRef.current) : -1;
    chart.panes().forEach((p, i) => p.setStretchFactor(at >= 0 ? (i === at ? 1 : 0.0001) : i === 0 ? (phone ? 5 : 3) : 1));
    // A maximized indicator pane is at the chart's top, under the legend: its name goes below it.
    for (const { ind, label } of indSeriesRef.current) label?.setTop(ind.id === maxPaneRef.current ? 54 : 3);
  }
  useEffect(() => {
    // An indicator maximized and then removed: back to all panes.
    if (maxPane && !paneKeys().includes(maxPane)) { setMaxPane(null); return; }
    sizePanes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxPane, indicators]);
  useEffect(() => {
    if (!maxPane) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setMaxPane(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [maxPane]);
  // Where each pane is, read a few times a second: panes move when one is
  // dragged taller, the window resizes or an indicator comes and goes.
  useEffect(() => {
    const read = () => {
      const chart = chartRef.current;
      if (!chart) return;
      const keys = paneKeys();
      let top = 0;
      const out = chart.panes().map((p, i) => {
        const h = p.getHeight();
        const box = { key: keys[i] || `p${i}`, top, height: h };
        top += h + 1;
        return box;
      });
      const axis = chart.priceScale("right").width();
      setPaneBoxes((was) => {
        const next = out.map((b) => ({ ...b, axis }));
        return JSON.stringify(was) === JSON.stringify(next) ? was : next;
      });
    };
    read();
    const timer = setInterval(read, 400);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // ---------- replay ----------

  // This chart's symbol is followed by the replay while it is on screen, and
  // the active chart is the one a "1 candle" step goes by, and the one whose
  // interval says where a replay starts (a daily chart: the day's close).
  useEffect(() => (replayOn && replay ? replay.watch(symbol) : undefined), [replayOn, replay, symbol]);
  useEffect(() => {
    if (active) replay?.setActive({ symbol, interval, regular: session === "regular" });
  }, [replay, active, symbol, interval, session]);
  // A jump, a step back, starting over or continuing: the new moment at the
  // right edge once its candles are in, its prices fitted (1 Nov: after a
  // jump the chart kept showing where it had been, as if it had not moved).
  // A step of a candle or a few (3 Dec, the owner: "any candle rewind with
  // arrows, restarts the chart and I have to zoom in or out from scratch"):
  // the zoom and the price scale stay as they were; only a jump of more than
  // a day fits the prices again.
  const seenCursor = useRef(null);
  useEffect(() => {
    if (!replayOn) return;
    readyFor.current = null;
    const was = seenCursor.current;
    if (was === null || replayCursor === null || Math.abs(replayCursor - was) > Math.max(86400, 3 * (stepRef.current || 60))) fitScales();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayOn, replayMove]);
  // Each move of the clock, and each arrival of candles: built again.
  useEffect(() => {
    if (replayOn) renderReplay(replayCursor);
    seenCursor.current = replayOn ? replayCursor : null;
  }, [replayOn, replayCursor, replayVersion, renderReplay]);
  // Other hours chosen: the same candles drawn again, the newest at the right edge.
  const hoursKey = replayHours ? `${replayHours.tz}|${replayHours.from}|${replayHours.to}` : "";
  const hoursSeen = useRef(hoursKey);
  useEffect(() => {
    if (hoursSeen.current === hoursKey) return;
    hoursSeen.current = hoursKey;
    if (!replayOn) return;
    renderReplay(cursorRef.current);
    chartRef.current?.timeScale().scrollToRealTime();
    fitScales();
  }, [hoursKey, replayOn, renderReplay]);
  // The replay over: its date goes from behind the candles.
  useEffect(() => {
    if (replayOn) return;
    markRef.current?.detach();
    markRef.current = null;
  }, [replayOn]);
  // The practice position on the chart: its average price, stop and take-profits.
  const acct = replayOn ? replayAcct : null;
  useEffect(() => {
    const series = candlesRef.current;
    if (!series) return;
    for (const l of exitLinesRef.current) { try { series.removePriceLine(l); } catch { /* gone */ } }
    exitLinesRef.current = [];
    if (!acct || (!acct.qty && !acct.orders?.length) || !marks.lines) return;
    const line = (price, color, title, lineStyle) => series.createPriceLine({ price, color, title, lineStyle, lineWidth: 1, axisLabelVisible: true });
    const targets = [...acct.targets].sort((a, b) => (acct.qty > 0 ? a.price - b.price : b.price - a.price));
    exitLinesRef.current = [
      acct.qty && line(acct.avg, "#64748b", `${acct.qty > 0 ? "Long" : "Short"} ${sizeText(Math.abs(acct.qty))}${runnerOf(acct) ? ` · runner ${sizeText(runnerOf(acct))}` : ""}`, LineStyle.Dotted),
      // Each exit with what it makes or loses (8 Dec): points, and dollars for the contracts it closes;
      // and the stop and take-profits against each other once both are set.
      acct.qty && acct.stop && line(acct.stop, DOWN, ["Stop", exitOutcome(acct, acct.stop)?.text, stopVsTarget(acct)].filter(Boolean).join(" · "), LineStyle.Dashed),
      ...(acct.qty ? targets : []).map((t, i) => {
        const sized = targets.filter((x) => x.id !== t.id).reduce((sum, x) => sum + (x.qty || 0), 0);
        const n = t.qty === null ? Math.abs(acct.qty) - sized : t.qty;
        return line(t.price, UP, [`TP${targets.length > 1 ? i + 1 : ""}`, sizeText(n), exitOutcome(acct, t.price, n)?.text, targetVsStop(acct, t.price)].filter(Boolean).join(" · "), LineStyle.Dashed);
      }),
      // Practice orders at a price, waiting to fill.
      ...(acct.orders || []).map((o) => line(o.price, o.side === "buy" ? "#0d9488" : "#c026d3", `${o.side === "buy" ? "Buy" : "Sell"} ${o.kind === "limit" ? "limit" : "stop"} ${sizeText(o.qty)}`, LineStyle.SparseDotted))
    ].filter(Boolean);
  }, [acct, marks.lines]);
  // Handles to drag the practice stop and take-profits (2 Dec, the owner, on
  // the replay: "Adding the TP & SL dragging on the chart"), as on a live
  // position. The lines are the ones above; these are handles only. A stop or
  // take-profit not set yet has its handle on the average, to drag out. A
  // drag sets it at once: practice, nothing is sent.
  // 8 Dec, the owner: "something it can control how many contracts I want to
  // take profit at this point": a tap on a TP handle sets how many it closes,
  // and a +TP handle on the average drags out another, splitting what is left.
  const canSplit = acct?.qty ? !!newTargetSize(acct, crypto !== true) : false;
  const snap = acct?.tick ? (p) => Number((Math.round(p / acct.tick) * acct.tick).toFixed(acct.decimals ?? 2)) : null;
  const replayHandles = acct?.qty && marks.lines ? [
    { id: "stop", price: acct.stop || acct.avg, color: DOWN, draggable: true, handleOnly: true, label: "SL", slot: 0, title: "stop", snap, outcome: (p) => [exitOutcome(acct, p)?.text, stopVsTarget(acct, p)].filter(Boolean).join(" · ") },
    ...[...acct.targets].sort((a, b) => (acct.qty > 0 ? a.price - b.price : b.price - a.price))
      .map((t, i) => ({ id: `tp:${t.id}`, price: t.price, color: UP, draggable: true, handleOnly: true, label: acct.targets.length > 1 ? `TP${i + 1}` : "TP", slot: 1, title: "take-profit (tap: how many)", snap,
        outcome: (p) => [exitOutcome(acct, p, t.qty === null ? Math.abs(acct.qty) - acct.targets.filter((x) => x.id !== t.id).reduce((sum, x) => sum + (x.qty || 0), 0) : t.qty)?.text, targetVsStop(acct, p)].filter(Boolean).join(" · ") })),
    ...(canSplit ? [{ id: "tp:new", price: acct.avg, color: UP, draggable: true, handleOnly: true, label: acct.targets.length ? "+TP" : "TP", slot: acct.targets.length ? 2 : 1, title: "another take-profit", snap,
      outcome: (p) => { const z = newTargetSize(acct, crypto !== true); return z ? [exitOutcome(acct, p, z.qty === null ? Math.abs(acct.qty) - acct.targets.reduce((sum, x) => sum + (x.qty || 0), 0) : z.qty)?.text, targetVsStop(acct, p)].filter(Boolean).join(" · ") : null; } }] : [])
  ] : null;
  // A take-profit placed on more than one contract opens its size at once, to say how many.
  const [tpOpen, setTpOpen] = useState(null);
  const acctNow = useRef(null);
  acctNow.current = acct;
  const moveReplayLine = useCallback((l, price) => {
    if (!replay) return;
    if (l.id === "stop") replay.setExit(symbol, "stop", price);
    else if (l.id === "tp:new") {
      const a = acctNow.current;
      if (replay.addTargetAt(symbol, price) && a && Math.abs(a.qty) > 1) setTpOpen({ id: `tp:${a.seq + 1}`, n: Date.now() });
    } else replay.moveTarget(symbol, Number(l.id.slice(3)), price);
  }, [replay, symbol]);
  const targetMenu = (l, close) => {
    if (!acct?.qty || !l.id.startsWith("tp:") || l.id === "tp:new") return null;
    const id = Number(l.id.slice(3));
    const t = acct.targets.find((x) => x.id === id);
    if (!t) return null;
    const held = Math.abs(acct.qty);
    const others = acct.targets.filter((x) => x.id !== id).reduce((sum, x) => sum + (x.qty || 0), 0);
    const now = t.qty === null ? held - others : t.qty;
    const unit = crypto === "cme" ? "contracts" : crypto === true ? "" : "shares";
    const set = (q) => replay?.resizeTarget(symbol, id, q);
    const btn = "flex h-6 min-w-[24px] items-center justify-center rounded border border-slate-300 bg-white px-1 hover:bg-slate-100 disabled:opacity-40";
    return (
      <div className="flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2 py-1 text-[11px] text-slate-700 shadow-lg" onPointerDown={(e) => e.stopPropagation()}>
        <span className="font-semibold text-emerald-800">{l.label} {pxFor(symbol, t.price)}</span>
        <button type="button" className={btn} aria-label="One fewer" disabled={!(now > 1)} onClick={() => set(Math.max(1, now - 1))}>−</button>
        <span className="min-w-[56px] text-center tabular-nums">{t.qty === null ? `${sizeText(now)} (rest)` : sizeText(now)}</span>
        <button type="button" className={btn} aria-label="One more" disabled={!(now + 1 <= held - others + 1e-9)} onClick={() => set(now + 1)}>+</button>
        {/* Each count it can take, to pick at once (whole contracts or shares, up to ten). */}
        {crypto !== true && held <= 10 && held > 1 && Array.from({ length: held }, (_, k) => k + 1).map((k) => (
          <button key={k} type="button" aria-label={`${k} of ${held}`} disabled={k > held - others + 1e-9}
            className={k === now ? "flex h-6 min-w-[24px] items-center justify-center rounded border border-emerald-600 bg-emerald-600 px-1 font-semibold text-white" : btn} onClick={() => set(k)}>{k}</button>
        ))}
        <span className="text-slate-500">of {sizeText(held)} {unit}</span>
        <span className="font-semibold tabular-nums text-emerald-800">{[exitOutcome(acct, t.price, now)?.text, targetVsStop(acct, t.price)].filter(Boolean).join(" · ")}</span>
        {runnerOf(acct) > 0 && <span className="text-slate-500">· runner {sizeText(runnerOf(acct))}</span>}
        <button type="button" className={btn} title="All that no other take-profit closes" disabled={t.qty === null} onClick={() => set(null)}>All left</button>
        <button type="button" className={`${btn} text-rose-700`} onClick={() => { replay?.removeTarget(symbol, id); close(); }}>Remove</button>
        <button type="button" className={btn} aria-label="Close" onClick={close}>✕</button>
      </div>
    );
  };
  // Order flow from the share's trades, while Delta, Cumulative delta or the
  // bubbles are on: the chart's latest session at first, then every minute
  // from the last candle read (the trades are every exchange's, 15 minutes
  // late, where the chart's history is; IEX's otherwise).
  // Those that read the trades: delta, cumulative delta, the bubbles, and a
  // volume profile split into buys and sells. The bubbles' settings that need
  // every trade go to the server (_shared/orderFlow.js); the rest filter here.
  const flowKinds = indicators.filter((x) => !x.hidden && (INDICATORS[x.type]?.flow || (x.type === "vp" && x.params?.split && x.params.split !== "total")));
  const bub = flowKinds.find((x) => x.type === "bubbles")?.params || null;
  const deltaMin = Math.min(...flowKinds.filter((x) => x.type === "delta" || x.type === "cvd").map((x) => Number(x.params?.minf) || 0), Infinity);
  const flowAsk = JSON.stringify({
    minSize: bub && bub.measure === "shares" && (!bub.auto || bub.auto === "off") ? Number(bub.min) || 0 : 0,
    minTrade: Number.isFinite(deltaMin) ? deltaMin : 0,
    excludeOdd: bub ? bub.odd !== false : true, excludeLate: bub ? bub.late !== false : true,
    aggMs: bub && bub.agg === "sweep" ? Number(bub.aggms) || 0 : 0, aggSamePrice: bub ? bub.aggpx === "same" : false
  });
  const flowStep = { "1Min": 60, "2Min": 120, "3Min": 180, "5Min": 300, "10Min": 600, "15Min": 900, "30Min": 1800, "1Hour": 3600 }[interval] || null;
  const [flowNote, setFlowNote] = useState("");
  // Earlier sessions' flow, kept server side (functions/terminal "flowDay"),
  // by "symbol|day|filters" (3 Dec, the owner: "The delta cumulative with the
  // stocks has no history ... it just gives me few bars").
  const flowHistRef = useRef(new Map());
  // The minutes after the late feed's 15, from EODHD's live trades the chart
  // already hears (lib/liveFlow.js; 3 Dec, the owner: "build the free version").
  const liveFlowRef = useRef(null);
  const liveTail = !crypto && stockFeed === "delayed" && liveSource === "eodhd";
  useEffect(() => {
    if (!listen || !liveTail) { liveFlowRef.current = null; return undefined; }
    if (liveFlowRef.current?.symbol !== symbol) liveFlowRef.current = liveStore(symbol);
    return listen((m) => {
      const store = liveFlowRef.current;
      if (m.type !== "trade" || m.source !== "eodhd" || !store || m.symbol !== store.symbol) return;
      keepLiveTrade(store, m);
    });
  }, [listen, liveTail, symbol]);
  useEffect(() => {
    flowRef.current = null;
    setFlowNote("");
    if (!flowKinds.length || crypto || replayOn || !accountId) { paintIndicators(); return undefined; }
    if (!flowStep) { setFlowNote("Order flow reads minute to hourly charts."); paintIndicators(); return undefined; }
    let alive = true;
    let timer = null;
    let today = null;
    let todayNote = "";
    let histNote = "";
    const histKey = (day) => `${symbol}|${day}|${stockFeed}|${flowAsk}`;
    const histDays = () => {
      const days = [...new Set(barsRef.current.map((b) => sessionDay(b.time, false)))];
      return days.slice(0, -1).slice(-FLOW_HISTORY_DAYS);
    };
    // The earlier sessions read so far, then today's, as the indicators read them.
    const ask = JSON.parse(flowAsk);
    const liveOpts = { minTrade: ask.minTrade, excludeOdd: ask.excludeOdd, excludeLate: ask.excludeLate, aggMs: ask.aggMs, aggSamePrice: ask.aggSamePrice, top: 5000, floor: ask.minSize };
    const nyTime = (t) => new Date(t * 1000).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false });
    const compose = () => {
      const past = histDays().map((day) => flowHistRef.current.get(histKey(day))).filter((d) => d && !d.error);
      const hist = past.length ? flowAt(past, Infinity, 60) : { bars: [], big: [], levels: [] };
      const tail = today && liveTail ? withLiveTail(today, liveFlowRef.current, liveOpts) : null;
      const now = tail ? tail.flow : today;
      const from = now?.bars?.[0]?.time ?? Infinity;
      flowRef.current = now || past.length ? {
        bars: [...hist.bars.filter((b) => b.time < from), ...(now?.bars || [])],
        big: [...hist.big.filter((t) => t.time < from), ...(now?.big || [])],
        levels: [...hist.levels.filter((l) => l[0] < from), ...(now?.levels || [])],
        stats: now?.stats || past.at(-1)?.stats || {}, until: now?.until ?? null
      } : null;
      const liveNote = tail?.from != null
        ? `then EODHD's live trades from ${nyTime(tail.from)}${tail.gap ? ` (${nyTime(tail.gap[0])} to ${nyTime(tail.gap[1])} empty until the late feed reaches it)` : ""}`
        : liveTail ? "EODHD's live trades join once the chart has heard them" : "";
      setFlowNote([todayNote, liveNote, histNote].filter(Boolean).join(" · "));
      paintIndicators();
    };
    // The live minutes move on between the late feed's reads.
    const tick = liveTail ? setInterval(() => { if (alive && today) compose(); }, 2000) : null;
    // Newest first, one at a time; each day is read once for everyone and kept.
    const readHistory = async () => {
      const days = histDays().reverse();
      let done = 0;
      for (const day of days) {
        const k = histKey(day);
        if (!flowHistRef.current.has(k)) {
          histNote = `reading earlier sessions: ${done} of ${days.length}…`;
          compose();
          const r = await invokeFunction("terminal", { action: "flowDay", accountId, symbol, day, stockFeed, ...JSON.parse(flowAsk) })
            .catch((e) => ({ data: { error: String(e?.message || e) } }));
          if (!alive) return;
          const d = r?.data || { error: "The session could not be read." };
          if (d.error) { histNote = `${day}: ${d.error}`; compose(); return; }
          flowHistRef.current.set(k, { ...d, day });
        }
        done += 1;
      }
      const thin = days.filter((day) => flowHistRef.current.get(histKey(day))?.complete === false);
      histNote = days.length ? `${days.length} earlier session${days.length === 1 ? "" : "s"}${thin.length ? ` (${thin.join(", ")}: the busiest part only)` : ""}` : "";
      compose();
    };
    let historyStarted = false;
    const read = async () => {
      const have = today;
      const bars = barsRef.current;
      const day = bars.length ? sessionDay(bars.at(-1).time, false) : null;
      const first = bars.find((b) => sessionDay(b.time, false) === day);
      const from = have?.bars?.length ? have.bars.at(-1).time : first?.time;
      if (!from) { timer = setTimeout(read, 3000); return; }
      // A minute at a time: the chart puts the minutes on its own candles.
      const r = await invokeFunction("terminal", { action: "flow", accountId, symbol, step: 60, from, stockFeed, ...JSON.parse(flowAsk) }).catch(() => null);
      if (!alive) return;
      const d = r?.data;
      if (d && !d.error) {
        const keep = (have?.bars || []).filter((b) => b.time < from);
        const keepBig = (have?.big || []).filter((t) => t.time < from);
        const keepLevels = (have?.levels || []).filter((l) => l[0] < from);
        // The trade-size figures from the first read of the day (a later read sees only its own minutes).
        today = { bars: [...keep, ...(d.bars || [])], big: [...keepBig, ...(d.big || [])], levels: [...keepLevels, ...(d.levels || [])], stats: have?.stats || d.stats, until: d.until ?? have?.until ?? null };
        const upTo = today.until ? new Date(today.until * 1000).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }) : null;
        todayNote = `${d.feed === "sip-delayed" ? `Every exchange's trades, which Alpaca's data sends 15 minutes late${upTo ? `: up to ${upTo} New York${liveTail ? "" : ", the candles after have none yet"}` : ""}` : `IEX's trades only (a few percent of all)${upTo ? `, up to ${upTo}` : ""}`} · buy or sell from each trade's tick${d.complete ? "" : " · a busy day: still reading today's trades"}`;
        compose();
        if (!historyStarted) { historyStarted = true; readHistory(); }
        // A busy day read in parts: the next part straight away.
        timer = setTimeout(read, d.complete ? 20000 : 1500);
        return;
      } else if (d?.error) setFlowNote(d.error);
      timer = setTimeout(read, 60000);
    };
    read();
    return () => { alive = false; clearTimeout(timer); if (tick) clearInterval(tick); };
    // Read again when what it is read for changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flowKinds.length, flowAsk, flowStep, symbol, accountId, crypto, replayOn, stockFeed, liveTail, state.count > 0]);
  // The futures replay's big trades, delta and split profile (2 Dec, the
  // owner: "Can we have the big trade on the futures replay?"): the replay's
  // day and the one before, each read once (and bought once, server side);
  // drawn up to the replay's moment only (lib/futuresFlow.js).
  const futDays = replayOn && crypto === "cme" && replayCursor ? flowDays(replayCursor).join(",") : "";
  // The market state over the futures replay (12 Dec, the owner: "go ahead,
  // add it to the futures replay"), kept with the account; it reads the same
  // saved CME trades as the flow indicators.
  const [stateOn, setStateOn] = useAccountSetting("marketstate", { localKey: "dm.terminal.marketstate", initial: () => false, clean: (v) => v === true });
  const [stateOpen, setStateOpen] = useAccountSetting("marketstateopen", { localKey: "dm.terminal.marketstateopen", initial: () => true, clean: (v) => v !== false });
  // On a phone the readouts cover the chart, so they open only on a tap.
  const [phoneCards, setPhoneCards] = useState(false);
  const cardsOpen = phone ? phoneCards : stateOpen;
  const stateRoot = contractOf(symbol)?.root || null;
  const stateHere = !!futDays && stateOn;
  // The replay's strategies (lib/strategies.js): the Box fade reads the minute delta.
  const stratOn = replayOn ? STRATEGY_IDS.filter((id) => replayStrategies?.[id]?.on) : [];
  const futWant = flowKinds.length > 0 || stateHere || (!!futDays && stratOn.some((id) => STRATEGIES[id].flow));
  const [futGot, setFutGot] = useState(0);
  // Every other kept day the chart shows (8 Dec, the owner: "I don't see the
  // delta ... in all prices"): the two weeks before by the minute, further
  // back by the half hour, each with its biggest trades (functions/terminal
  // "futuresFlowSpan"); the replay's own two days stay whole, levels and all.
  const spanKey = futDays && flowKinds.length ? `${symbol}|${futDays}` : "";
  useEffect(() => {
    if (!spanKey) return undefined;
    let alive = true;
    const first = Date.parse(`${futDays.split(",")[0]}T00:00:00Z`) / 1000;
    const dayOf = (t) => new Date(t * 1000).toISOString().slice(0, 10);
    // The step each day needs: a minute for two weeks before the replay's days, a half hour before that.
    const want = [];
    // As far back as the replay's daily candles reach (two years): wherever a candle is, its delta is.
    for (let i = 1; i <= 731; i++) want.push({ day: dayOf(first - i * 86400), step: i <= 14 ? 60 : 1800 });
    const need = want.filter((w) => {
      const k = futSpanRef.current.get(`${symbol}|${w.day}`);
      return k === undefined || (k && k.step > w.step);
    });
    if (!need.length) return undefined;
    (async () => {
      for (const step of [60, 1800]) {
        const all = need.filter((w) => w.step === step).map((w) => w.day);
        // Two hundred days a call, the server's most.
        for (let i = 0; i < all.length; i += 200) {
          const days = all.slice(i, i + 200);
          const r = await invokeFunction("terminal", { action: "futuresFlowSpan", symbol, days, step, big: step === 60 ? 1000 : 200 }).catch(() => null);
          if (!alive) return;
          if (!r?.data?.days) continue;
          const got = new Map(r.data.days.map((d) => [d.day, d]));
          // A day with nothing kept is remembered as such, not asked again.
          for (const day of days) futSpanRef.current.set(`${symbol}|${day}`, got.get(day) || null);
          paintIndicators();
        }
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spanKey, paintIndicators]);
  futOnRef.current = !!futDays && flowKinds.length > 0;
  // Only saved days are read (8 Dec, the owner: "No automatic buying of
  // course"): a day not saved is said, priced on a press and bought on another.
  const [futGap, setFutGap] = useState(null);
  const [futRead, setFutRead] = useState(0);
  const futTries = useRef(new Map());
  useEffect(() => {
    if (!futDays || !futWant) { setFutGap(null); return undefined; }
    let alive = true;
    let retry = null;
    (async () => {
      const missing = [];
      for (const day of futDays.split(",")) {
        const key = `${symbol}|${day}`;
        if (futFlowRef.current.has(key)) continue;
        setFlowNote(`Reading ${symbol}'s saved CME trades for ${day}…`);
        const r = await invokeFunction("terminal", { action: "futuresFlow", symbol, day }).catch((e) => ({ data: { error: String(e?.message || e) } }));
        if (!alive) return;
        const d = r?.data;
        if (!d || d.error) {
          // A read that failed is tried again a few times (9 Dec, the owner:
          // "When price replay continues, Delta Stopped": one failed read of a
          // new day left its delta blank until the replay reached another day).
          const n = (futTries.current.get(key) || 0) + 1;
          futTries.current.set(key, n);
          setFlowNote(`${d?.error || "The CME trades could not be read."}${n < 6 ? " Trying again…" : ""}`);
          if (n < 6) retry = setTimeout(() => setFutRead((x) => x + 1), 3000 * n);
          return;
        }
        if (d.status === "missing") { missing.push(day); continue; }
        if (d.status === "later") continue;
        futFlowRef.current.set(key, d);
      }
      setFutGap(missing.length ? { symbol, days: missing, status: "missing" } : null);
      setFlowNote(missing.length
        ? `${symbol}'s CME trades for ${missing.join(" and ")} are not saved: nothing is bought by itself.`
        : "CME trades, each with the side that hit · sizes in contracts · up to the replay's moment");
      setFutGot((n) => n + 1);
      paintIndicators();
    })();
    return () => { alive = false; clearTimeout(retry); };
  }, [futDays, futWant, symbol, paintIndicators, futRead]);
  // The state at the replay's last whole minute (lib/marketState.js).
  const stateMinute = stateHere && replayCursor ? Math.floor(replayCursor / 60) * 60 : 0;
  const stateData = stateHere ? replay?.dataFor(symbol) : null;
  const marketState = useMemo(() => {
    if (stateHere && !["NQ", "MNQ"].includes(stateRoot)) return { s: null, levels: [], trap: null, note: "the readouts are fitted on NQ so far; switch to /NQ or /MNQ." };
    if (!stateMinute || !stateData?.ready) return { s: null, levels: [], trap: null, note: stateData?.error ? "the candles could not be read." : "reading the candles…" };
    const flow = flowAt(futFlowList(symbol), stateMinute, 60).bars;
    const { bars, prior } = sessionBars(stateData.minutes, flow, stateMinute);
    if (!bars.length) return { s: null, levels: [], trap: null, note: "the session has not started at this moment." };
    const L = priorLevels(prior);
    const reader = marketReader(bars, L);
    const s = reader.at();
    const va = L && Number.isFinite(L.vah) && Number.isFinite(L.val) ? { from: bars[0].t, top: L.vah, bottom: L.val } : null;
    // Today's value area so far, from the same profile (minutes already played only).
    const D = bars.length >= 10 ? priorLevels(bars) : null;
    const dva = D && D.vah > D.val ? { from: bars[0].t, top: D.vah, bottom: D.val } : null;
    return { s, levels: reader.levels(), trap: s?.trap || null, note: null, va, dva };
  }, [stateMinute, stateData, symbol, futGot, replayVersion, stateRoot]);
  // The dots over the chart: from the same flow as the chart's delta dots, up
  // to the replay's moment (not the state's last whole minute), with the
  // indicator's timeframes when one is on, so the two always agree.
  const dotsInd = indicators.find((x) => x.type === "ddots" && !x.hidden);
  const dotMins = dotsInd ? [dotsInd.params.t1, dotsInd.params.t2, dotsInd.params.t3, dotsInd.params.t4, dotsInd.params.t5].join(",") : "5,15,60,240,D";
  const overlayDots = useMemo(() => {
    if (!stateHere || !replayCursor || !marketState.s?.flowSeen) return null;
    return dotsAt(dotsFlow(replayCursor), replayCursor, dotMins.split(","), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateHere, replayCursor, symbol, interval, futGot, dotMins, marketState]);
  // The prior session's levels and any trapped traders, as lines on the candles.
  const stateLinesRef = useRef({ series: null, lines: [] });
  useEffect(() => {
    const was = stateLinesRef.current;
    for (const l of was.lines) { try { was.series?.removePriceLine(l); } catch { /* the series is gone */ } }
    stateLinesRef.current = { series: null, lines: [] };
    const series = candlesRef.current;
    if (!stateHere || !series) return;
    const want = marketState.levels.filter(([, p]) => Number.isFinite(p)).map(([title, price]) => ({ title, price, color: "#64748b", lineWidth: 1, lineStyle: LineStyle.Dashed }));
    if (marketState.trap) want.push({ title: `${marketState.trap.side} trapped`, price: marketState.trap.price, color: "#d97706", lineWidth: 2, lineStyle: LineStyle.Solid });
    stateLinesRef.current = { series, lines: want.map((o) => series.createPriceLine({ ...o, axisLabelVisible: true })) };
  }, [marketState, stateHere]);
  // Yesterday's value area (blue) and today's developing one (violet), lightly shaded,
  // so it shows at a glance whether price is inside them.
  useEffect(() => {
    const va = stateHere ? marketState.va : null, dva = stateHere ? marketState.dva : null;
    bandRef.current?.set([
      ...(va ? [{ ...va, color: "#3b82f6", alpha: 0.09, name: "Prior value area" }] : []),
      ...(dva ? [{ ...dva, color: "#8b5cf6", alpha: 0.1, name: "Today's value area" }] : [])
    ]);
  }, [marketState, stateHere]);
  // The ticked strategies' signals up to the replay's moment, from the
  // minutes already closed (a signal shows once its minute is over).
  const stratData = stratOn.length ? replay?.dataFor(symbol) : null;
  const stratKey = stratOn.map((id) => JSON.stringify(replayStrategies[id])).join("|");
  const stratSignals = useMemo(() => {
    if (!stratOn.length || !replayCursor || !stratData?.ready) return [];
    const m = stratData.minutes || [];
    let i = m.length;
    while (i > 0 && m[i - 1].time + 60 > replayCursor) i -= 1;
    let j = i;
    // The last five days' signals (a session needs its own start to build from).
    while (j > 0 && m[j - 1].time >= replayCursor - 5 * 86400) j -= 1;
    const flow = crypto === "cme" ? flowMap(futFlowList(symbol)) : null;
    return pickedSignals(replayStrategies, m.slice(j, i), flow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stratKey, replayCursor, stratData, symbol, futGot, replayVersion, crypto]);
  // The last signal's stop and POC, per strategy, while it is within its session's trading hours.
  const stratLinesRef = useRef({ series: null, lines: [] });
  useEffect(() => {
    const was = stratLinesRef.current;
    for (const l of was.lines) { try { was.series?.removePriceLine(l); } catch { /* the series is gone */ } }
    stratLinesRef.current = { series: null, lines: [] };
    const series = candlesRef.current;
    if (!series || !stratSignals.length || replayStrategies?.lines === false) return;
    const want = [];
    for (const id of STRATEGY_IDS) {
      const last = [...stratSignals].reverse().find((x) => x.id === id);
      if (!last || replayCursor - last.time > 3 * 3600) continue;
      const st = STRATEGIES[id];
      want.push({ title: `${st.tag} stop`, price: last.stop, color: st.color, lineWidth: 1, lineStyle: LineStyle.Dashed });
      want.push({ title: `${st.tag} POC`, price: last.target, color: st.color, lineWidth: 1, lineStyle: LineStyle.Dotted });
    }
    stratLinesRef.current = { series, lines: want.map((o) => series.createPriceLine({ ...o, axisLabelVisible: true })) };
  }, [stratSignals, replayStrategies, replayCursor]);
  // The account's fills on this symbol, as arrows on the candle each fell in:
  // up under the bar for a buy, down over it for a sell.
  useEffect(() => {
    const times = timesRef.current;
    if (!markersRef.current) return;
    const at = (t) => {
      let lo = 0;
      let hi = times.length - 1;
      if (hi < 0 || t < times[0]) return null;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (times[mid] <= t) lo = mid;
        else hi = mid - 1;
      }
      return times[lo];
    };
    // In a replay, the practice trades instead of the account's.
    const list = !marks.arrows ? []
      : replayOn ? (replayAcct?.trades || []).map((t) => ({ side: t.side, qty: t.qty, price: t.price, at: new Date(t.time * 1000).toISOString() })) : fills;
    const markers = list
      .map((f) => ({ f, time: at(Math.floor(Date.parse(f.at) / 1000)) }))
      .filter((x) => x.time !== null)
      .sort((a, b) => a.time - b.time)
      .map(({ f, time }) => ({
        time,
        position: f.side === "buy" ? "belowBar" : "aboveBar",
        shape: f.side === "buy" ? "arrowUp" : "arrowDown",
        color: f.side === "buy" ? "#047857" : "#be123c",
        text: marks.labels ? `${f.side === "buy" ? "B" : "S"} ${sizeText(f.qty)} @ ${px(f.price)}` : ""
      }));
    // The replay's strategy signals, each in its colour, on the candle that holds its minute.
    const sig = (replayOn ? stratSignals : [])
      .map((x) => ({ x, time: at(x.time) }))
      .filter((y) => y.time !== null)
      .map(({ x, time }) => ({
        time,
        position: x.side > 0 ? "belowBar" : "aboveBar",
        shape: x.side > 0 ? "arrowUp" : "arrowDown",
        color: STRATEGIES[x.id].color,
        text: `${STRATEGIES[x.id].tag} ${x.side > 0 ? "▲" : "▼"}`
      }));
    markersRef.current.setMarkers([...markers, ...sig].sort((a, b) => a.time - b.time));
  }, [fills, state.count, session, replayOn, replayAcct, marks.arrows, marks.labels, stratSignals]);
  const futGapPrice = async () => {
    const g = futGap;
    if (!g) return;
    setFutGap({ ...g, status: "pricing", error: null });
    const usd = {};
    for (const day of g.days) {
      const r = await invokeFunction("terminal", { action: "futuresFlow", mode: "price", symbol: g.symbol, day }).catch((e) => ({ data: { error: String(e?.message || e) } }));
      const d = r?.data;
      if (!d || d.error || d.status !== "priced") { setFutGap({ ...g, status: "missing", error: d?.error || (d?.status === "later" ? `${day} is offered once it is over.` : "The price could not be read.") }); return; }
      if (d.over) { setFutGap({ ...g, status: "missing", error: `${day} costs $${Number(d.usd).toFixed(2)}, over the $2 a day allowed.` }); return; }
      usd[day] = d.usd;
    }
    setFutGap({ ...g, status: "priced", usd, error: null });
  };
  const futGapBuy = async () => {
    const g = futGap;
    if (!g || g.status !== "priced") return;
    setFutGap({ ...g, status: "buying", error: null });
    for (const day of g.days) {
      setFlowNote(`Buying ${g.symbol}'s CME trades for ${day} from Databento…`);
      const r = await invokeFunction("terminal", { action: "futuresFlow", mode: "buy", maxUsd: g.usd[day], symbol: g.symbol, day }).catch((e) => ({ data: { error: String(e?.message || e) } }));
      const d = r?.data;
      if (!d || d.error) { setFutGap({ ...g, status: "priced", error: d?.error || "The day could not be bought." }); return; }
    }
    setFutGap(null);
    setFutRead((n) => n + 1);
  };

  // The zoom, kept with the account for each interval (3 Dec, the owner: "when
  // I come back, the zooming in or out that i was on, it's gone"): saved a
  // second after the trader changes it (the wheel, a pinch, a drag on the time
  // axis or the +/- buttons), put back when the chart opens or the interval
  // changes.
  const [zoom, setZoom] = useAccountSetting("chartzoom", {
    localKey: "dm.terminal.chartzoom", initial: () => ({}),
    clean: (v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, w]) => Number(w) > 0 && Number(w) <= 100)) : {})
  });
  const zoomTimer = useRef(null);
  zoomSaveRef.current = (w) => {
    if (Date.now() - userZoomAt.current > 3000) return;
    clearTimeout(zoomTimer.current);
    const at = intervalRef.current;
    zoomTimer.current = setTimeout(() => setZoom((z) => ({ ...z, [at]: Math.round(w * 100) / 100 })), 1000);
  };
  useEffect(() => () => clearTimeout(zoomTimer.current), []);
  const keptZoom = Number(zoom[interval]) || 0;
  useEffect(() => {
    const ts = chartRef.current?.timeScale();
    if (!ts || !(keptZoom > 0) || Math.abs(ts.options().barSpacing - keptZoom) < 0.01) return;
    zoomSeen.current = keptZoom;
    ts.applyOptions({ barSpacing: keptZoom });
  }, [keptZoom, interval]);
  // What the trader does to zoom, so only their zoom is kept.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const mark = () => { userZoomAt.current = Date.now(); };
    box.addEventListener("wheel", mark, { passive: true, capture: true });
    box.addEventListener("pointerdown", mark, { capture: true });
    box.addEventListener("touchstart", mark, { passive: true, capture: true });
    return () => {
      box.removeEventListener("wheel", mark, { capture: true });
      box.removeEventListener("pointerdown", mark, { capture: true });
      box.removeEventListener("touchstart", mark, { capture: true });
    };
  }, []);
  // The +/- buttons (3 Dec: "I need a +/- zooming in and out in the chart").
  const zoomStep = (f) => {
    const ts = chartRef.current?.timeScale();
    if (!ts) return;
    userZoomAt.current = Date.now();
    ts.applyOptions({ barSpacing: Math.min(60, Math.max(0.5, ts.options().barSpacing * f)) });
  };

  // The futures replay's view (2 Dec, the owner, with a Bookmap picture: "a
  // line chart with liquidity and bubbles"): the candles, the price as a line,
  // or the order book as a heatmap under the line (heatmapLayer.js). A day's
  // book is CME's every order from Databento, priced first and bought only when
  // the trader orders it (at $5 a day or less, functions/terminal
  // "futuresDepth"), then read by the data job into an hour per file.
  // A picture of the chart, copied or saved (lib/chartShot.js).
  const [shotMenu, setShotMenu] = useState(false);
  const [shotSaid, setShotSaid] = useState("");
  const takeShot = async (how) => {
    setShotMenu(false);
    const chart = chartRef.current;
    if (!chart) return;
    const at = replayOn && replayCursor ? replayCursor : Math.floor(Date.now() / 1000);
    const iv = INTERVALS.find((x) => x.id === interval)?.label || interval;
    const when = new Date(at * 1000).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const pic = withHeader(chart.takeScreenshot(), { title: `${symbol} · ${iv} · ${when} New York${replayOn ? " · replay" : ""}` });
    const say = (t) => { setShotSaid(t); setTimeout(() => setShotSaid(""), 2500); };
    const blob = await pngOf(pic);
    if (!blob) { say("Not taken"); return; }
    if (how === "copy" && navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
      try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); say("Copied"); return; } catch { /* the browser refused: saved instead */ }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = shotName(symbol, iv, at);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    say(how === "copy" ? "Saved (copy refused)" : "Saved");
  };
  const cmeReplay = replayOn && crypto === "cme";
  const [chartView, setChartView] = useAccountSetting("replayview", { localKey: "dm.terminal.replayview", initial: () => "candles", clean: (v) => (["candles", "line", "heatmap"].includes(v) ? v : "candles") });
  const view = cmeReplay ? chartView : "candles";
  const [heatOpts, setHeatOpts] = useAccountSetting("heatmap", {
    localKey: "dm.terminal.heatmap", initial: () => ({ bright: 400, hide: 0, dom: true, bidask: true }),
    clean: (v) => ({ bright: Math.max(1, Number(v?.bright) || 400), hide: Math.max(0, Number(v?.hide) || 0), dom: v?.dom !== false, bidask: v?.bidask !== false })
  });
  const [heatOpen, setHeatOpen] = useState(false);
  useEffect(() => {
    const c = candlesRef.current;
    if (!c) return;
    const clear = "rgba(0, 0, 0, 0)";
    // Hidden, not removed: the price axis still fits the candles.
    c.applyOptions(view === "candles"
      ? { upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN }
      : { upColor: clear, downColor: clear, borderUpColor: clear, borderDownColor: clear, wickUpColor: clear, wickDownColor: clear });
    volumeRef.current?.applyOptions({ visible: view !== "heatmap" });
    // The grid would cross the heatmap.
    chartRef.current?.applyOptions({ grid: { vertLines: { visible: view !== "heatmap" }, horzLines: { visible: view !== "heatmap" } } });
    heatRef.current?.set({ view, opts: heatOpts });
  }, [view, heatOpts]);
  // The book's hours for the replay's moment: its own hour and the one before.
  const depthRef = useRef(new Map());
  const depthDayRef = useRef(new Map());
  const [depth, setDepth] = useState(null);
  const [depthOrder, setDepthOrder] = useState("");
  const [depthTick, setDepthTick] = useState(0);
  const depthKey = view === "heatmap" && replayCursor ? depthHours(replayCursor).map((h) => `${h.day}T${h.hour}`).join(",") : "";
  useEffect(() => {
    const heat = heatRef.current;
    if (!depthKey) { heat?.set({ hours: [] }); setDepth(null); return undefined; }
    let alive = true;
    let timer = null;
    const want = depthKey.split(",").map((k) => { const [day, hour] = k.split("T"); return { day, hour }; });
    const key = (w) => `${symbol}|${w.day}|${w.hour}`;
    const put = () => heat?.set({ hours: want.map((w) => depthRef.current.get(key(w))).filter((h) => h && h !== "none") });
    put();
    (async () => {
      const own = want.at(-1).day;
      let shown = null;
      for (const day of [...new Set(want.map((w) => w.day))]) {
        const hours = want.filter((w) => w.day === day && !depthRef.current.has(key(w))).map((w) => w.hour);
        const dayKey = `${symbol}|${day}`;
        const order = depthOrder === dayKey;
        let d = depthDayRef.current.get(dayKey);
        if (!hours.length && d?.status === "ready") { if (day === own) shown = d; continue; }
        const price = depthOrder === `price:${dayKey}`;
        if (!d || order || price || ["wanted", "working", "ready"].includes(d.status)) {
          const r = await invokeFunction("terminal", { action: "futuresDepth", symbol, day, hours, order, ...(price ? { mode: "price" } : {}) }).catch((e) => ({ data: { error: String(e?.message || e) } }));
          if (!alive) return;
          d = r?.data || { error: "The order book could not be read." };
          if (!d.error) depthDayRef.current.set(dayKey, d);
          if (order || price) setDepthOrder("");
        }
        if (d.status === "ready") {
          for (const h of hours) {
            const url = d.urls?.[h];
            if (!url) { depthRef.current.set(key({ day, hour: h }), "none"); continue; }
            try {
              const buf = await (await fetch(url)).arrayBuffer();
              depthRef.current.set(key({ day, hour: h }), await readDepthGz(buf));
            } catch {
              d = { ...d, error: `The book for ${day} ${h}:00 UTC could not be read.` };
            }
            if (!alive) return;
            put();
          }
        }
        if (day === own || !shown) shown = { ...d, day };
      }
      if (!alive) return;
      setDepth(shown);
      if (["wanted", "working"].includes(shown?.status)) timer = setTimeout(() => setDepthTick((n) => n + 1), 30000);
    })();
    return () => { alive = false; clearTimeout(timer); };
  }, [depthKey, symbol, depthOrder, depthTick]);
  const depthText = !depth ? "Reading the order book…"
    : depth.error ? depth.error
    : depth.status === "ready" ? "Order book: CME via Databento, every order, a snapshot a second · up to the replay's moment · point at a price for its size"
    : depth.status === "missing" ? `${depth.root}'s order book for ${depth.day} is not saved: nothing is bought by itself. Until then: the price as a line.`
    : depth.status === "priced" ? `${depth.root}'s order book for ${depth.day} costs $${Number(depth.usd).toFixed(2)} at Databento (bought once, kept for every replay after). Until then: the price as a line.`
    : depth.status === "wanted" || depth.status === "working" ? `Ordered ($${Number(depth.usd).toFixed(2)}): the book for ${depth.day} shows here once the data job has read it. Until then: the price as a line.`
    : depth.note || `The order book for ${depth.day} is not available.`;

  // What is on screen moves: a profile of it, or a running delta from it, is worked out again.
  const onScreenKinds = indicators.some((x) => !x.hidden && ((x.type === "vp" && x.params?.range === "visible") || (x.type === "cvd" && x.params?.reset === "visible")));
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !onScreenKinds) return undefined;
    const ts = chart.timeScale();
    const on = () => scheduleIndicators();
    ts.subscribeVisibleTimeRangeChange(on);
    return () => { try { ts.unsubscribeVisibleTimeRangeChange(on); } catch { /* chart gone */ } };
  }, [onScreenKinds, scheduleIndicators]);

  // Gamma on the chart (lib/gexChart.js): this chart reads its own symbol's
  // options (expiries within 30 days, as the screener) and draws the walls and
  // the flip that are switched on, on the live chart only (never over a
  // replay's past); read again every five minutes while the page shows.
  const [gex, setGex] = useState(null);
  const [gexMsg, setGexMsg] = useState("");
  const gexWanted = !crypto && !replayOn && !!accountId && !!symbol && (anyGexLine(gexLines) || gammaMenu);
  useEffect(() => {
    if (!gexWanted) return undefined;
    let alive = true;
    setGex((g) => (g && g.symbol === symbol ? g : null));
    const load = () => {
      setGexMsg((m) => m || "Reading the options…");
      invokeFunction("terminal", { action: "gex", accountId, symbol, days: 90, stockFeed })
        .then((r) => {
          if (!alive) return;
          if (r?.data?.error) { setGex(null); setGexMsg(r.data.error); return; }
          const g = chartGamma(r.data, Date.now());
          setGex(g);
          setGexMsg(g ? "" : `No ${symbol} options open within 30 days.`);
        })
        .catch((e) => { if (alive) setGexMsg(String(e?.message || e)); });
    };
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 5 * 60000);
    return () => { alive = false; clearInterval(t); };
  }, [gexWanted, accountId, symbol, stockFeed]);
  const gexMine = gex && gex.symbol === symbol ? gex : null;
  const gexLinesRef = useRef([]);
  useEffect(() => {
    const series = candlesRef.current;
    if (!series) return;
    for (const l of gexLinesRef.current) { try { series.removePriceLine(l); } catch { /* gone */ } }
    const color = { call: CALL, put: PUT, both: INK, flip: FLIP };
    gexLinesRef.current = replayOn ? [] : gexLineList(gexMine, gexLines).map((l) =>
      series.createPriceLine({ price: l.price, color: color[l.kind], title: l.title, lineStyle: LineStyle.Dashed, lineWidth: 1, axisLabelVisible: true }));
  }, [gexMine, gexLines, replayOn]);
  // A seconds interval, which cannot be replayed, becomes one minute.
  useEffect(() => {
    // A futures contract's seconds charts replay too, from its kept seconds (lib/futuresSecs.js).
    if (replayOn && !REPLAY_INTERVALS.includes(interval) && !(crypto === "cme" && isSeconds(interval))) onInterval("1Min");
  }, [replayOn, interval, onInterval, crypto]);

  // Each indicator starts as the person last saved it (Save as default), kept with the account.
  const [indDefaults, setIndDefaults] = useAccountSetting("inddefaults", { localKey: "dm.terminal.inddefaults", initial: () => ({}), clean: (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) });
  const addIndicator = (type, params = null) => {
    const used = indicators.filter((x) => INDICATORS[x.type].pane === "price").map((x) => x.color);
    // A channel's legend mark in its line's orange.
    const color = type === "sdc" ? "#d97706" : LINE_COLORS.find((c) => !used.includes(c)) || LINE_COLORS[0];
    const id = newId();
    const [made] = cleanIndicators([{ id, type, color, params: params || { ...defaultParams(type), ...(indDefaults[type] || {}) } }]);
    if (!made) return null;
    // At the limit nothing is added, rather than kept on screen and dropped on the next read.
    if (indicators.length >= MAX_INDICATORS) { window.alert(`A chart holds up to ${MAX_INDICATORS} indicators. Delete one to add another.`); return null; }
    setIndicators((list) => [...list, made]);
    return id;
  };
  const [indWin, setIndWin] = useState(null);
  const removeIndicator = (id) => setIndicators((list) => list.filter((x) => x.id !== id));
  const toggleIndicator = (id) => setIndicators((list) => list.map((x) => (x.id === id ? { ...x, hidden: !x.hidden } : x)));

  // Price alerts set from the chart's menu (the page watches them): dotted amber lines.
  const alertLinesRef = useRef([]);
  const alertWire = JSON.stringify(alerts || []);
  useEffect(() => {
    const series = candlesRef.current;
    if (!series) return;
    for (const l of alertLinesRef.current) { try { series.removePriceLine(l); } catch { /* gone */ } }
    alertLinesRef.current = replayOn ? [] : JSON.parse(alertWire).map((a) =>
      series.createPriceLine({ price: a.price, color: "#d97706", title: "Alert", lineStyle: LineStyle.Dotted, lineWidth: 1, axisLabelVisible: true }));
  }, [alertWire, replayOn, state.count]);

  // The chart's right-click menu (1 Dec, the owner's approved design), or a
  // long press on a phone: what is under the pointer first (a big trade, the
  // volume profile, an alert line), then the price there (orders open the
  // ticket at it, nothing is sent before it is confirmed; the stop or target
  // moved waits as not sent), then the chart's own.
  const settingsOf = (type) => indicators.find((x) => x.type === type);
  const [menuAt, setMenuAt] = useState(null);
  const closeMenu = useCallback(() => setMenuAt(null), []);
  // What a right-click lands on, in order: a drawing, a big trade, an
  // indicator's line (or its pane), the volume profile, an alert line; else
  // the chart itself. Each gets its own short menu, as on any platform.
  // The indicator under a point of the chart, as TradingView finds it (3 Dec,
  // the owner: "when I click right on any indicator, I can change in it"): a
  // line within a few pixels, along the stretch between two candles (the
  // pointer is rarely on a candle's exact centre, and a line's value was
  // looked up only there, so a right-click on a line found nothing); a big
  // trade's bubble; the volume profile; anywhere in an indicator's own pane.
  const indicatorAt = (x, y) => {
    const chart = chartRef.current;
    const series = candlesRef.current;
    const box = boxRef.current;
    if (!chart || !series || !box) return null;
    const panes = chart.panes();
    const h0 = panes[0]?.getHeight() ?? box.clientHeight;
    if (y > h0) {
      let top = h0;
      let at = 0;
      for (let i = 1; i < panes.length; i++) { const h = panes[i].getHeight(); if (y >= top && y <= top + h + 2) { at = i; break; } top += h + 1; }
      let n = 0;
      return indSeriesRef.current.find(({ ind }) => INDICATORS[ind.type].pane === "own" && ++n === at)?.ind || null;
    }
    const bubble = bubbleRef.current?.hit(x, y) || null;
    if (bubble && settingsOf("bubbles")) return settingsOf("bubbles");
    const times = timesRef.current;
    const logical = logicalAtX(chart.timeScale(), x);
    if (logical !== null && times.length) {
      const i = Math.max(0, Math.min(times.length - 1, Math.floor(logical)));
      const j = Math.min(times.length - 1, i + 1);
      const f = Math.max(0, Math.min(1, logical - i));
      const yOf = (points, t) => {
        const v = valueAt(points, t);
        return typeof v === "number" && Number.isFinite(v) ? series.priceToCoordinate(v) : null;
      };
      let best = null;
      for (const { ind } of indSeriesRef.current) {
        if (INDICATORS[ind.type].pane !== "price") continue;
        for (const points of indDataRef.current[ind.id] || []) {
          if (!Array.isArray(points)) continue;
          const a = yOf(points, times[i]);
          const b = yOf(points, times[j]);
          const yy = a !== null && b !== null ? a + (b - a) * f : a ?? b;
          if (yy === null) continue;
          // A steep stretch: near anywhere between its two ends counts.
          const lo = a !== null && b !== null ? Math.min(a, b) : yy;
          const hi = a !== null && b !== null ? Math.max(a, b) : yy;
          const d = Math.min(Math.abs(yy - y), y >= lo && y <= hi && Math.abs(hi - lo) > 8 ? 0 : Infinity);
          if (d <= 7 && (!best || d < best.d)) best = { ind, d };
        }
      }
      if (best) return best.ind;
    }
    if (profileRef.current?.hit(x, y) && settingsOf("vp")) return settingsOf("vp");
    return null;
  };
  indAtRef.current = indicatorAt;
  openSettingsRef.current = (id) => setIndWin({ startId: id });
  const openMenu = (clientX, clientY, forced = null) => {
    const chart = chartRef.current;
    const series = candlesRef.current;
    const box = boxRef.current;
    if (!chart || !series || !box) return;
    if (forced) { setMenuAt({ x: clientX, y: clientY, ...forced }); return; }
    const r = box.getBoundingClientRect();
    const x = clientX - r.left;
    const y = clientY - r.top;
    const logical = logicalAtX(chart.timeScale(), x);
    const time = logical === null ? null : logicalToTime(timesRef.current, logical, stepRef.current);
    // A drawing, in whichever pane: its menu.
    const onDrawing = drawingAt(x, y);
    if (onDrawing) {
      const at = onDrawing.where;
      setMenuAt({ x: clientX, y: clientY, price: at.series.coordinateToPrice(y - at.top), time, candle: null, drawing: drawingsRef.current.find((d) => d.id === onDrawing.hit.id) });
      return;
    }
    // A lower pane: its indicator.
    const h0 = chart.panes()[0]?.getHeight() ?? box.clientHeight;
    if (y > h0) {
      const own = indicatorAt(x, y);
      setMenuAt(own ? { x: clientX, y: clientY, ind: own } : { x: clientX, y: clientY, pane: true });
      return;
    }
    const raw = series.coordinateToPrice(y);
    if (raw === null) return;
    const price = Number(Number(raw).toFixed(Math.abs(raw) >= 1 ? 2 : 4));
    // The candle under the pointer, by its start (an anchored VWAP starts there).
    const n = timesRef.current.length;
    const candle = logical === null || !n ? null : timesRef.current[Math.max(0, Math.min(n - 1, Math.round(logical)))];
    const base = { x: clientX, y: clientY, price, time, candle };
    // An indicator's line, a big trade (the Big trades indicator's) or the volume profile: its own menu.
    const ind = indicatorAt(x, y);
    if (ind) { setMenuAt({ ...base, ind }); return; }
    const alert = (alerts || []).find((a) => { const ay = series.priceToCoordinate(a.price); return ay !== null && Math.abs(ay - y) < 7; });
    if (alert) { setMenuAt({ ...base, alert }); return; }
    setMenuAt(base);
  };
  const pressHold = longPress((cx, cy) => openMenu(cx, cy));
  const indicatorMenu = (ind) => [
    { head: indicatorLabel(ind) },
    { label: "Settings…", hint: "double-click", run: () => setIndWin({ startId: ind.id }) },
    { label: ind.hidden ? "Show" : "Hide", run: () => toggleIndicator(ind.id) },
    { label: "Copy", run: () => addIndicator(ind.type, ind.params) },
    { label: "Save these settings as the default", run: () => setIndDefaults((d) => ({ ...d, [ind.type]: ind.params })) },
    "-",
    { label: "Remove", tone: "sell", run: () => removeIndicator(ind.id) }
  ];
  // Every indicator on the chart, each with its own menu (TradingView's object tree, from the right-click).
  const indicatorList = () => (indicators.length ? [{
    label: `Indicators on this chart (${indicators.length})`,
    sub: indicators.map((x) => ({ label: `${indicatorLabel(x)}${x.hidden ? " (hidden)" : ""}`, sub: indicatorMenu(x).slice(1) }))
  }] : []);
  const menuItems = () => {
    if (!menuAt) return [];
    const { price, time, candle, alert, drawing, ind, pane } = menuAt;
    if (ind) return indicatorMenu(ind);
    if (drawing) {
      return [
        { head: TOOLS.find((t) => t.id === drawing.type)?.label || "Drawing" },
        { label: "Delete", tone: "sell", run: () => { commit(drawingsRef.current.filter((d) => d.id !== drawing.id)); select(null); } }
      ];
    }
    if (alert) {
      return [{ head: `Alert at ${px(alert.price)}` }, { label: "Remove alert", tone: "sell", run: () => onChartAction?.({ kind: "unalert", price: alert.price }) }];
    }
    if (pane) return [{ label: "Add indicator…", run: () => setIndWin({ startId: null }) }, ...indicatorList()];
    const at = px(price);
    const live = !replayOn && onChartAction;
    const hasPosition = onLineMove && (tradeLines || []).some((l) => l.id === "stop");
    return [
      { head: at },
      live && {
        label: `Trade at ${at}`, sub: [
          { label: `Buy limit ${at}`, tone: "buy", run: () => onChartAction({ kind: "order", side: "buy", type: "limit", price }) },
          { label: `Sell limit ${at}`, tone: "sell", run: () => onChartAction({ kind: "order", side: "sell", type: "limit", price }) },
          { label: `Buy stop ${at}`, run: () => onChartAction({ kind: "order", side: "buy", type: "stop", price }) },
          { label: `Sell stop ${at}`, run: () => onChartAction({ kind: "order", side: "sell", type: "stop", price }) },
          hasPosition && "-",
          hasPosition && { label: `Move my stop to ${at}`, run: () => onLineMove({ id: "stop" }, price) },
          hasPosition && { label: `Move my target to ${at}`, run: () => onLineMove({ id: "target" }, price) }
        ]
      },
      live && { label: `Add alert at ${at}`, run: () => onChartAction({ kind: "alert", price }) },
      time !== null && { label: `Horizontal line at ${at}`, run: () => commit([...drawingsRef.current, { id: newId(), type: "hline", points: [{ time, price }], color: colorRef.current }]) },
      time !== null && {
        label: "Anchored VWAP from this candle", run: () => {
          const av = settingsOf("avwap");
          if (av) setIndicators((list) => cleanIndicators(list.map((x) => (x.id === av.id ? { ...x, hidden: false, params: { ...x.params, anchor: "pick", at: candle ?? time } } : x))));
          else addIndicator("avwap", { ...defaultParams("avwap"), ...(indDefaults.avwap || {}), anchor: "pick", at: candle ?? time });
        }
      },
      "-",
      { label: "Add indicator…", run: () => setIndWin({ startId: null }) },
      ...indicatorList(),
      { label: "Reset chart", run: () => { fitScales(); chartRef.current?.timeScale().scrollToRealTime(); setFitted(true); } },
      { label: `Copy price ${at}`, run: () => { navigator.clipboard?.writeText(at).catch(() => {}); } }
    ];
  };

  // The legend's figures at a moment: the candle, and each shown indicator's values.
  const readLegend = useCallback((t) => {
    const got = legendBar(barsRef.current, t);
    if (!got) return null;
    const values = {};
    for (const { ind, colors } of indSeriesRef.current) {
      // The delta dots: each row's timeframe, in its dot's colour at that candle.
      if (ind.type === "ddots") {
        const names = [ind.params?.t1, ind.params?.t2, ind.params?.t3, ind.params?.t4, ind.params?.t5].map(dotName);
        values[ind.id] = (indDataRef.current[ind.id] || []).map((points, i) => {
          const pt = points.find((q) => q.time === got.bar.time);
          return { value: pt ? names[i] : null, color: pt?.color || colors[i] };
        });
        continue;
      }
      values[ind.id] = (indDataRef.current[ind.id] || []).map((points, i) => ({ value: valueAt(points, got.bar.time), color: colors[i] }));
    }
    return { ...got, values };
  }, []);

  // The note's words saved; an empty note is removed rather than left blank.
  const finishText = (keep) => {
    if (!editing) return;
    const text = keep ? editing.value.trim() : (drawingsRef.current.find((d) => d.id === editing.id)?.text || "");
    commit(text
      ? drawingsRef.current.map((d) => (d.id === editing.id ? { ...d, text } : d))
      : drawingsRef.current.filter((d) => d.id !== editing.id));
    setEditing(null);
  };

  const pickColor = (c) => {
    colorRef.current = c;
    setColorState(c);
    if (selectedRef.current) commit(drawingsRef.current.map((d) => (d.id === selectedRef.current ? { ...d, color: c } : d)));
  };
  const removeSelected = () => {
    if (!selectedRef.current) return;
    commit(drawingsRef.current.filter((d) => d.id !== selectedRef.current));
    select(null);
  };
  const clearAll = () => {
    if (!confirmClear) { setConfirmClear(true); return; }
    commit([]);
    select(null);
    setConfirmClear(false);
  };
  const toolInHand = TOOLS.find((t) => t.id === tool);
  const kinds = crypto ? EVENT_KINDS.filter((k) => k.id !== "earnings") : EVENT_KINDS;
  const upcoming = nextOfEach([...ECON, ...earnings.list]);
  const earningsNote = earnings.sources
    ? earnings.sources.sec ? "Past earnings are the company's results filings with the SEC (8-K Item 2.02), with their time of day. "
      : earnings.list.length ? "Earnings dates from the earnings calendar. " : `No earnings on record for ${symbol}${earnings.sources.secNote ? ` (${earnings.sources.secNote})` : ""}. `
    : "";
  const btn = (on) => `rounded p-1 ${on ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 px-2 py-1.5">
        {label && (
          <button type="button" onClick={() => onSearch?.()}
            className={`mr-1 rounded px-1.5 py-0.5 text-xs font-bold ${active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
            title={`${active ? "The active chart: the watchlist, ticket and replay bar act on it." : "Make it the active chart."} Click to chart another symbol here.`}>{symbol} ▾</button>
        )}
        {(!compact || phone) && INTERVALS.filter((i) => i.quick).map((i) => (
          <button
            key={i.id}
            type="button"
            onClick={() => onInterval(i.id)}
            className={`rounded px-2 py-0.5 text-xs font-medium ${interval === i.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
          >
            {i.label}
          </button>
        ))}
        {/* Every interval, from 5 seconds to a month. */}
        <select value={interval} onChange={(e) => onInterval(e.target.value)} title="All intervals"
          className={`rounded border px-1 py-0.5 text-xs ${INTERVALS.find((i) => i.id === interval)?.quick ? "border-slate-200 text-slate-600" : "border-slate-900 bg-slate-900 text-white"}`}>
          {["Seconds", "Minutes", "Hours", "Days"].map((g) => (
            <optgroup key={g} label={g}>
              {INTERVALS.filter((i) => i.group === g).map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
            </optgroup>
          ))}
        </select>
        {replayOn && crypto === "cme" && (
          <button type="button" onClick={() => setStateOn(!stateOn)} aria-pressed={stateOn}
            title="Market state: who is in control, the odds that changes, the levels to watch and what to watch next, from the saved CME trades"
            className={`rounded px-2 py-0.5 text-xs font-medium ${stateOn ? "bg-blue-700 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-100"}`}>State</button>
        )}
        {/* On a phone the hours switch stays in the first row (27 Nov, the owner:
            "Is the extended hours chart in the phone version, I can't get it"). */}
        {phone && !crypto && !["1Day", "1Week", "1Month"].includes(interval) && (
          <button type="button" onClick={() => setSession(session === "regular" ? "all" : "regular")} aria-pressed={session === "all"}
            className={`rounded px-2 py-0.5 text-xs font-medium ${session === "all" ? "bg-slate-900 text-white" : "border border-slate-200 text-slate-600"}`}>
            {session === "all" ? "Ext hours" : "Reg hours"}
          </button>
        )}
        {phone && (
          <button type="button" onClick={() => setPhoneTools((v) => !v)} aria-expanded={phoneTools}
            className={`ml-auto rounded px-2 py-0.5 text-xs font-medium ${phoneTools ? "bg-slate-900 text-white" : "border border-slate-200 text-slate-600"}`}>Tools</button>
        )}
        {phone && phoneTools && <div className="h-0 basis-full" />}
        {(!phone || phoneTools) && (<>
        {!crypto && !["1Day", "1Week", "1Month"].includes(interval) && compact && !phone && (
          <button type="button" onClick={() => setSession(session === "regular" ? "all" : "regular")} title={session === "regular" ? "Regular hours (9:30 to 16:00 New York). Click for all hours." : "All hours, pre-market and after hours shaded. Click for regular hours."}
            className="rounded border border-slate-200 px-1 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100">{session === "regular" ? "Reg" : "All"}</button>
        )}
        {!crypto && !["1Day", "1Week", "1Month"].includes(interval) && !compact && (
          <div className="ml-1 flex rounded border border-slate-200 text-[11px]" role="group" aria-label="Trading hours">
            {[["regular", "Regular hours"], ["all", "All hours"]].map(([id, name]) => (
              <button key={id} type="button" onClick={() => setSession(id)} title={id === "regular" ? "9:30 to 16:00 New York" : "Pre-market (from 4:00) and after hours (to 20:00), shaded"}
                className={`px-1.5 py-0.5 ${session === id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{name}</button>
            ))}
          </div>
        )}
        <div className="relative">
          <button type="button" onClick={() => setShotMenu((v) => !v)} title="A picture of this chart: copy it or save it" aria-label="Chart picture" aria-expanded={shotMenu}
            className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${shotMenu ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
            <Camera className="h-3.5 w-3.5" />{shotSaid || ""}
          </button>
          {shotMenu && (
            <div className="absolute left-0 top-full z-40 mt-1 w-44 rounded-md border border-slate-200 bg-white p-1 text-[12px] shadow-lg">
              <button type="button" onClick={() => takeShot("copy")} className="block w-full rounded px-2 py-1 text-left hover:bg-slate-100">Copy picture</button>
              <button type="button" onClick={() => takeShot("save")} className="block w-full rounded px-2 py-1 text-left hover:bg-slate-100">Save picture (PNG)</button>
            </div>
          )}
        </div>
        <div className="relative ml-1">
          <button type="button" onClick={() => setIndWin({ startId: null })} title="Indicators and their settings" className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${indWin ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
            <Activity className="h-3.5 w-3.5" />{indicators.length ? ` (${indicators.length})` : ""}
          </button>
          <IndicatorWindow open={!!indWin} startId={indWin?.startId || null} onClose={() => setIndWin(null)} indicators={indicators}
            onChange={(list) => setIndicators(cleanIndicators(list))} onAdd={addIndicator} phone={phone}
            onDefaults={(type, params) => setIndDefaults((d) => ({ ...d, [type]: params }))} />
        </div>
        <div className="relative">
          <button type="button" onClick={onReplayButton} title={replayOn ? "Leave the replay" : "Replay the charts from a past date, for practice"}
            className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${replayOn ? "bg-amber-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
            <History className="h-3.5 w-3.5" />{replayOn ? "Exit replay" : "Replay"}
          </button>
        </div>
        {cmeReplay && (
          <div className="flex items-center overflow-hidden rounded border border-slate-200">
            {[["candles", "Candles"], ["line", "Line"], ["heatmap", "Heatmap"]].map(([id, text]) => (
              <button key={id} type="button" onClick={() => setChartView(id)}
                className={`px-1.5 py-0.5 text-[11px] ${view === id ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{text}</button>
            ))}
            {view === "heatmap" && (
              <button type="button" onClick={() => setHeatOpen((v) => !v)} title="Heatmap settings"
                className={`px-1 py-0.5 ${heatOpen ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-100"}`}><Settings2 className="h-3.5 w-3.5" /></button>
            )}
          </div>
        )}
        <div className="relative">
          <button type="button" onClick={() => setTradesMenu((v) => !v)} title="Your buys, sells and position lines on the chart: show or hide them"
            className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${tradesMenu ? "bg-slate-900 text-white" : !marks.arrows && !marks.lines ? "text-slate-400 line-through hover:bg-slate-100" : "text-slate-600 hover:bg-slate-100"}`}>
            <ArrowUpDown className="h-3.5 w-3.5" />
          </button>
          {tradesMenu && (
            <div className="absolute left-0 z-30 mt-1 w-64 rounded-md border border-slate-200 bg-white p-2 text-xs shadow-lg">
              <div className="mb-1 flex items-center gap-2">
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Your trades on the chart</span>
                <button type="button" className="ml-auto text-[11px] text-slate-600 hover:underline" onClick={() => changeMarks({ arrows: true, labels: true, lines: true })}>All</button>
                <button type="button" className="text-[11px] text-slate-600 hover:underline" onClick={() => changeMarks({ arrows: false, labels: false, lines: false })}>None</button>
              </div>
              {[["arrows", "Buy and sell arrows"], ["labels", "Their labels (B 10 @ 3.04)"], ["lines", "Position, stop and take-profit lines (replay)"]].map(([k, name]) => (
                <label key={k} className={`flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-slate-50 ${k === "labels" && !marks.arrows ? "text-slate-400" : "text-slate-700"}`}>
                  <input type="checkbox" checked={marks[k]} disabled={k === "labels" && !marks.arrows} onChange={(e) => changeMarks({ ...marks, [k]: e.target.checked })} />
                  {name}
                </label>
              ))}
              <p className="mt-1 border-t border-slate-100 pt-1 text-[10px] leading-snug text-slate-500">Hidden from every chart; your orders and positions are untouched.</p>
            </div>
          )}
        </div>
        <div className="relative">
          <button type="button" onClick={() => setEventsMenu((v) => !v)} title="Earnings and economic releases on the chart"
            className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${eventsMenu ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
            <CalendarDays className="h-3.5 w-3.5" />{shown.length ? kinds.filter((k) => shown.includes(k.id)).length : ""}
          </button>
          {eventsMenu && (
            <div className="absolute left-0 z-30 mt-1 w-80 rounded-md border border-slate-200 bg-white p-2 text-xs shadow-lg">
              <div className="mb-1 flex items-center gap-2">
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Show on the chart</span>
                <button type="button" className="ml-auto text-[11px] text-slate-600 hover:underline" onClick={() => setShown(kinds.map((k) => k.id))}>All</button>
                <button type="button" className="text-[11px] text-slate-600 hover:underline" onClick={() => setShown([])}>None</button>
              </div>
              {kinds.map((k) => {
                const next = upcoming[k.id];
                return (
                  <label key={k.id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-slate-50">
                    <input type="checkbox" checked={shown.includes(k.id)} onChange={(e) => setShown((list) => (e.target.checked ? [...list, k.id] : list.filter((x) => x !== k.id)))} />
                    <span className="w-9 shrink-0 rounded px-1 text-center text-[9px] font-bold text-white" style={{ backgroundColor: k.color }}>{k.label}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-700" title={k.name}>{k.name}</span>
                    <span className="shrink-0 text-[10px] tabular-nums text-slate-400">{next ? `next ${new Date(next.time * 1000).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" })}` : ""}</span>
                  </label>
                );
              })}
              <p className="mt-1 border-t border-slate-100 pt-1 text-[10px] leading-snug text-slate-500">
                {crypto ? "Coins have no earnings; the economic releases move them too. " : earningsNote}
                Release dates are the agencies&apos; published schedules (Fed, BLS, BEA, Census, ISM), New York time. Hover a badge for details; hollow means still to come.
              </p>
            </div>
          )}
        </div>
        {!crypto && onGexLines && (
          <div className="relative">
            <button type="button" onClick={() => setGammaMenu((v) => !v)} title="Gamma on the chart: the call wall, put wall and zero-gamma flip; show or hide them"
              className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${gammaMenu ? "bg-slate-900 text-white" : !anyGexLine(gexLines) ? "text-slate-400 line-through hover:bg-slate-100" : "text-slate-600 hover:bg-slate-100"}`}>
              <Magnet className="h-3.5 w-3.5" />
              {gexMine && anyGexLine(gexLines) && !replayOn && (
                <span title={`${gexMine.net >= 0 ? "Positive" : "Negative"} gamma${gexMine.hedge !== null ? `; hedging ${hedgePct(gexMine.hedge)} of a normal day's dollar volume per 1% move` : ""}`}
                  className={`rounded px-1 text-[9px] font-bold tabular-nums ${gexMine.net >= 0 ? "bg-blue-50 text-blue-800" : "bg-rose-50 text-rose-800"}`}>
                  {gexMine.hedge !== null ? hedgePct(gexMine.hedge) : gexMine.net >= 0 ? "+" : "−"}
                </span>
              )}
            </button>
            {gammaMenu && (
              <div className="absolute left-0 z-30 mt-1 w-72 rounded-md border border-slate-200 bg-white p-2 text-xs shadow-lg">
                <div className="mb-1 flex items-center gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Gamma on the chart</span>
                  <button type="button" className="ml-auto text-[11px] text-slate-600 hover:underline" onClick={() => onGexLines({ call: true, put: true, flip: true })}>All</button>
                  <button type="button" className="text-[11px] text-slate-600 hover:underline" onClick={() => onGexLines({ call: false, put: false, flip: false })}>None</button>
                </div>
                {GEX_LINE_KINDS.map(([k, name]) => {
                  const price = gexMine ? (k === "call" ? gexMine.callWall : k === "put" ? gexMine.putWall : gexMine.flip) : null;
                  return (
                    <label key={k} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-slate-50">
                      <input type="checkbox" checked={gexLines?.[k] === true} onChange={(e) => onGexLines({ ...gexLines, [k]: e.target.checked })} />
                      <span className="h-0.5 w-4 shrink-0" style={{ backgroundColor: k === "call" ? CALL : k === "put" ? PUT : FLIP }} />
                      <span className="min-w-0 flex-1 text-slate-700">{name}</span>
                      <span className="tabular-nums text-slate-900">{price !== null && price !== undefined ? gexAt(price) : "—"}</span>
                      <span className="w-11 shrink-0 text-right text-[10px] tabular-nums text-slate-400">{price !== null && price !== undefined ? gexDist(price, gexMine.spot) : ""}</span>
                    </label>
                  );
                })}
                {gexMine && (
                  <div className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t border-slate-100 pt-1.5 tabular-nums">
                    <span className="text-slate-500">Net gamma</span>
                    <span className="text-right"><b className={gexMine.net >= 0 ? "text-blue-800" : "text-rose-700"}>{gexMine.net >= 0 ? "Positive" : "Negative"}</b> · {money(gexMine.net)} per 1%</span>
                    <span className="text-slate-500">Hedge vs volume</span>
                    <span className="text-right">{gexMine.hedge !== null ? `${hedgePct(gexMine.hedge)} of a day's $ volume` : "—"}</span>
                  </div>
                )}
                <p className="mt-1 border-t border-slate-100 pt-1 text-[10px] leading-snug text-slate-500">
                  {replayOn ? "Hidden in a replay: these are today's levels, not the past's. " : gexMsg ? `${gexMsg} ` : ""}
                  Expiries within 30 days, as the Scanner{gexMine?.at ? `; read ${new Date(gexMine.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}, again every 5 minutes` : ""}. Positive gamma tends to damp moves, negative to add to them.
                </p>
              </div>
            )}
          </div>
        )}
        {/* The drawing tools behind one button (1 Nov: "the chart itself,
            it's noisy"), open while one is in hand or chosen. */}
        <button type="button" title="Drawing tools" aria-label="Drawing tools" aria-expanded={toolsOpen} onClick={() => setToolsOpen((v) => !v)}
          className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${toolsOpen || tool !== "cursor" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
          <Pencil className="h-3.5 w-3.5" />{drawings.length ? drawings.length : ""}
        </button>
        {(toolsOpen || tool !== "cursor" || selected) && (
          <>
        <span className="mx-1 h-4 w-px bg-slate-200" />
        <button type="button" title="Pointer: select, move and delete drawings" className={btn(tool === "cursor")} onClick={() => setTool("cursor")}>
          <MousePointer2 className="h-3.5 w-3.5" />
        </button>
        {TOOLS.map((t) => {
          const Icon = ICONS[t.id];
          return (
            <button key={t.id} type="button" title={t.label} aria-label={t.label} className={btn(tool === t.id)} onClick={() => setTool(tool === t.id ? "cursor" : t.id)}>
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
        {/* Colours when there is something to colour: a tool in hand or a drawing selected. */}
        {(tool !== "cursor" || selected) && <span className="mx-1 h-4 w-px bg-slate-200" />}
        {(tool !== "cursor" || selected) && COLORS.map((c) => (
          <button key={c} type="button" title="Colour" aria-label={`Colour ${c}`} onClick={() => pickColor(c)}
            className={`h-3.5 w-3.5 rounded-full ${color === c ? "ring-2 ring-slate-400 ring-offset-1" : ""}`} style={{ backgroundColor: c }} />
        ))}
        <button type="button" title="Delete the selected drawing (Delete key)" disabled={!selected} className={`${btn(false)} disabled:opacity-30`} onClick={removeSelected}>
          <Trash2 className="h-3.5 w-3.5" />
        </button>
        <button type="button" title={`Remove every drawing on ${symbol}`} disabled={!drawings.length} onClick={clearAll}
          className={`flex items-center gap-1 rounded px-1 py-0.5 text-[11px] disabled:opacity-30 ${confirmClear ? "bg-rose-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
          <Eraser className="h-3.5 w-3.5" />{confirmClear ? `Clear ${drawings.length}?` : ""}
        </button>
          </>
        )}
        </>)}
        <span className={`ml-auto text-[11px] text-slate-400 ${!toolInHand && !state.loading ? "hidden" : ""}`} title={crypto && !(STEP[interval] < 60) ? "Alpaca builds crypto candles from trades and, between trades, from the bid/ask midpoint, so a candle can move when nothing traded; time & sales lists actual trades only." : undefined}>
          {toolInHand ? `${toolInHand.label}: ${toolInHand.points === 1 ? "click to place" : drafting ? "click the second point" : "click the first point"} · Esc to cancel`
            : state.loading ? "Reading bars…" : state.error ? "" : `${state.count} bars · ${replayOn ? (crypto === "cme" ? "replay, CME via Databento (front contract)" : crypto ? "replay, Alpaca crypto" : "replay, consolidated tape") : STEP[interval] < 60 ? "built from trades" : crypto ? "Alpaca crypto: trades and midpoints" : `${stockFeed === "delayed" ? "every exchange to 15 min ago" : "IEX"}${liveSource === "eodhd" ? " · live: EODHD" : ""}`}`}
        </span>
      </div>
      {state.error && <p className="px-3 py-2 text-xs text-rose-700">{state.error}</p>}
      {flowNote && (flowKinds.length > 0 || stateHere) && (
        <p className="flex flex-wrap items-center gap-2 px-3 py-1 text-[11px] text-slate-500">
          <span>Order flow: {flowNote}</span>
          {futGap && futOnRef.current && (futGap.status === "missing" || futGap.status === "pricing") && (
            <button type="button" onClick={futGapPrice} disabled={futGap.status === "pricing"} className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-slate-700 hover:bg-slate-100 disabled:opacity-50">
              {futGap.status === "pricing" ? "Checking…" : "Check price"}</button>
          )}
          {futGap && futOnRef.current && (futGap.status === "priced" || futGap.status === "buying") && (
            <button type="button" onClick={futGapBuy} disabled={futGap.status === "buying"} className="rounded bg-slate-800 px-1.5 py-0.5 text-white hover:bg-slate-700 disabled:opacity-50">
              {futGap.status === "buying" ? "Buying…" : `Buy from Databento ($${Object.values(futGap.usd || {}).reduce((a, b) => a + Number(b), 0).toFixed(2)})`}</button>
          )}
          {futGap?.error && <span className="text-rose-700">{futGap.error}</span>}
        </p>
      )}
      {view === "heatmap" && heatOpen && (
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-3 py-1.5 text-[11px] text-slate-700">
          <label className="flex items-center gap-1" title="The size, in contracts, drawn in the deepest red; less is bluer">Brightest at
            <input type="number" min="1" value={heatOpts.bright} onChange={(e) => setHeatOpts({ ...heatOpts, bright: Math.max(1, Number(e.target.value) || 1) })}
              className="w-16 rounded border border-slate-300 px-1 py-0.5" /> contracts</label>
          <label className="flex items-center gap-1" title="Resting sizes under this are not drawn">Hide under
            <input type="number" min="0" value={heatOpts.hide} onChange={(e) => setHeatOpts({ ...heatOpts, hide: Math.max(0, Number(e.target.value) || 0) })}
              className="w-16 rounded border border-slate-300 px-1 py-0.5" /></label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={heatOpts.dom} onChange={(e) => setHeatOpts({ ...heatOpts, dom: e.target.checked })} />Book on the right</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={heatOpts.bidask} onChange={(e) => setHeatOpts({ ...heatOpts, bidask: e.target.checked })} />Best bid and ask lines</label>
        </div>
      )}
      {view === "heatmap" && (
        <p className="flex flex-wrap items-center gap-2 px-3 py-1 text-[11px] text-slate-500">
          <span>{depthText}</span>
          {depth?.status === "missing" && (
            <button type="button" onClick={() => setDepthOrder(`price:${symbol}|${depth.day}`)} disabled={!!depthOrder}
              className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-slate-700 hover:bg-slate-100 disabled:opacity-50">Check price</button>
          )}
          {depth?.status === "priced" && (
            <button type="button" onClick={() => setDepthOrder(`${symbol}|${depth.day}`)} disabled={!!depthOrder}
              className="rounded bg-slate-800 px-1.5 py-0.5 text-white hover:bg-slate-700 disabled:opacity-50">Order this day's book (${Number(depth.usd).toFixed(2)})</button>
          )}
        </p>
      )}
      {stateHere && <MarketStateLine s={marketState.s} note={marketState.note} open={cardsOpen} onOpen={() => (phone ? setPhoneCards(!phoneCards) : setStateOpen(!stateOpen))} />}
      {state.loading && replayOn && crypto === "cme" && (
        <p className="px-3 py-2 text-xs text-amber-800">Reading the saved CME candles for {symbol}…</p>
      )}
      {!state.loading && !state.error && state.count === 0 && rawRef.current.length > 0 && (
        <p className="px-3 py-2 text-xs text-slate-600">
          None of these candles fall in regular hours (9:30 to 16:00 New York). Switch to All hours to see them.
        </p>
      )}
      {/* Shrinks to the room left, so the time axis is never cut off below
          the replay bar (it was, at a fixed 260 pixels). */}
      <div className="flex min-h-0 flex-1">
      <div className={`relative min-w-0 flex-1 ${compact ? "min-h-[90px]" : "min-h-[160px]"}`}
        onContextMenu={(e) => { e.preventDefault(); openMenu(e.clientX, e.clientY); }} {...(TOUCH ? pressHold : {})}>
        <ContextMenu at={menuAt} items={menuItems()} onClose={closeMenu} />
        <div ref={boxRef} className={`absolute inset-0 ${tool !== "cursor" ? "cursor-crosshair" : ""}`} />
        {/* Each pane's maximize button, at its top right by the price axis; with one maximized, its restore. */}
        {paneBoxes.length > 1 && paneBoxes.filter((b) => b.height >= 24 && (!maxPane || b.key === maxPane)).map((b) => (
          <button key={b.key} type="button" onClick={() => setMaxPane(maxPane ? null : b.key)}
            title={maxPane ? "Restore all panes (Esc)" : b.key === "price" ? "Maximize the price pane" : "Maximize this pane"}
            aria-label={maxPane ? "Restore all panes" : b.key === "price" ? "Maximize the price pane" : "Maximize this pane"}
            className="absolute z-10 flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white/90 text-slate-500 shadow-sm hover:bg-slate-100 hover:text-slate-800"
            style={{ top: b.top + (b.key === "price" ? 30 : 4), right: (b.axis || 0) + 6 }}>
            {maxPane ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        ))}
        {/* The phone's position, exits and orders, with handles to drag them (TradeLines.jsx). */}
        {tradeLines && !replayOn && onLineMove && <TradeLines series={candlesRef} box={boxRef} lines={tradeLines} onMove={onLineMove} />}
        {replayOn && replayHandles && <TradeLines series={candlesRef} box={boxRef} lines={replayHandles} onMove={moveReplayLine} menuFor={targetMenu} openNow={tpOpen} />}
        <div className="absolute bottom-8 left-10 z-10 flex overflow-hidden rounded border border-slate-300 bg-white text-slate-700 shadow-sm">
          <button type="button" onClick={() => zoomStep(1 / 1.25)} title="Zoom out: more candles" aria-label="Zoom out" className="px-2 py-0.5 text-sm font-semibold leading-none hover:bg-slate-100">−</button>
          <button type="button" onClick={() => zoomStep(1.25)} title="Zoom in: fewer, wider candles" aria-label="Zoom in" className="border-l border-slate-300 px-2 py-0.5 text-sm font-semibold leading-none hover:bg-slate-100">+</button>
        </div>
        {!fitted && (
          <button type="button" onClick={() => { fitScales(); setFitted(true); }}
            title="Fit the price scale to the candles again" className="absolute bottom-8 right-1 z-10 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-slate-50">Auto</button>
        )}
        {older === "loading" && (
          <div className="pointer-events-none absolute left-2 top-2 z-10 rounded bg-white/90 px-2 py-0.5 text-[11px] text-slate-500 shadow-sm">Loading earlier candles…</div>
        )}
        {hover && (
          <div className="pointer-events-none absolute z-20 w-64 -translate-x-1/2 -translate-y-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs shadow-lg"
            style={{ left: Math.min(Math.max(130, hover.x), (boxRef.current?.clientWidth || 600) - 190), top: hover.y - 6 }}>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: hover.event.color }} />
              <span className="font-semibold text-slate-800">{hover.event.title}</span>
            </div>
            <div className="mt-0.5 text-slate-600">{eventWhen(hover.event)}</div>
            {hover.event.kind === "earnings" && hover.event.period && <div className="text-slate-500">Results for the {hover.event.period}</div>}
            {hover.event.kind !== "earnings" && hover.event.detail && <div className="text-slate-500">{hover.event.detail}</div>}
            {hover.event.kind === "earnings" && hover.event.detail && <div className="mt-0.5 tabular-nums text-slate-700">{hover.event.detail}</div>}
          </div>
        )}
        {editing && (
          <input
            autoFocus
            aria-label="Note text"
            value={editing.value}
            maxLength={200}
            placeholder="Type a note, Enter to keep"
            onChange={(e) => setEditing((ed) => ({ ...ed, value: e.target.value }))}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") finishText(true); else if (e.key === "Escape") finishText(false); }}
            onBlur={() => finishText(true)}
            className="absolute z-20 w-56 rounded border border-slate-400 bg-white px-1.5 py-0.5 text-xs shadow"
            style={{ left: editing.x, top: editing.y - 11 }}
          />
        )}
        <ChartLegend subscribe={onLegend} read={readLegend} indicators={indicators} onToggle={toggleIndicator} onRemove={removeIndicator} folded open={legendOpen} setOpen={setLegendOpen}
          onSettings={(id) => setIndWin({ startId: id })} onMenu={(x, cx, cy) => openMenu(cx, cy, { ind: x })}
          crypto={crypto} interval={interval} />
        {stateHere && !(phone && phoneCards) && <DeltaDots dots={overlayDots ?? marketState.s?.dots} />}
        {stateHere && phoneCards && phone && <MarketStateCards s={marketState.s} base={STATE_MODEL.shift.base} phone onClose={() => setPhoneCards(false)} />}
      </div>
      {stateHere && stateOpen && !phone && !compact && <MarketStateCards s={marketState.s} base={STATE_MODEL.shift.base} />}
      </div>
    </div>
  );
}

// Drawn only when its own inputs change, not on every quote the page receives.
export default memo(PriceChart);
