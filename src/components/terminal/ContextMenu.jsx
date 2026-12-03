import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import usePortalRoot from "./usePortalRoot";

// A right-click menu, as trading platforms have them (1 Dec, the owner): one
// short menu for what was clicked: the chart's own on empty space, an
// indicator's, a drawing's or a trade's on that object, never a list of
// everything. Items: { label, hint, tone ("buy" | "sell"), run, sub: [items] }
// (a submenu, opened by hover, a click or the right arrow), "-" for a
// divider, { head } for a heading. Escape, a click elsewhere or scrolling
// closes it. On a phone a long press opens the same menu.

function Items({ items, onClose, depth = 0 }) {
  const [open, setOpen] = useState(-1);
  const rows = useRef([]);
  return items.filter(Boolean).map((it, i) => {
    if (it === "-") return <div key={i} className="mx-1.5 my-1 h-px bg-slate-200" />;
    if (it.head) return <div key={i} className="max-w-[320px] truncate px-2.5 pb-0.5 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{it.head}</div>;
    const sub = Array.isArray(it.sub) && it.sub.length > 0;
    return (
      <div key={i} className="relative" onMouseEnter={() => setOpen(sub ? i : -1)} onMouseLeave={() => sub && setOpen(-1)}>
        <button ref={(el) => { rows.current[i] = el; }} type="button" role="menuitem" aria-haspopup={sub || undefined} aria-expanded={sub ? open === i : undefined} disabled={it.disabled}
          onClick={() => { if (sub) { setOpen(open === i ? -1 : i); return; } onClose(); it.run?.(); }}
          onKeyDown={(e) => { if (sub && e.key === "ArrowRight") { e.preventDefault(); setOpen(i); } }}
          className={`flex min-h-[34px] w-full items-center gap-3 rounded-lg px-2.5 text-left hover:bg-indigo-50 focus:bg-indigo-50 focus:outline-none disabled:opacity-40 ${it.tone === "buy" ? "font-semibold text-emerald-700" : it.tone === "sell" ? "font-semibold text-rose-700" : "text-slate-800"}`}>
          <span className="min-w-0 flex-1 truncate">{it.label}</span>
          {it.hint && <span className="shrink-0 font-mono text-xs text-slate-400">{it.hint}</span>}
          {sub && <span className="shrink-0 text-slate-400">›</span>}
        </button>
        {sub && open === i && (
          <div role="menu" data-sub className="absolute left-full top-0 z-10 -ml-1 min-w-[210px] rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl">
            <Items items={it.sub} onClose={onClose} depth={depth + 1} />
          </div>
        )}
      </div>
    );
  });
}

export default function ContextMenu({ at, items, onClose }) {
  const portal = usePortalRoot();
  const box = useRef(null);
  useEffect(() => {
    if (!at) return undefined;
    const away = (e) => { if (!box.current?.contains(e.target)) onClose(); };
    const key = (e) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const list = [...(box.current?.querySelectorAll("button") || [])];
      const i = list.indexOf(document.activeElement);
      list[(i + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length]?.focus();
    };
    document.addEventListener("mousedown", away, true);
    document.addEventListener("touchstart", away, true);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("mousedown", away, true);
      document.removeEventListener("touchstart", away, true);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [at, onClose]);
  useEffect(() => {
    if (!at || !box.current) return;
    const r = box.current.getBoundingClientRect();
    // Room for a submenu on the right; else the menu sits further left.
    const room = 220;
    box.current.style.left = `${Math.max(8, Math.min(at.x, window.innerWidth - r.width - room - 8))}px`;
    box.current.style.top = `${Math.max(8, Math.min(at.y, window.innerHeight - r.height - 8))}px`;
    box.current.querySelector("button")?.focus();
  }, [at]);
  if (!at) return null;
  return createPortal(
    <div ref={box} role="menu" className="fixed z-[90] min-w-[230px] max-w-[90vw] rounded-xl border border-slate-200 bg-white p-1.5 text-[13.5px] shadow-2xl" style={{ left: at.x, top: at.y }}
      onContextMenu={(e) => e.preventDefault()}>
      <Items items={items} onClose={onClose} />
    </div>,
    portal
  );
}

/** Long press (a phone's right-click): call `fire(x, y)` after holding still for 550 ms. */
export function longPress(fire) {
  let timer = null;
  let start = null;
  return {
    onTouchStart: (e) => {
      const t = e.touches[0];
      start = { x: t.clientX, y: t.clientY };
      clearTimeout(timer);
      timer = setTimeout(() => fire(start.x, start.y), 550);
    },
    onTouchMove: (e) => {
      const t = e.touches[0];
      if (start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) clearTimeout(timer);
    },
    onTouchEnd: () => clearTimeout(timer),
    onTouchCancel: () => clearTimeout(timer)
  };
}
