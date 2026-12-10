// The guards that should have stopped the JPM spread from ever being offered.
//
//   node --experimental-strip-types --test supabase/functions/_shared/optionScan.test.ts

import test from "node:test";
import assert from "node:assert/strict";

import { buildSetup, buildSingle, impliedSpotFromParity, outsideBand, standardContracts } from "./optionScan.ts";

const EXPIRY = "2026-08-28";

// A put chain around JPM's real price. Deltas are irrelevant to these guards —
// nearestDelta just has to pick something — so they are left rough.
const put = (strike, bid, ask, delta) => ({
  symbol: `JPM260828P00${String(strike * 1000).padStart(8, "0")}`,
  strike, bid, ask, mid: (bid + ask) / 2, delta
});

const PUTS = [
  put(350.0, 0.55, 0.75, -0.11),
  put(352.5, 1.06, 1.35, -0.18),
  put(355.0, 1.87, 2.65, -0.26),
  put(357.5, 3.4, 4.1, -0.42)
];

const base = { ticker: "JPM", expiry: EXPIRY, strategy: "put_spread", calls: [], targetDelta: 0.26, wingWidth: 2.5 };

test("the incident: a short strike through spot is refused, not offered", () => {
  // Spot as it really was. The 355 short is $0.67 in the money.
  const r: any = buildSetup({ ...base, spot: 354.33, puts: PUTS });
  assert.equal(r.ok, false);
  assert.match(r.reason, /Short put \$355 is already through the spot price \$354\.33/);
});

test("the same setup was offered because the spot was wrong", () => {
  // $363.54 — the number the dialog showed. Nothing about the option data
  // changed; only the stock price did, and that alone made it look sellable.
  const r: any = buildSetup({ ...base, spot: 363.54, puts: PUTS });
  assert.equal(r.ok, true, "this is why the guard has to sit on spot, not on the legs");
  assert.equal(r.setup.legs[0].strike, 355);
});

test("an ordinary out-of-the-money spread still builds", () => {
  const r: any = buildSetup({ ...base, spot: 360.0, puts: PUTS, targetDelta: 0.18, wingWidth: 2.5 });
  assert.equal(r.ok, true);
  assert.equal(r.setup.legs[0].strike, 352.5);
  assert.equal(r.setup.legs[1].strike, 350);
  assert.equal(Math.round(r.setup.credit * 100) / 100, 0.31);
});

test("selling through the money is possible when explicitly asked for", () => {
  const r: any = buildSetup({ ...base, spot: 354.33, puts: PUTS, allowItmShort: true });
  assert.equal(r.ok, true, "the guard is a default, not a prohibition");
});

test("spot provenance travels with the setup so the dialog can show it", () => {
  const r: any = buildSetup({
    ...base,
    spot: { price: 360.0, source: "trade", asOf: 1756300000000, trusted: true },
    puts: PUTS,
    targetDelta: 0.18
  });
  assert.equal(r.setup.spot, 360.0);
  assert.equal(r.setup.spotSource, "trade");
  assert.equal(r.setup.spotAsOf, 1756300000000);
});

// ---------------------------------------------------------------------------
// Put-call parity: the one witness to spot that is not the stock feed
// ---------------------------------------------------------------------------

const call = (strike, bid, ask) => ({ strike, bid, ask, mid: (bid + ask) / 2 });

test("the chain's implied spot is derived from the options, not the feed", () => {
  // Built so C - P + K = 360 at every strike.
  const calls = [call(355, 5.2, 5.4), call(357.5, 3.3, 3.5), call(360, 1.9, 2.1)];
  const puts = [
    { strike: 355, mid: 0.3 - 0.0 + 0.3, bid: 0, ask: 0 },
    { strike: 357.5, mid: 2.9, bid: 0, ask: 0 },
    { strike: 360, mid: 2.0, bid: 0, ask: 0 }
  ];
  const implied = impliedSpotFromParity(puts, calls, EXPIRY);
  assert.ok(implied > 355 && implied < 362, `implied spot ${implied} should sit near the chain's level`);
});

test("a feed price the option chain contradicts is refused", () => {
  const calls = [call(355, 5.2, 5.4), call(357.5, 3.3, 3.5), call(360, 1.9, 2.1)];
  const puts = [
    { strike: 355, mid: 0.6, bid: 0.5, ask: 0.7, delta: -0.1, symbol: "a" },
    { strike: 357.5, mid: 2.9, bid: 2.8, ask: 3.0, delta: -0.3, symbol: "b" },
    { strike: 360, mid: 2.0, bid: 1.9, ask: 2.1, delta: -0.4, symbol: "c" }
  ];
  const r: any = buildSetup({
    ...base, strategy: "iron_condor", spot: 400, puts, calls, targetDelta: 0.3, wingWidth: 2.5
  });
  assert.equal(r.ok, false);
  // While the market is open a divergence is a genuine disagreement between two
  // live sources, and the reason names both numbers.
  assert.match(r.reason, /Chain implies \$/);
  assert.match(r.reason, /sources disagree/);
});

// Outside 09:30-16:00 ET options do not trade at all, so the chain is still
// quoted at the previous close while the stock has moved on. The two are not
// disagreeing; they are describing different moments, and saying "the stock
// price feed disagrees with the options market" reads as a data fault -- which
// is exactly how it was read.
test("outside the session the skip says the options market is shut", () => {
  const calls = [
    { strike: 355, mid: 5.0, bid: 4.9, ask: 5.1, delta: 0.5, symbol: "x" },
    { strike: 357.5, mid: 3.9, bid: 3.8, ask: 4.0, delta: 0.4, symbol: "y" },
    { strike: 360, mid: 3.0, bid: 2.9, ask: 3.1, delta: 0.3, symbol: "z" }
  ];
  const puts = [
    { strike: 355, mid: 3.8, bid: 3.7, ask: 3.9, delta: -0.2, symbol: "a" },
    { strike: 357.5, mid: 2.9, bid: 2.8, ask: 3.0, delta: -0.3, symbol: "b" },
    { strike: 360, mid: 2.0, bid: 1.9, ask: 2.1, delta: -0.4, symbol: "c" }
  ];
  const r: any = buildSetup({
    ...base, strategy: "iron_condor", spot: 400, puts, calls, targetDelta: 0.3, wingWidth: 2.5,
    marketOpen: false
  });
  assert.equal(r.ok, false);
  assert.match(r.reason, /Options closed until 09:30 ET/);
  assert.ok(!/disagree/.test(r.reason), "never blames the feeds when the market is simply shut");
});

test("parity is skipped when only one side of the chain was fetched", () => {
  // A put spread never fetches calls, so there is nothing to cross-check
  // against and the check must not fire spuriously.
  assert.equal(impliedSpotFromParity(PUTS, [], EXPIRY), null);
  const r: any = buildSetup({ ...base, spot: 360, puts: PUTS, targetDelta: 0.18 });
  assert.equal(r.ok, true);
});

// ---------- the wheel's halves ----------

const callOpt = (strike, bid, ask, delta) => ({
  symbol: `JPM260828C00${String(strike * 1000).padStart(8, "0")}`,
  strike, bid, ask, mid: (bid + ask) / 2, delta
});
const CALLS = [callOpt(355.0, 3.2, 3.6, 0.48), callOpt(360.0, 1.4, 1.7, 0.27), callOpt(365.0, 0.55, 0.75, 0.13)];

test("a cash-secured put risks the strike less the credit, and ranks by that", () => {
  const r: any = buildSingle({ ticker: "JPM", expiry: EXPIRY, strategy: "cash_secured_put", spot: 358, puts: PUTS, calls: [], targetDelta: 0.18 });
  assert.equal(r.ok, true);
  const s = r.setup;
  assert.equal(s.legs.length, 1);
  assert.equal(s.legs[0].strike, 352.5);
  assert.equal(s.credit, 1.06);
  assert.equal(s.collateral, 35250);
  assert.equal(Math.round(s.maxRisk), 35144);
  assert.equal(Math.round(s.breakEvenLow * 100) / 100, 351.44);
  assert.equal(s.width, null);
  assert.ok(Math.abs(s.returnOnCollateral - 1.06 / 352.5) < 1e-9);
});

test("a cash-secured put through the money is refused like any short", () => {
  const r: any = buildSingle({ ticker: "JPM", expiry: EXPIRY, strategy: "cash_secured_put", spot: 354.33, puts: PUTS, calls: [], targetDelta: 0.26 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /through the spot/i);
});

test("a covered call uses the shares' adjusted basis, not the spot", () => {
  const basis = { basis: 350.5, brokerBasis: 352.5, collected: 200, shares: 300, source: "adjusted" };
  const r: any = buildSingle({ ticker: "JPM", expiry: EXPIRY, strategy: "covered_call", spot: 358, puts: [], calls: CALLS, targetDelta: 0.27, basis, shares: 300 });
  assert.equal(r.ok, true);
  const s = r.setup;
  assert.equal(s.legs[0].strike, 360);
  assert.equal(s.credit, 1.4);
  assert.equal(s.basis, 350.5);
  assert.equal(s.basisSource, "adjusted");
  assert.equal(Math.round(s.maxRisk), 34910);            // (350.5 - 1.4) x 100
  assert.equal(Math.round(s.breakEvenLow * 100) / 100, 349.1);
  assert.equal(Math.round(s.ifCalled), 1090);            // (360 - 350.5 + 1.4) x 100
  assert.equal(s.maxContracts, 3);
  assert.equal(s.sharesHeld, 300);
});

test("a covered call needs a hundred shares and a basis on record", () => {
  const none: any = buildSingle({ ticker: "JPM", expiry: EXPIRY, strategy: "covered_call", spot: 358, puts: [], calls: CALLS, targetDelta: 0.27, basis: { basis: 350 }, shares: 40 });
  assert.equal(none.ok, false);
  assert.match(none.reason, /100 per contract/);
  const noBasis: any = buildSingle({ ticker: "JPM", expiry: EXPIRY, strategy: "covered_call", spot: 358, puts: [], calls: CALLS, targetDelta: 0.27, basis: null, shares: 300 });
  assert.equal(noBasis.ok, false);
  assert.match(noBasis.reason, /basis/);
});

test("return on risk means the same thing for a single leg as for a spread", () => {
  const r: any = buildSingle({ ticker: "JPM", expiry: EXPIRY, strategy: "cash_secured_put", spot: 358, puts: PUTS, calls: [], targetDelta: 0.18 });
  const s = r.setup;
  const ror = (s.credit * 100) / s.maxRisk;
  assert.ok(ror > 0 && ror < 0.01);
});

// The delta band the user set is a statement about risk, not a search hint.
// nearestDelta always returns the closest contract on the chain, so without
// this a scan for 0.12-0.22 handed back a 0.24 short put on a 0DTE NVDA chain
// and the row showed 0.16 -- the delta that had been asked for.
test("a short leg outside the requested delta band is refused, with the reason", () => {
  const csp = { legs: [{ role: "short_put", side: "sell", delta: -0.2437, strike: 225 }] };
  const why = outsideBand(csp, 0.12, 0.22);
  assert.match(why, /Nearest short put to your 0.12-0.22 delta band is 0.24/);
  assert.match(why, /no strike in the band/);
});

test("a short leg inside the band passes, either sign", () => {
  assert.equal(outsideBand({ legs: [{ role: "short_put", side: "sell", delta: -0.18 }] }, 0.12, 0.22), null);
  assert.equal(outsideBand({ legs: [{ role: "short_call", side: "sell", delta: 0.18 }] }, 0.12, 0.22), null);
});

test("what displays inside the band is never refused for an invisible digit", () => {
  // Reads as 0.22 on every screen; refusing it would be unexplainable.
  assert.equal(outsideBand({ legs: [{ role: "short_put", side: "sell", delta: -0.2242 }] }, 0.12, 0.22), null);
  // Reads as 0.23 — outside, and says so.
  assert.match(outsideBand({ legs: [{ role: "short_put", side: "sell", delta: -0.2262 }] }, 0.12, 0.22), /is 0.23/);
});

test("both shorts of a condor are held to the band", () => {
  const condor = { legs: [
    { role: "short_put", side: "sell", delta: -0.18 },
    { role: "long_put", side: "buy", delta: -0.09 },
    { role: "short_call", side: "sell", delta: 0.31 },
    { role: "long_call", side: "buy", delta: 0.2 }
  ] };
  assert.match(outsideBand(condor, 0.12, 0.22), /short call .* is 0.31/);
  // The long legs are free to sit anywhere -- they are the protection.
  assert.equal(outsideBand({ legs: [
    { role: "short_put", side: "sell", delta: -0.18 },
    { role: "long_put", side: "buy", delta: -0.02 }
  ] }, 0.12, 0.22), null);
});

test("a leg with no delta is not judged", () => {
  assert.equal(outsideBand({ legs: [{ role: "short_put", side: "sell", delta: null }] }, 0.12, 0.22), null);
});

// ---------------------------------------------------------------------------
// A call written against a LONG CALL -- a poor man's covered call.
//
// Same JPM chain as above: spot 358, the 0.27-delta call is the 360 at $1.40.
// Every expected figure is worked by hand in the comment beside it, because the
// point of these is that the arithmetic is checkable, not that it runs.
// ---------------------------------------------------------------------------

const LONG_350 = { symbol: "JPM261218C00350000", ticker: "JPM", strike: 350, expiry: "2026-12-18", qty: 1, cost: 12.0 };
const cc = (extra: any) =>
  buildSingle({ ticker: "JPM", expiry: EXPIRY, strategy: "covered_call", spot: 358, puts: [], calls: CALLS, targetDelta: 0.27, ...extra });

test("a long call covers a call written against it, and is labelled as that", () => {
  const r: any = cc({ longCover: [LONG_350] });
  assert.equal(r.ok, true);
  const s = r.setup;
  assert.equal(s.coveredBy, "long_call");
  assert.equal(s.legs.length, 1);
  assert.equal(s.legs[0].strike, 360);
  assert.equal(s.credit, 1.4);
  // Risk bound: long cost − credit + max(0, long strike − short strike)
  //            = 12.00 − 1.40 + max(0, 350 − 360) = 10.60 a share
  assert.equal(Math.round(s.maxRisk), 1060);
  assert.equal(s.collateral, 1200);                         // the long's cost
  assert.ok(Math.abs(s.returnOnCollateral - 1.4 / 12) < 1e-9);
  assert.equal(s.cover.symbol, "JPM261218C00350000");
  assert.equal(s.maxContracts, 1);
  // No share figures borrowed from the other kind of covered call.
  assert.equal(s.basis, undefined);
  assert.equal(s.ifCalled, undefined);
  assert.equal(s.breakEvenLow, null);
});

test("if assigned and the long is exercised, the result can be a LOSS", () => {
  // (short strike − long strike + credit − long cost) × 100
  // = (360 − 350 + 1.40 − 12.00) × 100 = −$60.
  //
  // The long 350C with the stock at 358 is $8 in the money and was bought for
  // $12, so $4 of it is time value. Exercising to meet an assignment throws
  // that away. This is the figure the ticket must print beside the word
  // "floor": selling the long instead keeps the time value, so this is the
  // worst way out, not the expected one.
  const s: any = cc({ longCover: [LONG_350] }).setup;
  assert.equal(Math.round(s.ifAssigned), -60);
});

test("a short struck BELOW the long carries the strike gap in its risk", () => {
  // Long 365C bought for $2.00; the 0.27-delta short is still the 360.
  // Above both strikes the short loses $5 more than the long gains.
  //   risk = 2.00 − 1.40 + max(0, 365 − 360) = 5.60 a share
  const long365 = { ...LONG_350, symbol: "JPM261218C00365000", strike: 365, cost: 2.0 };
  const s: any = cc({ longCover: [long365] }).setup;
  assert.equal(Math.round(s.maxRisk), 560);
});

test("a long call expiring before the short cannot cover it, and says so", () => {
  const early = { ...LONG_350, symbol: "JPM260821C00350000", expiry: "2026-08-21" };
  const r: any = cc({ longCover: [early] });
  assert.equal(r.ok, false);
  assert.match(r.reason, /expires 2026-08-21, before this 2026-08-28 call/);
});

test("a long expiring the SAME day as the short covers it", () => {
  const sameDay = { ...LONG_350, symbol: "JPM260828C00350000", expiry: EXPIRY };
  assert.equal(cc({ longCover: [sameDay] }).ok, true);
});

test("a credit covering the long's whole cost is refused, not ranked first", () => {
  // Long bought for $1.00; the short pays $1.40. Risk bound 1.00 − 1.40 < 0.
  // Dividing by it would rank this above every other setup on the screen.
  const cheap = { ...LONG_350, cost: 1.0 };
  const r: any = cc({ longCover: [cheap] });
  assert.equal(r.ok, false);
  assert.match(r.reason, /check the quote/);
});

test("a long with no cost on record cannot be priced", () => {
  const r: any = cc({ longCover: [{ ...LONG_350, cost: null }], shares: 0 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /No cost on record/);
});

test("with both a long call and shares, the long covers first", () => {
  // callCover allocates longs first, so the Dashboard will call the resulting
  // position covered by the long. The Scanner must describe it the same way.
  const basis = { basis: 350.5, source: "adjusted" };
  const s: any = cc({ longCover: [LONG_350], shares: 300, basis }).setup;
  assert.equal(s.coveredBy, "long_call");
});

test("shares alone still price exactly as before", () => {
  // Regression guard: the share path must be untouched by the long-call path.
  const basis = { basis: 350.5, brokerBasis: 352.5, collected: 200, shares: 300, source: "adjusted" };
  const s: any = cc({ basis, shares: 300 }).setup;
  assert.equal(s.coveredBy, undefined);
  assert.equal(Math.round(s.maxRisk), 34910);
  assert.equal(Math.round(s.ifCalled), 1090);
});

test("an adjusted contract is never offered by the scan: its collateral and risk are not strike x 100 (W50-F2)", () => {
  const listed = [{ symbol: "AAPL261218P00060000" }, { symbol: "AAPL1261218P00060000" }, { symbol: "AAPL261218P00055000" }];
  assert.deepEqual(standardContracts(listed).map((c) => c.symbol), ["AAPL261218P00060000", "AAPL261218P00055000"]);
});
