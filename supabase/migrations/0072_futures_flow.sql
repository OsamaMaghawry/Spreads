-- Order flow for the futures practice replay (2 Dec 2026, the owner: "Can we
-- have the big trade on the futures replay?"). Each UTC day of a contract's
-- CME trades (Databento GLBX.MDP3, schema "trades", continuous front contract
-- by volume) is read once, worked into one-minute buying and selling volume,
-- volume at each price and the day's biggest trades (_shared/orderFlow.js),
-- and kept here, so a day is paid for once. A CME trade carries the side
-- that hit, so these are exact, not estimated. Practice only.
-- Read and written by the server only (service role).

create table if not exists public.futures_flow (
  -- The data root, "ES", "NQ" (a mini or micro reads its full-size contract's).
  root text not null check (root ~ '^[A-Z0-9]{1,4}$'),
  -- The UTC day the trades fall in.
  day date not null,
  -- [{ time, buy, sell, delta }] per minute, oldest first.
  bars jsonb not null default '[]'::jsonb,
  -- [[minute, price, buy, sell]].
  levels jsonb not null default '[]'::jsonb,
  -- The day's biggest trades: [{ time, at, price, size, side }].
  big jsonb not null default '[]'::jsonb,
  -- { count, avg, p95, p99 } over every trade of the day.
  stats jsonb not null default '{}'::jsonb,
  trades integer not null default 0,
  usd numeric,
  fetched_at timestamptz not null default now(),
  primary key (root, day)
);

alter table public.futures_flow enable row level security;
revoke all on table public.futures_flow from anon, authenticated;
create policy connector_no_insert on public.futures_flow as restrictive for insert to authenticated
  with check (not public.is_connector_session());
create policy connector_no_update on public.futures_flow as restrictive for update to authenticated
  using (not public.is_connector_session()) with check (not public.is_connector_session());
create policy connector_no_delete on public.futures_flow as restrictive for delete to authenticated
  using (not public.is_connector_session());
