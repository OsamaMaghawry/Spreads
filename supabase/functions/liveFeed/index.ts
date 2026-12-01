// The always-on live feed's door into the database (1 Dec 2026, the owner's
// charts: gaps, prices that jump, everything read again on each open). The
// process (scripts/livefeed/livefeed.py, on the owner's PythonAnywhere
// account) holds one EODHD websocket all day, builds minute candles from the
// trades with bad prints left out, and talks to this function only:
//   GET  ?action=symbols  → the symbols to follow (charted lately, and every
//                           terminal watchlist), at most `limit`;
//   POST { bars: [...] }  → today's candles, written over what was there.
// It holds no Supabase or broker key: one token of its own (LIVEFEED_TOKEN, a
// function secret the owner sets, and the process's environment), checked
// here in constant time. The terminal reads the candles (functions/terminal
// "bars").
import { adminClient } from "../_shared/supabaseClients.ts";

const SYMBOL = /^[A-Z][A-Z0-9.]{0,9}$/;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function sameToken(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("LIVEFEED_TOKEN") || "";
  if (!secret) return json({ error: "LIVEFEED_TOKEN is not set on this project." }, 503);
  if (!sameToken(req.headers.get("x-livefeed-token") || "", secret)) return json({ error: "Not allowed." }, 401);
  const admin = adminClient();
  const url = new URL(req.url);

  if (req.method === "GET" && url.searchParams.get("action") === "symbols") {
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit")) || 50));
    const [charted, lists] = await Promise.all([
      admin.from("live_symbols").select("symbol, last_seen").gte("last_seen", new Date(Date.now() - 3 * 86400000).toISOString()).order("last_seen", { ascending: false }).limit(limit),
      admin.from("terminal_prefs").select("value").eq("key", "watchlists")
    ]);
    const out: string[] = [];
    const add = (s: unknown) => {
      const v = String(s || "").toUpperCase().trim();
      if (SYMBOL.test(v) && !out.includes(v) && out.length < limit) out.push(v);
    };
    // Charted lately first (what is on screens), then the watchlists' symbols.
    for (const r of charted.data || []) add(r.symbol);
    for (const r of lists.data || []) for (const l of (r.value as any)?.lists || []) for (const s of l?.symbols || []) add(s);
    return json({ symbols: out });
  }

  if (req.method === "POST") {
    const body = await req.json().catch(() => null);
    const rows = (Array.isArray(body?.bars) ? body.bars : []).slice(0, 5000).map((b: any) => ({
      symbol: String(b.s || "").toUpperCase(), t: Math.floor(Number(b.t)),
      o: Number(b.o), h: Number(b.h), l: Number(b.l), c: Number(b.c), v: Math.max(0, Math.round(Number(b.v) || 0)), n: Math.max(0, Math.round(Number(b.n) || 0)),
      updated_at: new Date().toISOString()
    })).filter((r: any) => SYMBOL.test(r.symbol) && Number.isFinite(r.t) && r.t % 60 === 0 && [r.o, r.h, r.l, r.c].every((x) => Number.isFinite(x) && x > 0) && r.h >= r.l);
    if (!rows.length) return json({ saved: 0 });
    const { error } = await admin.from("live_bars").upsert(rows, { onConflict: "symbol,t" });
    if (error) return json({ error: error.message }, 500);
    return json({ saved: rows.length });
  }
  return json({ error: "GET ?action=symbols, or POST { bars }." }, 400);
});
