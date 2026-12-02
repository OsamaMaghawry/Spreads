// Big trades as bubbles over the candles (30 Nov, the owner: "What about
// bubbles?"; their settings 1 Dec): each a circle at the price it traded,
// placed in its candle when it printed (or at the candle's centre), its size
// by the setting (square root: the area matches the size), its colours,
// fill and labels as set. A series primitive on the candle series, as the
// channels are (channelLayer.js); the trades come from functions/terminal
// "flow", filtered by lib/indicators.js bubblesFor.

const rgba = (hex, a) => {
  const n = parseInt(String(hex || "#94a3b8").slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
// The colour paler (toward white) for a small trade, full for the biggest.
const mix = (hex, g) => {
  const n = parseInt(String(hex || "#94a3b8").slice(1), 16);
  const k = 0.55 * (1 - g);
  const c = (v) => Math.round(v + (255 - v) * k);
  return `#${[c(n >> 16), c((n >> 8) & 255), c(n & 255)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
};
const short = (q) => (q >= 1e6 ? `${(q / 1e6).toFixed(1)}M` : q >= 1000 ? `${(q / 1000).toFixed(q >= 1e4 ? 0 : 1)}k` : String(q));

export class BubbleLayer {
  constructor() {
    this.trades = [];
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
    this.drawn = [];
    const layer = this;
    this.views = [{ zOrder: () => "top", renderer: () => ({ draw: (target) => layer.draw(target) }) }];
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

  set(trades) {
    this.trades = Array.isArray(trades) ? trades : [];
    this.requestUpdate?.();
  }

  paneViews() {
    return this.views;
  }

  /** The bubble under a point (for its right-click menu), else null. */
  hit(x, y) {
    let best = null;
    for (const d of this.drawn) {
      const dist = Math.hypot(d.x - x, d.y - y);
      if (dist <= d.r + 2 && (!best || dist < best.dist)) best = { ...d, dist };
    }
    return best?.trade || null;
  }

  draw(target) {
    this.drawn = [];
    if (!this.chart || !this.series || !this.trades.length) return;
    const ts = this.chart.timeScale();
    const series = this.series;
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const space = Math.max(2, ts.options().barSpacing || 6);
      // Where each one is, and which are in view.
      const placed = [];
      for (const t of this.trades) {
        const s = t.style || {};
        const x0 = ts.timeToCoordinate(t.time);
        const y = series.priceToCoordinate(t.price);
        if (x0 === null || y === null) continue;
        const x = s.place === "mid" ? x0 : x0 - space / 2 + space * Math.min(1, Math.max(0, (t.at - t.time) / (s.step || 60)));
        placed.push({ t, s, x, y, seen: x >= 0 && x <= mediaSize.width && y >= 0 && y <= mediaSize.height });
      }
      // Adaptive (2 Dec, the owner: "The big bubble need to be adaptive with
      // sizes and colors"): sized against the biggest in view, so one huge
      // trade off screen does not shrink the rest; the largest kept to a few
      // candles wide when zoomed out; and the bigger, the deeper the colour.
      const fitScreen = (placed[0]?.s.fit || "screen") === "screen";
      const pool = fitScreen ? placed.filter((p) => p.seen) : placed;
      const wOf = (t) => (Number.isFinite(t.w) ? t.w : t.size);
      const biggest = Math.max(1e-9, ...pool.map((p) => wOf(p.t)));
      const smallest = Math.min(...pool.map((p) => wOf(p.t)));
      const labelled = new Set([...pool].sort((a, b) => wOf(b.t) - wOf(a.t)).slice(0, 5).map((p) => p.t));
      for (const { t, s, x, y } of placed) {
        const w = wOf(t);
        const f = Math.min(1, s.scale === "linear" ? w / biggest : s.scale === "log" ? Math.log(1 + w) / Math.log(1 + biggest) : Math.sqrt(w / biggest));
        const mind = s.mind ?? 6;
        const maxd = s.zoom === false ? (s.maxd ?? 36) : Math.max(mind + 4, Math.min(s.maxd ?? 36, space * 4));
        const r = (mind + (maxd - mind) * f) / 2;
        const color = t.side === "buy" ? s.cbuy || "#059669" : s.csell || "#e11d48";
        // Its place among those in view, smallest to biggest, for the shade.
        const g = s.shade === "flat" || biggest === smallest ? null : Math.min(1, Math.max(0, (w - smallest) / (biggest - smallest)));
        const op = s.op ?? 0.3;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = g === null ? rgba(color, op) : rgba(mix(color, g), Math.min(0.9, op * (0.45 + 1.6 * g)));
        ctx.fill();
        ctx.lineWidth = g === null ? 1.25 : 1 + 1.25 * g;
        ctx.strokeStyle = rgba(g === null ? color : mix(color, g), 0.9);
        ctx.stroke();
        if ((s.label === "all" || (s.label === "big" && labelled.has(t))) && r >= 7) {
          ctx.fillStyle = "#1e293b";
          ctx.font = "600 10px ui-monospace, Menlo, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(s.count ? `${t.n || 1}×` : short(t.size), x, y);
        }
        this.drawn.push({ x, y, r, trade: t });
      }
    });
  }
}
