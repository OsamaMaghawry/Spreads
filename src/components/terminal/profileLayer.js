// The volume profile, painted on the chart's right edge behind the candles:
// a Lightweight Charts series primitive on the candle series, as the
// channels are (channelLayer.js). Each bin a bar from the right edge, its
// length the bin's volume against the busiest; the value area darker; the
// point of control a line across the chart. The numbers are
// lib/indicators.js volumeProfile; this is only paint.

export class ProfileLayer {
  constructor() {
    this.profiles = [];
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

  set(profiles) {
    this.profiles = Array.isArray(profiles) ? profiles.filter(Boolean) : [];
    this.requestUpdate?.();
  }

  paneViews() {
    return this.views;
  }

  draw(target) {
    if (!this.series || !this.profiles.length) return;
    const series = this.series;
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const width = Math.min(220, mediaSize.width * 0.28);
      const right = mediaSize.width;
      for (const p of this.profiles) {
        const most = Math.max(...p.bins.map((b) => b.volume)) || 1;
        for (const b of p.bins) {
          const y1 = series.priceToCoordinate(b.to);
          const y2 = series.priceToCoordinate(b.from);
          if (y1 === null || y2 === null || !b.volume) continue;
          const w = (b.volume / most) * width;
          ctx.fillStyle = b.inValue ? "rgba(83, 74, 183, 0.32)" : "rgba(100, 116, 139, 0.2)";
          ctx.fillRect(right - w, Math.min(y1, y2) + 0.5, w, Math.max(1, Math.abs(y2 - y1) - 1));
        }
        const line = (price, color, dash) => {
          const y = series.priceToCoordinate(price);
          if (y === null) return;
          ctx.setLineDash(dash);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(0, Math.round(y) + 0.5);
          ctx.lineTo(right, Math.round(y) + 0.5);
          ctx.stroke();
        };
        line(p.poc, "rgba(124, 58, 237, 0.9)", []);
        line(p.vah, "rgba(100, 116, 139, 0.7)", [4, 4]);
        line(p.val, "rgba(100, 116, 139, 0.7)", [4, 4]);
        ctx.setLineDash([]);
      }
    });
  }
}
