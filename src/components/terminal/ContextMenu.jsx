import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

// A right-click menu (1 Dec, the owner: "why are not utilizing the Right
// click in general like any platform?!!"), on the page above everything, at
// the pointer and kept on screen. Items: { label, hint (a key or price at the
// right), tone ("buy" | "sell"), run } , "-" for a divider, or { head } for a
// heading. Escape, a click elsewhere or scrolling closes it; the arrows move
// between items. On a phone a long press opens the same menu.

export default function ContextMenu({ at, items, onClose }) {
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
    box.current.style.left = `${Math.max(8, Math.min(at.x, window.innerWidth - r.width - 8))}px`;
    box.current.style.top = `${Math.max(8, Math.min(at.y, window.innerHeight - r.height - 8))}px`;
    box.current.querySelector("button")?.focus();
  }, [at]);
  if (!at) return null;
  return createPortal(
    <div ref={box} role="menu" className="fixed z-[90] min-w-[240px] max-w-[90vw] rounded-xl border border-slate-200 bg-white p-1.5 text-[13.5px] shadow-2xl" style={{ left: at.x, top: at.y }}
      onContextMenu={(e) => e.preventDefault()}>
      {items.filter(Boolean).map((it, i) => {
        if (it === "-") return <div key={i} className="mx-1.5 my-1 h-px bg-slate-200" />;
        if (it.head) return <div key={i} className="px-2.5 pb-0.5 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{it.head}</div>;
        return (
          <button key={i} type="button" role="menuitem" disabled={it.disabled}
            onClick={() => { onClose(); it.run?.(); }}
            className={`flex min-h-[36px] w-full items-center gap-3 rounded-lg px-2.5 text-left hover:bg-indigo-50 focus:bg-indigo-50 focus:outline-none disabled:opacity-40 ${it.tone === "buy" ? "font-semibold text-emerald-700" : it.tone === "sell" ? "font-semibold text-rose-700" : "text-slate-800"}`}>
            <span className="min-w-0 flex-1 truncate">{it.label}</span>
            {it.hint && <span className="shrink-0 font-mono text-xs text-slate-400">{it.hint}</span>}
          </button>
        );
      })}
    </div>,
    document.body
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
