-- The order book behind the futures replay's heatmap (2 Dec 2026, the owner:
-- "Go ahead, build it with MBO and $5 cap"). A day of a contract's CME book is
-- Databento's GLBX.MDP3 "mbo" (every order), tens of millions of events: too
-- much for a function, so a process on the owner's PythonAnywhere account
-- (scripts/depth/depthjob.py) reads it, rebuilds the book and keeps one
-- snapshot a second, 256 ticks around the price, as an hour per file in the
-- private bucket below. The terminal orders a day ("futuresDepth") only after
-- Databento prices it at $5 or less (a dearer day is refused and kept as
-- refused, with its price), so a day is bought once.
-- Read and written by the server only (service role).

create table if not exists public.futures_depth (
  -- The data root, "ES", "NQ" (a mini or micro reads its full-size contract's).
  root text not null check (root ~ '^[A-Z0-9]{1,4}$'),
  -- The UTC day.
  day date not null,
  -- wanted (priced, ordered), working (being read), ready, refused (over the cap), failed.
  status text not null check (status in ('wanted', 'working', 'ready', 'refused', 'failed')),
  -- Databento's price for the day when priced.
  usd numeric,
  -- The UTC hours with a file ("00" to "23").
  hours jsonb not null default '[]'::jsonb,
  note text,
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (root, day)
);

alter table public.futures_depth enable row level security;
revoke all on table public.futures_depth from anon, authenticated;
create policy connector_no_insert on public.futures_depth as restrictive for insert to authenticated
  with check (not public.is_connector_session());
create policy connector_no_update on public.futures_depth as restrictive for update to authenticated
  using (not public.is_connector_session()) with check (not public.is_connector_session());
create policy connector_no_delete on public.futures_depth as restrictive for delete to authenticated
  using (not public.is_connector_session());

-- The hour files: futures-depth/<root>/<day>/<HH>.bin.gz, read through short-lived signed links only.
insert into storage.buckets (id, name, public, file_size_limit)
values ('futures-depth', 'futures-depth', false, 8388608)
on conflict (id) do nothing;
