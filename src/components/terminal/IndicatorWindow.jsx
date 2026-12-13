import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import usePortalRoot from "./usePortalRoot";
import { Eye, EyeOff, Settings2, X, Copy } from "lucide-react";
import { INDICATORS, paramType, paramOptions, paramRange, cleanParam, indicatorLabel, defaultParams } from "@/lib/indicators";

// The chart's indicators in a window of their own (1 Dec, the owner's
// approved design: "The indicators setting gets buried below the end of
// chart. can't see it"): over the page, never inside the chart, so nothing
// is cut off. On the left, what is on the chart (hide, settings, duplicate,
// remove) and Add by group; on the right, the one picked, its settings in
// tabs. Every change shows on the chart at once; Cancel puts back what was
// there when the window opened, Apply keeps it (with the account, as the
// chart keeps its indicators), Save as default makes it how that indicator
// starts next time. On a phone it fills the screen from the bottom.

const UNIT = { measure: (x) => (x.params?.measure === "dollars" ? "$" : x.params?.measure === "pctbar" ? "% of the candle" : "shares") };

function Field({ p, x, onSet }) {
  const t = paramType(p);
  const v = x.params?.[p.key];
  const unit = typeof p.unit === "string" && UNIT[p.unit] ? UNIT[p.unit](x) : p.unit;
  const [text, setText] = useState(v ?? "");
  const [warn, setWarn] = useState("");
  useEffect(() => { setText(v ?? ""); }, [v]);
  if (t === "hidden") return null;
  if (t === "tog") {
    return (
      <label className="flex min-h-[40px] items-center gap-2.5 text-[13px]">
        <input type="checkbox" className="h-[18px] w-[18px] accent-indigo-600" checked={!!v} onChange={(e) => onSet(p.key, e.target.checked)} />
        {p.label}
      </label>
    );
  }
  let input;
  if (t === "seg") {
    input = (
      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-[3px]">
        {paramOptions(p).map(([o, l]) => (
          <button key={o} type="button" aria-pressed={v === o} onClick={() => onSet(p.key, o)}
            className={`min-h-[32px] flex-auto rounded-md px-2.5 text-[13px] font-semibold ${v === o ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>{l}</button>
        ))}
      </div>
    );
  } else if (t === "select") {
    input = (
      <select value={String(v ?? p.value)} onChange={(e) => onSet(p.key, e.target.value)}
        className="h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-[15px] focus:border-indigo-500 focus:outline-none">
        {paramOptions(p).map(([o, l]) => <option key={o} value={o}>{l}</option>)}
      </select>
    );
  } else if (t === "multi") {
    const list = Array.isArray(v) ? v : [];
    input = (
      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-[3px]">
        {paramOptions(p).map(([o, l]) => (
          <button key={o} type="button" aria-pressed={list.includes(o)} onClick={() => onSet(p.key, list.includes(o) ? list.filter((z) => z !== o) : [...list, o])}
            className={`min-h-[32px] flex-auto rounded-md px-2.5 text-[13px] font-semibold ${list.includes(o) ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>{String(l).replace("Min", "m").replace("Hour", "h")}</button>
        ))}
      </div>
    );
  } else if (t === "range") {
    input = (
      <div className="flex items-center gap-2">
        <input type="range" min={p.min} max={p.max} step={p.step || 1} value={Number(v)} onChange={(e) => onSet(p.key, Number(e.target.value))} className="w-full accent-indigo-600" />
        <span className="w-16 shrink-0 text-right text-xs tabular-nums text-slate-500">{v}{unit ? ` ${unit}` : ""}</span>
      </div>
    );
  } else if (t === "time") {
    input = (
      <input type="time" value={v || p.value} onChange={(e) => e.target.value && onSet(p.key, e.target.value)}
        className="h-10 w-36 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-[15px] tabular-nums focus:border-indigo-500 focus:outline-none" />
    );
  } else if (t === "color") {
    input = (
      <div className="flex items-center gap-2">
        <input type="color" value={v || x.color || "#2563eb"} onChange={(e) => onSet(p.key, e.target.value)} className="h-9 w-12 rounded-md border border-slate-200 bg-white p-0.5" />
        <span className="font-mono text-xs text-slate-500">{v || x.color}</span>
      </div>
    );
  } else {
    // Never change a number without saying so (13 Dec, the owner: "I can't
    // change the 100 you did with the Hurst!!!"): the range is shown, and a
    // value outside it, or not a number, says what it was set to instead.
    const range = paramRange(p);
    const fmt = (n) => (Number.isInteger(n) ? n.toLocaleString("en-US") : String(n));
    const put = (raw) => {
      if (raw === "" && p.blank) { setWarn(""); onSet(p.key, ""); return; }
      const n = Number(raw);
      if (!Number.isFinite(n) || raw === "") { setText(v ?? ""); setWarn(`Not a number; kept ${fmt(Number(v))}.`); return; }
      const kept = cleanParam(p, n);
      setText(kept);
      if (range && n < range[0]) setWarn(`The lowest is ${fmt(range[0])}; set to ${fmt(kept)}.`);
      else if (range && n > range[1]) setWarn(`The highest is ${fmt(range[1])}; set to ${fmt(kept)}.`);
      else if (kept !== n) setWarn(`Set to ${fmt(kept)} (whole numbers only).`);
      else setWarn("");
      onSet(p.key, kept);
    };
    const commit = () => put(String(text).replace(/,/g, "").trim());
    const step = (dir) => {
      const cur = Number(String(text).replace(/,/g, "")) || Number(v) || 0;
      const s = p.step || 1;
      put(String(Math.round((cur + dir * s) / s) * s));
    };
    input = (
      <div className="flex items-center gap-2">
        <input type="text" inputMode="decimal" value={text} placeholder={p.blank ? "—" : ""} onChange={(e) => setText(e.target.value)} onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); step(e.key === "ArrowUp" ? 1 : -1); }
          }}
          aria-label={p.label}
          className={`h-10 w-full min-w-0 rounded-lg border bg-white px-2.5 font-mono text-[15px] tabular-nums focus:outline-none ${warn ? "border-amber-400 focus:border-amber-500" : "border-slate-200 focus:border-indigo-500"}`} />
        <div className="flex shrink-0 flex-col">
          <button type="button" tabIndex={-1} aria-label={`More ${p.label}`} onMouseDown={(e) => e.preventDefault()} onClick={() => step(1)} className="flex h-5 w-6 items-center justify-center rounded-t border border-slate-200 text-[10px] text-slate-500 hover:bg-slate-50">▲</button>
          <button type="button" tabIndex={-1} aria-label={`Less ${p.label}`} onMouseDown={(e) => e.preventDefault()} onClick={() => step(-1)} className="flex h-5 w-6 items-center justify-center rounded-b border border-t-0 border-slate-200 text-[10px] text-slate-500 hover:bg-slate-50">▼</button>
        </div>
        {unit && <span className="shrink-0 text-xs text-slate-500">{unit}</span>}
      </div>
    );
  }
  const range = t === "range" ? null : paramRange(p);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-slate-800">{p.label}{range && <span className="ml-1.5 font-normal text-slate-400">{range[0].toLocaleString("en-US")} to {range[1].toLocaleString("en-US")}</span>}</span>
      {input}
      {warn && <span className="text-xs font-medium leading-snug text-amber-700">{warn}</span>}
      {p.hint && <span className="text-xs leading-snug text-slate-500">{p.hint}</span>}
    </div>
  );
}

/**
 * indicators: the chart's list; onChange(list): set it (the chart shows it at
 * once); onAdd(type) adds one with its defaults (returns its id); defaults /
 * onDefaults: the person's own starting settings per type.
 */
export default function IndicatorWindow({ open, onClose, indicators, onChange, onAdd, startId = null, onDefaults, phone = false }) {
  const portal = usePortalRoot();
  const [pickedId, setPickedId] = useState(startId);
  const [tab, setTab] = useState("");
  const [note, setNote] = useState("");
  const before = useRef(null);
  useEffect(() => {
    if (!open) return;
    before.current = indicators;
    setPickedId(startId || indicators[0]?.id || null);
    setTab("");
    // When it opens, not as the list changes underneath.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, startId]);
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, onClose]);
  const picked = indicators.find((x) => x.id === pickedId) || null;
  const def = picked ? INDICATORS[picked.type] : null;
  const tabs = useMemo(() => (def ? [...new Set(def.params.filter((p) => paramType(p) !== "hidden").map((p) => p.tab || "Inputs"))] : []), [def]);
  const curTab = tabs.includes(tab) ? tab : tabs[0];
  const groups = useMemo(() => {
    const g = {};
    for (const [type, d] of Object.entries(INDICATORS)) (g[d.group || "Other"] = g[d.group || "Other"] || []).push([type, d]);
    return Object.entries(g);
  }, []);
  if (!open) return null;

  const setParam = (key, value) => {
    if (!picked) return;
    const p = def.params.find((q) => q.key === key);
    onChange(indicators.map((x) => (x.id === picked.id ? { ...x, params: { ...x.params, [key]: cleanParam(p, value) } } : x)));
  };
  const toggle = (id) => onChange(indicators.map((x) => (x.id === id ? { ...x, hidden: !x.hidden } : x)));
  const remove = (id) => {
    const next = indicators.filter((x) => x.id !== id);
    onChange(next);
    if (id === pickedId) setPickedId(next[0]?.id || null);
  };
  const duplicate = (x) => { const id = onAdd(x.type, x.params); if (id) setPickedId(id); };
  const add = (type) => { const id = onAdd(type); if (id) { setPickedId(id); setTab(""); } };
  const flash = (t) => { setNote(t); setTimeout(() => setNote(""), 2200); };

  const body = (
    <div className={`fixed z-[80] flex ${phone ? "inset-0 flex-col justify-end" : "inset-y-0 right-0 w-[min(620px,100vw)]"}`} role="dialog" aria-modal="false" aria-label="Indicators">
      {phone && <button type="button" aria-label="Close" className="absolute inset-0 bg-slate-900/40" onClick={onClose} />}
      <div className={`relative flex min-h-0 flex-col bg-white shadow-2xl ${phone ? "max-h-[88vh] rounded-t-3xl" : "h-full w-full border-l border-slate-200"}`}>
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="flex-1 text-base font-semibold">Indicators</h2>
          {note && <span className="text-xs font-medium text-emerald-700">{note}</span>}
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <div className={`flex min-h-0 flex-1 ${phone ? "flex-col overflow-y-auto" : ""}`}>
          <div className={`${phone ? "" : "w-[230px] shrink-0 overflow-y-auto border-r border-slate-200"}`}>
            <div className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">On this chart</div>
            {!indicators.length && <p className="px-3 py-2 text-xs text-slate-500">None yet. Add one below.</p>}
            {indicators.map((x) => (
              <div key={x.id} className={`flex items-center gap-1 border-b border-slate-100 py-1 pl-3 pr-1 ${x.id === pickedId ? "bg-indigo-50" : ""}`}
                onContextMenu={(e) => { e.preventDefault(); setPickedId(x.id); }}>
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: x.params?.color || x.color }} />
                <button type="button" onClick={() => setPickedId(x.id)} className={`min-h-[40px] min-w-0 flex-1 text-left text-[13px] ${x.hidden ? "text-slate-400" : "text-slate-800"}`}>
                  <span className="block truncate font-medium">{INDICATORS[x.type].label}</span>
                  <span className="block truncate text-[11px] text-slate-500">{indicatorLabel(x)}</span>
                </button>
                <button type="button" onClick={() => toggle(x.id)} title={x.hidden ? "Show" : "Hide"} aria-label={`${x.hidden ? "Show" : "Hide"} ${indicatorLabel(x)}`} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100">
                  {x.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button type="button" onClick={() => duplicate(x)} title="Duplicate" aria-label={`Duplicate ${indicatorLabel(x)}`} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"><Copy className="h-4 w-4" /></button>
                <button type="button" onClick={() => remove(x.id)} title="Remove" aria-label={`Remove ${indicatorLabel(x)}`} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"><X className="h-4 w-4" /></button>
              </div>
            ))}
            <div className="px-3 pb-3 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Add</div>
            {groups.map(([g, list]) => (
              <div key={g} className="px-3 pb-3">
                <div className="mb-1.5 text-xs text-slate-500">{g}</div>
                <div className="flex flex-wrap gap-1.5">
                  {list.map(([type, d]) => (
                    <button key={type} type="button" onClick={() => add(type)} className="min-h-[32px] rounded-full border border-slate-200 px-3 text-[12.5px] font-medium hover:border-indigo-400 hover:bg-indigo-50">+ {d.label}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {picked ? (
              <>
                <div className="flex items-center gap-2 px-4 pt-3">
                  <Settings2 className="h-4 w-4 text-slate-400" />
                  <span className="truncate text-sm font-semibold">{indicatorLabel(picked)}</span>
                </div>
                <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 py-2" role="tablist">
                  {tabs.map((t) => (
                    <button key={t} type="button" role="tab" aria-selected={t === curTab} onClick={() => setTab(t)}
                      className={`min-h-[34px] shrink-0 rounded-lg px-3 text-[13px] font-semibold ${t === curTab ? "bg-indigo-50 text-indigo-700" : "text-slate-500 hover:bg-slate-50"}`}>{t}</button>
                  ))}
                </div>
                <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-1 gap-4 overflow-y-auto p-4 sm:grid-cols-2">
                  {def.params.filter((p) => (p.tab || "Inputs") === curTab).map((p) => <Field key={`${picked.id}:${p.key}`} p={p} x={picked} onSet={setParam} />)}
                  {!def.params.some((p) => (p.tab || "Inputs") === curTab) && <p className="text-sm text-slate-500">Nothing to set here.</p>}
                </div>
                <div className="flex items-center gap-1.5 border-t border-slate-200 px-3 py-3">
                  <button type="button" onClick={() => onChange(indicators.map((x) => (x.id === picked.id ? { ...x, params: defaultParams(picked.type) } : x)))}
                    className="min-h-[40px] rounded-lg border border-slate-200 px-2.5 text-[13px] font-semibold hover:bg-slate-50">Reset</button>
                  <button type="button" onClick={() => { onDefaults?.(picked.type, picked.params); flash(`Saved: ${INDICATORS[picked.type].label} starts like this`); }}
                    className="min-h-[40px] rounded-lg border border-slate-200 px-2.5 text-[13px] font-semibold hover:bg-slate-50">Save as default</button>
                  <span className="flex-1" />
                  <button type="button" onClick={() => { if (before.current) onChange(before.current); onClose(); }}
                    className="min-h-[40px] rounded-lg border border-slate-200 px-2.5 text-[13px] font-semibold hover:bg-slate-50">Cancel</button>
                  <button type="button" onClick={onClose} className="min-h-[40px] rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700">Apply</button>
                </div>
              </>
            ) : <p className="p-4 text-sm text-slate-500">Pick an indicator on the left, or add one.</p>}
          </div>
        </div>
      </div>
    </div>
  );
  return createPortal(body, portal);
}
