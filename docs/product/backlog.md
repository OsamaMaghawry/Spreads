# Product backlog — five slots, no more

Owned by `vp-product`. Ranked by expected effect on **activation** (signup →
broker connected → first trade) divided by effort; ties break toward the
cheaper test. To add a sixth proposal, one of these ships or dies. Kills are
recorded below, as prominently as additions.

Every entry carries: the user problem in the user's words, its evidence, the
smallest test that could disprove it, the kill criterion, and a cost guess.

Last run: **2026-12-15** (vp-product, Tuesday cadence). Previous: 2026-09-01.

## Reconciliation, 2026-12-15 — what shipped against this file

**This week (8–15 Dec) shipped no product code.** Every commit on `main` in
the window is blog content, SEO, metrics snapshots or one brand rule for the
blog (`a0ade21a`). The last commit touching `src/` or `supabase/` is
`9e2e7925`, 12 Oct. So nothing below moved this week; what follows is the
reconciliation this file missed between 1 Sep and today, read from
`git log origin/main -- src supabase` and the code itself.

| Proposal | Verdict | Evidence |
| --- | --- | --- |
| #1 Executable exit cost (quoted width) | **Half-shipped — the wrong half for the incident.** | `daf02826`/`bc972863` (22 Sep) added an *underlying* liquidity sieve to the whole-market universe: shares traded floor (default 1,000,000) and underlying quote width cap (default 1 %), `_shared/universe.ts` `judge()`, exposed in `ScannerConfig.jsx`. It applies only when universe = "Entire market", and it measures the **stock's** quote, not the option legs'. `ResultsTable.jsx` still renders no bid, ask or leg width; the AMD-style exit cost is still invisible at entry. Stays open, re-scoped below |
| #2 Probability-of-profit column | **Left.** | No POP, probability or IV output anywhere in `src/` or `supabase/functions/` (grep 2026-12-15). Sorts are still RoR / credit / max risk |
| #3 Record what was scanned | **Half-shipped, from an unexpected side.** | Migration `0059_connector_usage.sql` records every Claude-connector tool call in `connector_calls` (tool, args, ok) — so a `find_trades` scan *run through Claude* leaves its filters behind. A scan run in the app still leaves nothing: no `scan_runs`, `scanEntries` inserts nothing. The results (the half #1 and #2 need) are recorded nowhere |
| Universe expansion (killed 1 Sep, parked in `ideas.md`) | **Shipped anyway, at the owner's direction.** | `scanUniverse` + `_shared/universe.ts`: "Entire market — filtered below", every active Alpaca `us_equity` (ETFs included, leveraged and inverse funds excluded by name), ceiling 20,000 symbols. Teardown row E8's gap is closed except index options and Canada. Removed from `ideas.md` |

**The number that outranks the table.** The product funnel on 15 Dec
(`docs/growth/metrics/README.md`): 4 signed up, **0 this week**, 4
connected, 4 traded, 0 paying. Every person who has signed up has
connected and traded. Activation is not the constraint on this business
today; arrivals are. This file ranks by activation, so every proposal in it
currently scores near zero against what actually limits growth — that is
why no slot was filled this run, and why none of the three below should be
built ahead of vp-growth's work. Acquisition is vp-growth's question, not
this file's; it is stated here so the ranking is not read as urgency.

## Open proposals

**Three of five slots used. No additions, no kills this run.** Two slots stay
empty: no new evidence arrived (no forum quote names a product gap, no
support conversation, no new owner screenshot in `research/`), and a
proposal without evidence goes to `ideas.md`, not here.

### 1. Show the executable exit cost on scan results (quoted width), and let the user floor it

> **Status 2026-12-15: half-shipped, re-scoped.** The underlying-stock half
> exists (whole-market sieve, 22 Sep). What remains is the option-leg half:
> show summed leg `ask − bid` per row and let the user cap it. The test below
> is unchanged and still has not been run — it needs only the owner's paper
> account and a browser, no deploy. Still the highest-ranked entry because it
> is the only one with a real user's words behind it.

- **User problem:** *"I could not close my AMD spread. I watched it for five
  minutes with the price on screen sitting right where I wanted, and nothing
  happened."* — a real user, reported to the owner, quoted in
  `supabase/migrations/0021_order_attempts.sql` and in commit `76fbdeb`.
  This is no longer a constructed quote.
- **Evidence:**
  - **Support conversation (verified, ours).** The AMD incident above. The
    diagnosis written into `src/lib/closeWalk.js` is explicit: *"The mid on
    screen looked right the whole time, because the mid IS what was on screen;
    the executable price was never within reach."* The spread was quoted wider
    than the walk could ever cross.
  - **Our code.** `_shared/optionScan.ts` `scanChain()` already fetches `bid`
    and `ask` for every contract and already puts both on every leg of every
    candidate — and `src/components/screener/ResultsTable.jsx` renders none of
    it. The scan therefore knows the width, and the user never sees it.
    There is still no volume, open-interest, bid/ask-spread or IV filter
    anywhere in the scan.
  - **Our code, the other half.** Entry is *not* the problem: `buildSetup`
    prices credit as `short.bid − long.ask`, the pessimistic executable side,
    so the credit on screen is achievable. The cost of a wide contract lands
    entirely on the **exit**, and commit `76fbdeb` just made that cost
    unbounded in steps: `nextLimit()` now walks the close price to `ask +
    $0.05` with no step cap, recomputed from a live quote every 30s. The user
    gets out — and pays the whole width to do it, having never been shown the
    width at entry.
  - **Teardown row E3** (`teardowns/barchart-options-screener.md`): Barchart
    refuses to display any US option with volume < 100 or OI < 500. Their
    floor is a proxy for the thing our own incident names directly.
- **Why activation:** the first trade is the last activation step, and a
  position the user cannot get out of at a price they recognise is what stops
  the second one. A row that says "credit $45, max risk $55" while the
  round-trip give-up is $40 is a number we published without its cost.
- **Smallest test — now needs no production change at all.** Run the screener
  from the owner's own paper account across the S&P 500 preset, capture the
  candidate payload the browser already receives, and compute
  `(ask − bid)` summed across legs for the top 10 by return-on-risk. Express
  it as a share of the credit. Nothing ships; nothing is logged; the numbers
  are already in the response. Repeat on three different days.
  *(The previous version of this test — "log OI for one week of scans" —
  assumed a scan log. There isn't one. See proposal #3.)*
- **Kill criterion:** if the summed quoted width on the median top-10
  candidate is under 15% of the credit, the exit give-up is noise against the
  trade's own economics and the column earns nothing — kill, and the AMD
  incident is a close-dialog problem that `76fbdeb` already fixed.
- **Cost guess:** test ~half a day, zero production risk. Feature (width
  column + "max width" filter field + the top-10 sort unchanged) ~2 days, no
  new data source. An OI floor on top of that is a further day and *does*
  need a new field plumbed from `/options/contracts`; propose it only if the
  width test comes back positive and width alone proves insufficient.
- **Hand-off, not mine:** whether `ask + $0.05` with no step cap is the right
  ceiling is a money-path question for `head-of-trading` / `agent-manager`,
  not a product one. Flagged, not investigated.

### 2. Probability-of-profit column and sort

> **Status 2026-12-15: left, unchanged.** Not started. Still constructed
> evidence only; kill criterion 2 (`impliedVol()` silent 0.25 fallback) still
> live — the fallback is unchanged in `_shared/optionScan.ts`.

- **User problem:** "The top result is always the spread right next to the
  money — I can't tell which of these I'd actually win." (Still constructed.
  No user has said this; the test below is what checks whether ranking would
  really change.)
- **Evidence:** teardown row E4 — Barchart's spread screeners sort by
  descending break-even probability by default and show probability of loss
  per row — against `scanCandidates` in `_shared/optionScan.ts`, whose only
  ranking is `returnOnRisk` descending, which by construction fronts the
  closest-to-the-money candidate; `ResultsTable.jsx` offers exactly three
  sorts (RoR, credit, max risk) and no probability of anything.
  Newly relevant: `positionWatch` (shipped 2026-08-31) now fires a
  `short_through_strike` **critical** alert whenever a short leg goes in the
  money. Whatever our ranking fronts, the watch will be emailing about it.
- **Smallest test:** the same captured payload as #1 — every candidate already
  carries `spot`, `strike`, `mid`, `expiry` per leg, and `impliedVol()` is an
  exported pure function. Compute POP offline and compare the POP-ranked
  top-10 against the RoR-ranked top-10. No new data, no logging, no deploy.
- **Kill criteria — two now:**
  1. POP ranking reorders the RoR top-10 by fewer than two positions on
     average: the column adds nothing a user can act on. Kill.
  2. **New, from our code.** `impliedVol()` returns a hard-coded `0.25`
     whenever the bisection cannot bracket a root — silently, with no marker
     on the result. If more than a small share of top-10 legs hit that
     fallback, a POP column would be publishing a number we cannot stand
     behind, which is exactly what `AGENTS.md` forbids ("never return a number
     without its provenance"). Kill, or the proposal becomes "give `impliedVol`
     a provenance flag first", which is a different and larger piece of work.
- **Cost guess:** test ~a day; feature ~2 days, no new data source — *if*
  kill criterion 2 does not fire.

### 3. Record what was scanned (the measurement three questions need)

> **Status 2026-12-15: half-shipped.** `connector_calls` (migration 0059)
> already records scans requested through the Claude connector, with their
> filters. The smallest remaining version is now cheaper: reuse that pattern
> for `scanEntries` and add the top-ten results. With four users, the data
> would answer nothing for months — ranked last for that reason as well.

- **User problem:** none. This is not a user-facing proposal and scores zero
  on the ranking criterion. It is here because this run discovered that we
  cannot answer *any* question about how the screener is actually used, and
  the owner should decide that knowingly rather than inherit it.
- **Evidence — our code, read 2026-09-01:**
  - `supabase/functions/scanEntries/index.ts` and `findEntry/index.ts` insert
    **nothing**. A scan leaves no trace on the server.
  - `scan_last_used` (migration `0006`) has primary key `(user_id, scope)` and
    is **upserted on every scan** (`src/lib/scanPresets.js` `saveLastUsed`).
    It is one row per user, overwritten each time — the most recent
    configuration, never a history.
  - Consequence: "what share of scans use a custom universe", "what share of
    top-10 results are illiquid", "does POP ranking change what people trade"
    are all unanswerable from the database. `funnel-instrumentation` cannot be
    commissioned on any screener question today. This is what killed the
    universe proposal below.
- **Smallest test:** there isn't one — this *is* the instrument. The smallest
  **version** is one table and one insert: `scan_runs(user_id, scope, strategy,
  universe, ticker_count, candidate_count, top jsonb, created_at)`, where
  `top` is the first ten candidates with legs, bid, ask and RoR. Written from
  `scanEntries` with its own failure swallowed, exactly the pattern
  `_shared/orderAttempts.ts` already established for `order_attempts`.
- **Kill criterion:** if the owner would not act differently on any of the
  three answers above, it is measurement for its own sake — kill it and accept
  that screener proposals stay argued from competitor behaviour rather than
  our own usage.
- **Cost guess:** ~half a day of code. **Not free:** it is a migration plus an
  edge-function deploy, so it needs the owner's explicit approval and the
  staging path, per `AGENTS.md`. Ranked last precisely because its direct
  effect on activation is zero.

## Killed

### Universe demand instrumentation — killed 2026-09-01, then shipped 2026-09-22

Recorded for honesty: the kill below was on the *test*, not the feature, and
the owner had the feature built without the test (`daf02826`, `bc972863`).
That is his call to make. It is now shipped product, not a proposal, and
`features.md` row S2 says so.

### Universe demand instrumentation — killed 2026-09-01

Opened 2026-08-31 from teardown row E8 (Barchart sweeps the full optionable
US + Canada universe including ETFs and indices) against `src/lib/sp500.js`
(we ship a 50-name and a ~500-name S&P list, no ETFs, no indices). The
observation still stands. The **proposal** does not.

Its smallest test was: *"query the `scan_last_used` / `scan_presets` tables
(already recording every scan's config) for the share of scans using `custom`
universes."* Reading migration `0006_scan_presets.sql` and
`src/lib/scanPresets.js` this run shows that premise is false.
`scan_last_used` is keyed `(user_id, scope)` and upserted, so it holds one
overwritten row per user — the last configuration, not a scan history. Nothing
else records a scan at all. The most that query can yield is "how many of our
handful of users happened to have a custom universe set the last time they
scanned", which is a sample of roughly the number of people who have ever run
the screener, with no denominator and no time dimension.

So the test cannot disprove the proposal, and a proposal whose test cannot run
is not a proposal — it is an opinion holding a slot. Producing the data it
needs is proposal #3, which is now ranked on its own merits rather than
smuggled in as somebody else's test.

**Returned to `ideas.md`** ("Expand scan universe beyond the S&P 500 list"),
where it keeps the verified competitor fact E8 attached to it. It comes back
to this file when either proposal #3 ships and the number clears the bar, or a
user says it in their own words in `growth/queue/`.
