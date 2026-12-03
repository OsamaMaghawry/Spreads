import { xAtLogical } from "./chartCoords";
import { untilText } from "../../lib/sessions";

// The Sessions indicator drawn (lib/sessions.js, lib/indicators.js "sessions"):
// each session's candles shaded in its colour, its name at the top, its high
// and low across it, a line where it opens, and a dashed line where each
// futures trading day begins. Under the candles, as a series primitive on the
// candle series (as the bubbles are, bubbleLayer.js).

const rgba = (hex, a) => {
  const n = parseInt(String(hex || "#94a3b8").slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export class SessionLayer {
  constructor() {
    this.list = [];
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
    const layer = this;
    this.views = [
      { zOrder: () => "bottom", renderer: () => ({ draw: (target) => layer.draw(target) }) },
      { zOrder: () => "top", renderer: () => ({ draw: (target) => layer.drawClock(target) }) }
    ];
  }

  attached({ chart, series, requestUpdate }) {
    this.chart = chart;
    this.series = series;
    this.requestUpdate = requestUpdate;
  }

  detached() {
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
  }

  /** @param {any[]} list one entry per Sessions indicator shown */
  set(list) {
    this.list = Array.isArray(list) ? list : [];
    this.requestUpdate?.();
  }

  paneViews() {
    return this.views;
  }

  draw(target) {
    if (!this.chart || !this.series || !this.list.length) return;
    const ts = this.chart.timeScale();
    const series = this.series;
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const W = mediaSize.width;
      const H = mediaSize.height;
      const half = Math.max(1, ts.options().barSpacing || 6) / 2;
      for (const s of this.list) {
        for (const t of s.days || []) {
          const x = ts.timeToCoordinate(t);
          if (x === null || x < -half || x > W + half) continue;
          ctx.strokeStyle = "rgba(100, 116, 139, 0.55)";
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(Math.round(x - half) + 0.5, 0);
          ctx.lineTo(Math.round(x - half) + 0.5, H);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        // Sessions that overlap (London and New York) stack their names.
        const row = new Map();
        for (const b of s.blocks || []) {
          const x1 = ts.timeToCoordinate(b.from);
          const x2 = ts.timeToCoordinate(b.to);
          if (x1 === null || x2 === null) continue;
          const left = x1 - half;
          const right = x2 + half;
          if (right < 0 || left > W) continue;
          if (s.fill) {
            ctx.fillStyle = rgba(b.color, s.op);
            ctx.fillRect(left, 0, right - left, H);
          }
          if (s.opens) {
            ctx.strokeStyle = rgba(b.color, 0.7);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(Math.round(left) + 0.5, 0);
            ctx.lineTo(Math.round(left) + 0.5, H);
            ctx.stroke();
          }
          if (s.hl) {
            ctx.strokeStyle = rgba(b.color, 0.85);
            ctx.lineWidth = 1;
            ctx.setLineDash([5, 3]);
            for (const price of [b.high, b.low]) {
              const y = series.priceToCoordinate(price);
              if (y === null) continue;
              ctx.beginPath();
              ctx.moveTo(left, Math.round(y) + 0.5);
              ctx.lineTo(right, Math.round(y) + 0.5);
              ctx.stroke();
            }
            ctx.setLineDash([]);
          }
          if (s.names && right - left > 24) {
            const key = Math.round(left);
            const r = [...row.entries()].filter(([k, end]) => k < right && end > left).length;
            row.set(key, right);
            ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
            ctx.fillStyle = rgba(b.color, 0.9);
            ctx.textBaseline = "top";
            ctx.fillText(b.label, Math.max(left, 0) + 4, 4 + r * 13);
          }
        }
        // The coming sessions, in the empty space past the last candle: the
        // rest of one open now, and each one's next opening.
        if (s.ahead && s.count) {
          const xOf = (t) => xAtLogical(ts, s.count - 1.5 + (t - s.last) / s.step);
          const edge = xOf(s.last + s.step);
          const future = [...(s.now || []).map((x) => ({ ...x, from: s.last + s.step, going: true })), ...(s.next || [])];
          future.forEach((b, i) => {
            const x1 = Math.max(xOf(b.from) ?? 0, edge ?? 0);
            const x2 = xOf(b.to);
            if (x2 === null || x2 <= x1 || x1 > W) return;
            ctx.fillStyle = rgba(b.color, s.op * 0.7);
            ctx.fillRect(x1, 0, x2 - x1, H);
            ctx.strokeStyle = rgba(b.color, 0.6);
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            if (!b.going) { ctx.moveTo(Math.round(x1) + 0.5, 0); ctx.lineTo(Math.round(x1) + 0.5, H); }
            ctx.moveTo(Math.round(x2) + 0.5, 0);
            ctx.lineTo(Math.round(x2) + 0.5, H);
            ctx.stroke();
            ctx.setLineDash([]);
            if (!b.going && x2 - x1 > 24) {
              ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
              ctx.fillStyle = rgba(b.color, 0.9);
              ctx.textBaseline = "top";
              ctx.fillText(`${b.label} (next)`, x1 + 4, 4 + (i % 2) * 13);
            }
          });
        }
      }
    });
  }

  // Top right: the sessions open now and the next to open, with the time to each.
  drawClock(target) {
    const s = this.list.find((x) => x.clock && x.next);
    if (!s) return;
    const at = s.live ? Date.now() / 1000 : s.at;
    const ny = (t) => new Date(t * 1000).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false });
    const rows = [
      ...(s.now || []).filter((x) => x.to > at).map((x) => ({ color: x.color, text: `Now: ${x.label} · closes in ${untilText(x.to - at)}` })),
      ...(s.next || []).filter((x) => x.from > at).slice(0, 2).map((x) => ({ color: x.color, text: `Next: ${x.label} · opens in ${untilText(x.from - at)} (${ny(x.from)} NY)` }))
    ];
    if (!rows.length) return;
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
      const w = Math.max(...rows.map((r) => ctx.measureText(r.text).width)) + 26;
      const h = rows.length * 16 + 8;
      const x = mediaSize.width - w - 8;
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.rect(x + 0.5, 6.5, w, h);
      ctx.fill();
      ctx.stroke();
      ctx.textBaseline = "middle";
      rows.forEach((r, i) => {
        const y = 6 + 4 + i * 16 + 8;
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.arc(x + 10, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#1e293b";
        ctx.fillText(r.text, x + 19, y);
      });
    });
  }
}
