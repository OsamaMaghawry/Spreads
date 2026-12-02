// The futures replay's heatmap and line views (2 Dec, the owner, with a
// Bookmap picture: "How to have a chart like this. It seems a line chart with
// liquidity and bubbles"; "give me the chart now then I see the data later").
// A series primitive on the candle series, as the bubbles are
// (bubbleLayer.js):
//   below the candles: the resting orders, one pixel column per moment, each
//   price coloured by its size (navy for little, through blue, to orange and
//   red for the biggest), from the order book hours (lib/depthFile.js);
//   on top: the price as a line (each second's last trade when the book is in,
//   else the candles' closes), the best bid and ask, the book at the replay's
//   moment along the right edge, and the size under the pointer.
// Nothing past the replay's moment is drawn.

import { EMPTY } from "../../lib/depthFile";

// Navy, blue, pale blue, orange, red: the mock-up's palette.
const STOPS = [[11, 18, 38], [23, 64, 140], [70, 140, 220], [170, 215, 245], [250, 170, 60], [230, 50, 40]];
const PALETTE = (() => {
  const out = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const f = (i / 255) * (STOPS.length - 1);
    const a = Math.floor(f), b = Math.min(STOPS.length - 1, a + 1), k = f - a;
    for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(STOPS[a][c] + (STOPS[b][c] - STOPS[a][c]) * k);
  }
  return out;
})();
export const HEAT_BACK = "#0b1226";
const short = (q) => (q >= 1e6 ? `${(q / 1e6).toFixed(1)}M` : q >= 1000 ? `${(q / 1000).toFixed(q >= 1e4 ? 0 : 1)}k` : String(q));

export class HeatmapLayer {
  constructor() {
    this.view = "candles";
    this.hours = [];
    this.bars = [];
    this.cursor = null;
    this.step = 60;
    this.opts = {};
    this.timeAt = null;
    this.pointer = null;
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
    this.canvas = null;
    const layer = this;
    this.views = [
      { zOrder: () => "bottom", renderer: () => ({ draw: (target) => layer.drawHeat(target) }) },
      { zOrder: () => "top", renderer: () => ({ draw: (target) => layer.drawTop(target) }) }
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

  /**
   * @param {{ view?: string, hours?: any[], bars?: any[], cursor?: number|null, step?: number, opts?: any, timeAt?: (x: number) => number|null }} s
   */
  set(s) {
    Object.assign(this, s);
    this.requestUpdate?.();
  }

  point(p) {
    this.pointer = p;
    if (this.view === "heatmap") this.requestUpdate?.();
  }

  paneViews() {
    return this.view === "candles" ? [] : this.views;
  }

  // The hour and record holding second `s`, else null.
  rec(s) {
    for (const h of this.hours) {
      const i = s - h.start;
      if (i >= 0 && i < h.seconds) return h.base[i] === EMPTY ? null : { h, i };
    }
    return null;
  }

  // The latest record at or before `s`, looking back up to a minute.
  recBefore(s) {
    for (let k = 0; k < 60; k++) { const r = this.rec(s - k); if (r) return r; }
    return null;
  }

  drawHeat(target) {
    if (this.view !== "heatmap" || !this.chart || !this.series) return;
    const series = this.series;
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const W = Math.max(1, Math.floor(mediaSize.width)), H = Math.max(1, Math.floor(mediaSize.height));
      ctx.fillStyle = HEAT_BACK;
      ctx.fillRect(0, 0, W, H);
      if (!this.hours.length || !this.timeAt) return;
      const bright = Math.max(1, Number(this.opts.bright) || 400);
      const hide = Math.max(0, Number(this.opts.hide) || 0);
      const tick = this.hours[0].tick;
      // Each pixel row's tick number.
      const rowTick = new Int32Array(H);
      for (let y = 0; y < H; y++) {
        const p = series.coordinateToPrice(y);
        rowTick[y] = p === null ? EMPTY : Math.round(p / tick);
      }
      const img = ctx.createImageData(W, H);
      const px = img.data;
      const until = this.cursor ?? Infinity;
      for (let x = 0; x < W; x++) {
        const t = this.timeAt(x);
        if (t === null || !(t < until)) continue;
        const r = this.rec(Math.floor(t));
        if (!r) continue;
        const { h, i } = r;
        const base = h.base[i], rows = h.rows, off = i * rows;
        for (let y = 0; y < H; y++) {
          const k = rowTick[y] - base;
          if (k < 0 || k >= rows) continue;
          const size = h.sizes[off + k];
          if (!size || size < hide) continue;
          const c = Math.min(255, Math.round(Math.sqrt(Math.min(1, size / bright)) * 255)) * 3;
          const o = (y * W + x) * 4;
          px[o] = PALETTE[c]; px[o + 1] = PALETTE[c + 1]; px[o + 2] = PALETTE[c + 2]; px[o + 3] = 255;
        }
      }
      if (!this.canvas) this.canvas = document.createElement("canvas");
      const off = this.canvas;
      if (off.width !== W || off.height !== H) { off.width = W; off.height = H; }
      off.getContext("2d")?.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, W, H);
    });
  }

  drawTop(target) {
    if (this.view === "candles" || !this.chart || !this.series) return;
    const series = this.series;
    const ts = this.chart.timeScale();
    const heat = this.view === "heatmap";
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const W = mediaSize.width, H = mediaSize.height;
      const until = this.cursor ?? Infinity;
      const tick = this.hours[0]?.tick;
      // The price, a second at a time when the book is in, else the closes.
      const line = (pick, color, width) => {
        ctx.beginPath();
        let on = false, lastY = null;
        for (let x = 0; x < W; x++) {
          const t = this.timeAt?.(x);
          if (t === null || t === undefined || !(t < until)) { on = false; continue; }
          const r = this.rec(Math.floor(t));
          const v = r ? r.h[pick][r.i] : EMPTY;
          if (v === EMPTY) { on = false; continue; }
          const y = series.priceToCoordinate(v * tick);
          if (y === null) { on = false; continue; }
          if (!on) ctx.moveTo(x, y); else { if (lastY !== null) ctx.lineTo(x, lastY); ctx.lineTo(x, y); }
          on = true; lastY = y;
        }
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
      };
      const book = this.hours.length > 0 && !!this.timeAt;
      if (book && heat && this.opts.bidask !== false) {
        line("bid", "rgba(52, 211, 153, 0.9)", 1);
        line("ask", "rgba(251, 113, 133, 0.9)", 1);
      }
      if (book) line("last", heat ? "#ffffff" : "#334155", 1.5);
      else {
        ctx.beginPath();
        let n = 0;
        for (const b of this.bars) {
          if (!(b.time < until)) break;
          const x = ts.timeToCoordinate(b.time);
          const y = series.priceToCoordinate(b.close);
          if (x === null || y === null) continue;
          if (n++) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.strokeStyle = heat ? "#ffffff" : "#334155"; ctx.lineWidth = 1.5; ctx.stroke();
      }
      if (!heat || !book) return;
      // The book at the replay's moment, along the right edge.
      const now = this.recBefore(Math.floor(Math.min(until - 1, this.timeAt(W - 1) ?? until - 1)));
      if (now && this.opts.dom !== false) {
        const { h, i } = now;
        const last = h.last[i];
        let most = 1;
        for (let r = 0; r < h.rows; r++) most = Math.max(most, h.sizes[i * h.rows + r]);
        const wide = Math.min(90, W * 0.18);
        const th = Math.max(1, Math.abs((series.priceToCoordinate(0) ?? 0) - (series.priceToCoordinate(tick) ?? 1)));
        for (let r = 0; r < h.rows; r++) {
          const size = h.sizes[i * h.rows + r];
          if (!size) continue;
          const k = h.base[i] + r;
          const y = series.priceToCoordinate(k * tick);
          if (y === null || y < 0 || y > H) continue;
          const w = Math.max(1, wide * size / most);
          ctx.fillStyle = last !== EMPTY && k > last ? "rgba(244, 63, 94, 0.75)" : "rgba(16, 185, 129, 0.75)";
          ctx.fillRect(W - w, y - Math.max(1, th - 1) / 2, w, Math.max(1, th - 1));
        }
      }
      // The size under the pointer.
      const p = this.pointer;
      if (p && tick) {
        const t = this.timeAt(p.x);
        const price = series.coordinateToPrice(p.y);
        const r = t === null || !(t < until) ? null : this.rec(Math.floor(t));
        if (r && price !== null) {
          const k = Math.round(price / tick);
          const row = k - r.h.base[r.i];
          const size = row >= 0 && row < r.h.rows ? r.h.sizes[r.i * r.h.rows + row] : 0;
          const last = r.h.last[r.i];
          const side = last === EMPTY ? "" : k < last ? "BID " : k > last ? "ASK " : "";
          const text = `${side}${short(size)} at ${(k * tick).toFixed(2)}`;
          ctx.font = "600 11px ui-monospace, Menlo, monospace";
          const tw = ctx.measureText(text).width + 10;
          const bx = Math.min(W - tw - 2, p.x + 12), by = Math.max(2, p.y - 24);
          ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
          ctx.fillRect(bx, by, tw, 18);
          ctx.fillStyle = "#f8fafc";
          ctx.textBaseline = "middle";
          ctx.fillText(text, bx + 5, by + 9);
        }
      }
    });
  }
}
