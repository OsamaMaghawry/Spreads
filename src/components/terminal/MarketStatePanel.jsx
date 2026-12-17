// The futures replay's market state (lib/marketState.js): a state line over
// the chart and, beside it (on a phone, over it on a tap), the readouts.
import { useState } from "react";

const TONE = { buy: "#059669", sell: "#e11d48", warn: "#d97706", flat: "#94a3b8" };
const toneOf = (c) => (c.absorbed ? "warn" : c.kind);
const fmt = (x) => Number(x).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (p) => `${Math.round(p * 100)}%`;
const etTime = (t) => new Date(t * 1000).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
const signed = (x) => `${x >= 0 ? "+" : ""}${fmt(x)}`;

/** @param {{ title: string, children: any, tip?: string }} props */
function Card({ title, children, tip = undefined }) {
  return (
    <div className="rounded border border-slate-200 bg-white px-2.5 py-2" title={tip}>
      <h3 className="mb-1 text-[11px] font-semibold text-slate-500">{title}{tip && <span className="ml-1 cursor-help text-slate-400">ⓘ</span>}</h3>
      {children}
    </div>
  );
}
/** @param {{ children: any, color?: string }} props */
const Big = ({ children, color = undefined }) => <div className="text-[13px] font-semibold leading-snug text-slate-900" style={color ? { color } : undefined}>{children}</div>;
const Note = ({ children }) => <div className="mt-0.5 text-[11px] leading-snug text-slate-500">{children}</div>;
function Meter({ from, width, color }) {
  return (
    <div className="relative mt-1.5 h-2 overflow-hidden rounded bg-slate-100">
      <i className="absolute inset-y-0" style={{ left: `${from}%`, width: `${width}%`, background: color }} />
    </div>
  );
}

/** The one line over the chart: who is in control, and the "don't fight it" flag. */
export function MarketStateLine({ s, note, open, onOpen }) {
  if (!s) {
    return <div className="border-b border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-500">Market state: {note || "waiting for the session's first minutes…"}</div>;
  }
  return (
    <button type="button" onClick={onOpen} aria-expanded={open} title="Show or hide the market state readouts"
      className="flex w-full flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-slate-200 bg-slate-50 px-3 py-1 text-left hover:bg-slate-100">
      {s.flowSeen && s.condition && <span title={s.condition.tip} className="rounded px-1.5 py-0.5 text-[12px] font-bold text-white" style={{ background: TONE[s.condition.tone] }}>{s.condition.name}</span>}
      <span className="text-[13px] font-semibold" style={{ color: s.flowSeen ? TONE[toneOf(s.c15)] : TONE.flat }}>{s.flowSeen ? s.label : "No order flow saved for this session"}</span>
      {s.flag && <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-white" style={{ background: TONE[s.flag] }}>Don't fight it: no {s.flag === "sell" ? "buys" : "sells"}</span>}
      <span className="text-[11px] text-slate-500">
        {s.value ? `${s.value.replace("yesterday's value", "value")[0].toUpperCase()}${s.value.replace("yesterday's value", "value").slice(1)} · ` : ""}{s.dv >= 0 ? "above" : "below"} VWAP {fmt(Math.abs(s.dv))}{s.lean?.side === "buy" || s.lean?.side === "sell" ? ` · next hour: ${s.lean.side === "buy" ? "bounce up" : "pullback down"} likely` : ""}
      </span>
      <span className="ml-auto text-[11px] font-medium text-slate-600">{open ? "Hide" : "Details"}</span>
    </button>
  );
}

/**
 * The readouts: shift odds, levels to watch, what to watch, control, pressure, absorption, traps, location, session.
 * @param {{ s: any, base: number, phone?: boolean, onClose?: () => void }} props
 */
export function MarketStateCards({ s, base, phone = false, onClose = undefined }) {
  const [more, setMore] = useState(false);
  if (!s) return null;
  const { c15, shift: so, watch } = s;
  const mw = Math.abs(c15.score) * 50;
  const lean = s.flowSeen ? null : <Note>The odds and control need the session's CME trades; only saved days have them.</Note>;
  return (
    <div className={`flex flex-col gap-1.5 overflow-y-auto bg-slate-50 p-2 ${phone ? "absolute inset-0 z-30" : "w-72 shrink-0 border-l border-slate-200"}`}>
      {phone && (
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold text-slate-700">Market state · {etTime(s.time)} ET</span>
          <button type="button" onClick={onClose} className="rounded border border-slate-300 bg-white px-2 py-1 text-[12px] text-slate-700">Back to chart</button>
        </div>
      )}
      {lean}
      <Card title="Control shift odds, next 15 min" tip={so ? `${so.side} ahead since ${etTime(s.since)} ET. Usual chance of a change: ${pct(base)}.${so.why.length && so.prob > base ? ` Higher because ${so.why.join(" and ")}.` : ""} The odds are smoothed over the last few minutes.` : "Odds appear once one side is ahead over 15 minutes."}>
        {so ? (<>
          <Big>{pct(so.prob)} chance {so.other} take over</Big>
          <Meter from={0} width={so.prob * 100} color={so.prob >= 0.65 ? TONE.warn : so.side === "Buyers" ? TONE.buy : TONE.sell} />
          <Note>Usually {pct(base)}</Note>
        </>) : <Big>No side ahead</Big>}
      </Card>
      <Card title="Next 30-60 min" tip="Tested on NQ in New York hours. These held a little over half the time: context, not a call.">
        {s.lean?.items.length ? (<>
          <Big color={s.lean.side === "buy" ? TONE.buy : s.lean.side === "sell" ? TONE.sell : TONE.warn}>
            {s.lean.side === "buy" ? "Bounce up likely" : s.lean.side === "sell" ? "Pullback down likely" : "Mixed signals"}</Big>
          {s.lean.items.map((it, i) => <div key={i} title={it.tip}><Note>{it.d > 0 ? "▲" : "▼"} {it.text}</Note></div>)}
        </>) : <Note>{s.lean?.note || "Nothing unusual."}</Note>}
      </Card>
      <Card title="Levels to watch" tip="Hold = bounces 10 pts before going 10 pts through. A fast arrival lowers the odds, and so does each minute price sits on the level.">
        {watch.length ? watch.map((w) => (
          <div key={w.name} className="flex flex-wrap items-baseline justify-between gap-x-2 border-b border-slate-100 py-1 last:border-0">
            <span className="text-[12px] text-slate-800">{w.dist > 0 ? "▲" : "▼"} {w.name} <b className="tabular-nums">{fmt(w.x)}</b>
              <em className="ml-1 not-italic text-slate-500">{w.at ? `at it ${w.mins + 1} min` : `${Math.abs(w.dist).toFixed(1)} pts`}</em></span>
            {w.prob != null && (
              <span className="whitespace-nowrap text-[12px] font-semibold" style={{ color: w.prob >= 0.55 ? TONE.buy : w.prob < 0.45 ? TONE.sell : "#64748b" }}>
                {w.at ? "holding" : "if tested"}: {pct(w.prob)} hold</span>
            )}
          </div>
        )) : <Note>No level within 120 points.</Note>}
      </Card>
      <Card title="What to watch">
        {s.feed.length ? s.feed.map((n, i) => (
          <div key={`${n.t}-${i}`} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 py-1">
            <time className="text-[11px] font-semibold tabular-nums text-slate-500">{etTime(n.t)}</time>
            <span className="border-l-[3px] pl-2 text-[12px] leading-snug text-slate-800" style={{ borderColor: TONE[n.tone] }}>{n.text}</span>
          </div>
        )) : <Note>Notes appear as the market changes.</Note>}
      </Card>
      <Card title="Who is in control" tip="Gaining control: one side ahead but the other still pushing back. In control: price moving their way faster than usual, with one-sided volume behind it.">
        {!s.flowSeen ? <Note>No order flow: control not read.</Note> : (<>
        <div className="grid grid-cols-4 gap-1">
          {s.tf.map((c) => (
            <div key={c.name} className="rounded px-1 py-1 text-center text-[11px] font-semibold leading-tight text-white" style={{ background: TONE[toneOf(c)] }}>
              {c.name}<span className="block text-[10px] font-medium opacity-90">{c.absorbed ? "Absorbed" : c.kind === "flat" ? "Balanced" : `${c.kind === "buy" ? "Buyers" : "Sellers"} ${c.strength === "full" ? "in control" : "gaining"}`}</span>
            </div>
          ))}
        </div>
        <Meter from={c15.score >= 0 ? 50 : 50 - mw} width={mw} color={TONE[toneOf(c15)]} />
        <Note>15 min: {Math.abs(c15.imb) < 0.005 ? "buying and selling even" : `${Math.abs(c15.imb * 100).toFixed(0)}% net ${c15.imb > 0 ? "buying" : "selling"}`}, price {signed(c15.move)} pts</Note>
        </>)}
      </Card>
      <button type="button" onClick={() => setMore((v) => !v)} className="self-start text-[11px] font-medium text-slate-600 underline-offset-2 hover:underline">
        {more ? "Fewer readouts" : "Pressure, absorption, traps, location, session"}</button>
      {more && (<>
        <Card title="Pressure">
          <Big>{s.prWord}: {s.pressure.toFixed(1)}× normal volume</Big>
          <Note>Last 5 min: {Math.abs(s.c5.imb) < 0.03 ? "both sides hitting about equally" : `${s.c5.imb > 0 ? "buyers" : "sellers"} hitting harder`}, {(Math.abs(s.c5.imb) * 100).toFixed(0)}% net; price {signed(s.c5.move)} pts</Note>
        </Card>
        <Card title="Absorption and exhaustion">
          <Big color={c15.absorbed || s.exh ? TONE.warn : undefined}>{c15.absorbed ? s.label : s.exh ? s.exh.title : "None right now"}</Big>
          <Note>{c15.absorbed ? `Heavy ${c15.pusher.toLowerCase()} but price ${signed(c15.move)} pts in 15 min` : s.exh ? s.exh.text : "Effort and result agree"}</Note>
        </Card>
        <Card title="Trapped traders">
          <Big color={s.trap ? TONE.warn : undefined}>{s.trap ? `${s.trap.side} trapped ${s.trap.side === "Buyers" ? "above" : "below"} ${fmt(s.trap.price)}` : "None in the last hour"}</Big>
          <Note>{s.trap ? `Heavy ${s.trap.side.toLowerCase()} at ${etTime(s.trap.at)}, then price went straight back through them` : "Heavy one-sided minutes that failed show here"}</Note>
        </Card>
        <Card title="Location and room">
          <Big>{s.dv >= 0 ? "Above" : "Below"} VWAP{s.value ? `, ${s.value}` : ""}</Big>
          <Note>Up: {s.above ? `${fmt(s.above[1] - s.price)} pts to ${s.above[0]}` : "clear air"} · Down: {s.below ? `${fmt(s.price - s.below[1])} pts to ${s.below[0]}` : "clear air"}</Note>
        </Card>
        <Card title="Session">
          <Big>{s.phase[0]}</Big>
          <Note>{s.phase[1]}. {s.day}.</Note>
        </Card>
      </>)}
      <div title="Every readout uses only the minutes already played. The odds are past frequencies from 135 NQ sessions (Jun to Dec 2026), not promises."><Note>Odds are past frequencies, not promises.</Note></div>
    </div>
  );
}

/**
 * Five dots over the chart: the delta of the 5, 10, 15, 30 and 60 minute
 * candles still forming, green for net buying, red for net selling.
 * @param {{ dots: { name: string, delta: number, side: string }[] }} props
 */
export function DeltaDots({ dots }) {
  if (!dots?.length) return null;
  const buy = dots.filter((d) => d.side === "buy").length, sell = dots.filter((d) => d.side === "sell").length;
  return (
    <div className="pointer-events-auto absolute left-1/2 top-1 z-10 flex -translate-x-1/2 items-end gap-1.5 rounded border border-slate-200 bg-white/90 px-2 py-1 shadow-sm"
      title={`Delta of each higher timeframe's candle so far: ${buy} buying, ${sell} selling. Tested on 135 NQ sessions, all five agreeing led the next 10 points only 48-49% of the time: context, not a signal.`}>
      {dots.map((d) => (
        <div key={d.name} className="flex flex-col items-center leading-none">
          <span className="h-3 w-3 rounded-full" style={{ background: TONE[d.side] }} aria-label={`${d.name} delta ${d.delta}`} />
          <span className="mt-0.5 text-[9px] font-medium text-slate-500">{d.name}</span>
        </div>
      ))}
      <span className="ml-1 self-center text-[10px] font-semibold tabular-nums" style={{ color: buy > sell ? TONE.buy : sell > buy ? TONE.sell : TONE.flat }}>{buy} to {sell}</span>
    </div>
  );
}
