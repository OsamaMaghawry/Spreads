// The volume profiles, painted behind the candles: a Lightweight Charts
// series primitive on the candle series, as the channels are
// (channelLayer.js). A profile over a day sits in that day's own span, its
// rows growing from the day's first candle; one over today, several days or
// what is on screen sits on the chart's right (or left) edge. Each row's
// length is its volume against the busiest; split, its buys and sells (or
// their difference); the value area stronger; the point of control and the
// value area's edges as lines; an earlier day's untested point of control
// carried to the right. The numbers are lib/indicators.js volumeProfiles.

const rgba = (hex, a) => {
  const n = parseInt(String(hex || "#94a3b8").slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export class ProfileLayer {
  constructor() {
    this.profiles = [];
    this.naked = [];
    this.nakedColor = "#7c3aed";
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

  set(profiles, naked = [], nakedColor = "#7c3aed") {
    this.profiles = Array.isArray(profiles) ? profiles.filter(Boolean) : [];
    this.naked = Array.isArray(naked) ? naked : [];
    this.nakedColor = nakedColor;
    this.requestUpdate?.();
  }

  paneViews() {
    return this.views;
  }

  /** The profile a point on the chart falls on (for its right-click menu), else null. */
  hit(x, y) {
    return (this.drawn || []).find((d) => x >= d.x1 && x <= d.x2 && y >= d.y1 && y <= d.y2) || null;
  }

  draw(target) {
    if (!this.chart || !this.series) return;
    const ts = this.chart.timeScale();
    const series = this.series;
    this.drawn = [];
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const right = mediaSize.width;
      for (const p of this.profiles) {
        let x1 = 0, x2 = right, edge = p.side === "left" ? "left" : "right";
        if (p.from !== null && p.from !== undefined) {
          const a = ts.timeToCoordinate(p.from);
          const b = ts.timeToCoordinate(p.to);
          if (a === null || b === null) continue;
          x1 = a; x2 = Math.max(a + 4, b); edge = "left";
        }
        const room = (p.from !== null && p.from !== undefined ? x2 - x1 : right) * (p.width || 25) / 100;
        const most = Math.max(...p.bins.map((b) => b.volume)) || 1;
        const op = p.op ?? 0.35;
        let top = Infinity, bottom = -Infinity;
        for (const b of p.bins) {
          const yTop = series.priceToCoordinate(b.to);
          const yBot = series.priceToCoordinate(b.from);
          if (yTop === null || yBot === null || !b.volume) continue;
          const y = Math.min(yTop, yBot) + 0.5;
          const h = Math.max(1, Math.abs(yBot - yTop) - 1);
          top = Math.min(top, y); bottom = Math.max(bottom, y + h);
          const len = (b.volume / most) * room;
          const start = edge === "right" ? x2 - len : x1;
          const fade = b.inValue ? 1 : 0.5;
          if (p.split === "bs" && b.buy !== undefined) {
            const buy = (b.buy / Math.max(1, b.buy + b.sell)) * len;
            ctx.fillStyle = rgba("#059669", op * fade);
            ctx.fillRect(edge === "right" ? x2 - buy : x1, y, buy, h);
            ctx.fillStyle = rgba("#e11d48", op * fade);
            ctx.fillRect(edge === "right" ? x2 - len : x1 + buy, y, len - buy, h);
          } else if (p.split === "delta" && b.buy !== undefined) {
            const d = ((b.buy - b.sell) / most) * room;
            ctx.fillStyle = rgba(d >= 0 ? "#059669" : "#e11d48", op);
            ctx.fillRect(edge === "right" ? x2 - Math.abs(d) : x1, y, Math.abs(d), h);
          } else {
            ctx.fillStyle = rgba(b.inValue ? p.cin || "#534ab7" : p.cout || "#94a3b8", op);
            ctx.fillRect(start, y, len, h);
          }
        }
        if (Number.isFinite(top)) this.drawn.push({ x1: edge === "right" ? x2 - room : x1, x2: edge === "right" ? x2 : x1 + room, y1: top, y2: bottom });
        const line = (price, color, dash, from = x1, to = x2) => {
          const y = series.priceToCoordinate(price);
          if (y === null) return;
          ctx.setLineDash(dash);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(from, Math.round(y) + 0.5);
          ctx.lineTo(to, Math.round(y) + 0.5);
          ctx.stroke();
        };
        if (p.poc !== false) line(p.poc, rgba(p.cpoc || "#7c3aed", 0.9), []);
        if (p.vahl !== false) { line(p.vah, rgba("#64748b", 0.7), [4, 4]); line(p.val, rgba("#64748b", 0.7), [4, 4]); }
        ctx.setLineDash([]);
      }
      // Earlier days' untested points of control, from that day's end to the right edge.
      for (const n of this.naked) {
        const x = ts.timeToCoordinate(n.from);
        const y = series.priceToCoordinate(n.price);
        if (y === null) continue;
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = rgba(this.nakedColor, 0.85);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(x === null ? 0 : x, Math.round(y) + 0.5);
        ctx.lineTo(right, Math.round(y) + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });
  }
}
