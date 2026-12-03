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
    this.views = [{ zOrder: () => "bottom", renderer: () => ({ draw: (target) => layer.draw(target) }) }];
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
      }
    });
  }
}
