# Shipped

One line per change that reached `main`. What a user can now do, in plain
English. Newest first.

- 2026-10-06 · New blog post: the diagonal spread explained, with two diagrams comparing it to a calendar spread (`4cef92c`).
- 2026-09-28 · New blog post: the wheel strategy explained, with two diagrams, and a cross-link from the covered-call post (`9a76e9d`).
- 2026-09-27 · The Saturday weekly digest no longer goes silent for
  everyone when one account's broker connection hangs: each broker call
  now gives up after 8 seconds instead of running until the platform kills
  the whole function, and an account's three broker calls run together
  instead of one after another, so one slow or dead connection costs a
  single timeout, not the entire run (`c062ebe`).
- 2026-09-24 · A thirteenth foundations post — buying power, margin and
  collateral for options — is live on the blog: why buying power and cash
  balance diverge, what a cash-secured put, a credit spread and a covered
  call each hold in reserve, and what ends the hold (close, expiration or
  assignment); reviewed by seo-editor and desk-editor first (`26a7513`,
  `490b7fd`, `dacb16e`, `cda8571`).
- 2026-09-24 · The homepage's DeltaMint phone view shows two position cards
  (the NVDA iron condor, the AMD covered call) instead of four, with a
  "+ 2 more positions" line so the account summary total still matches what
  the cards don't show; desktop is unchanged (`c5ea547`).
- 2026-09-24 · The site menu gets a Sign up button next to Log in on every
  page, and the homepage broker card now says "Supported brokers" above the
  logo instead of a "Live now" tag (`821fd62`).
- 2026-09-24 · The Alpaca branding review is also a PDF (for emailing to
  Alpaca) and now covers the new About page (`7a3d2ba`).
- 2026-09-24 · The free trial on checkout is 7 days, not 30, on both the
  monthly and yearly plan, and the Terms now say billing is monthly or
  yearly instead of only monthly (`8c918dc`).
- 2026-09-24 · A new About page explains the product step by step (Scanner,
  option chain, order ticket, Dashboard, Trade History, Analysis) without
  performance figures or naming the broker; Home and About join Blog in
  every page's menu (`d9b71e6`).
- 2026-09-24 · A pricing schedule now exists as a PDF for Alpaca's
  compliance review, built from the product's actual prices (not the stale
  pricing page draft); it isn't linked from the site since pricing isn't
  live yet (`c6e8df5`).
- 2026-09-24 · The homepage's shared/social preview image now shows the
  actual product — the Positions Monitor on desktop and on a phone — the way
  Tradier and Alpaca show theirs, instead of a plain word/logo card
  (`fa9d66b`).
- 2026-09-24 · The shared/social preview card is simpler: just the δ logo
  and the homepage headline, sized to read at thumbnail size, instead of
  repeating the page description a second time (`2435efe`).
- 2026-09-24 · Links to the staging site now preview staging's own share
  image instead of production's, previewers (Telegram/WhatsApp/iMessage/X/
  LinkedIn) pick up a changed image instead of showing a stale cached one,
  and links to the app itself now carry a real preview card (`abee00f`).
- 2026-09-24 · The Alpaca logo is back in the homepage's brokerage
  integrations section (using Alpaca's own artwork), after briefly being
  replaced with plain text (`7433d2e`).
- 2026-09-24 · The homepage's share image and the Terms/Privacy/Pricing PDFs
  are now generated from their actual source (the page content, the site's
  fonts and colors) instead of being hand-made copies that silently went
  stale after a rebrand (`df68c09`).
- 2026-09-24 · PDF copies of the Terms of Service and Privacy Policy are now
  available for Alpaca's compliance review, matching the live pages
  word-for-word; the homepage's broker section no longer shows a redrawn
  copy of Alpaca's logo (`38679e2`).
- 2026-09-24 · Connecting a brokerage through Alpaca shows DeltaMint's own
  authorization disclosure dialog before redirecting to Alpaca, per Alpaca
  compliance's requirement (`c6f07b8`).
- 2026-09-23 · (staging) A covered-call scan (Scanner, Open Position and the
  option chain) now shows every ticker an account holds instead of quietly
  leaving out one whose shares already back a call it sold — that ticker's
  row is priced on whatever free cover remains and carries a "cover in use"
  flag naming the call it's behind, so the trader can decide to close that
  one and write a new one instead of never being shown the choice
  (`8bff517`).
- 2026-09-23 · (staging) The Open Position screen now names a ticker a
  covered-call scan skipped instead of just staying silent about it, matching
  the reason the Scanner already shows; and when the server says there is no
  free cover at all, the screen shows that and stops, instead of retrying
  silently every 20 seconds forever (`0dd4b41`).
- 2026-09-23 · (staging) A call sold against a long call (not just against
  shares) now prices correctly everywhere it can be sold: the option chain
  stops treating it as naked-uncovered, and the close ticket's payoff chart
  now draws the long call's floor instead of showing unlimited loss above the
  strike on a position that is actually covered (`95a7b3f`).
- 2026-09-23 · (staging) The Scanner's covered-call suggestions now count a
  free long call as valid cover (previously only free shares counted, so an
  account holding a covering long call was told it had nothing to write
  against) and stop suggesting a second call against shares or a long already
  backing an existing short call (`3964cb6`).
- 2026-09-23 · (staging, lab flag) A reworked Analysis page puts the result and
  its chart first, then four stat tiles, then one detail tab at a time, with
  the method notes last — behind the three-noticed wall of banners the owner
  called "chaotic, overwhelming". Each caveat (an unattributed trade, a
  transfer) now sits on the one figure it actually affects, flagged amber on
  that tile, instead of stated three times at the top of the page; the same
  notes still gather in a Method tab and always render into the exported PDF
  so a disclosure can never silently leave the export. Computes from the same
  shared figures the current page uses — no number can differ, only the
  layout — and stays fully behind `LAB_MODULES`, stubbed out of the
  production bundle (`32ae263`).

- 2026-09-23 · (staging) The blog's diagrams can reach the live site again —
  the real bug was never the pictures, it was the deploy: the publishing
  pipeline commits a post's SVGs straight to `main`, but nothing had ever put
  them on `staging` too, so the landing site's staging-first deploy gate
  (which requires the two trees to match byte-for-byte) has refused every
  deploy since 14 September, silently piling up every landing change behind
  it — including today's whole logo change. The eight images are now on
  `staging` too, matching `main`. A patch, not the fix: the publishing
  pipeline itself still writes to `main` only, so the same trap reopens on
  the next post with a diagram unless that's changed (`649814e`; see
  `docs/ops/queue.md`).
- 2026-09-23 · Unfinished broker work (the SnapTrade and Tradier
  evaluations) no longer has to block a small fix from shipping: the app now
  builds from one shared source tree with a single flag, `VITE_LAB`, that
  staging turns on and production leaves off — the unfinished code is
  literally absent from a production build, not just hidden behind a check,
  and the two edge functions refuse on their own if called directly against
  an environment that doesn't hold the credentials the work needs
  (`4fc84f3`, reverted `c655223`, `e87c119`).
- 2026-09-23 · A twelfth foundations post — what happens at options
  expiration — is live on the blog: exercise-by-exception at a cent in the
  money, the two cutoffs (FINRA's 5:30pm and a broker's own, earlier one),
  each spread leg settling against its own strike independently, and pin
  risk when the close lands right on a strike; reviewed by desk-editor,
  seo-editor and compliance-gate first (`63ca49e`).
- 2026-09-23 · The logo is now the lowercase Greek delta itself — drawn as a
  glyph in the app's own wordmark font rather than the old triangle-with-two-
  sprigs mark, which gestured at a delta without being the letter a trader
  actually reads on an option chain. Its size, spacing and vertical
  centering next to the wordmark are now derived from one number instead of
  four different hand-set relationships across the app header, drawer, auth
  screens and site footer/nav, corrected twice more on the owner's own eye
  (`386841d`, `9b67a8e`, `507dc15`, `2858a90`).
- 2026-09-22 · (staging) The "No earnings date" badge is gone from the
  Scanner's results table — the owner found it confusing, and it was: both
  the badge and its absence meant "no earnings warning to a trader scanning
  the list", so the difference cost a column of space to communicate
  something that changed nothing at the point of reading. The real warning
  now lives in the trade ticket instead, where there's room to say it
  plainly — a dated announcement inside the position's life still gets its
  full warning, and a name the earnings calendar has never covered says so
  and to check before holding through one. The table keeps its amber chip
  only for a real, dated announcement (`e0d4906`).
- 2026-09-22 · (staging) A scanner row with no earnings-calendar coverage
  now reads "No earnings date" in words, at the quietest weight, instead
  of a calendar icon next to a bare "Earnings —" that looked like an
  alert — the em dash was the whole message and too quiet to be read as
  "we don't know", not "none scheduled" (`56984b9`).
- 2026-09-22 · (staging) The scanner's return-on-risk explainer note is
  gone — it was explaining a 0% floor the trader no longer has to reason
  about now that secured strategies default to it (`c8172cf`).
- 2026-09-22 · (staging) A cash-secured put or covered call scan no longer
  comes back empty by design — its return-on-risk floor is measured
  against the whole strike, not the width less the credit, so the old 15%
  default was a bar nothing in either strategy could ever clear; it now
  defaults to 0% on secured strategies. Presets can now be saved for
  cash-secured puts, covered calls and the wheel — the database was still
  only accepting spreads and condors, so saving or auto-remembering a scan
  of any other strategy failed silently (migration `0057`, applied to
  staging; production is the owner's own call) (`c8d6470`).
- 2026-09-22 · (staging) The whole-market scan now drops leveraged and
  inverse funds (2x/3x, "Ultra", "Bull"/"Bear" fund families) by name,
  since Alpaca's own data carries no leverage flag — matched on word
  boundaries so a real company like Ultragenyx is never caught by
  mistake. A ticker the earnings calendar has never covered now reads as
  "Earnings —, unknown" instead of silently rendering the same as a
  ticker checked and found clear (`bc97286`).
- 2026-09-22 · (staging) A whole-market scan that finds setups but rejects
  them all on the return-on-risk floor now says so — how many were found,
  that none cleared the floor, and what the best one actually was — instead
  of the same blank "No setups matched your filters" it showed when nothing
  was built at all. When nothing is built, the screen lists the specific
  reason each ticker was skipped (delta band, credit floor, risk cap,
  expiry window), capped at twelve, instead of only a count (`a30530b`).
- 2026-09-22 · (staging) The whole-market scan now actually scans the whole
  market — it was cutting off at the first 4,000 of 12,647 listed names,
  alphabetically (A–F only, missing NVDA, TSLA, SPY and most of the
  market), because the price snapshots were fetched one after another and
  more of them timed out; they now fetch eight at a time and the cap moves
  to 20,000. A name's volume is now judged against the busier of today
  so far and the last full session, instead of today's running total alone
  — a liquid name trading heavily by the close no longer reads as "thin
  volume" just because the scan ran at midday (`daf0282`).
- 2026-09-22 · (staging) The Scanner's "whole market" sweep now says why it
  found nothing instead of just sitting empty after the spinner stops — a
  server error was being discarded outright and a thrown exception (a
  timeout, a network drop) was being swallowed by an empty `catch`, so a
  broken sweep and a genuinely empty one looked identical. Also fixed: the
  truncation notice used to tell the user to narrow their filters, which
  cannot work — the 4,000-symbol cap is applied before filters run, and the
  cut is alphabetical, so it now says both of those things instead
  (`0adf729`).
- 2026-09-22 · An eleventh foundations post — early exercise, and why it's
  rare except before a dividend — is live on the blog: what American-style
  exercise lets a holder do on any business day, why doing so throws away
  whatever extrinsic value is left in the contract, and the one dividend
  case where cashing out early actually wins. Its two diagrams do not
  render on the live site — the same landing-deploy gap as the two posts
  below, now three posts and six images deep and still unresolved
  (`da81319`, reviewed in `8568a79`/`08202d0`/`280e9ce`; see
  `docs/ops/queue.md`).
- 2026-09-21 · A tenth foundations post — option assignment, what actually
  happens in your account — is live on the blog: who is handed the
  exercise notice and why it's random and always after the fact, and what
  changes line by line when a short option gets assigned. Same
  broken-diagrams gap as below (`59a5852`).
- 2026-09-20 · A ninth foundations post — gamma, explained plainly — is
  live on the blog: what gamma measures, why it peaks at the money, and
  why it speeds up as expiration nears. Its two diagrams have never
  actually reached the live site — the landing-deploy workflow has not
  succeeded since 14 September (`7b15efe`; see `docs/ops/queue.md`).
- 2026-09-20 · (staging) Emails the app sends to itself — a failed blog
  publish, a drift in stored history — now go to `agents@deltamint.app`
  instead of the customer-facing `support@` address that the weekly digest,
  position-watch alerts and sign-in mail use, so internal cron output stops
  burying customer mail and vice versa (`3a7e7ed`).
- 2026-09-19 · (staging) Analysis lists every closed setup instead of only
  the ones spanning more than one leg — a single put that expired worthless
  now counts alongside a multi-leg spread, rolled up by ticker with tiles
  that total all of them, not the six it used to keep (`dd706f2`).
- 2026-09-19 · (staging) A covered call's buyback is grouped with the shares
  and the puts that funded it into one setup, so a losing buyback inside an
  overall-profitable campaign no longer reads as an isolated loss on its own
  (`c0332de`).
- 2026-09-18 · (staging) Tradier — chosen as the second broker to build
  directly, because its paper and live accounts share one API the way
  Alpaca's do — has a client, order translation and a probe (places
  nothing) on staging: it corrects for Tradier's inverted price sign on
  credit/debit orders, its form-encoded multi-leg order format, and its
  habit of collapsing a one-item list into a bare object instead of an
  array. Migration `0056` adds `broker_probes` to record what each
  candidate broker actually returns (`2c6fd7f`).
- 2026-09-18 · (staging) SnapTrade — a service that connects to many
  brokers through one API — was evaluated end to end from a new Admin →
  SnapTrade panel: signed and authenticated against their live API, one
  real brokerage (Robinhood) connected and probed. Verdict so far: 15 of
  their 39 reachable brokers can place an order, but the four largest US
  options brokers (Schwab, Fidelity, Interactive Brokers, Robinhood) are
  read-only through them, live Alpaca isn't offered at all, and every
  holdings/positions route currently answers 410 pending SnapTrade's own
  explanation. Order placement is double-locked — an explicit confirm
  flag plus the broker's own paper flag, read fresh on every call — so
  the evaluation itself can never place a real order. Nothing it returns
  feeds the dashboard, Analysis or the weekly digest (`cf4aadf`,
  `b67897f`, `34d4b06`, `d83db11`, `2cc2fd5`, `cde79bf`, `448da9f`,
  `240b2a3`, `828d287`, `1554f21`, `d6b6663`, migration `0055`).
- 2026-09-17 · Stored account history is now frozen against being silently
  rewritten: a nightly rebuild can no longer blank or materially change a
  day older than the last few trading sessions (the exact bug that had
  zeroed 52 days of one account's history two lines below) — a
  disagreement is recorded and the old, good value is kept instead of
  overwritten. Every previously-sent weekly digest is now re-checked
  against what's actually stored, and the owner is mailed once if a sent
  figure no longer matches history, not every night the mismatch persists
  (`7da283d`/`294175c`, `22c5b44`/`a9dbf8b`).
- 2026-09-17 · The Account Analysis chart now draws the close a window is
  measured FROM, not just the days inside it — previously a week's chart
  started already up most of its gain, so the week looked flat when it
  wasn't. A new panel under the headline breaks the window's total into
  the same four parts the weekly digest already emails (premium, shares,
  mark change, etc.) between that starting close and the window's last
  close, so a figure like "+$2,455.91 for the week" now shows where it
  came from instead of just asserting it (`33b1333`/`e8787b0`).
- 2026-09-17 · Account Analysis and the weekly digest email now agree with
  each other and explain their own numbers instead of contradicting each
  other: both now measure a window's change from the same starting
  balance (previously the chart measured from the first day inside the
  window while the digest measured from the last day before it), a
  windowed balance is now labelled "End of window · <date>" instead of
  reading as today's, the digest's realized figure now excludes the same
  still-settling trades the page already excludes instead of silently
  disagreeing with it, and the gap between what trading did and the
  broker's own account-value change is now named on screen and in the
  email (fees, interest, dividends, transfers, or a marking difference)
  instead of left for the reader to notice and distrust (`f6d610c`/`0dd5122`).
- 2026-09-17 · Account Analysis, filtered to the exact week a weekly
  digest email described, no longer disagrees with what the email said:
  a spread's long leg (nested under its parent order rather than
  carrying its own symbol) was invisible to the nightly history rebuild,
  so it was treated as held with no known open date and blanked 52 days
  of stored history to "performance: null" — the Whole view showed
  nothing for any window while the trades view showed realized money
  only. The rebuild now matches every leg to its fill the same way trade
  history already does. The weekly digest also now keeps a permanent
  record of the exact figures it sent, so what was emailed can be
  checked later instead of only living in that one inbox (`a1127e8`/
  `7386f6b`, `ec6b0f3`/`bf9180f`, migration `0054`).
- 2026-09-14 · Closing a position no longer shows a blank white screen: the
  close ticket read its own share/contract quantity before the value existed
  (a JavaScript temporal-dead-zone bug in `CloseDialog`), so every attempt to
  close crashed the whole page with no message, live on production since the
  morning's order-card release. The quantity is now read after it is set, and
  the app gets its first error boundary anywhere — a crash is now caught at
  the smallest scope, shows what broke with a way back, and is recorded for
  later instead of unmounting the entire page. A new lint rule
  (`no-use-before-define` for `let`/`const`/`class` across `src/components`
  and `src/pages`) stops the same class of bug from shipping again
  (`c576da7`, `b9c2555`, merged straight to `main` in `c835e0f`).
- 2026-09-14 · (staging) Reopening a saved order ticket no longer shows a
  false "No ceiling"/"Loss not bounded" risk warning, blank strikes and
  "Delta NaN" for a setup it never actually rebuilt — saved orders now
  store the setup itself (strikes, expiry, deltas, credit, max risk), so
  reopening one shows the real numbers instead of guessing from the wire
  legs alone; risk now reads bounded, unbounded, or "not known" rather
  than treating "we don't know" the same as "unlimited loss"
  (`3ab139a`, migration `0053`).
- 2026-09-14 · (staging) An eighth foundations post — implied volatility
  explained — is live on staging (not yet merged to production `main`):
  what IV measures, why every contract on a chain reprices together
  because they're all priced off one shared expected move, and what vega
  turns a change in it into in dollars; cleared through desk-editor and
  seo-editor review before publishing (`7076e62`, `10c3431`, `32186c2`,
  `1fe3c4d`).
- 2026-09-14 · The Screener is now the Scanner everywhere a user reads it
  — nav, headings and copy all rename, and to "Strategy Scanner" rather
  than "Market Scanner" (two of its six strategies sweep an account's own
  held shares, not the market). A Condor now opens 1:1 by default in the
  Open Position ticket the same way it already did in the Scanner, instead
  of silently starting at a riskier, unexplained 2:1 (`8a51f95`,
  `aeb0f55`, `4e67892`, `49ea499`).
- 2026-09-14 · Both deltamint.app and dashboard.deltamint.app now serve
  Strict-Transport-Security, X-Content-Type-Options and Referrer-Policy on
  every response, including the paths each site's own Worker generates
  that a static Cloudflare `_headers` file can't reach on its own
  (`8b378bd`, `505a9bb`).
- 2026-09-14 · The Orders tab's order card was rebuilt end to end: a
  working order now shows the live market price without opening the price
  editor, the price is labelled debit or credit rather than a bare
  number, and every editor confirms only what actually reaches the broker
  (Update or Cancel) instead of adding a confirmation to opening the
  editor itself. Any order — opens and closes alike, not just opens — can
  now be saved for later; a parked ticket reopens through the real ticket
  rather than a second send route that bypassed order-safety checks and
  could have inverted a position, the button is hidden on an order that
  would only be refused, and a new Saved tab lists parked tickets and
  actually refreshes instead of going stale after the first load. A
  closing order's quantity field now reads the true broker ceiling
  instead of an amount already sent, holds Alpaca's full nine decimal
  places (previously rounded to six, which could ask to sell more shares
  than were held), is wide enough to show a nine-decimal count without
  cropping it, no longer double-counts a replaced order's own reservation
  into its max, and no longer collapses a sub-1-share fractional holding
  down to a default quantity of 1 (`3b34511`, `0084d35`, `cadf3e3`,
  `3b04795`, `5424c51`, `9e26daa`, `2578cdd`, `813e849`, `fdd6793`,
  `29ab4b5`, `16093e2`, `2fe6390`).
- 2026-09-13 · A seventh foundations post — theta decay explained — is
  live: what an option loses from one day passing, the same contract
  shown long and short in its final week, and why the daily figure speeds
  up as expiry nears; reviewed by desk-editor and seo-editor before
  publishing (`67d7cdc`, `bf62ac0`, `394e74f`, `bc3f318`). Also fixed: a
  publish-pipeline bug that had silently kept the previous day's post
  (option delta) from ever reaching the live blog — a bulk insert the
  publisher relies on refuses unless every row shares identical keys —
  so a new post landing next to an edited old one killed the whole run
  with no visible failure (`939bbf0`).
- 2026-09-13 · The weekly digest email now actually sends to every
  connected account's own users, not just to the owner's preview inbox,
  and no longer decides on its own that a quiet account is "dormant" and
  skips it — each connected account gets its own email with its own
  premium and stock figures (`b13e9cc`, `8328baf`). Its footer's
  unsubscribe link now works: `/settings?email=off` didn't exist as a
  route until this fix, so nobody who clicked it had ever actually been
  unsubscribed (`d4d9648`).
- 2026-09-12 · A negative options buying power (an account in deficit) now
  reads as money owed instead of being run through an unconditional
  `Math.abs` and shown as a positive balance available to spend (`133140c`).
- 2026-09-12 · The weekly digest email was rebuilt into what a user
  actually receives: it opens on the account's own total value with two
  bars for what's committed (collateral, options buying power) instead of
  three more technical ones, states a plain support@ sender with no
  internal "Owner" banner or account-name-and-P/L subject line, shows all
  four parts of the week — premium paid, premium earned, share result and
  the change in open option marks — under a heading that actually covers
  all four instead of three, and the plain-text fallback (for clients
  that don't render HTML) now carries the same reconciliation fixes as
  the HTML version instead of silently reverting to the older, wrong
  numbers (`e88b34c`, `d91e484`, `177fb5c`, `9ea477e`, `80126bb`,
  `ec7974a`, `4a63bda`, `cefbdc1`, `7d9a963`, `28affc9`). It's backed by a
  corrected daily account-equity series: every stored day had been
  labelled to the session *after* the one it actually belonged to
  (Alpaca's own daily-equity timestamp lands after midnight Eastern, the
  next UTC calendar day), the series now rebuilds itself automatically
  for every connected account instead of only when someone happens to
  open Analysis, production's scheduler for it — never actually turned
  on — now runs, and a cron job that had been authenticating with the
  public anon key instead of the service-role key the Vault row claimed
  to hold can now write at all (`9236525`, `4f03740`, `fc9beb5`,
  `f403623`, `126311e`). A new audit framework flags a stored row with an
  internal contradiction and withholds only the disputed figure instead
  of freezing a whole account's trade history the way the two guards it
  replaces did (`ef0bbf0`, `8ff794b`, `d5534a6`, `0fcfae3`, `c9243fa`,
  `88c154d`, `2dfa61e`, `123dd04`).
- 2026-09-12 · A tax-review disclaimer that used to appear only on page
  one of an exported PDF now repeats on every page, including the
  by-month and by-ticker realized-P/L tables — the pages most likely to
  actually get forwarded to an accountant (`ab47f13`).
- 2026-09-12 · Account Analysis gets a 1-week date-range preset (the row
  now reads shortest-to-longest: All · 1W · 30D · 90D · 6M · YTD · 1Y),
  and its empty state now distinguishes "no trades at all" from "nothing
  closed in this window" instead of telling an account with 150 closed
  trades that it had never traded. Whole view's weekly filter now
  actually filters the whole book instead of always showing the
  unfiltered all-time figure, its headline no longer silently reverts to
  booked-only P/L just because the chart was switched off "Performance"
  mode, and it now shows the booked total for a filtered window instead
  of a dash (`8157d92`, `f015384`, `816ccae`, `3b8aae1`, `23c1a12`,
  `d8e4914`).
- 2026-09-12 · A fifth foundations post — the bid-ask spread on an option
  — went live, and the publish script no longer rewrites or re-dates a
  post that hasn't actually changed (`083144c`, `78b4396`, `4e7acf1`). A
  sixth post — option delta, explained — published the same day
  (`89f7840`). Both blog hub pages now sort strictly newest-first —
  "series order" and true chronological date used to disagree, so one hub
  looked broken while sorting exactly as designed (`1e55691`, `cc9a1f1`).
- 2026-09-12 · A one-switch Demo mode (toggled from Admin, reversible)
  makes every live-money broker account watch-only across the whole
  site — `openPosition` now refuses outright to place any order on a live
  account, and prices/quotes are held back site-wide — while paper
  accounts keep trading normally, so the product can be shared and tested
  by others before pricing is finalized (`95b03b7`).
- 2026-09-12 · Navigation moved from a top bar to a left-side column:
  pinned open on desktop, behind a hamburger with a backdrop and
  Escape-to-close on phones. The old top bar hid link labels below a
  breakpoint, leaving a phone user five unlabelled icons to click through
  to find out where each one went (`e9330ff`).
- 2026-09-12 · Every strike on an underlying's full option chain is now
  tradeable from its own page, not only through the Scanner: the chain
  now covers every expiry including LEAPS years out (fixed by paging
  through all of Alpaca's results instead of stopping at the first page),
  legs can be picked across different expiries by multi-select without
  the selection resetting when the expiry changes, a diagonal or other
  position with unbounded downside is refused a false "$0.00 max risk"
  and shown its real payoff instead, a position whose legs expire on
  different dates now draws an actual priced curve (a new Black-Scholes
  module) instead of a paragraph explaining why no chart is available, a
  short put's bounded max loss is now computed correctly instead of
  reading "No ceiling", order warnings (a stale quote, an after-hours
  session) no longer silently fail to reach the ticket and now offer
  "Send it anyway" instead of a flat refusal, and GTC is now an offered
  order type (`104fceb`, `75f3ab7`, `ba1f931`, `ce2e48e`, `48c020c`,
  `7c58e61`, `9c5ba2c`, `1fc65ea`).
- 2026-09-09 · Three more foundations posts are live — "Call vs put
  options," "Intrinsic vs extrinsic value in options," and strike/
  expiry/premium — reviewed for compliance and desk-editor findings
  before publishing (`27b27cb`, `d4bfb5c`, `0dac475`). Two existing post
  titles were also rewritten per a new SEO keyword map, and the
  credit-spread post got its first diagram under a new house rule for
  keeping diagram text short (`c5c9950`, `c4d1774`).
- 2026-09-07 · The marketing homepage was rebuilt from the product
  itself: a hero that wipes between raw broker rows and DeltaMint's own
  position cards (with a Broker View / DeltaMint View toggle on phone), a
  looping Scanner replay with real defaults and batch streaming, a
  looping trade-ticket replay (earnings warning, risk meter, two-step
  confirm, walk log), an Analysis tiles/capture-table section and an FAQ
  — with the app's own top nav dropped from the replicas so they no
  longer read as a second site nav, and a smaller broker logo in the
  connect card (`f14570a`, `0c423ee`, `c3675a3`).

- 2026-09-11 · (staging) Trade history now syncs on a schedule instead of
  only when someone opens the Trade History page — every connected account
  refreshes hourly on weekdays (skipping one already refreshed in the last
  50 minutes) and once every morning unconditionally, so assignments,
  exercises and expiries that settle overnight or over a weekend are
  reflected without a click. Previously a production account nobody opened
  could sit 24 trades stale while the same broker account on staging, which
  does get opened, was current (`b6d26bf`).
- 2026-09-11 · (staging) Fixed a case where the new daily equity chart could
  store a live option book as a complete $0.00 day — a leg with no
  establishable open date (ordinary for one acquired by assignment) was
  dropped before it could be named as unpriced, so the chart reported the
  day as fully known when it wasn't. Also fixed: cost basis on a
  re-opened/added-to option leg was backdated to its very first fill instead
  of the fill that actually explains today's position size; the account
  history reader could silently return fewer than all of an account's trade
  rows past 1,000, and in a different order each rebuild, corrupting stored
  history with no error; a caught error while pricing open positions used to
  quietly zero out the whole options book instead of refusing the update;
  the open-positions panel couldn't tell a put from a call; option prices
  now carry forward on a quiet trading day instead of blanking the day's
  mark; and a PDF export line had "shares" and "options" swapped (`9faf020`).
- 2026-09-11 · (staging) Account Analysis now includes open option positions,
  not just closed trades and shares — previously a still-open put or call
  (five legs on the owner's own live TSLA/NVDA book, net -$390) counted
  nowhere on the page despite the "wheel as one strategy" headline claiming
  to cover it; the headline, return on equity/risk and a new open-positions
  panel now include them, marked at today's broker price and clearly labeled
  unrealized (`0cde265`, corrected in `a49da5e` after the owner caught a
  stale illustration in the commit description — the underlying fix was
  already right).
  equity feature, two of which had been silently corrupting the stored
  history: premium booked more than a year before an account's calendar was
  being dropped from every day's figure permanently (an account trading
  since 2022 lost that premium for good, and rows written a year ago kept
  stepping down at the one-year seam), and a failed broker fetch was writing
  `null` over the broker's own previously-good equity/P&L figures for every
  day back to the account's first trade — an ordinary page load, every
  thirty minutes, destroying data this table is the only copy of. Also
  fixed: the chart now withholds a day's value across a stock split instead
  of pricing a 2:1 split as a $16,000 one-day loss, a delisted name stops
  being carried forward at its last print after five sessions and gets
  named instead, the chart now refuses the same way the headline does when
  the ledger and the broker's own positions disagree, Annualized/CAGR are
  withheld whenever the total includes an unrealized mark (a reversible
  paper gain read as a performance claim), Max drawdown no longer changes
  depending on which chart button was last clicked, and several PDF-export
  and wording bugs that stated the wrong thing about shares held or sold
  (`333a99f`).
- 2026-09-10 · (staging) The Strategy Comparison table now follows the Whole view / Premium only switch too: its P/L column header reads "Option-leg P/L", "Total P/L" or "Realized P/L" instead of always claiming "Realized", and the all-strategies total row shows the mark on shares still held (which no single strategy row can claim, since a share lot belongs to the account, not to the strategy that opened it) with a one-line note only when that mark is actually present — so the rows no longer visibly fail to add up with nothing on screen explaining why (`c504afb`).
- 2026-09-10 · (staging) Account Analysis's equity chart is a real daily line instead of a pole: the portfolio is now recalculated for every session day since the account's first trade (from lot dates, not `realized_pl`, so a share result no longer double-books between the day a lot was assigned and the day it was sold) and stored (migration `0030`, `account_equity_daily`), giving two real daily curves — strategy performance and the broker's own account value — with nothing dashed or guessed in either. The Whole view / Premium only switch now actually drives every number on the page, not just the headline: win rate, payoff, expectancy, streaks, best/worst, the month and ticker tables, and return on equity all recompute for the selected view, and max drawdown is now measured from the daily series (a position that fell $9,000 and recovered mid-trade used to register as nothing, since no trade closed while it happened) (`85c8da7`).
- 2026-09-10 · (staging) The new daily equity line no longer comes back empty for reasons unrelated to the account: `equityHistory` dropped two intraday-only Alpaca parameters that could cause an outright rejection at the daily timeframe it actually uses, and now retries on the free IEX feed when the account's plan doesn't carry the consolidated one instead of leaving every held lot unpriced for the day (`2ca653f`).
- 2026-09-10 · (staging) The Whole view / Premium only switch now actually re-buckets the equity curve, the month table and the ticker table instead of only moving the headline: Premium only's chart now ends at its own figure instead of a third number neither view claims, Whole view draws a dashed step from the realized path to today's mark (there's no historical mark-to-market data to draw a solid line through), and outcome-only statistics (win rate, payoff, expectancy, streaks, credit capture) now say why they don't move instead of sitting there unexplained (`78da876`).
- 2026-09-10 · (staging) Account Analysis's Whole view now counts assigned-but-unsold wheel lots at all — previously a lot acquired by assignment contributed zero to every figure on the page until it was sold, so a wheel account that grew from $140k to $151k showed a $1,737 result; the page now reads the broker's live mark for those lots the same way the rest of the screen already does (`1e230e4`).
- 2026-09-10 · (staging) Fixed four blockers the review bench found on Whole view before it could ship: a false claim that "Premium only" was the number to use for a 1099-B (deleted — it excludes share sales and misclassifies assigned-put premium); Whole view silently adding a date/strategy-filtered total to the unfiltered position book; a banner that could name the wrong reason a position was unpriced; and two broker symbols that could collide to one ticker and publish a wildly wrong total as complete. Also surfaces the share result next to Premium only so the two realized figures on the page no longer disagree with no explanation (`a83613e`).
- 2026-09-10 · (staging) Dropped "actually banked" from the Premium only question — it implied Whole view was the inflated number, but premium on an assigned wheel lot reduces stock basis rather than standing alone as banked income; now states what the figure sums and omits without claiming which view is truer (`b7434c5`).
- 2026-09-10 · (staging) Fixed nine more Whole view blockers from desk-editor's review: a bought-option gain wrongly described as "banked from selling", a negative share result printed as a gain by a stray `Math.abs`, a wrongly ordered no-cost/no-position check that let the banner assert a price existed when it didn't, a stranded-position message blaming sync lag for what is usually ordinary stock the page doesn't cover, two wrong scope-line claims, a dollar figure mislabeled as a mark instead of a gain, and a stock line called a "contract" (`20610f5`).
- 2026-09-10 · (staging) Cloudflare's HTTPS/trailing-slash redirect behaviour is now declared explicitly in both wrangler configs instead of resting on a platform default, and a live daily check (`scripts/site-health.mjs`, 06:17 UTC) fetches the http and trailing-slash forms of every page and compares where they land against the canonical URL each page itself declares — a mismatch fails the check instead of surfacing weeks later in Search Console (`2948a28`).
- 2026-09-09 · (staging) Fixed the worst of the multi-close bugs the review bench found, two of which were already live in production: pressing Stop mid-sequence could still let one more order go out if a cancel lost the race to a fill (now checked before every submit, not just once); a reprice on a spread order whose read was missing its legs could resubmit a malformed order with no symbol; and the walk's fill count is now derived from the legs' own contract counts (the smallest fully-filled leg) instead of guessing whether the broker reports multi-leg fills in units or contracts. Also fixed three status messages that promised something the plan didn't guarantee (`e32a8a7`).
- 2026-09-09 · (staging) The number showing how much of a position you can act on right now is labelled "Available to close" instead of "Free" — the owner read "Free" as free of charge, not as the broker's `qty_available`; the reason it's reduced (collateral for a short, or a working order) now shows on hover instead of being asserted as one specific cause (`d722020`).
- 2026-09-09 · (staging) The multi-close plan explanation no longer reads as a warning — it opens with what will actually happen instead of "This cannot go as one order" in the same amber box as real risk warnings, so closing several positions at once no longer looks like a refusal when it isn't one (`0d48c92`).
- 2026-09-09 · (staging) Google Analytics and Hotjar no longer fire for visitors in the EEA, the UK or Switzerland — gated client-side (both the marketing pages and the edge Worker's own copy of the gate) rather than relying on a config omission to keep staging out of the data; the privacy policy's analytics section was rewritten to match (`7ed6ee8`, `cd4049a`).
- 2026-09-09 · (staging) Repricing a resting option order that the broker refuses to replace directly (Alpaca won't PATCH an order once it reaches "accepted") now cancels the order, confirms the cancel, and resubmits at the new price automatically instead of showing the raw broker error with no way forward; if the original filled — or partially filled — while being cancelled, nothing extra is sent and the ticket says what actually happened (`85c64ca`).
- 2026-09-09 · (staging) The live blog no longer prints a spurious "part 48" under a post's byline (that number is only the post's slot in the internal syllabus), and page titles no longer have "— DeltaMint" appended, which was eating 12 characters off a 60-character search-result budget (`c72b562`, `dc92fac`).
- 2026-09-09 · (staging) A new Broker tab shows exactly what Alpaca reports you hold — one row per broker position, with a Close on every line that sends the broker's own quantity with no pairing logic involved — plus a multi-select close across several rows at once: buy-backs are always sent before sales (never the reverse), so an in-progress multi-order close can never leave the rest of the book more exposed than before it started, it respects Alpaca's four-legs-per-order cap, and it refuses to send a second order when a cancel can't be confirmed rather than risk closing more than intended (`4b523bc`, `91cc0f2`, `8f0e7fa`, `d520b22`).
- 2026-09-09 · (staging) The scanner can now scan the whole market instead of just the S&P 500: a cheap first pass prices every listed name and filters on price, volume, quote width and capital-per-contract (a floor that keeps a small account out of illiquid names it could get stuck in) before the slow per-ticker options-chain fetch runs on the survivors; the results panel reports how many names were priced and how many passed (`dcf0f17`).
- 2026-09-09 · (staging) The close ticket no longer treats a missing bid or ask as a price of zero: a one-sided quote (seen live on an SPY share close, bid $746.01 / ask $0.00) now refuses to show a price, a P/L or an armed "Sell" button instead of pricing the trade at half the real value; a price walk that resumes after a refused quote no longer loses its ceiling and walks past what the market will bear; and a close spanning more than Alpaca's four-leg limit is now capped, split and rescaled correctly instead of being sent as an order the broker would reject (`2b9ccf7`, `3aee291`).
- 2026-09-09 · (staging) Closed a security hole in the broker-feed diagnostic function: any caller holding the app's public project key — not just a signed-in account owner — could name any account and have its broker credentials decrypted and its full position/order history fetched. The caller must now be signed in and either own the account or be an admin; the function also now captures filled orders, not just account activity, so a "position mismatch" report can be checked against the exact data the broker sent. **This fix is on `staging` only — the same hole is still open in production `main` until this is merged** (`af75776`).
- 2026-09-09 · (staging) A stock-repair or other ratio position (1 long against 2 or 3 short) now closes correctly from the ticket: it quotes and orders the true leg counts instead of misreading a 1x2 as a 1x1, a cancelled reprice resumes at the correct per-leg limit instead of the wrong net price, its max risk shows as unbounded rather than a false $0.00, and the ticket now refuses rather than guesses when it doesn't recognize a structure's legs (`619b0b7`, `1ee4e8f`).

- 2026-09-08 · (staging) The app now deploys from this repo instead of relying on Cloudflare's own build, which only ever published a preview version that never reached traffic — four commits of dashboard work had gone unseen at dev-dash with no signal anywhere that they hadn't shipped. New `deploy-app.yml`/`deploy-app-staging.yml` run lint, tests and a real `wrangler deploy` on merge, gated the same staging-first way the landing site is (`9183b42`).
- 2026-09-08 · (staging) A ticker with more than one open position (a repair, a wheel) gets a P/L-at-a-price curve that sums every position on that name at the same underlying price and sweeps it across a range, showing where the whole thing — not just one card — stops losing money (`fbd520e`).
- 2026-09-08 · (staging) A stock repair (a long call bought against more short calls of a higher strike over 100+ shares) now shows as one position instead of being split across two or three cards with no card saying they're the same trade — a new `call_ratio_spread` shape claims it, covers its extra short from the same share allocator every covered call uses, and carries its own max risk, close cost and break-evens; the strike ladder labels that break-even "Options break-even" so it doesn't read as the whole position (shares included) turning over (`6770ae4`, `5bd85f7`).
- 2026-09-08 · (staging) An account's total risk figure no longer silently drops an unbounded position — a naked call's contribution is now flagged as unknown instead of counted as zero — and the account stress total no longer charges the same ticker for a crash and a rally at once (or double-counts a covered call's shares); the dashboard and the position watch now agree on what "covered" means, judging it per contract instead of per whole leg and withholding judgment on a contract that isn't 100 shares each; a debit call spread bought as two separate fills is now recognized as a debit vertical instead of two unrelated legs, with its risk, break-even and moneyness read the right direction; and cover is now allocated to long options before shares, so a lot the owner holds outright is never capped below what the broker actually lets him sell (`df1f997`).
- 2026-09-08 · (staging) A share row can no longer offer more shares to sell than it actually holds: the close ticket now clamps its default and its input to the row's own free-share count instead of the parent lot's full quantity, closing a bug where confirming a ticket that read "10 shares" could have sold all 210 and stripped the cover off two live short calls (`c642dcc`).
- 2026-09-08 · (staging) The dashboard now shows a stock position's true broker quantity with the shares tied up by covered calls named alongside it ("210 (10 free)") instead of silently shrinking the row — and a short call backed by a longer-dated long call of any strike is now correctly shown as covered rather than "Naked call · Unlimited" (`dcb5f5f`).
- 2026-09-08 · (staging) Fixed a case where two option legs a broker reported could vanish from the Positions Monitor entirely because the pairing engine claimed them for a spread shape they didn't fit (a 1x2 stock-repair ratio, not a vertical) and never gave them back — which had also been making an unrelated covered call misreport as far more shares than it actually held (`92a78ed`).
- 2026-09-08 · (staging) When a live account's broker positions don't match what DeltaMint shows, support can now settle it: the hourly broker feed capture also records the account's raw open positions and open orders (not just its activity feed), so a report like "there's a position DeltaMint doesn't show" can be checked against what the broker actually sent instead of staying unprovable (`dcd6b34`, migration 0028).

- 2026-09-07 · The blog is live in production: two more posts join the two
  already there ("What is an options contract", "Credit spread max loss"),
  all four restructured to lead with points instead of long paragraphs; body
  text now reads at 17px on a 780px column instead of a 14px UI size; a list
  item that wraps onto a second line renders as a list instead of a
  paragraph with stray dashes; the credit-spread post's stale `draft: true`
  flag (set 3 September, when the file was a 150-word stub) is gone so the
  2,100-word article it has carried since actually publishes (`fcfefbd`).
- 2026-09-07 · (staging) The owner's digest email is a card per report — what it
  is, one sentence, up to five points, a button to the full document — instead
  of the whole report pasted into the mail; a stray unclosed asterisk no
  longer survives into the rendered text, a subject no longer names the same
  audit label twice, and the card's one-line summary is now pulled from the
  report's actual findings instead of its opening process line
  (`1018978`, `3c69ce5`).
- 2026-09-07 · (staging) Blog posts read at 17px on a 780px column instead of
  a 14px UI size, with every other size in the blog scaled to match; posts
  must now carry at least two lists and no paragraph over 110 words, and a
  list item that wraps onto a second line renders as a list instead of a
  paragraph with stray dashes in it. The credit-spread post, held back by a
  stale `draft: true` flag since 3 September, is unflagged and now
  publishes (`da39999`, `2029e30`).
- 2026-09-07 · (staging) On a phone, Blog and Pricing (and Log in) move behind
  a menu button in the header instead of being hidden entirely below 640px —
  previously a phone visitor had no way to reach either from the top of any
  page (`333503a`, `4501bd0`).
- 2026-09-07 · (staging) The homepage's looping Market Screener replay no
  longer shifts the sections below it as the animation plays; the results
  panel now reserves its tallest measured state instead of its emptiest
  (`addf7c7`).
- 2026-09-07 · (staging) A blog draft the merge gate had been silently refusing — it counted a post's own diagrams under `landing/public/assets/blog/` as "not content-only" — now lands somewhere a person can read it before strangers do: the content gate merges a post's branch to `staging` instead of `main`, a new `publish-blog-staging.yml` writes it into the staging project so it renders at `dev-landing.deltamint.app/blog` (noindex), and the owner gets an email naming the post and linking to it. Going to `main`, and the live blog, is still the owner's own merge. Needs the owner to set `SUPABASE_SERVICE_ROLE_KEY_STAGING`; without it the workflow refuses loudly rather than half-publishing (`0053b90`).
- 2026-09-07 · The homepage is rebuilt from the product itself: a hero wipes between the broker's raw rows and DeltaMint's position cards (with a phone toggle and flip-to-legs cards), a looping Market Screener replay and trade-ticket replay with the real defaults, an individual-legs section, the Analysis tiles and capture table, and a "Start for free" close; the screener and ticket replicas no longer carry a copy of the app's own top nav, and the broker logo in the connect card is smaller (`f55ef60`, `fa8726c`, `204b853`).
- 2026-09-04 · (staging) The scanner tells "options market is shut for the day" apart from "the stock and options feeds disagree" — pre/post-market it says the chain is stale at yesterday's close instead of blaming a data fault, and the open-position scan loop backs off to a minute between passes outside market hours instead of retrying every 20 seconds (`228fea9`). Not yet on `main` — no PR exists for it; corrected from an earlier ledger entry that omitted the `(staging)` tag.
- 2026-09-04 · Shares held by an already-working sell order no longer show as free to sell again (`d1c3262`).
- 2026-09-04 · The orders row and the close ticket no longer call a share order a "leg", the price editor gets working +/- arrows on a phone, and closing an account explains what is and isn't kept (`fc9598f`, `08b1fe5`).
- 2026-09-04 · A share position closes from the same ticket as an option, the price walk can be left running without trapping the order, and repricing a resting order updates that order instead of opening a second one (`326ce67`).
- 2026-09-04 · The position watch stops emailing several identical lines for one price problem — one note per ticker with the reason and last price shown — and a run that finds nothing about positions sends no email at all (`f0710c8`).
- 2026-09-03 · Hotjar session replay runs on deltamint.app's public pages, on the same hostname-gated terms as Google Analytics and never in the app; the privacy policy now discloses both under a website-analytics section (`cc855e7`, `b453a9f`).
- 2026-09-03 · Billing is hidden end to end until the owner flips `billing_visible`: no Billing entry in the nav, `/billing` says plans aren't open yet, a refused live order's upgrade prompt drops its button, and checkout/portal both refuse with 403 — off by default (`b85c13b`, `20581e9`).
- 2026-09-03 · A draft blog post can be read before it's published: the admin's post list has an eye that opens the draft at `/blog-preview/<slug>` in its own tab, rendered with the blog's own renderer, no dashboard chrome (`f6c481f`, `d650266`).
- 2026-09-03 · (staging) A merge to `main` now deploys the landing site instead of sitting on it: two GitHub Actions workflows deploy `landing/` to its production and staging Cloudflare Workers, skipping with a notice until `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` are set (`f2d8369`).
- 2026-09-03 · (staging) Google Analytics is wired into the production landing pages (home, pricing, privacy, terms) and deliberately left out of the staging Worker and localhost (`7304eb1`).
- 2026-09-02 · (staging) A close order you priced yourself no longer traps the ticket: the X leaves it working, and the panel never offers to place a second one; its price can be changed from the ticket or the Orders tab, where the underlying, the market now and your limit sit above the box; quantity has −/+ buttons that work on a phone; cards, rows and orders show the underlying's move today.
- 2026-09-02 · (staging) A scan row shows the delta of the contract it found, not the delta the scan asked for — the same number the ticket and the Screener table show; and a short leg outside the delta band you set is refused, saying what the nearest strike was.
- 2026-09-02 · (staging) A cash-secured put or covered call opens from the ticket (the last gate wanted two legs); a refused order returns you to the ticket with the setup kept; a resting order can be repriced from the ticket or the Orders tab and left working when you close the dialog; the close ticket scrolls on a phone; Simple/Detailed shows on a phone; the open ticket streams the spot, large, and requotes the legs every second.
- 2026-09-02 · (staging) The nav says "positions", matching the name the page itself uses, not "dashboard" — the word `brand.md` forbids (`2514c1b`).
- 2026-09-02 · The watch no longer flags the short leg of a call credit spread or iron condor as naked; only what a long or shares do not cover counts, and it says how many contracts are still uncovered (`616c203` on staging, cherry-picked to `main` as `c680972` via `hotfix/watch-long-calls`, PR #3).
- 2026-09-02 · (staging) The blog groups posts into six categories with hub pages, breadcrumbs, related and read-next posts, and an RSS feed; a new article publishes automatically each day from a fixed topic list (`de4f8d6`).
- 2026-09-02 · (staging) Admin → Engagement is now a KPI panel: traffic, paying users against the 100-user target, and where each week's signups came from; sign-ups record where they arrived from (`de4f8d6`).
- 2026-09-02 · (staging) The pricing page no longer claims Paper lacks cash-secured puts, covered calls, adjusted basis, streaming or the Orders tab — both accounts get every feature; only opening a position on a live account needs a paid plan (`e982774`).
- 2026-09-02 · (staging) The scanner finds cash-secured puts on any universe and covered calls on the shares an account holds, priced at the adjusted basis; a Wheel scan runs both; single-leg orders go to the broker as plain option orders under the wheel prefix.
- 2026-09-02 · (staging) Billing: Stripe checkout, a billing screen, a plan on every live account, and a switch in Admin that gates opening live positions — off until flipped.
- 2026-09-02 · The watch evaluates every account again and flags a short call with no shares behind it as critical (`a7db799`).
- 2026-09-02 · You can drag the price in the close ticket, and the P/L rows follow the price you chose; the band between a short's strike and its break-even is shaded as shrinking profit (`3a22207`).
- 2026-09-02 · Cash-secured puts, covered calls, assigned shares and long options appear on the dashboard as what they are; a naked call is flagged with undefined risk (`e1fc417`).
- 2026-09-02 · Wheel positions show a cost basis adjusted for every premium collected on the name, labelled adjusted or broker (`b84515d`).
- 2026-09-02 · Account risk sizes stock-like positions at a 15% adverse move; stock-to-zero is shown separately as Notional (`9217869`).
- 2026-09-02 · Price walking works on the open as well as the close, with a floor you set that defaults to the credit the scanner showed (`6f6f0a5`).
- 2026-09-02 · The after-close report reads as a headline, "Needs a look" and "Everything else", judged on closing prices (`f1515e4`).
- 2026-09-02 · Set your own price on open and close, with bid/mid/ask chips, a stepper and a verdict on whether it crosses (`dc26117`).
- 2026-09-02 · The dashboard refreshes continuously in the background; the 60-second timer is gone (`dc26117`).
- 2026-10-02 · Signing in no longer reloads the page: the login screen moves into the app in place, and opening /login while already signed in goes straight through; fixes the loop where a correct sign-in landed back on the login form with no error (`d803583` on staging).
- 2026-10-02 · The Strategies tab now adds up: each strategy row shows booked P/L, the All row is their sum, and under the table "Still open, at today's prices" plus "Account result" tie it to the figure at the top of the page (`e7cdd3f` on staging).
- 2026-10-04 · New blog post on days to expiration for credit spreads, with two diagrams (`e88c543`, published `cc1c7e8`).
- 2026-10-05 · New blog post on selling options before earnings, with two diagrams (`8c3bb78`, published `7818884`).
- 2026-10-06 · New blog post explaining the calendar spread, in the income series (`3fe4342`, published `94d12e4`)
- 2026-10-08 · (staging) Claude connector, read-only: Claude can read your positions and, with get_trade_history, every closed trade as Trade History shows it (`40cda26`, `e5fff7a`).
- 2026-10-08 · (staging) A "Works with Claude" section and /connect setup page on the staging site, and a "Use with Claude" page in the app lab with a Disconnect button for connected apps (`6411671`).
- 2026-10-08 · (staging) Claude connector now has our own address: paste dev-landing.deltamint.app/mcp instead of the long function URL; the old URL keeps working (`21a827d`).
- 2026-10-09 · (staging) Connector sign-in now shows our own name end to end: no supabase.co address appears in the browser while connecting Claude (`f74be84`); production wiring for deltamint.app/mcp, the Privacy Policy paragraph on connected AI assistants (`b21dadb`).
- 2026-10-09 · (staging) The homepage "Works with Claude" section is shorter: headline, one line, one button and a sample answer (`feca0a5`).
- 2026-10-09 · (staging) Site icons (favicon, touch icon) are no longer cut off at the bottom, and are regenerated from one source (`fc5aaab`).
- 2026-10-09 · (staging) Blog posts can carry a separate search title from their headline; three posts got titles and answers matching what people search (`ad09b44`, `e8ec29c`) — awaiting owner approval of the titles.
- 2026-10-09 · (staging) Admin has an "AI connector" tab: who connected Claude (or another AI app), who is using it right now, active users over 1/7/30 days, and requests per day and per tool (`07250ca`).
- 2026-10-09 · (staging) Analysis page: "How your trades ended" lists every closed trade in one of five rows (expired worthless, assigned, bought back on expiry day, bought back earlier, options bought), each opening to its trades worst first, so the rows add up to the booked total; a buyback on expiry day now counts as held to expiry, not an early exit (`d877d7a`, `7d237b7`) — awaiting owner review.
- 2026-10-09 · (staging) Close ticket: closing a position that pays you now reads as money received, not a minus, and a resumed single-leg sell no longer opens at the furthest price it may concede (`458abbf`) — awaiting owner review.
- 2026-10-09 · (staging) Trade history re-syncs right after you close a trade instead of waiting up to 15 minutes, so the closed-trades total no longer dips in between (`e7d29bd`).
- 2026-10-11 · (staging) A Contact page (support@deltamint.app, what to write about, a note that we never ask for brokerage passwords or API secrets), linked from every footer and the homepage footer (`29aef46`, `1fade84`, `1bf2c47`).
- 2026-10-12 · (staging) Free credit spread calculator, no login: put or call credit spread in, max profit, max loss, break-even, return on risk and collateral out, with the payoff drawn (`df310e6`).
- 2026-10-12 · (staging) More free options calculators and a Tools menu in the site header; each calculator explains what it is and how it works before the arithmetic (`b8820d7`, `6084471`).
- 2026-10-12 · (staging) Every landing page now answers at its canonical address without a redirect (/about, not /about/ via a 307), matching the canonical tags and sitemap (`a8a999e`).
- 2026-10-12 · (staging) Every blog post is by Osama Maghawry, with a person in the structured data; articles no longer use long dashes (`08671a1`, `a479172`).
- 2026-10-12 · (staging) Owner-only market emails: a brief before the bell and alerts on held stocks; quiet holdings collapse to one line (`70e97b1`, `d581d24`). Not yet customer-facing.
- 2026-10-13 · (staging) Option chain: a quantity per leg, so a 1:2 ratio can be opened; up to three legs for a protected repair; a collar can be opened on shares you hold (`c0d1303`, `4c069d9`, `3df23cd`).
- 2026-10-13 · (staging) Protect and Repair on share holdings in the dashboard: a collar with a quantity and a floor chosen by strike, a repair that shows what happens if the stock keeps falling, and an optional protective floor; the call bought moves off the nearest strike (`ec4197b`, `2e72254`, `af1bec0`, `c93d7e1`, `99978d8`).
- 2026-10-13 · (staging) Chain tickets warn when earnings fall before expiry; withdrawn earnings dates are dropped and the most recently fetched date wins when a report moves (`3f234c0`, `89bf338`, `628e6cb`).
- 2026-10-13 · (staging) Order tickets end on one "Order sent" screen, the price is an editable field in that card with one button until it changes, and closing the ticket never cancels a resting order (`3c59812`, `426421b`).
- 2026-10-13 · (staging) Covered-call counts now include calls in orders still working, so a repair no longer offers cover the broker has already set aside; the broker's "uncovered" refusal is shown in plain words (`cfb5f6f`).
- 2026-10-16 · (staging) Protect and Repair price each choice at what would trade now (buy at the ask, sell at the bid) instead of the midpoint, mark wide quotes, and warn when the floor is so far down it barely protects (`9970908`).
- 2026-10-16 · (staging) A close is checked against the broker before it is sent: contracts no longer held (a close that already filled) or already held by a working close are refused in plain words, and the account page no longer lets an older refresh put a closed position back (`38b06f4`).
- 2026-10-21 · (main) Search engines are now told about new and changed pages automatically (Google and Bing), and the SEO agent applies its own fixes instead of only listing them (`5a68671`).
- 2026-10-22 · (staging) Expected-move numbers for 102 stocks (this week and the next monthly expiry), refreshed every five minutes in market hours; not public yet, waiting on a data-licence check (`6b105cf`).
- 2026-10-22 · (staging) Market-hours checks now follow New York's clock, so from 2 Nov (winter time) the last trading hour no longer reads as closed; a short call is matched to the long call that expires with it; a short call covered only by a long call no longer shows an invented break-even; a ratio with its long above its short is no longer called a stock repair (`d365b9b`).
- 2026-10-26 · (staging) Terminal: replay several tickers at once with the results of the trades; a historical screener (run on the server, in parts) whose finds can be replayed; ready-made screens combine, all conditions must hold; news tab for the active ticker, live and in replay (`87684da`, `bd5deec`, `2a556bd`, `169bed6`, `bf06560`, `23a7a4b`, `3410a83`).
- 2026-10-26 · (staging) Terminal: share prices from EODHD's real-time stream, pre-market included, and a pre-market volume screen before the open (`92acfeb`, `30e335c`, `698a2a3`).
- 2026-10-26 · (staging) Terminal: a Demo P/L page for the paper account; show or hide your trades' marks on the chart; chart history fills any hour from every exchange, and candles built live stay as drawn (`428c253`, `76ef17c`, `7930332`, `c08df37`).
- 2026-10-26 · (staging) Terminal: stops outside regular hours are fired by the terminal at the stop price; an unfilled limit hands back to the stop at the open (`ae42eaa`, `fc811ac`).
- 2026-10-26 · (staging) Ticket: exits offered for what you hold, a reason shown when an option is off, and the tape in time order (`c5dcf1a`).
- 2026-10-26 · (staging) Terminal exit: pressing Exit again while a market sale is already on its way no longer cancels that sale (`ba26108`).
- 2026-10-26 · (staging) Terminal: the owner's own live Alpaca accounts can now be traded from the hotkeys, the ticket, the Exits box and Positions, with each order that opens or adds to a position limited to $5,000; other people's live accounts stay look-only (`ed4e93b`).
- 2026-10-27 · (staging) Terminal: the desktop screen is all windows, no margins, with a full-screen button and a menu folded to icons (`c44dae9`).
- 2026-10-27 · (staging) Terminal exits: the sale is priced from the market, and a refused exit puts the stop back instead of leaving shares unprotected (`c4e3bee`).
- 2026-10-27 · (staging) Terminal: the stop guard, and now take profits, also fire before the open and after the close, on paper and the owner's live accounts (`820e039`, `7c56921`).
- 2026-10-27 · (staging) Terminal is visible to administrators only; one order can go to several accounts, each at its own size (pro rata, a multiple, a percent, shares or dollars), and a non-tradable account says so (`efd51eb`, `99725a4`, `aab79b8`).
- 2026-10-27 · (staging) Terminal: every setting (group accounts and sizes, layout, charts, screener filters) is kept with the person's account, not the browser (`d3e98f6`, `75d2ee8`).
- 2026-10-27 · (staging) Terminal hotkeys trade the account on screen at its own size, and a small account no longer blocks the rest of a group order (`f478b46`).
- 2026-10-27 · (staging) Group sales keep each account's own size; an open page now says when a new version is out (`fe46128`).
- 2026-10-28 · (staging) Terminal: stop loss, take profit and price changes go to every picked account at once, and every picked account's holding and waiting orders are on screen with their orders followed to a fill or a miss (`32e5c56`, `28f2011`).
- 2026-10-28 · (staging) Terminal: a stop that fires outside regular hours sells at the bid and follows it until filled, and the open terminal guards every account (`ca4986d`).
- 2026-10-28 · (staging) Terminal ticket: fractional and shortable shares, part-share orders also before and after the market (`ecb1472`).
- 2026-10-28 · (staging) Terminal: a sell key replaces the account's earlier unfilled sells, a sale of shares held sells at least one, a key too small for an account skips it with a plain reason, and held-shares refusals are said plainly (`06a8da9`, `4ffce64`, `accefcf`).
- 2026-10-28 · (staging) Terminal: fills appear the moment Alpaca reports them, every tab shares one live connection so a second window no longer silences the tape, and any symbol can be charted and added to the watchlist from the chart (`72d54c7`, `9d0d12a`, `7805440`).
- 2026-10-28 · (staging) Wording made consistent: the Analysis page is titled Analysis (not "Performance Analysis"), its loading text and empty state say Loading… and Connect, the Terminal tab says Scanner, and the landing footer button reads "Connect your broker for free" (`6a3e339`, `c304cbd`).
- 2026-10-28 · (staging) The confirm-signup email link now uses the brand purple instead of a stray indigo (`c026467`).
- 2026-10-28 · (staging) Terminal: typing part of a share on a stock that trades in whole shares now says so instead of silently rounding to whole shares (`63ebb31`).
- 2026-10-28 · (staging) Terminal: the $5,000 cap on each live order that opens or adds to a position is gone, at the owner's instruction; live trading is still only the owner's own Alpaca accounts (`015db09`).
- 2026-10-29 · (staging) Terminal screener: today's screen is read in four parts side by side, and it can filter to fractionable stocks and show after-hours volume and change (`6fa977b`, `f34573e`).
- 2026-10-29 · (staging) Stops, targets, exits and stop-limit chases no longer act when there is no price to check against, and a missing contract multiplier no longer reads as zero loss on a naked short call (`3bf400c`).
- 2026-10-30 · (staging) Terminal: every stop is now a stop-limit sent to Alpaca the moment it is set (with a target, one one-cancels-other order); a lone take profit also works before 9:30 and after 16:00; the server no longer fires stops or targets itself outside regular hours, and the ticket's "fires them itself" switch is gone (`ec40862`).
- 2026-10-30 · (staging) Terminal: an "Orders go to" strip shows every account an order reaches, which are live, what each holds in the chart's symbol, its stop and take profit, "NO STOP" in red when there is none; the buttons say how many accounts they send to (`69c5200`).
- 2026-11-02 · (staging) Terminal replay: practice orders and fills can be set at your own price (a price the candle traded at fills; a fill's price can be edited afterwards), a practice fill can be cancelled as if never made, "Start over" asks first, every replay is kept in Replay results and a save can no longer wipe them, replay has its own charts and drawings and runs forward to the newest data (`413ae02`…`e4cbe28`).
- 2026-11-02 · (staging) Terminal chart and phone: several watchlists and a watchlist that folds away, more history on opening with earlier candles as you scroll back, the page scrolls past the chart on a phone, the price axis takes a finger again, full screen works (`692afdc`, `c868aea`, `a64461f`, `e5199c6`).
- 2026-11-02 · (staging) Live price stream reads the data provider's new time format, and one bad message no longer stops the stream (`730fe1d`).
- 2026-11-02 · (staging) Terminal replay: practice orders can be sized in dollars as well as shares (`1946a2c`).
- 2026-11-03 · (staging) Terminal hotkeys: each account takes its own size for a hotkey, on screen or not (`8da5034`, `7fc99b5`).
- 2026-11-03 · (staging) Terminal: one Accounts list holds each account's ticks, sizes, the account on screen and the default (`fe29765`).
- 2026-11-03 · (staging) Terminal: a buy of less than one whole share of a stock Alpaca trades in part shares now goes through as part shares from the hotkeys, the ticket and every ticked account, instead of being refused (`d870065`).
- 2026-11-04 · (staging) App wording: one name and one label per thing across the dashboard, history, analysis, option chain and settings pages (`f688a02`).
- 2026-11-04 · (staging) Exported PDF uses one red and one text colour from the brand scale (`585725f`).
- 2026-11-04 · (staging) Position-watch emails: alert severity in words instead of emoji, brand colours, no dash in subjects (`4689836`, `eada0cc`).
- 2026-11-04 · (staging) Marketing pages: titles without dashes, "Connect" wording, brand-mint wordmark (`5621f7c`).
- 2026-11-05 · (staging) Break-even: a short call covered only by a longer-dated long call no longer shows an invented break-even, and shares that do not back the call no longer lend it their basis (`b839f32`).
- 2026-11-08 · (staging) Screener: net gamma, flip price and gamma walls per share, with gamma filters and screens; a weekday-morning job works the figures out for the 300 most-traded optionable shares (`bbbc74d`, `dbd44e5`).
- 2026-11-09 · (staging) Screener: each share appears once, so stocks-only no longer shows leftover ETF rows and the match count agrees with the table (`7f253c2`).
- 2026-11-09 · (staging) Screener: before the open the dollar-volume filter is called "Pre-market dollar volume" (`188c181`).
- 2026-11-09 · (staging) robots.txt keeps search crawlers off the Claude connector's two addresses, which Search Console counted as errors (`ed59693`).
- 2026-11-10 · (staging) Screener: a "no news in the last N days" filter works live and on past days, and on a past day filter groups that would open empty are no longer shown (`6bf2560`, `4f8931b`).
- 2026-11-10 · (staging) Chart: the candle under the pointer is read out top left, and an indicator can be hidden without deleting it (`a5ece69`).
- 2026-11-10 · (staging) Terminal self-test (owner/test tooling, no user-facing change): replays a pre-market gap scan over one or several days with news, minute bars and five-minute candles (`475b853`, `00a093b`, `83942e1`).
- 2026-11-10 · (staging) Terminal: the gamma page can hedge against volume, the price chart draws its own gamma levels with a Gamma menu, and open interest now comes from Cboe's delayed quotes (admin terminal) (`f59f3ae`, `143410e`, `8b12742`).
- 2026-11-11 · (staging) Screener: after-hours volume, high and low start at 16:01, so a share's closing auction no longer counts as after-hours trading (`125ba99`).
- 2026-11-11 · (staging) Screener: after hours runs through the night to 4:00 (Blue Ocean's overnight trades included), and the live table shows pre-market % and volume beside after-hours % and volume; the brief four-session version was reverted at the owner's ask (`4d0ee1a`, reverting `4c31d0f`).
- 2026-11-11 · (staging) Terminal: buy/sell hotkeys and exits work overnight (20:00 to 4:00) as extended-hours limits priced from the overnight venue's quote; only the weekend is refused (`294b117`, `1f4fde0`).
- 2026-11-11 · (staging) P/L tab: "today" now starts at the last 16:00 New York close instead of midnight, so a short opened just before midnight and covered after is counted inside the day (`1f4fde0`).
- 2026-11-11 · (staging) Terminal self-test (owner/test tooling, no user-facing change): feeds by hour, one screener session read, and an account's whole record since a moment (`5edd035`, `f15e5df`, `8359cd5`).
- 2026-11-11 · (staging) Admin terminal: the gamma board and the chart's Gamma menu call the Scanner by its name instead of "screener" (`f3dd3ce`).
- 2026-11-12 · (staging) Terminal: overnight buy/sell hotkeys price only from the overnight venue's bid or ask and send nothing without one, never from the 15-minute-delayed last trade (`b5266af`).
- 2026-11-12 · (staging) P/L tab: the week and month windows start at the 16:00 New York close even across a clock change, so fills between 16:00 and 17:00 on the first day are no longer left out (`ae17c81`).
- 2026-11-12 · (staging) Positions: a covered call backed partly by shares and partly by a long call no longer shows the shares' break-even; that row shows none (`f10088f`).
- 2026-11-12 · (staging) Option chain: days to expiry count on New York's calendar, so Friday's expiry reads "1d" on Thursday instead of "today" (`944798c`).
- 2026-11-16 · (staging) P/L tab: "today" starts at 20:00 New York the trading day before, when after-hours ends, so Friday's after-hours fills no longer show as Monday's P/L; carried holdings still count from the 16:00 close, the week and month windows also start at 20:00, and the note no longer claims an exact match with Alpaca's day change (`6075269`, `cc6d59c`).
- 2026-11-17 · (staging) Terminal: when one order goes to several accounts, each account's pop-up keeps following its order until it ends (up to 16 hours) instead of stopping after about 90 s, and a price change follows the replacing order instead of showing the old one as stuck; "a new version is ready" now appears only when the app's code actually changes, not after every push (`5b9adf1`).
- 2026-11-18 · (staging) Terminal chart: a "Std dev channel" indicator — a straight-line fit over the last 500 bars with bands at chosen standard deviations (1 and 2 each side by default), shaded and drawn behind the candles (`5083e3a`).
- 2026-11-18 · (staging) Scanner: filter and sort by where a stock sits in its 500-day standard deviation channel, with a Channel column (band prices on hover) and four ready-made screens — above +2, above +1, below -1, below -2; the old daily cache is cleared so it cannot fill the browser's storage (`a194dcb`, `228da27`).
- 2026-11-18 · (staging) Terminal, one order to several accounts: Close, Stop and Max sell each ticked account's own whole holding, and only for the size those buttons set (a typed size never sells everything); just before sending, each account's holding is read again so a sale is never larger than what is held, and a failed read refuses the order with its own reason; the review warns per account when a sale would open a short or a buy exceeds buying power; sizes no longer round down by a cent or a share (16 shares were sent as 15.999…); a stop changed in the Orders tab goes only to the accounts in that block (`b96d2ae`, `c217333`, `0374297`).
- 2026-11-18 · (staging) Brand W47 tidy-up: the Dashboard's loading label reads "Reading your accounts…"; the exported PDF's footer line uses the brand colour; the weekly digest shows the logotype and its headings and alert texts use colons instead of dashes; on the website, dashes in prose replaced, "Option Chain" capitalised, Terms and Privacy footers gain Tools and Contact, and the Contact and blog error page titles read "DeltaMint: …" (`cd92e9f`, `f7c8ed3`, `34c62f9`, `61f3199`).
- 2026-11-18 · (staging) Terminal, percent hotkeys: a size set as a percent of an account's portfolio or buying power now goes to the nearest whole share instead of always rounding down (a 2.5% TQQQ buy is 61 and 3 shares, not 60 and 2), never past buying power on a buy or past the holding on a sale; under one share of a stock Alpaca trades in part shares, the exact part share; and with the ticket's Part shares switch on (off by default), dollar and percent hotkey buys take their exact part-share size on every ticked account, with sells, coins, short accounts and stocks without part shares kept to whole shares and a part share under Alpaca's $1 minimum skipped with a reason; the pop-up says a stop on a part share lasts for today only (`9e868ba`, `6138ed0`, `c726bd8`, `5508849`).
- 2026-11-19 · (staging) Terminal ticket, one order to several accounts: with Part shares on, the total is shared by portfolio value in exact part shares (50 TQQQ: 47.741 and 2.259) on a stock Alpaca trades in part shares; such orders go for the day only with no take-profit, stop-loss or trailing stop, a part under $1 is skipped with its reason, and short sales and buy-backs stay in whole shares; Close, Stop and Max send each account's whole holding, for the day without exits when that holding is fractional (`69e23b2`, `611d1e9`).
- 2026-11-19 · (staging) Terminal chart: a drawing dragged across a night or weekend moves by bars, so it no longer shrinks, stretches or nearly vanishes in the gap (`9f89341`).
- 2026-11-19 · (staging) Terminal: a stop on an account holding part of a share now says "for today only" in the exits, the ticket's review and the hotkey notes, instead of "Good till cancelled" (`fde8dcf`).
- 2026-11-19 · (staging) Terminal P/L tab: a custom period with From and To dates (kept with the account). Each day runs from 8:00 p.m. New York the evening before; a period that has ended values what was still held at that day's 4:00 p.m. close (a coin: its UTC daily close) and leaves later trades out, while one running to today is live. Shares delivered by an assignment or exercise count as a fill at the strike; a symbol with a split, transfer or other corporate action since the start (even one Alpaca records no entry for) is left out and named; no figures are shown when the read of fills was cut short (`2f1b08b`, `e7833d7`, `ec9bf02`, `f525536`).
- 2026-11-20 · (staging) Terminal ticket: size can be set as a percent of the account's equity, beside shares and dollars. With other accounts ticked, each takes the same percent of its own equity, rounded to the nearest whole share. A buy never goes past buying power and a sale never sells more than the account holds. With Part shares on, buys go in exact part shares for the day only, with no exits; sales stay in whole shares. The review shows each account's part, which can be edited, and sends it as shown, including when one account is short the stock and the others are not. A part the server skips is reported as not done (`1b4b144`, `3c28cda`, `45e6d96`).
- 2026-11-20 · (staging) Terminal P/L tab: the notes under a period (symbols left out, shares from options, closes not found, not all checked) are folded into one short button, e.g. "2 left out · 1 from options", so the figures stay in view. Only a note that stops the figures being shown stays as a line (`2cc4941`).
- 2026-11-20 · (staging) Terminal, overnight trading: no overnight session opens on the night before a market holiday (Thanksgiving eve, 24 and 31 Dec, the night before MLK Day; full NYSE closures worked out by rule, same clock in the browser and on the server). An overnight exit reads only the overnight venue's quote. When there is no bid (or ask) there, it is refused before anything is cancelled. The message says the exit was not sent, nothing was cancelled, and any stop or target is still in place (`36e19e0`, `4e5ec43`).
- 2026-11-21 · (staging) Terminal: futures practice in the replay. Symbol search finds 53 CME contracts (standard, E-mini and micro, e.g. "/ES", "gold", "micro nasdaq") with their real point and tick values and commissions. Fills land on the tick grid, days run on CME trade dates from 18:00 New York, and a contract roll closes a held position at the old contract's last price, so the gap between contracts is never counted as profit or loss. Practice only: nothing reaches a broker (`43b7326`, `1e002da`, `0456df7`, `2363ab1`).
- 2026-11-21 · (staging) Terminal, Futures tab: a fillable prop-style challenge (no firm presets). You set account size, daily loss, trailing or end-of-day floor, contract limit, minimum days and consistency; the panel shows pass or fail and what still holds a pass back, with every figure taken from the book (`2363ab1`, `513866f`, `b25432a`, `aaa61e5`). Repricing, cancelling, stepping back and long jumps work as they do for shares, and the challenge is worked out again from the fills after each edit (`90e4934`).
- 2026-11-21 · (staging) Terminal, futures replay: the chart draws as soon as the minutes arrive instead of going blank or failing with a non-2xx error. Daily history loads in the background, every read gives up after 45 s and keeps what it got, and a mini or micro shares its full-size contract's price history (`d874411`, `bec7cd2`, `8244ca2`, `f2a56f6`).
- 2026-11-21 · (staging) Terminal, Futures ▸ Contracts ▸ Preload: pick contracts and 1 to 3 years, check the data price, then preload with progress. You can stop it, and it resumes where it left off (`f2a56f6`).
- 2026-11-24 · (staging) Terminal on the phone: its own layout with one screen per job and tabs at the foot, a bottom-sheet order ticket, position and order cards, and stop-loss/take-profit handles on the chart. Prices and sizes are typed or moved by arrows and held as "not sent" until confirmed; every send, close and cancel asks first, and the ticket asks again if the market session changes before sending. Outside regular hours a market order goes as a limit 0.5% through the touch with exits placed after the fill; the desktop ticket also starts with extended hours on from the same setting (`ad5ab21e`, `39e75d7d`, `d8346356`).
- 2026-11-24 · (staging) Terminal on the phone, chart: the time frames sit in one row with the rest under Tools, the indicator list folds under one chip, the price pane takes most of the height over the lower panes, and a replay left running is offered on one line, so the chart gets most of the screen. The desktop is unchanged (`da9f8a7b`).
- 2026-11-25 · (staging) Terminal wording: the chart says "Reading bars…" while it loads, the play pickers say "No play", and ranges read "1 to 6 letters or digits" and "9:30 to 10:30" in the playbook time-of-day splits (`663412d4`). Wording only; the terminal function needs a redeploy on release because `_shared/playbook.js` changed.
- 2026-11-26 · (staging) Terminal on the phone, order checks (W48 audit): selling a whole holding with "+ Stop"/"+ Target" no longer sends a bracket that would buy the shares back. An extended-hours "market" order no longer prices off the last trade when there is no bid or ask. A stop is checked against the bid or ask as well as the limit. R is hidden, and the % shown, when the stop sits at break-even or on the profit side (no more "+InfinityR"). A shared order's risk says "in total over N accounts". The "Exits set" note says when a part-share stop lasts for today only. Every order line says "for the day" (`8e135022`).
- 2026-11-27 · (staging) Terminal: selling part of a share outside regular hours now works where Alpaca allows it for that stock. The exact part goes as a limit order for the day; elsewhere, and for any short, the exit is still whole shares. The chart's toolbar is one row of icon tools, the indicator list folds under one chip that stays open or closed per account, and a replay left running is offered on one line (`61f07cfe`). The terminal function needs a redeploy on release because `_shared/positionTools.ts` changed.
- 2026-11-27 · (staging) Terminal on the desktop, chart: the stop and target on a position, and each working limit order, now have handles you can drag, as on the phone. A drag waits as "not sent" until you confirm the change (`46849288`).
- 2026-11-27 · (staging) Terminal, exits on a holding with part of a share: when you set a stop and a target, the whole shares get the stop-and-target pair and the leftover part share gets the stop alone, for today. Before, Alpaca refused the pair and the exits were not changed. With under one share you are told to keep one exit, and nothing is cancelled. If the part-share stop fails, a separate warning says so (`c38f1f81`, `42f2e422`). The terminal function needs a redeploy on release.
- 2026-11-27 · (staging) Terminal, exits on a short: a stop or target on a short position is now sent with the size as a positive number. Before, a target alone on a short went to Alpaca as a negative quantity and was refused, so the exit was not placed (`978a55b1`). The terminal function needs a redeploy on release.
- 2026-11-27 · (staging) Terminal on the phone, chart: the switch between regular and extended hours now sits in the chart's first row as "Reg hours" / "Ext hours" on intraday intervals, instead of hidden under Tools (`17eddf57`).
- 2026-11-30 · (staging) Terminal chart, from its own candles: a volume profile on the right edge with its point of control and value area, a VWAP anchored to the day, the week, the highest high or the lowest low, and relative volume (each candle's volume against the same time on earlier days) (`184f5ce7`).
- 2026-11-30 · (staging) Terminal chart on shares: order flow for the latest session. Each candle's buys and sells are worked out from the trades by the tick rule, shown as delta and cumulative delta in their own panes, and single trades at or above a chosen size appear as bubbles on the candles; it reads again every minute. Trades come from every exchange 15 minutes late where the chart's history does, IEX's otherwise (`60167b87`). The terminal function needs a redeploy on release.
- 2026-12-01 · (staging) Terminal chart, indicators: the indicator list and each indicator's settings open in their own window beside the chart, so nothing is cut off. Changes show on the chart as you make them; Cancel puts them back, and "Save as default" keeps them as the account's starting point. Moving averages, VWAP (with bands), anchored VWAP, volume profile, delta, cumulative delta and big trades each have full settings (`fd63f7eb`).
- 2026-12-01 · (staging) Terminal: right-click menus, or a long press on the phone. Each thing has its own short menu: an indicator's line, pane or legend entry (settings, hide, duplicate, remove), a drawing, an alert line, and a big-trade bubble, which opens the Big trades indicator's menu. On empty chart space you can start a buy or sell limit or stop at that price (the ticket opens and nothing is sent until you confirm), move your stop or target there (held as "not sent"), add an alert or a horizontal line, anchor a VWAP at that candle, reset the chart or copy the price. The watchlist, positions and orders rows have their own menus (`8bdc5971`, `fc36f712`, `98f15557`).
- 2026-12-01 · (staging) Terminal chart on shares: today's minute candles are now kept on the server, from an always-on EODHD trade feed that runs 4:00 to 20:00 New York. The gap between the end of the 15-minute-late history and now is filled, and a reload no longer loses those minutes. Charting a symbol adds it to the feed. This uses a new `liveFeed` function and a new `live_bars` table (migration 0071, applied on staging only) (`b3233ced`, `c4783022`). Production needs the migration, the function and its token on release.
- 2026-12-01 · (staging) Terminal exits: if you set a stop and a take profit together outside regular hours, you are now told plainly that Alpaca works that pair only from 9:30 to 16:00 New York, so neither can fill before the open, and that a target set on its own will fill now. Cancelling an old exit before a new one now waits up to ten seconds instead of three. When the minute job puts exits back on a holding that includes part of a share, the whole shares get the stop-and-target pair and the part share gets the stop alone (`c6d4aa7b`, `38cae55c`). The terminal function needs a redeploy on release.
- 2026-12-02 · (staging) Wording on the chart and in the tools list: the volume profile's legend reads "Volume profile", big-trade sizes read "5,000 to 20,000", the phone order message and the trade line say "take-profit" instead of "target", and the Use with Claude tools are named Strategy Scanner, Trade History and Option Chain (`29ac9d1f`). Wording only.
- 2026-12-02 · (staging) Expected-move pages: the stale-data notice is shown in the brand's warning amber instead of a loss red (`ffd3c7ba`).
- 2026-12-02 · (staging) Weekly digest email: the date range in the header reads "Nov 24 to Nov 30" instead of using a dash (`72098f0d`). The weeklyDigest function needs a redeploy on release because `_shared/weeklyDigestEmail.ts` changed.
- 2026-12-02 · (staging) Terminal, futures practice replay: big trades, delta and the buy/sell split of the volume profile now show on the replay, from CME's own trades (each trade carries the side that hit, so the split is exact). The replay shows only what had printed by its moment. A day's trades are bought from Databento once (refused, with its price, if over $2) and kept. VWAP and anchored VWAP gain up to three envelopes, a fixed percentage above and below; an anchored VWAP with no start yet draws again instead of nothing (`36bae257`). Production needs migration 0072 (`futures_flow`), a terminal redeploy and the `DATABENTO_API_KEY` secret on release.
- 2026-12-03 · (staging) Terminal, futures practice replay: drag the practice stop and take-profits on the chart, with measured moves in dollars per contract and per mini or micro (`6aca58ad`). A Candles / Line / Heatmap switch; the heatmap draws the CME order book up to the replay's moment, from a day's book bought only when the trader presses to order it ($5 a day or less). Until the data job that writes the hour files exists, it shows the price line and the day's status (`54249309`, `6a8500cd`). Production needs migration 0073 (`futures_depth`), the private `futures-depth` bucket and a terminal redeploy on release.
- 2026-12-03 · (staging) Terminal chart, indicators: cumulative delta and ATR can be drawn as candles with a moving average, and cumulative delta can run on across days with a "Never" reset (`fdfbd936`, `856cc5ad`, `3add810b`). Big-trade bubbles are sized against what is on screen and can be sized by number of trades (`a57350b6`). A Sessions indicator shades Tokyo, London and New York in each city's own hours, with highs and lows, open lines, the coming sessions and a now/next clock (`6885559b`, `c8b2421f`).
- 2026-12-03 · (staging) Terminal chart, handling: the page no longer freezes when the pointer is over an indicator (`c3ef5f60`). Right-click or double-click an indicator's line to get its menu or settings (`ac0d3414`). The indicator window and menus open inside a full-screen chart, the zoom is kept per interval, and there are +/- zoom buttons (`76b81f50`). A drawing now sits at the same moment at every interval, instead of up to a candle off (`0154db59`, `c8b2421f`).
- 2026-12-03 · (staging) Terminal, order flow on share charts: delta, cumulative delta, big trades and the split profile now include the three earlier sessions, read once and kept (`3a218825`). Flow lands on the chart's own candles, so hourly candles that start on the half hour show delta again. Today's flow is read every 20 seconds (`3e7b6059`), and on the EODHD live source the last 15 minutes come from the live trades (`a0cc0b02`). Production needs migration 0074 (`stock_flow`) and a terminal redeploy on release.
- 2026-12-03 · (staging) Terminal, phone and desktop tickets: a stop entry that is already through the market (a buy stop at or below the ask, a sell stop at or above the bid) is refused instead of filling at once at market (`ba9bc42c`). Browser-side only; the server backstop is escalated.
- 2026-12-03 · (staging) Terminal: part-share orders outside regular hours are offered only for stocks Alpaca marks as tradable that way. Before, every fractionable stock was treated as tradable after hours (`a10d9bb4`). Production needs a terminal redeploy on release.
- 2026-12-03 · (staging) Terminal stop guard: when it hands back less than one share, its note no longer says the take-profit was put back when only the stop was (`c1a0ab78`). Wording only.
- 2026-12-05 · (staging) Terminal chart: the drawing tools work in every indicator pane, not only on the price. A trend line, text, lines or boxes can sit on cumulative delta or any other indicator, on that pane's own scale, and move, right-click and edit there as on the price (`adf89329`). That change first froze the chart, because the redraw called itself without end; fixed the same morning (`09561fcf`).
- 2026-12-08 · (staging) Terminal, futures data: the replay, order flow and order book read only the days already kept on the project, and nothing is bought from Databento by itself. A day that is not kept is listed with a free Check price button, then a Buy button at the price shown; the server refuses a higher price, only the owner can buy, and today is never offered, so a day is bought once and whole (`c267e376`, lint fix `f45bc71b`).
- 2026-12-08 · (staging) Terminal, futures replay: every candle that has kept trades now shows delta and big-trade bubbles, not only the replay's own two days (two weeks by the minute, older by the half hour, up to two years). Days the market was shut are no longer offered for sale. On a futures contract the bubble size defaults to 25 contracts (`e07fd971`). The chart's replay button says "Replay" again (`54e4c92e`).
- 2026-12-08 · (staging) Terminal, futures replay take-profits: tap a take-profit on the chart to set how many contracts it closes (minus, plus, all that is left, or remove). Together they never cover more than is held, and a +TP handle drags out another one. A new take-profit on a multi-contract position is now for one contract, and whatever no take-profit closes is shown as the runner. Before, the first take-profit silently covered the whole position and sold the runner with it (`9b8f3fcf`, `e64cfa51`, `f8f4299d`).
- 2026-12-08 · (staging) Terminal, futures replay: the stop and each take-profit show points and dollars for the contracts they close (before fees), plus reward-to-risk against each other ("1.6x stop", "0.61x TP"), on the lines, while dragging, in the size box, the replay bar and the confirmation (`c11bab2e`, `e64cfa51`).
- 2026-12-08 · (staging) Terminal chart: a camera button on each chart copies or saves a PNG picture of it, with every pane, the drawings, bubbles and profiles, under a line giving the symbol, timeframe and moment (New York time, marked when it is a replay). Full screen, for both the chart and the terminal, now fills the browser window instead of the computer's screen, and works the same on a phone (`0e5ea309`).
- 2026-12-08 · (staging) Terminal, replay: choose which hours the charts draw (New York, London, Tokyo or your own). This only changes what is drawn. Indicators are still worked out on every candle, and practice orders still fill outside the window. Play and step go straight from the window's close to its next open, and a step back lands on the last candle drawn. The choice is kept with the account (`8d6d6093`, `ae0bcbf2`).
- 2026-12-09 · (staging) Terminal, futures replay: if reading a kept day's delta fails, the chart tries again. Before, it left that day's delta blank until the replay reached another day (`81e62622`). Production needs a terminal redeploy on release.
- 2026-12-09 · (staging) Terminal, futures replay: 5, 10, 15 and 30 second charts, built from one-second candles of raw CME trades (1 Jun – 4 Dec). Delta and cumulative delta work second by second, and practice stops and targets fill on the seconds. Days with no saved trades say so (`df4908ee`). Adds migration 0075 `futures_secs` and a private staging bucket, which need to be on the release list.
- 2026-12-09 · (staging) Wording: the stop-guard messages say "take-profit" with a hyphen, and the Terminal chart's data note says "from 10:00 to 10:05" instead of a dash between times (`f7c11188`). Production needs a functions and app redeploy on release.
- 2026-12-10 · (staging) Terminal, futures replay: when price reaches the take-profit that closes "the rest", it now sells only the contracts no other take-profit covers, and the other take-profits stay in place. Before, it sold the whole position and silently deleted the others. Practice accounts only (`e3b9386c`).
- 2026-12-10 · (staging) Scanner: an adjusted option contract (for example AAPL1 after a split) is no longer offered as an entry, because it would have been priced as a standard 100-share contract and its collateral understated (`1938f09f`). Production needs a redeploy of every function importing `_shared/optionScan.ts` (findEntry) on release.
- 2026-12-12 · (staging) Terminal, futures replay: a State panel for NQ and MNQ. It shows which side is in control over 3, 15 and 60 minutes and the session, the odds the other side takes over within 15 minutes, nearby levels with their odds of holding, a note feed, and the prior session's and overnight levels drawn as lines. It uses only the minutes already played (`0e2cc023`). Control now changes side only after it has held for a few minutes, and the feed gives at most one note a minute (`f56edc5d`). Later the same day it gained a condition tag (Trending, Range, Choppy and so on), plainer control wording, a next 30–60 minute lean labelled as a lean, not a call (`4f1968b1`, `8f315848`), and shading for yesterday's and today's value areas (`5ca27e23`).
- 2026-12-12 · (staging) Terminal: delta dots, an order-flow indicator with five rows of dots, each the running delta of a higher timeframe's candle. Each row's timeframe can be set, from 1 minute to Weekly. The dots over the replay chart now match the indicator (`f44c8046`, `8c73d693`, `bdf6a0ea`, `cc15e4cb`). Their tooltip says they are context, not a signal.
- 2026-12-12 · (staging) Terminal chart fixes. A 13th indicator is no longer dropped on the next reload; a chart now keeps up to 40 (`3d8fbdd2`). Indicators no longer vanish when a chart is opened again within a second of adding one (`72b1997e`). Indicator panes fit again after a change of timeframe or symbol, where before they could show blank (`6ba5e657`).
- 2026-12-13 · (staging) Terminal chart. Each indicator pane shows its name and settings (`d7b51570`). Any pane can be maximized, and Esc restores them all (`85726809`). The pointer's price and time tags draw over every other tag (`1766a87b`). Two new market-regime indicators: the Hurst exponent, and autocorrelation with a window down to 5 candles (`3ee898e7`, `0c09e121`). A developing value area indicator by session, London by default, draws the projected box (`a54a99d5`).
- 2026-12-13 · (staging) Indicator settings: a number outside its range now moves to the nearest end of the range and the window says so. Before, it silently went back to the default (`6d9f9dbc`).
- 2026-12-14 · (staging) The share image and the Terms and Privacy PDFs were rebuilt to match their pages. No page text changed (`cf31ff66`).
- 2026-12-14 · (staging) Terminal, futures replay: a strategies picker. Box fade and Failed break signals show on the replay chart in their own colours, for London, New York, Tokyo or custom session hours, and "Next signal" plays forward and stops at the next one. Nothing is placed automatically (`064b0916`).
- 2026-12-16 · (staging) Terminal market-state panel: ranges now read "lo to hi" instead of using an en dash, in the balanced-range note, the first hour's range, the buy/sell dot count and the sessions tooltip. Wording only; no number changed (`9f360c14`).
- 2026-12-17 · (staging) Terminal, futures replay, State panel: when the session's CME trades were not saved for every UTC day it spans, the panel no longer reads a balanced tape. "Who is in control" says control is not read instead of showing coloured chips, and there is no "don't fight it" flag. A prior session with no volume gives no value area instead of putting all three levels at the lowest close (`3e8ea6df`).
- 2026-12-17 · (staging) Terminal chart, Hurst indicator: a reading outside 0 to 1 is left blank instead of being plotted and coloured "Mean-reverting" (`4f1d257b`).
- 2026-12-17 · (staging) Terminal, State panel: with no order flow, the Pressure and Absorption cards now say flow was not read. Before, they said "both sides hitting about equally" and "Effort and result agree" (`aa796fdb`).
- 2026-12-17 · (staging) Terminal, State panel: with no order flow, the Trapped traders card now says traders were not read. Before, it said "None in the last hour" (`4ce85d35`).
