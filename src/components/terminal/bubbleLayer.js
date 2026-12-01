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
    target.useMediaCoordinateSpace(({ context: ctx }) => {
      const biggest = Math.max(...this.trades.map((t) => t.size)) || 1;
      const space = Math.max(2, ts.options().barSpacing || 6);
      const labelled = new Set([...this.trades].sort((a, b) => b.size - a.size).slice(0, 5));
      for (const t of this.trades) {
        const s = t.style || {};
        const x0 = ts.timeToCoordinate(t.time);
        const y = series.priceToCoordinate(t.price);
        if (x0 === null || y === null) continue;
        const x = s.place === "mid" ? x0 : x0 - space / 2 + space * Math.min(1, Math.max(0, (t.at - t.time) / (s.step || 60)));
        const f = s.scale === "linear" ? t.size / biggest : s.scale === "log" ? Math.log(1 + t.size) / Math.log(1 + biggest) : Math.sqrt(t.size / biggest);
        const r = ((s.mind ?? 6) + ((s.maxd ?? 36) - (s.mind ?? 6)) * f) / 2;
        const color = t.side === "buy" ? s.cbuy || "#059669" : s.csell || "#e11d48";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = rgba(color, s.op ?? 0.3);
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = rgba(color, 0.9);
        ctx.stroke();
        if ((s.label === "all" || (s.label === "big" && labelled.has(t))) && r >= 7) {
          ctx.fillStyle = "#1e293b";
          ctx.font = "600 10px ui-monospace, Menlo, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(short(t.size), x, y);
        }
        this.drawn.push({ x, y, r, trade: t });
      }
    });
  }
}
