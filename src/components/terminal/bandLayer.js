// Price bands shaded under the candles, such as the prior session's value
// area from the Market State (lib/marketState.js): a light fill between two
// prices, from a start time to the right edge, with a small name at its left.
// A series primitive on the candle series, as the sessions are (sessionLayer.js).

const rgba = (hex, a) => {
  const n = parseInt(String(hex || "#94a3b8").slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export class BandLayer {
  constructor() {
    /** @type {{ from: number, top: number, bottom: number, color: string, alpha?: number, name?: string }[]} */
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

  /** @param {any[]} list */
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
      for (const b of this.list) {
        const y1 = series.priceToCoordinate(b.top);
        const y2 = series.priceToCoordinate(b.bottom);
        if (y1 === null || y2 === null) continue;
        // Before the first candle shown, the start is off the left edge.
        const x0 = ts.timeToCoordinate(b.from);
        const first = ts.getVisibleRange?.()?.from;
        const left = x0 !== null ? Math.max(0, x0) : first != null && b.from < Number(first) ? 0 : null;
        if (left === null || left >= W) continue;
        const top = Math.min(y1, y2), h = Math.abs(y2 - y1);
        ctx.fillStyle = rgba(b.color, b.alpha ?? 0.1);
        ctx.fillRect(left, top, W - left, h);
        // A faint edge on each side, so the band's limits read clearly.
        ctx.strokeStyle = rgba(b.color, 0.45);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const y of [top, top + h]) { ctx.moveTo(left, Math.round(y) + 0.5); ctx.lineTo(W, Math.round(y) + 0.5); }
        ctx.stroke();
        if (b.name && h > 12) {
          ctx.font = "10px system-ui, sans-serif";
          ctx.fillStyle = rgba(b.color, 0.8);
          // At the bottom edge: the top is often above the view or under the legend.
          ctx.textBaseline = "bottom";
          ctx.fillText(b.name, left + 4, Math.min(top + h, mediaSize.height) - 2);
        }
      }
    });
  }
}
