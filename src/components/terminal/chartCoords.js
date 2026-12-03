// Bar positions and pixels, exactly. Lightweight Charts turns only a whole bar
// position into a pixel (a fraction, such as a moment inside a candle, comes
// back as 0, the chart's left edge) and a pixel only into the next whole
// position (rounded up, so a click on a candle's left half read as the next
// candle). Found 3 Dec, behind the owner's "Trendlines cannot maintain their
// position with multiple time frames".

/** The width of one candle, in pixels, as the chart stands. */
export function barWidth(ts) {
  const a = ts.logicalToCoordinate(0);
  const b = ts.logicalToCoordinate(1);
  return a === null || b === null ? Math.max(0.5, ts.options().barSpacing || 6) : b - a;
}

/** A bar position, fractions included, as an x in pixels; null when the chart has no candles. */
export function xAtLogical(ts, l) {
  if (l === null || l === undefined || !Number.isFinite(l)) return null;
  const i = Math.floor(l);
  const x = ts.logicalToCoordinate(i);
  return x === null ? null : x + (l - i) * barWidth(ts);
}

/** An x in pixels as a bar position, with its fraction; null when the chart has no candles. */
export function logicalAtX(ts, x) {
  const i = ts.coordinateToLogical(x);
  if (i === null) return null;
  const xi = ts.logicalToCoordinate(i);
  return xi === null ? i : i + (x - xi) / barWidth(ts);
}
