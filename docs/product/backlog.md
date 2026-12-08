# Product backlog — five slots, no more

Owned by `vp-product`. Ranked by expected effect on **activation** (signup →
broker connected → first trade) divided by effort; ties break toward the
cheaper test. To add a sixth proposal, one of these ships or dies. Kills are
recorded below, as prominently as additions.

Every entry carries: the user problem in the user's words, its evidence, the
smallest test that could disprove it, the kill criterion, and a cost guess.

Last run: **2026-12-08** (vp-product, Tuesday cadence). Previous recorded
run: 2026-09-01 — fourteen weeks with no backlog change on file.

## Open proposals

**Two of five slots used.** Three deliberately empty: nothing new arrived
with evidence this week (no forum quote, no support conversation, no funnel
movement), and an empty slot is more honest than an argued one.

### Reconciliation — what the week shipped against this file

The week of 1–8 Dec put **no product code on `main`**: `git log
0feb303d..origin/main -- src supabase` lists only blog posts (seven new
articles, 1–7 Dec) and one branding fix to blog headings (2 Dec). The newest
product line in `docs/ops/shipped.md` is still 9 Oct (the Claude connector);
`docs/product/daily/` has no file since 4 Sep, so the 20:30 end-of-day run
has recorded nothing this week.

| Proposal | This week | Since it was written (1 Sep → 8 Dec) | Action |
| --- | --- | --- | --- |
| #1 Quoted width on scan results | Left | **Left.** `src/components/scanner/ResultsTable.jsx` (the screener moved from `screener/` to `scanner/`) still shows no bid, ask or width-of-quote; `ScannerConfig.jsx` gained a **share-volume** floor on the underlying (`minVolume`, 1,000,000 shares), which is not an option-liquidity filter. Test never run — nothing in `docs/` records it | Kept, ranked 1 |
| #2 Probability-of-profit column | Left | **Left.** Sorts are still RoR / credit / max risk (`SORTS`, `SORTS_SINGLE`); `impliedVol()` in `_shared/optionScan.ts` still falls back to `0.25` silently (lines 31–36). Test never run | Kept, ranked 2 |
| #3 Record what was scanned | Left | **Half-shipped, the half nobody planned.** Migration `0059_connector_usage.sql` records every Claude-connector call in `connector_calls`, `args` = "the filters and tickers asked for" — so a `find_trades` scan from Claude now leaves a trace. The other half did not ship: a scan from the app's own Scanner (`scanEntries`) still writes nothing, and no table keeps the *results* (top candidates with bid/ask), which is the part #1 and #2 would have used | **Killed** — see below |

### Ranking note — the constraint is upstream of this file

Funnel snapshot `docs/growth/metrics/2026-12-07.json`: **4 signups ever, 0 in
the last 7 days, 3 connected, 3 traded, 1 traded live, 0 paying** — identical
to the 30 Nov snapshot. Three of four who sign up reach a first trade, so the
steps this backlog is ranked on are not where the product is losing people;
there is nobody arriving. That is vp-growth's question and is handed there,
not worked here. Its consequence for this file: nothing below can be tested
on our own users, so both open proposals keep tests that run on market data,
not on usage.

### 1. Show the executable exit cost on scan results (quoted width), and let the user floor it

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
  assumed a scan log. There still isn't one for the app's own Scanner.)*
- **Kill criterion:** if the summed quoted width on the median top-10
  candidate is under 15% of the credit, the exit give-up is noise against the
  trade's own economics and the column earns nothing — kill, and the AMD
  incident is a close-dialog problem that `76fbdeb` already fixed.
- **Cost guess:** test ~half a day, zero production risk. Feature (width
  column + "max width" filter field + the top-10 sort unchanged) ~2 days, no
  new data source. An OI floor on top of that is a further day and *does*
  need a new field plumbed from `/options/contracts`; propose it only if the
  width test comes back positive and width alone proves insufficient.
- **Status 2026-12-08:** untested for fourteen weeks. The test needs one
  scan's payload from a connected paper account — Alpaca market data needs
  the account's own token, which no agent session holds. It is the owner's
  ten minutes, or a staging run by duty-engineer with the payload saved to
  `docs/product/research/`. Path names in this entry predate the move from
  `src/components/screener/` to `src/components/scanner/`.
- **Hand-off, not mine:** whether `ask + $0.05` with no step cap is the right
  ceiling is a money-path question for `head-of-trading` / `agent-manager`,
  not a product one. Flagged, not investigated.

### 2. Probability-of-profit column and sort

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
- **Status 2026-12-08:** untested; it shares #1's captured payload, so the
  two tests are one run.

## Killed

### Record what was scanned (`scan_runs`) — killed 2026-12-08

Opened 2026-09-01 as measurement, not a user feature, with the kill
criterion: *"if the owner would not act differently on any of the three
answers, it is measurement for its own sake."* Three things now say kill:

1. **There is nobody to measure.** Four lifetime signups, three connected,
   none in the last seven days (`docs/growth/metrics/2026-12-07.json`). A
   scan history would describe three people. "What share of scans use a
   custom universe" on n = 3 is not an answer anyone acts on.
2. **Half of it shipped anyway.** `connector_calls` (migration `0059`) keeps
   the filters and tickers of every scan asked through Claude, 90 days, with
   an Admin tab. The instrument pattern exists; when there are users it is a
   copy of that, not a design.
3. **Neither surviving proposal needs it.** #1 and #2 were rewritten on 1 Sep
   to test on one captured payload, not on a log.

Returned to `ideas.md`, with the condition that brings it back: 25 connected
users, or a decision that actually waits on how the Scanner is used.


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
needs was proposal #3 — itself killed 2026-12-08 (above).

**Returned to `ideas.md`** ("Expand scan universe beyond the S&P 500 list"),
where it keeps the verified competitor fact E8 attached to it. It comes back
to this file when a scan record exists and the number clears the bar, or a
user says it in their own words in `growth/queue/`.
