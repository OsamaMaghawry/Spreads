// One hour of a futures contract's order book, a snapshot a second, as the
// replay's heatmap reads it (2 Dec, the owner: a chart "with liquidity and
// bubbles"). Written by scripts/depth/depthjob.py from Databento's CME "mbo"
// (every order), kept gzipped in the private "futures-depth" bucket
// (functions/terminal "futuresDepth" hands out links).
//
// Little-endian:
//   0   "DMD1"
//   4   uint32  the hour's first second (unix)
//   8   float64 the tick
//   16  uint16  seconds (S, up to 3600)
//   18  uint16  rows (R, 256)
//   20  then S records of 16 + 2R bytes:
//         int32  base: the tick number (price / tick) of row 0; EMPTY for a second with no book
//         int32  last trade, int32 best bid, int32 best ask (tick numbers; EMPTY when unknown)
//         R × uint16 the size resting at base + r (both sides; capped at 65535)
// A record's state is the book at the end of its second.

export const EMPTY = -2147483648;
const HEAD = 20;

/** @param {ArrayBuffer} buf */
export function readDepth(buf) {
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== "DMD1") throw new Error("Not an order book file.");
  const start = dv.getUint32(4, true);
  const tick = dv.getFloat64(8, true);
  const seconds = dv.getUint16(16, true);
  const rows = dv.getUint16(18, true);
  const rec = 16 + 2 * rows;
  if (buf.byteLength < HEAD + seconds * rec) throw new Error("The order book file is cut short.");
  const base = new Int32Array(seconds), last = new Int32Array(seconds), bid = new Int32Array(seconds), ask = new Int32Array(seconds);
  const sizes = new Uint16Array(seconds * rows);
  for (let i = 0; i < seconds; i++) {
    const o = HEAD + i * rec;
    base[i] = dv.getInt32(o, true);
    last[i] = dv.getInt32(o + 4, true);
    bid[i] = dv.getInt32(o + 8, true);
    ask[i] = dv.getInt32(o + 12, true);
    for (let r = 0; r < rows; r++) sizes[i * rows + r] = dv.getUint16(o + 16 + 2 * r, true);
  }
  return { start, tick, seconds, rows, base, last, bid, ask, sizes };
}

/**
 * The same, written (the tests' and the worker's reference).
 * @param {{ start: number, tick: number, rows: number, records: { base: number, last?: number, bid?: number, ask?: number, sizes: number[] }[] }} h
 */
export function writeDepth({ start, tick, rows, records }) {
  const rec = 16 + 2 * rows;
  const buf = new ArrayBuffer(HEAD + records.length * rec);
  const dv = new DataView(buf);
  "DMD1".split("").forEach((c, i) => dv.setUint8(i, c.charCodeAt(0)));
  dv.setUint32(4, start, true);
  dv.setFloat64(8, tick, true);
  dv.setUint16(16, records.length, true);
  dv.setUint16(18, rows, true);
  records.forEach((x, i) => {
    const o = HEAD + i * rec;
    dv.setInt32(o, x.base ?? EMPTY, true);
    dv.setInt32(o + 4, x.last ?? EMPTY, true);
    dv.setInt32(o + 8, x.bid ?? EMPTY, true);
    dv.setInt32(o + 12, x.ask ?? EMPTY, true);
    for (let r = 0; r < rows; r++) dv.setUint16(o + 16 + 2 * r, Math.min(65535, Math.max(0, Math.round(x.sizes?.[r] || 0))), true);
  });
  return buf;
}

/** A gzipped file, as kept, read. @param {ArrayBuffer} gz */
export async function readDepthGz(gz) {
  const stream = new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"));
  return readDepth(await new Response(stream).arrayBuffer());
}

/** The hours (UTC, "00" to "23") a replay at `cursor` reads: its own and the one before. */
export function depthHours(cursor) {
  const at = (s) => { const d = new Date(s * 1000); return { day: d.toISOString().slice(0, 10), hour: String(d.getUTCHours()).padStart(2, "0") }; };
  return [at(cursor - 3600), at(cursor - 1)];
}

/**
 * The resting size at a price at a moment (for pointing), from the hours read:
 * { size, side } or null. Side by where the price stood: below the last trade a bid.
 * @param {any[]} hours @param {number} t @param {number} price
 */
export function depthAt(hours, t, price) {
  for (const h of hours) {
    const i = Math.floor(t) - h.start;
    if (i < 0 || i >= h.seconds || h.base[i] === EMPTY) continue;
    const k = Math.round(price / h.tick);
    const r = k - h.base[i];
    if (r < 0 || r >= h.rows) return null;
    const last = h.last[i] === EMPTY ? null : h.last[i];
    return { size: h.sizes[i * h.rows + r], side: last === null ? null : k < last ? "bid" : k > last ? "ask" : null, price: k * h.tick };
  }
  return null;
}
