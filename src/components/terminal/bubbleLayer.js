// Big trades as bubbles over the candles (30 Nov, the owner: "What about
// bubbles?"): each a circle at the price it traded, in its candle, its area
// growing with its size; green a buy, red a sell (the tick rule's side, an
// estimate on shares). A series primitive on the candle series, as the
// channels are (channelLayer.js); the trades come from functions/terminal
// "flow".

export class BubbleLayer {
  constructor() {
    this.trades = [];
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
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

  draw(target) {
    if (!this.chart || !this.series || !this.trades.length) return;
    const ts = this.chart.timeScale();
    const series = this.series;
    target.useMediaCoordinateSpace(({ context: ctx }) => {
      const biggest = Math.max(...this.trades.map((t) => t.size)) || 1;
      const space = Math.max(4, ts.options().barSpacing || 6);
      for (const t of this.trades) {
        const x = ts.timeToCoordinate(t.time);
        const y = series.priceToCoordinate(t.price);
        if (x === null || y === null) continue;
        const r = Math.max(3, Math.min(space * 2.2, 26) * Math.sqrt(t.size / biggest));
        const buy = t.side === "buy";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = buy ? "rgba(5, 150, 105, 0.28)" : "rgba(225, 29, 72, 0.28)";
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = buy ? "rgba(5, 150, 105, 0.9)" : "rgba(225, 29, 72, 0.9)";
        ctx.stroke();
      }
    });
  }
}
