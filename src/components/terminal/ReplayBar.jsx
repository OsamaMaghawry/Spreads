import { useEffect, useRef, useState } from "react";
import { Play, Pause, ChevronLeft, ChevronRight, RotateCcw, X, History, Save } from "lucide-react";
import { px, pxFor, isFutures, sizeText, amountToQty } from "@/lib/terminal";
import { FUTURES } from "../../../supabase/functions/_shared/futuresSpecs.js";
import useAccountSetting from "@/components/terminal/useAccountSetting";
import { replayClock, exitOutcome, targetVsStop, stopVsTarget, runnerOf } from "@/lib/replay";
import { fmtMoney } from "@/lib/format";
import { HOURS_PRESETS, cleanHours, hoursText } from "@/lib/replayHours";
import { STRATEGIES, STRATEGY_IDS, SESSION_NAMES, cleanStrategyPicks } from "@/lib/replayStrategies";

// The replay's controls and its practice account, across the top of the
// chart while a replay runs (lib/replay.js has the rules). Amber throughout,
// so a replayed chart is never mistaken for the live one.

const UNITS = [["candle", "1 candle"], ["1Min", "1 minute"], ["5Min", "5 minutes"], ["15Min", "15 minutes"], ["1Hour", "1 hour"], ["1Day", "1 day"]];
const SPEEDS = [0.5, 1, 2, 5, 10];
const UNIT_WORDS = { candle: "one candle of the active chart", "1Min": "one minute", "5Min": "five minutes", "15Min": "15 minutes", "1Hour": "one hour", "1Day": "one day" };
const field = "rounded border border-amber-300 bg-white px-1 py-0.5 text-[11px] tabular-nums focus:outline-none";

const AT_CHOICES = [["open", "Open"], ["close", "Close"], ["time", "Time"]];
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const plusDays = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const agoText = (ms) => {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  return s < 60 ? "just now" : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

// "12:30" and minutes after midnight, either way.
const toMin = (v) => { const [h, m] = String(v || "").split(":").map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null; };
const toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const MY_ZONE = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York"; } catch { return "America/New_York"; } })();

/**
 * The hours the replay's charts draw (lib/replayHours.js): all, a market's
 * open (New York, London, Tokyo), or hours of one's own. The indicators and
 * the practice account are as with all hours; play skips the hidden ones.
 */
export function HoursPicker({ hours, onHours }) {
  const kind = hours?.kind || "all";
  const custom = kind === "custom" ? hours : null;
  const pick = (k) => {
    if (k === "all") onHours(null);
    else if (k === "custom") onHours(cleanHours({ kind: "custom", tz: MY_ZONE, from: custom?.from ?? 0, to: custom?.to ?? 360 }));
    else onHours(cleanHours({ kind: k }));
  };
  const set = (p) => { const w = cleanHours({ ...custom, ...p, kind: "custom" }); if (w) onHours(w); };
  return (
    <span className="flex items-center gap-1" title={`${hoursText(hours)}. Indicators still count every candle; play and steps go from the close of these hours to their next open, with your practice orders filling in the hours between as ever.`}>
      <select className={field} value={kind} onChange={(e) => pick(e.target.value)} aria-label="Hours shown">
        <option value="all">All hours</option>
        {Object.values(HOURS_PRESETS).map((p) => <option key={p.kind} value={p.kind}>{p.label} open</option>)}
        <option value="custom">My hours…</option>
      </select>
      {custom && (
        <>
          <input type="time" step={60} aria-label="Hours from" className={field} value={toHHMM(custom.from)} onChange={(e) => { const m = toMin(e.target.value); if (m !== null) set({ from: m }); }} />
          <span className="text-amber-800">to</span>
          <input type="time" step={60} aria-label="Hours to" className={field} value={toHHMM(custom.to)} onChange={(e) => { const m = toMin(e.target.value); if (m !== null) set({ to: m }); }} />
          <select className={field} value={custom.tz === "America/New_York" ? "ny" : "mine"} onChange={(e) => set({ tz: e.target.value === "ny" ? "America/New_York" : MY_ZONE })} aria-label="Hours time zone">
            <option value="mine">my time</option>
            <option value="ny">New York time</option>
          </select>
        </>
      )}
    </span>
  );
}

/**
 * The form that starts a replay (`initial`: filled in, from the screener),
 * with the replays kept with the account above it to continue where they
 * were left (1 Nov: "I need to make sure that I can also save a specific test
 * that I can continue in later with its P&L and everything"). `daily`: the
 * active chart shows days or longer, so the replay starts at the day's close.
 */
export function ReplayStart({ crypto, onStart, onCancel, busy, initial = null, daily = false, saved = [], onContinue, onDelete }) {
  const now = today();
  const [from, setFrom] = useState(initial?.from || plusDays(now, -30));
  const [at, setAt] = useState(initial?.at || (daily ? "close" : "open"));
  const [time, setTime] = useState(initial?.time || (crypto ? "12:00" : "10:00"));
  const [sure, setSure] = useState(null);
  const why = !from ? "Pick a day."
    : from < "2016-01-04" ? "Alpaca's history starts in 2016."
      : from > now ? "Start on or before today." : null;
  const where = at === "open" ? (crypto ? "From midnight UTC: the day's first minute is on the chart." : "From 9:30: the day's first minute is on the chart, the rest plays from there.")
    : at === "close" ? "The whole day on the chart, its daily candle complete; the next day plays from there."
      : `Everything up to ${time} ${crypto ? "UTC" : "New York"} on that day is on the chart.`;
  const pnl = (v) => <span className={v >= 0 ? "text-emerald-700" : "text-rose-700"}>{v >= 0 ? "+" : ""}{fmtMoney(v)}</span>;
  return (
    <div className="absolute left-0 z-30 mt-1 w-80 max-w-[calc(100vw-1rem)] rounded-md border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <div className="mb-2 flex items-center gap-1 font-semibold text-slate-800"><History className="h-4 w-4 text-amber-600" />Bar replay</div>
      {saved.length > 0 && (
        <div className="mb-3">
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Continue where you left it</div>
          <div className="max-h-48 space-y-1 overflow-auto">
            {saved.slice(0, 8).map((k) => {
              const p = (k.summary?.realized || 0) + (k.summary?.unrealized || 0);
              return (
                <div key={k.id} className="rounded border border-amber-200 bg-amber-50 px-2 py-1">
                  <div className="flex items-center gap-1">
                    <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">{k.name}</span>
                    <button type="button" onClick={() => onContinue(k)} className="rounded bg-amber-600 px-2 py-0.5 font-semibold text-white hover:bg-amber-700">Continue</button>
                    {sure === k.id ? (
                      <button type="button" onClick={() => { setSure(null); onDelete(k.id); }} className="rounded border border-rose-400 px-1.5 py-0.5 text-rose-700 hover:bg-rose-50">Delete</button>
                    ) : (
                      <button type="button" title="Delete this saved replay" aria-label={`Delete ${k.name}`} onClick={() => setSure(k.id)} className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-rose-600"><X className="h-3.5 w-3.5" /></button>
                    )}
                  </div>
                  <div className="text-[11px] tabular-nums text-slate-600">
                    at {replayClock(k.cursor, k.crypto || false)} · P&amp;L {pnl(p)} · {k.summary?.fills || 0} fill{k.summary?.fills === 1 ? "" : "s"} · saved {agoText(k.savedAt)}
                  </div>
                </div>
              );
            })}
          </div>
          {saved.length > 8 && <p className="mt-1 text-[10px] text-slate-500">{saved.length - 8} more in Replay results, beside the account&apos;s tabs.</p>}
          <div className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Or start a new one</div>
        </div>
      )}
      {!saved.length && <p className="mb-2 text-[11px] leading-snug text-slate-500">The charts go back to the day you pick and play forward from there, at every interval and every symbol you open, with a practice account. Nothing is sent to the broker. It is saved as it runs, to continue later.</p>}
      <div className="grid grid-cols-[4.5rem_1fr] items-center gap-x-2 gap-y-1.5">
        <label htmlFor="rp-from" className="text-slate-600">Day</label>
        <input id="rp-from" type="date" className="rounded border border-slate-300 px-1 py-0.5" value={from} max={now} min="2016-01-04" onChange={(e) => setFrom(e.target.value)} />
        <span className="text-slate-600">Start at</span>
        <div className="flex items-center gap-1">
          <div className="flex overflow-hidden rounded border border-slate-300" role="group" aria-label="Start at">
            {AT_CHOICES.map(([id, name]) => (
              <button key={id} type="button" aria-pressed={at === id || (id === "time" && /:/.test(at))} onClick={() => setAt(id === "time" ? time : id)}
                className={`px-2 py-0.5 ${at === id || (id === "time" && /:/.test(at)) ? "bg-slate-900 text-white" : "bg-white text-slate-600 hover:bg-slate-50"}`}>{name}</button>
            ))}
          </div>
          {/:/.test(at) && <input type="time" aria-label="Start time" className="w-20 rounded border border-slate-300 px-1 py-0.5" value={time} onChange={(e) => { setTime(e.target.value); setAt(e.target.value || "open"); }} />}
        </div>
      </div>
      <p className="mt-1 text-[10px] leading-snug text-slate-500">{where}</p>
      {why && <p className="mt-1 text-[11px] text-amber-700">{why}</p>}
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={!!why || busy} onClick={() => onStart({ from, at })}
          className="flex-1 rounded bg-amber-600 py-1.5 font-semibold text-white hover:bg-amber-700 disabled:opacity-40">{busy ? "Loading…" : "Start replay"}</button>
        <button type="button" onClick={onCancel} className="rounded border border-slate-300 px-3 text-slate-600">Cancel</button>
      </div>
    </div>
  );
}

/** The practice stop: a price, Set, and once set the level with an × to remove it. */
function StopField({ level, pos, acct, onSet }) {
  const [text, setText] = useState("");
  const value = Number(text);
  return (
    <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); if (value > 0) { onSet("stop", value); setText(""); } }}>
      <input className={`${field} w-20`} inputMode="decimal" placeholder="stop" value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Practice stop price" />
      <button type="submit" aria-label="Set stop" disabled={!pos || !(value > 0)} className="rounded border border-amber-400 px-1.5 py-0.5 hover:bg-amber-100 disabled:opacity-40">Set</button>
      {level ? (
        <span className="flex items-center gap-0.5 rounded bg-rose-100 px-1 tabular-nums text-rose-800">
          {["Stop " + px(level), "all", acct && exitOutcome(acct, level)?.text, acct && stopVsTarget(acct)].filter(Boolean).join(" · ")}
          <button type="button" title="Remove the stop" aria-label="Remove the stop" onClick={() => onSet("stop", null)} className="rounded hover:bg-white/60"><X className="h-3 w-3" /></button>
        </span>
      ) : null}
    </form>
  );
}

/**
 * Take-profits, as many as wanted, each for part of the position: a price and
 * a size (blank for all that is left, "50%", or a number), then Add. Each set
 * one shows with its size and an × to remove it.
 */
function TargetField({ targets, pos, acct, crypto, onAdd, onRemove }) {
  const [price, setPrice] = useState("");
  const [size, setSize] = useState("");
  const value = Number(price);
  const sorted = [...targets].sort((a, b) => (pos > 0 ? a.price - b.price : b.price - a.price));
  return (
    <form className="flex flex-wrap items-center gap-1" onSubmit={(e) => { e.preventDefault(); if (value > 0 && onAdd(value, size)) { setPrice(""); setSize(""); } }}>
      <input className={`${field} w-20`} inputMode="decimal" placeholder="take profit" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Practice take profit price" />
      <input className={`${field} w-12`} placeholder="all" title={`Size: blank for all that is left, a percentage like 50%, or a number of ${crypto === "cme" ? "contracts" : crypto ? "coins" : "shares"}`}
        value={size} onChange={(e) => setSize(e.target.value.replace(/[^\d.%a-zA-Z]/g, ""))} aria-label="Practice take profit size" />
      <button type="submit" aria-label="Add take profit" disabled={!pos || !(value > 0)} className="rounded border border-amber-400 px-1.5 py-0.5 hover:bg-amber-100 disabled:opacity-40">Add</button>
      {acct && runnerOf(acct) > 0 && <span className="rounded bg-slate-100 px-1 tabular-nums text-slate-700" title="Contracts no take-profit closes: yours to close by hand">runner {sizeText(runnerOf(acct))}</span>}
      {sorted.map((t, i) => (
        <span key={t.id} className="flex items-center gap-0.5 rounded bg-emerald-100 px-1 tabular-nums text-emerald-800">
          TP{sorted.length > 1 ? i + 1 : ""} {px(t.price)} · {t.qty === null ? "rest" : sizeText(t.qty)}{acct ? ` · ${[exitOutcome(acct, t.price, t.qty === null ? Math.abs(pos) - targets.filter((x) => x.id !== t.id).reduce((sum, x) => sum + (x.qty || 0), 0) : t.qty)?.text, targetVsStop(acct, t.price)].filter(Boolean).join(" · ")}` : ""}
          <button type="button" title="Remove this take-profit" aria-label={`Remove the take-profit at ${px(t.price)}`} onClick={() => onRemove(t.id)} className="rounded hover:bg-white/60"><X className="h-3 w-3" /></button>
        </span>
      ))}
    </form>
  );
}

/**
 * The replay's strategies (lib/strategies.js; 14 Dec, the owner: "I want to
 * put multiple of strategies and try to find them all on the chart"): tick
 * any of them to see their signals on the replayed chart, and "Next signal"
 * jumps to the next one. Nothing is traded for you.
 */
export function StrategiesPicker({ picks, onPicks, onNext, busy = false }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const p = cleanStrategyPicks(picks);
  const on = STRATEGY_IDS.filter((id) => p[id].on);
  const set = (id, patch) => onPicks(cleanStrategyPicks({ ...p, [id]: { ...p[id], ...patch } }));
  return (
    <span className="relative flex items-center gap-1" ref={box}>
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1 rounded border px-1.5 py-0.5 ${on.length ? "border-amber-500 bg-white font-semibold" : "border-amber-400 hover:bg-amber-100"}`}>
        Strategies{on.length ? ` (${on.length})` : ""}
        {on.map((id) => <span key={id} className="h-2 w-2 rounded-full" style={{ background: STRATEGIES[id].color }} />)}
      </button>
      {on.length > 0 && onNext && (
        <button type="button" onClick={onNext} disabled={busy} title="Plays forward and stops at the close of the next signal's minute, the first moment it could be seen live"
          className="rounded bg-amber-600 px-1.5 py-0.5 font-semibold text-white hover:bg-amber-700 disabled:opacity-50">Next signal ▸</button>
      )}
      {open && (
        <div role="dialog" aria-label="Strategies" className="absolute left-0 top-full z-50 mt-1 w-80 space-y-2 rounded-md border border-amber-300 bg-white p-2 text-[11px] text-slate-800 shadow-lg">
          <p className="text-slate-500">Signals are drawn on this replay only, from the minutes already played. Nothing is placed for you.</p>
          {STRATEGY_IDS.map((id) => {
            const st = STRATEGIES[id];
            const q = p[id];
            return (
              <div key={id} className="space-y-1 rounded border border-slate-200 p-1.5">
                <label className="flex items-center gap-1.5 font-semibold">
                  <input type="checkbox" checked={q.on} onChange={(e) => set(id, { on: e.target.checked })} />
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: st.color }} />
                  {st.name}
                </label>
                <div className="flex flex-wrap items-center gap-1 pl-5">
                  <select className={field} value={q.sess} onChange={(e) => set(id, { sess: e.target.value })} aria-label={`${st.name} session`}>
                    {Object.entries(SESSION_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  {q.sess === "custom" && (
                    <>
                      <input type="time" step={60} className={field} value={q.from} onChange={(e) => set(id, { from: e.target.value })} aria-label={`${st.name} from`} />
                      <span>to</span>
                      <input type="time" step={60} className={field} value={q.to} onChange={(e) => set(id, { to: e.target.value })} aria-label={`${st.name} to`} />
                    </>
                  )}
                  <span className="text-slate-400">New York time</span>
                </div>
                <p className="pl-5 text-slate-500">{st.about}{st.flow ? " Needs the saved CME trades (futures)." : ""}</p>
              </div>
            );
          })}
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={p.lines} onChange={(e) => onPicks(cleanStrategyPicks({ ...p, lines: e.target.checked }))} />
            Show the last signal's stop and POC lines
          </label>
          <p className="text-slate-400">Entries from 2h30 to 5h20 after the session opens (London: 05:30 to 08:20), as tested.</p>
        </div>
      )}
    </span>
  );
}

export default function ReplayBar({ clock, playing, loading, note, unit, speed, value, acct, price, range = null, symbol, crypto, trades = 0, name = "", savedAt = null, at = "open", onRename, onSave, onPlay, onStep, onStepBack, onRestart, onUnit, onSpeed, onJump, onExit, onTrade, onFlatten, onStop, onAddTarget, onRemoveTarget, gap = null, onGapPrice, onGapBuy, hours = null, onHours = null, strategies = null, onStrategies = null, onNextSignal = null }) {
  const [qty, setQty] = useState(crypto ? "0.1" : "100");
  // A futures contract trades in whole contracts, never in dollars, with its own size.
  const contract = isFutures(symbol) ? FUTURES[symbol.slice(1)] : null;
  const [contracts, setContracts] = useState("1");
  // A price for the practice order: blank buys or sells at the price now.
  const [orderAt, setOrderAt] = useState("");
  // Practice size in shares (coins) or in dollars (2 Nov, the owner: "I need
  // to be able to buy in dollars, not just quantities"), the choice kept with
  // the account. Dollars buy whole shares (a coin to its step) at the price
  // the order goes at: the typed price, else the price now.
  const [sizeIn, setSizeIn] = useAccountSetting("replayunit", { localKey: "terminal.replayUnit", initial: () => "qty", clean: (v) => (v === "usd" ? "usd" : "qty"), fromLocal: (raw) => raw, toLocal: (v) => v });
  const [dollars, setDollars] = useState("5000");
  const sizeAt = Number(orderAt) > 0 ? Number(orderAt) : price;
  const tradeQty = contract ? Math.floor(Number(contracts)) : sizeIn === "usd" ? amountToQty(dollars, sizeAt, { crypto, step: crypto ? 1e-9 : null }) : Number(qty);
  // What a typed price does: inside the candle on screen it fills now; one
  // the candle did not reach waits as a limit or a stop.
  const atNum = Number(orderAt);
  const inCandle = atNum > 0 && range && atNum >= range.low - 1e-9 && atNum <= range.high + 1e-9;
  const what = (side) => (!(atNum > 0) ? "" : inCandle || !(price > 0) ? ` at ${orderAt}` : ` ${(side === "buy") === (atNum < price) ? "limit" : "stop"} ${orderAt}`);
  const [jump, setJump] = useState("");
  const [jumpAt, setJumpAt] = useState(at === "close" ? "close" : "open");
  const [restarting, setRestarting] = useState(false);
  const pos = acct?.qty || 0;
  const pnl = (v) => <span className={v >= 0 ? "text-emerald-700" : "text-rose-700"}>{v >= 0 ? "+" : ""}{fmtMoney(v)}</span>;
  return (
    <div className="space-y-1 border-b border-amber-300 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-950">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Replay</span>
        <span className="font-semibold tabular-nums">{clock}</span>
        <button type="button" title={playing ? "Pause" : "Play"} aria-label={playing ? "Pause" : "Play"} onClick={onPlay} disabled={loading && !playing}
          className="flex items-center gap-1 rounded bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-50">
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{playing ? "Pause" : "Play"}
        </button>
        {/* One candle back or forward (30 Oct: "if am on 29 daily interval, i
            want to click a button to move to 30 or back to 28"). */}
        <span className="flex items-center rounded border border-amber-400 bg-white">
          <button type="button" title={`Back ${UNIT_WORDS[unit] || "one candle"}`} aria-label="Step back" onClick={onStepBack} disabled={playing || loading}
            className="rounded-l px-1.5 py-0.5 hover:bg-amber-100 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
          <select className="border-x border-amber-300 bg-white px-1 py-0.5 text-[11px] focus:outline-none" value={unit} onChange={(e) => onUnit(e.target.value)} aria-label="Step">{UNITS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          <button type="button" title={`Forward ${UNIT_WORDS[unit] || "one candle"}`} aria-label="Step forward" onClick={onStep} disabled={playing || loading}
            className="rounded-r px-1.5 py-0.5 hover:bg-amber-100 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
        </span>
        <label className="flex items-center gap-1">
          <select className={field} value={speed} onChange={(e) => onSpeed(Number(e.target.value))} aria-label="Speed">{SPEEDS.map((s) => <option key={s} value={s}>{s} per second</option>)}</select>
        </label>
        {onHours && <HoursPicker hours={hours} onHours={onHours} />}
        {onStrategies && <StrategiesPicker picks={strategies} onPicks={onStrategies} onNext={onNextSignal} busy={playing || loading} />}
        <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); if (jump) onJump(jump, jumpAt); }}>
          <input type="date" aria-label="Jump to" className={field} value={jump} min="2016-01-04" onChange={(e) => setJump(e.target.value)} />
          <select className={field} value={jumpAt} onChange={(e) => setJumpAt(e.target.value)} aria-label="Jump to the day's open or close">
            <option value="open">open</option><option value="close">close</option>
          </select>
          <button type="submit" disabled={!jump || loading} className="rounded border border-amber-400 px-1.5 py-0.5 hover:bg-amber-100 disabled:opacity-40">Jump</button>
        </form>
        {loading && <span className="text-amber-700">loading candles…</span>}
        {note && <span className="text-amber-800">{note}</span>}
        {gap && (
          // Days of a contract not saved yet: never bought by themselves (8 Dec), only on this press.
          <span className="flex flex-wrap items-center gap-1 text-amber-900">
            <span>{gap.symbol}: {gap.days} day{gap.days === 1 ? "" : "s"} not saved ({gap.first === gap.last ? gap.first : `${gap.first} to ${gap.last}`}), shown empty.</span>
            {(gap.status === "missing" || gap.status === "pricing") && (
              <button type="button" onClick={onGapPrice} disabled={gap.status === "pricing"} className="rounded border border-amber-400 bg-white px-1.5 py-0.5 hover:bg-amber-100 disabled:opacity-50">
                {gap.status === "pricing" ? "Checking…" : "Check price"}</button>
            )}
            {(gap.status === "priced" || gap.status === "buying") && (
              <button type="button" onClick={onGapBuy} disabled={gap.status === "buying"} className="rounded bg-slate-800 px-1.5 py-0.5 text-white hover:bg-slate-700 disabled:opacity-50">
                {gap.status === "buying" ? "Buying…" : `Buy from Databento ($${Number(gap.usd).toFixed(2)})`}</button>
            )}
            {gap.error && <span className="text-rose-700">{gap.error}</span>}
          </span>
        )}
        <span className="ml-auto flex items-center gap-1">
          <input className={`${field} w-40`} value={name} onChange={(e) => onRename?.(e.target.value)} aria-label="This replay's name" title="Its name in Replay results" />
          <button type="button" onClick={onSave} title="Kept with your account as it runs; this saves it now. Every replay stays in Replay results until you delete it."
            className="flex items-center gap-1 rounded border border-amber-400 bg-white px-1.5 py-0.5 font-medium hover:bg-amber-100"><Save className="h-3 w-3" />Save</button>
          <span className="whitespace-nowrap text-[10px] text-amber-800">
            {savedAt ? `saved ${new Date(savedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" })}` : "saving…"}
          </span>
        </span>
        {/* Starting over, well away from Play and asked first; what was done
            stays in Replay results (1 Nov: a start over beside Play, with no
            question, lost finished days). */}
        {restarting ? (
          <span className="flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-rose-900">
            Start over from the beginning? This replay stays saved in Replay results.
            <button type="button" onClick={() => { setRestarting(false); onRestart(); }} className="rounded bg-rose-600 px-1.5 py-0.5 font-semibold text-white">Start over</button>
            <button type="button" onClick={() => setRestarting(false)} className="rounded border border-slate-300 bg-white px-1.5 py-0.5">Keep going</button>
          </span>
        ) : (
          <button type="button" onClick={() => setRestarting(true)} title="Start this replay over from its first day (asks first; this one stays saved)"
            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-amber-800 hover:bg-amber-100"><RotateCcw className="h-3 w-3" />Start over</button>
        )}
        <button type="button" onClick={onExit} title="Leave the replay; it stays saved in Replay results, to read or continue" className="flex items-center gap-1 rounded border border-amber-400 px-1.5 py-0.5 font-medium hover:bg-amber-100"><X className="h-3 w-3" />Exit replay</button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-medium">Practice <b>{symbol}</b></span>
        {contract ? (
          <>
            <input className={`${field} w-12`} inputMode="numeric" value={contracts} onChange={(e) => setContracts(e.target.value.replace(/[^\d]/g, ""))} aria-label="Practice contracts" />
            <span className="text-[10px] text-amber-900" title={contract.name}>contracts · ${contract.pointValue.toLocaleString("en-US")} a point · tick {contract.tick} = ${Number(contract.tickValue.toFixed(4))}</span>
          </>
        ) : (<>
        <div className="flex overflow-hidden rounded border border-amber-300" role="group" aria-label="Size in">
          {[["qty", crypto ? "Qty" : "Shares"], ["usd", "$"]].map(([id, name]) => (
            <button key={id} type="button" aria-pressed={sizeIn === id} onClick={() => setSizeIn(id)}
              className={`px-1.5 py-0.5 ${sizeIn === id ? "bg-amber-600 text-white" : "bg-white text-amber-900 hover:bg-amber-100"}`}>{name}</button>
          ))}
        </div>
        {sizeIn === "usd" ? (
          <>
            <input className={`${field} w-20`} inputMode="decimal" value={dollars} onChange={(e) => setDollars(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Practice amount in dollars" />
            <span className="text-[10px] tabular-nums text-amber-900" title="What the dollars buy at the price the order goes at">
              {tradeQty > 0 ? `= ${sizeText(tradeQty)} ${crypto ? "" : "sh "}≈ ${fmtMoney(tradeQty * sizeAt)}` : sizeAt > 0 ? "less than 1 share" : ""}
            </span>
          </>
        ) : (
          <input className={`${field} w-16`} inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Practice quantity" />
        )}
        </>)}
        <input className={`${field} w-20`} inputMode="decimal" value={orderAt} onChange={(e) => setOrderAt(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Practice order price"
          placeholder="at price" title="Blank: at the price now. A price this candle traded at: filled now at that price. Any other price: an order that waits until the replay gets there (a limit, or a stop on the other side)." />
        <button type="button" disabled={!(tradeQty > 0)} onClick={() => { onTrade("buy", tradeQty, Number(orderAt) || null); setOrderAt(""); }} className="rounded bg-emerald-600 px-2 py-0.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40">{`Buy${what("buy")}`}</button>
        <button type="button" disabled={!(tradeQty > 0)} onClick={() => { onTrade("sell", tradeQty, Number(orderAt) || null); setOrderAt(""); }} className="rounded bg-rose-600 px-2 py-0.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-40">{`Sell${what("sell")}`}</button>
        {atNum > 0 && <span className={`text-[10px] ${inCandle ? "text-emerald-700" : "text-amber-700"}`}>{inCandle ? `fills now (this candle ${pxFor(symbol, range.low)} to ${pxFor(symbol, range.high)})` : `waits until the price gets to ${orderAt}${range ? `; this candle ${pxFor(symbol, range.low)} to ${pxFor(symbol, range.high)}` : ""}`}</span>}
        <button type="button" onClick={onFlatten} disabled={!pos} className="rounded border border-amber-400 px-2 py-0.5 hover:bg-amber-100 disabled:opacity-40">Flatten</button>
        <StopField level={acct?.stop} pos={pos} acct={acct} onSet={onStop} />
        <TargetField targets={acct?.targets || []} pos={pos} acct={acct} crypto={crypto} onAdd={onAddTarget} onRemove={onRemoveTarget} />
        <span className="tabular-nums">
          {pos ? `${pos > 0 ? "Long" : "Short"} ${sizeText(Math.abs(pos))} ${symbol} at ${pxFor(symbol, acct.avg)}` : "Flat"}
          {" · price "}{pxFor(symbol, price)}
        </span>
        {value && <span className="ml-auto tabular-nums" title="The whole practice account, every symbol">Open {pnl(value.unrealized)} · Closed {pnl(value.realized)} · Equity {fmtMoney(value.equity)}{trades ? ` · ${trades} fill${trades === 1 ? "" : "s"}` : ""}</span>}
      </div>
    </div>
  );
}
