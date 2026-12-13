// An indicator pane's name and settings at its top left ("Delta dots 5m 1h 4h
// D W", "RSI 14"), drawn inside the pane so it moves with it (13 Dec, the
// owner: "I wouldn't know what indicator is on the panel"). A series primitive
// on the pane's first series.

export class PaneLabel {
  /** @param {string} text */
  constructor(text) {
    this.text = text;
    // Pixels from the pane's top: more when the pane fills the chart, under the chart's own legend.
    this.top = 3;
    this.requestUpdate = null;
    const layer = this;
    this.views = [{ zOrder: () => "top", renderer: () => ({ draw: (target) => layer.draw(target) }) }];
  }

  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }

  detached() { this.requestUpdate = null; }

  paneViews() { return this.views; }

  /** @param {number} top */
  setTop(top) {
    if (top === this.top) return;
    this.top = top;
    this.requestUpdate?.();
  }

  draw(target) {
    if (!this.text) return;
    target.useMediaCoordinateSpace(({ context: ctx }) => {
      ctx.font = "600 11px system-ui, -apple-system, sans-serif";
      const w = ctx.measureText(this.text).width;
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.fillRect(4, this.top, w + 8, 16);
      ctx.fillStyle = "#475569";
      ctx.textBaseline = "middle";
      ctx.fillText(this.text, 8, this.top + 8);
    });
  }
}
