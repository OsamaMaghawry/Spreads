-- Today's minute candles for shares, built from EODHD's live trades by an
-- always-on process (scripts/livefeed/livefeed.py, run on the owner's
-- PythonAnywhere account) and sent here every few seconds (functions/liveFeed).
-- 1 Dec 2026, the owner, on the terminal's charts ("so many gaps, prices are
-- not accurate, drops prices, load the prices from scratch every time"): the
-- free all-exchange history ends fifteen minutes ago, and the live stream ran
-- only while a page was open, so nothing covered the minutes between them and
-- a reload lost what had streamed. The terminal's "bars" fills today from
-- here after the history ends. Kept five days.
-- Read and written by the server only (service role).

create table if not exists public.live_bars (
  symbol text not null check (symbol ~ '^[A-Z][A-Z0-9.]{0,9}$'),
  -- The minute's start, unix seconds.
  t bigint not null,
  o numeric not null,
  h numeric not null,
  l numeric not null,
  c numeric not null,
  v bigint not null default 0,
  -- Trades in the minute (after bad prints were left out).
  n integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (symbol, t)
);
create index if not exists live_bars_t on public.live_bars (t);
alter table public.live_bars enable row level security;
revoke all on table public.live_bars from anon, authenticated;
create policy connector_no_insert on public.live_bars as restrictive for insert to authenticated
  with check (not public.is_connector_session());
create policy connector_no_update on public.live_bars as restrictive for update to authenticated
  using (not public.is_connector_session()) with check (not public.is_connector_session());
create policy connector_no_delete on public.live_bars as restrictive for delete to authenticated
  using (not public.is_connector_session());

-- The symbols the process follows: those charted in the terminal lately
-- (written by functions/terminal on each chart read) with the time last seen.
create table if not exists public.live_symbols (
  symbol text primary key check (symbol ~ '^[A-Z][A-Z0-9.]{0,9}$'),
  last_seen timestamptz not null default now()
);
alter table public.live_symbols enable row level security;
revoke all on table public.live_symbols from anon, authenticated;
create policy connector_no_insert on public.live_symbols as restrictive for insert to authenticated
  with check (not public.is_connector_session());
create policy connector_no_update on public.live_symbols as restrictive for update to authenticated
  using (not public.is_connector_session()) with check (not public.is_connector_session());
create policy connector_no_delete on public.live_symbols as restrictive for delete to authenticated
  using (not public.is_connector_session());

-- Older candles go each night (the all-exchange history covers them by then).
select cron.schedule('live-bars-trim', '30 9 * * *',
  $$delete from public.live_bars where t < extract(epoch from now() - interval '5 days')::bigint;
    delete from public.live_symbols where last_seen < now() - interval '14 days'$$);
