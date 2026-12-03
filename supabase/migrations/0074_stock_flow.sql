-- Order flow history for a share's chart (3 Dec 2026, the owner: "The delta
-- cumulative with the stocks has no history. I open now TQQQ live, it just
-- gives me few bars"). The live chart reads today's trades as they come; each
-- earlier session (4:00 to 20:00 New York) is read once from Alpaca's trades,
-- worked into one-minute buying and selling volume, volume at each price and
-- the day's biggest trades (_shared/orderFlow.js), and kept here, so a busy
-- share's day is read once for everyone. One row per share, day, feed and
-- the trade filters the chart asked with (`opts`).
-- Read and written by the server only (service role).

create table if not exists public.stock_flow (
  symbol text not null check (symbol ~ '^[A-Z][A-Z0-9.]{0,9}$'),
  -- The New York session date.
  day date not null,
  -- "sip" (every exchange) or "iex".
  feed text not null check (feed in ('sip', 'iex')),
  -- The filters, as the server writes them ("odd1|late1|min0|agg50|same0").
  opts text not null,
  -- [{ time, buy, sell, delta, hi, lo }] per minute, oldest first.
  bars jsonb not null default '[]'::jsonb,
  -- [[minute, price, buy, sell]].
  levels jsonb not null default '[]'::jsonb,
  -- The day's biggest trades: [{ time, at, price, size, side, n }].
  big jsonb not null default '[]'::jsonb,
  stats jsonb not null default '{}'::jsonb,
  trades integer not null default 0,
  -- False when the day held more trades than are read (the rest is not in it).
  complete boolean not null default true,
  fetched_at timestamptz not null default now(),
  primary key (symbol, day, feed, opts)
);

alter table public.stock_flow enable row level security;
revoke all on table public.stock_flow from anon, authenticated;
create policy connector_no_insert on public.stock_flow as restrictive for insert to authenticated
  with check (not public.is_connector_session());
create policy connector_no_update on public.stock_flow as restrictive for update to authenticated
  using (not public.is_connector_session()) with check (not public.is_connector_session());
create policy connector_no_delete on public.stock_flow as restrictive for delete to authenticated
  using (not public.is_connector_session());
