-- One-second futures candles, each with its buyers and sellers, for the
-- replay's 5, 10, 15 and 30 second charts (9 Dec, the owner: "I need them
-- working, the seconds"). Built from the raw CME trades kept in the private
-- market-data repo (deltamint/build_futures_secs.py), one gzipped JSON file a
-- UTC day: futures-secs/<root>/<day>.json.gz. Read through short-lived
-- signed links from the terminal function ("futuresSecs") only.
insert into storage.buckets (id, name, public, file_size_limit)
values ('futures-secs', 'futures-secs', false, 4194304)
on conflict (id) do nothing;
