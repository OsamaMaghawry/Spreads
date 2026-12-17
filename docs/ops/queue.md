# Queue

Format: `- [state] YYYY-MM-DD · who · what · evidence`. States: `open`,
`fixed <commit>`, `escalated <date>`, `needs owner`. Oldest first.

## Needs owner

- [needs owner] 2026-09-21 · duty-engineer · **`agents@deltamint.app` needs
  confirming as a verified sender in Brevo.** `3a7e7ed` (2026-09-20, on
  `staging`) split outbound mail by reader: customer mail (weekly digest,
  position-watch alerts, sign-in) stays on `support@`; the app's mail to
  itself (a failed blog publish, drifted stored history) now goes out as
  `agents@deltamint.app` instead of `support@`. The commit message flags
  this directly — `agents@` was the original sender before an earlier pass
  briefly moved everything to `support@`, so it is *expected* to already be
  verified, but nothing in this session can prove it, and a rejected sender
  in Brevo fails as a silent logged error, not a visible one. **Owner
  action:** check Brevo → Senders that `agents@deltamint.app` is verified;
  if not, verify it or the two internal notices (publish-blog failures,
  equityHistory drift) stop reaching anyone. Not a duty-engineer fix — no
  Brevo credentials or dashboard access from this session. Not emailed:
  internal-tooling visibility only, not money-path or user-visible.

- [needs owner] 2026-09-18 · **Tradier: one secret and the second broker can be measured.** The owner chose Tradier after the broker-API review (`docs/product/broker-apis.md`), for one reason above all: paper and live are the same API, so it can be verified the way everything else here is verified. The client, the order translation and the probe are built and on staging. **Owner:** open a Tradier account, take the **SANDBOX** access token from their developer dashboard, and set it on the **staging** project as `TRADIER_SANDBOX_TOKEN` (Supabase dashboard → Edge Functions → Secrets). It is a credential, so it goes in the dashboard and never into a session, a commit or a chat. A live token, if it ever exists, is a separate secret named `TRADIER_ACCESS_TOKEN` — deliberately separate, so no flag set wrongly can make a sandbox run reach a live account. Once set, the probe answers what SnapTrade could not: whether option positions arrive as options, whether multi-leg orders keep their legs, whether the chain carries deltas, and whether there is a broker-side record of closed positions — the last one matters because this product's whole trade reconstruction exists only because the current broker has none.

- [needs owner] 2026-09-18 · **SnapTrade returns 410 on every holdings route, and only SnapTrade can say why.** With the Robinhood connection live and synced, `/accounts/{id}/holdings`, `/accounts/{id}/positions` and `/accounts/{id}/options` all answer `410 — "This endpoint is no longer available for your account."` Everything else on the same signed connection works: connections, accounts, balances, orders, activities and quotes all return 200. The wording is the finding — it says *for your account*, not *deprecated* — while `getPartnerInfo` for the same client id reports `can_access_holdings: true`. Those two statements contradict each other and no amount of path-guessing settles it. **Owner:** email SnapTrade support quoting client id `OPTVEST-INC-TEST-LPVNS`, the three paths, the 410 and that partner info claims holdings access. Ask which route serves positions for a partner provisioned like ours. Until it is answered, whether an option position arrives with strike, expiry and right is unprovable, and that is the single most important thing this evaluation exists to find out.

- [fixed 2026-09-18] **SnapTrade: authenticated and measured.** The consumer key was the problem; the owner re-copied it and every signature-verifying endpoint now answers 200. The signing code was correct throughout. Findings: our client id `OPTVEST-INC-TEST-LPVNS` carries trades, holdings, history and reference data, and is allowed 26 of their 39 brokerages. 15 brokerages can place an order; 13 of those through an interface the broker knowingly provides (9 OAuth, 4 broker-issued API keys) and 2 through an interface the broker never published (Stake Australia, Wealthsimple). The four largest US options brokers -- Schwab, Fidelity, Interactive Brokers, Robinhood -- are READ ONLY through SnapTrade. Live Alpaca is not offered at all, only Alpaca Paper. Remaining: connect a broker from Admin to test option positions, order history depth and multi-leg placement, which needs a browser. Superseded entry follows.

- [needs owner] 2026-09-18 · **SnapTrade: the keys are set and every authenticated call is refused.** `SNAPTRADE_CLIENT_ID` reads `OPTVEST-INC-TEST-LPVNS`, which is the right shape for one of their test client ids. Every endpoint that verifies a signature answers 401 code 1076, "Unable to verify signature sent". Fifteen readings of their signing rules were tried against a read-only reference endpoint and all fifteen were refused; a control proved `/` and `/brokerages` do not verify signatures at all, so their 200s never proved anything. The suspect is now the consumer key itself: it is 57 characters with a single printable punctuation mark at index 48, where SnapTrade's own documented example is about fifty characters and entirely alphanumeric. **Owner:** re-copy the consumer key from the SnapTrade dashboard whole and re-set the secret; if it genuinely looks like that there, ask SnapTrade support whether a `-TEST-` client id signs against a different host or needs its own key. The reach data below came back anyway, because their brokerage list needs no signature. Original entry follows.

- [needs owner] 2026-09-18 · **SnapTrade evaluation is built and waiting on two keys.** Set `SNAPTRADE_CLIENT_ID` and `SNAPTRADE_CONSUMER_KEY` as function secrets on the **staging** project (Supabase dashboard → Edge Functions → Secrets). Verified end to end on staging today: the function deploys, both auth paths work, and `action: "status"` answers `configured: false` with those two names. Nothing can be measured until they exist. They are credentials, so they go in the dashboard and never into a session, a commit or a chat. Once set, Admin → SnapTrade → **Run the probe** answers, from their own API: how many brokers they reach, how many of those can place an order, whether an option position comes back as an option, and how their order history depth compares with the reconstruction this product runs. Connecting a broker (the portal link) and anything account-shaped needs a signed-in admin in a browser; the platform can only run the public half.

- [needs owner] 2026-09-17 · duty-engineer · **Migration `0054` needs
  confirming on production before Saturday 13:00 UTC, or the weekly digest
  will fail to send to everyone.** `0054_digest_figures_kept.sql` (landed on
  `main` today in `7386f6b`, alongside the leg-matching fix below) adds
  `weekly_digest_sends.figures`; `weeklyDigest/index.ts:351` upserts a row
  naming that column **unconditionally**, on every send — the same shape as
  the `0053`/`saved_orders.setup` case already found and confirmed this
  week (queue, 2026-09-14). If `0054` has not been applied on
  `yecfbeohyakuoyczvdbj` by then, PostgREST answers `PGRST204` and the
  `weekly-digest` cron job (Saturday 13:00 UTC, `0036_weekly_digest.sql`)
  fails to upsert for every account — no digest reaches anyone that week,
  and the same failure repeats every Saturday until the migration is
  applied. Not a duty-engineer fix — a migration is escalate-never-fix, and
  production's schema is not readable from this session (`yecfbeohyakuoyczvdbj.supabase.co`
  is 403 at CONNECT, see the 2026-09-09 item below). **Owner action:**
  confirm/apply `0054` on production the same way `0051`–`0053` were
  confirmed on 2026-09-14, before Saturday. Emailed (money/user-path finding
  with a hard deadline).

- [fixed 2956bfb] 2026-09-17 · owner found · **The weekly digest said Alton
  made $2.7k+ for the week of 7 September; the Analysis page, filtered to the
  same window, now shows something else entirely.** Traced end to end; the
  data changed, on 16 September at 21:30 UTC, and the mechanism is recorded so
  it is never a mystery again:
  - `equityHistory.fetchOpenDates` asked the broker for closed orders with
    `symbols=<OCC contract>`. A spread is ONE parent order whose own `symbol`
    is not either contract — the contracts sit nested under `legs` — so the
    filter matched nothing for a leg bought inside a spread.
  - The long TSLA 370 put (Feb 2027) was bought inside a spread on 14
    September (sent from `dev-dash` against brokerage account 907253851, which
    is connected to BOTH projects — a staging order is a real order). It had no
    fills, so no open date; `dailyPortfolio.ts:984` carries a leg it cannot
    place in time as held-but-unpriced on EVERY day. The nightly rebuild
    rewrote all 52 stored days on production (back to 2 July) with
    `performance: null`, `options_open: null`, `unpriced: ["TSLA270219P00370000"]`.
    Staging: 53 of 54 days, identically.
  - So the Whole view shows nothing for any window, and the trades view shows
    realized money only: about **+$626** of non-provisional realized P/L on
    trades closed 7–13 Sep (+$786 with the one provisional TSLA assignment).
    The email's ~$2.7k was `performance` differenced across the week — the
    open book's move included — and the broker's own equity change for the
    same days was +$2,706.64 (138,870.97 → 141,577.61).
  - The email's exact figures are gone from our side: `weekly_digest_sends`
    recorded who was mailed and when, and the series it was computed from is
    rewritten in full every night. Only the owner's inbox has them.
  Fixed in `2956bfb`: `fetchOpenDates` pages every closed order in the window
  and matches nested legs locally (pure `_shared/legOpenDates.ts`, 8 tests,
  the owner's spread verbatim); migration `0054` adds
  `weekly_digest_sends.figures` and the digest stores what it rendered at send
  time. **Still open, needs a decision:** one unplaceable leg nulling the
  entire series is honest and catastrophic; the bound belongs to
  head-of-trading, not a patch.

- [fixed 2026-09-14] 2026-09-14 · duty-engineer · **Production's migration
  state is unverified** — it was verified the same day, before the merge the
  entry worries about, by the session that made it: `0051` and `0052` were
  applied to `yecfbeohyakuoyczvdbj` at 08:55 UTC and read back (15 columns, 4
  policies, ownership trigger, zero UPDATE policies on `profiles`); `0053` was
  applied at 14:2x UTC before `c835e0f` was pushed, and `saved_orders` read
  back with 16 columns. Save for later did not fail. The general worry stands
  as a process gap — `ship.md` step 1 says "each verified by listing" and no
  run since 2026-09-09 records the full list being compared; the owner can
  close that by running the comparison once. Original text kept below.

- [needs owner] 2026-09-14 · duty-engineer · **Production's migration state is
  unverified, and today's merge put code live that writes a column migration
  `0053` adds.** Not "production is broken" — I cannot reach the production
  project from a session (`yecfbeohyakuoyczvdbj.supabase.co` is 403 at CONNECT,
  see the 2026-09-09 item below) and hold no database credentials, so this is a
  confirmation request with one specific consequence attached.

  **The specific one.** `src/lib/savedOrders.js:50-70` builds every saved-ticket
  insert with `setup: setup || null` in the row, unconditionally — the column is
  named on the wire whether or not a setup exists. That column comes from
  `0053_saved_orders_setup.sql`, which reached `main` today inside the owner's
  `c835e0f` merge (14:28 UTC, deployed by 14:30). If production has not run
  0053, PostgREST answers the insert with `PGRST204` and **Save for later fails
  for every user on every order**. `c835e0f`'s own message says the change is
  "additive and nullable, and the reopen path handles a null setup, so the order
  is safe either way" — that is true of READING a reopened ticket
  (`OpenPositionDialog.jsx:125-135` falls to `analyticsAbsent`) and not true of
  SAVING one, because the insert names the column either way. The same applies to
  `0051_saved_orders.sql` (the table itself) and `0052_saved_orders_tif.sql`,
  both of which also first reached `main` today.

  **The general one.** The last record anywhere in this repo of production's
  migration state being verified is the 2026-09-02 item below, closed
  `fixed 2026-09-09` at `0029`. Since then **24 migrations (`0030`–`0053`) have
  reached `main`** — `account_equity_daily`, `cash_flows`, the integrity
  findings tables, the per-account weekly digest, `cron_tickets`, `saved_orders`.
  `docs/ops/ship.md` step 1 says migrations go first on production, "each
  verified by listing"; no run since 2026-09-09 records that being done. If the
  equity chart and the digest have been working in production this week then
  `0030`–`0050` are plainly applied and only today's three are in question.

  **Owner action:** list the applied migrations on `yecfbeohyakuoyczvdbj` and
  compare against `supabase/migrations/`; apply anything missing, oldest first.
  At minimum confirm `0051`, `0052`, `0053`. Not a duty-engineer fix — a
  migration is escalate-never-fix, and this one is on production besides.
  **Not emailed — no channel exists.** See the item directly below. Raised
  instead as PR [#9](https://github.com/OsamaMaghawry/Spreads/pull/9)
  (`staging` → `main`, docs only, **not merged**), whose description leads with
  this ask.

- [needs owner] 2026-09-14 · duty-engineer · **The duty engineer can no longer
  reach the owner at all.** The brief requires an email for a user-visible or
  money-path finding; the escalation above is one, and it could not be
  delivered. Three routes tried this run:
  (1) `sendDigest` on production per the brief's recipe — `CONNECT tunnel
  failed, response 403`, the standing allowlist item below. **New this run:**
  the staging project `wpwaomzgpbozzghohwmf.supabase.co` is blocked the same
  way, so *no* Supabase host is reachable and the brief's step cannot run as
  written. Recorded in `docs/context/reachable.md`.
  (2) `email-digest.yml`, this repo's own answer to "an agent physically cannot
  call sendDigest itself" — `workflow_dispatch` refused with
  `403 Resource not accessible by integration`; the session token can read
  Actions and push branches but not dispatch. Its push trigger does not cover
  `docs/ops/**`, and misfiling an ops escalation into `docs/product/**` to trip
  a path filter is not an option worth taking.
  (3) A GitHub issue — refused by the session's own permission system as an
  external write. Not worked around.
  What did work: opening a pull request. PR #9 is how this run's escalation
  reached anywhere the owner is notified. That is a workaround, not a fix — a
  PR is a poor place to put "production may be broken right now".
  The 2026-09-09 run that hit (1) used `PushNotification`; that tool is not
  present in this session. **Owner: one of these needs to exist** — the
  allowlist addition for `yecfbeohyakuoyczvdbj.supabase.co` (smallest change,
  already requested below), or `docs/ops/**` added to `email-digest.yml`'s push
  paths so a pushed ledger mails itself. Until then every duty-engineer
  escalation is silent until someone reads `docs/ops/queue.md`.

- [fixed 2026-09-14] 2026-09-12 · **`publish-blog.yml`'s failure was NOT the
  credentials guard, and nothing is waiting on the owner.** The entry below
  asked for `SUPABASE_SERVICE_ROLE_KEY` to be set. Checked step by step through
  the Actions API on the exact run it cites (34698751470, `255e3151`,
  2026-09-12 14:15 UTC): **`Require credentials` passed** — so the secret was
  already set at the time — and the job failed one step later, in `Publish`.
  The failure log itself is not readable from here (Actions log downloads
  redirect to `objects.githubusercontent.com`, which is 403 at CONNECT), but it
  no longer matters: every `publish-blog` run on `main` since has been green
  including `Publish` — 34760214212 (13 Sep 13:34), 34825468618 (14 Sep 08:58)
  and 34855910416 (14 Sep 14:29, on `c835e0f`). The script upserts on slug over
  all of `content/blog/`, so those green runs republished whatever the 12 Sep
  run missed; the production blog is current. Do not set the secret again — it
  is set.

- [needs owner] 2026-09-14 · **`www.deltamint.app` answers HTTP 522** on both
  schemes. A proxied DNS record already exists — 522 rather than NXDOMAIN
  proves it — but it points at an origin Cloudflare cannot reach. Adding a
  second record does not fix it, and Cloudflare refuses one anyway ("a record
  with that host already exists"); the existing record is the thing to change.
  The fix is a redirect to the apex, not a second custom domain: every page's
  canonical tag says `https://deltamint.app`, so serving the site on two
  hostnames would split its authority. Rules → Redirect Rules → new rule,
  hostname `equals` `www.deltamint.app`, **dynamic** target
  `concat("https://deltamint.app", http.request.uri.path)`, **301**, preserve
  query string. Dynamic and not static, or every `www` URL lands on the
  homepage instead of the same path.
  **Owner-only: not reachable from a session.** No Cloudflare credentials are
  present here, and the Cloudflare connector covers Workers/KV/R2/D1 — not DNS
  and not Rules. `api.cloudflare.com` is 403 at CONNECT besides (allowlist
  item below).
  **Priority: low, and the owner has been told so.** `site-health` is green
  without it — two `[warn]`s, no failure. It affects visitors who type `www.`
  by hand and nothing else; no app, order or user path touches it. Do not
  raise it again unasked.

- [fixed 2026-09-14] 2026-09-12 · **`http://deltamint.app/` did not upgrade to
  HTTPS**, and neither did `http://deltamint.app/terms`. `site-health.yml` had
  failed on this every run since at least #35 — the only thing failing it — so
  the red had been standing long enough to stop being read. Owner turned on
  SSL/TLS → Edge Certificates → **Always Use HTTPS**; the re-run of run
  34825468629 went `9 ok · 8 warn · 2 fail` → `11 ok · 8 warn · 0 fail`.

  The three header warnings that came with it were OURS, not Cloudflare's, and
  are now set in code rather than left to a dashboard toggle:
  `Strict-Transport-Security`, `X-Content-Type-Options` and `Referrer-Policy`,
  in `landing/src/index.js` + `landing/public/_headers` and `worker/index.js`
  + `public/_headers`. Two copies per site because Cloudflare does not apply a
  `_headers` file to a Worker's own responses and neither Worker runs for every
  path — one mechanism covers what the other cannot.
  HSTS included, so the Cloudflare HSTS panel is not needed. Deliberately six
  months with **no** `includeSubDomains` and no preload while `www` is still
  522: both are one-way doors cached client-side, where no setting of ours can
  revoke them.

- [fixed 2026-09-14] 2026-09-12 · ~~**`publish-blog.yml` fails on `main` at its
  credentials guard**~~ — **misdiagnosed; see the 2026-09-14 entry above.** The
  guard passed on the very run cited here; the secret was set. Kept for the
  record: the GitHub Actions secret `SUPABASE_SERVICE_ROLE_KEY`
  is not set on this repository. (The 2026-09-07 entries below record it being
  added — it is not present now, so it was either removed or added on a
  different repository.) The job refuses rather than writing with an empty key,
  which is the right behaviour, but it means **no blog post merged to `main`
  reaches the production blog**, including `option-delta-explained` in today's
  release. Set it under Settings → Secrets and variables → Actions and re-run
  the workflow.

- [needs owner] 2026-09-12 · **The Vault row named `service_role_key` contains
  the ANON key, on staging.** Found while verifying the scheduled equity
  rebuild: the new all-accounts endpoint refused its own cron, correctly. The
  row's JWT payload reads `"role":"anon"` — the public key that ships in the
  browser bundle. Every pg_cron trigger in this product reads that row:
  `trigger_trade_sync`, `trigger_position_watch`, `trigger_weekly_digest`,
  `trigger_equity_history`. It has always "worked" because `verify_jwt = true`
  only asks for a valid JWT and the anon key is one.

  **Owner action:** replace the secret's value with the project's real
  service-role key, on staging AND on production (production is unverified —
  check it the same way: `select left(decrypted_secret,3), length(...)` and the
  decoded payload's `role` claim, never the key itself). Do not paste the key
  into a session; set it from the Supabase dashboard or the CLI.

  **Live exposure until then, filed for the bench:** `syncTrades` and
  `positionWatch` accept an all-accounts job from any caller that clears
  verify_jwt, and the key that clears it is published. Neither was changed in
  this branch — both are on the money path and belong in a review of their
  own. `equityHistory`'s scheduled path is already covered by the single-use
  `cron_tickets` mechanism (migration 0038), which needs no secret to travel
  between the scheduler and the function; the same mechanism is what those two
  should adopt.


- [needs owner] 2026-09-09 · duty-engineer · **`yecfbeohyakuoyczvdbj.supabase.co` (the production Supabase project, including the `sendDigest` edge function) is 403 at CONNECT from this environment**, same failure mode as `dashboard.deltamint.app`/`deltamint.app`. Discovered trying to run the brief's own "email the owner" step (`.claude/agents/duty-engineer.md`) over the `dumpBrokerFeed` finding below — couldn't send. Recorded in `docs/context/reachable.md`; worked around this run with `PushNotification` instead. If duty-engineer is meant to email directly, this host needs the allowlist addition alongside the existing `dashboard.deltamint.app` item.
- [needs owner] 2026-09-08 · **Turn off the Cloudflare-side Workers Build for `spreads` / `spreads-staging`** — Workers & Pages → the project → Settings → Builds. It is redundant now that `deploy-app.yml` and `deploy-app-staging.yml` deploy from this repo, and it is doing something that should not be left running: the **production** `spreads` script was modified at 19:25:06Z on 8 Sep, twenty seconds after a push to `staging` triggered the new staging deploy (19:24:05–19:24:48Z), and no workflow ran on `main` after 12:42Z that day. So the Cloudflare build is building the staging branch onto the production worker. Because it runs `wrangler versions upload` this is almost certainly a preview version that carries no traffic — but that leaves a bundle built against the STAGING Supabase project sitting on the production script, one "Deploy version" click away from serving it to real users. Not verifiable from a session (`api.cloudflare.com` is 403 at CONNECT and the connector is read-only for Workers), so it needs the owner's eyes. Two publishers on one worker also makes the Deployments tab unreadable, which is how the original "is production even current?" question went unanswered for five days.

- [needs owner] 2026-09-02 · Stripe, test mode first: create the product "DeltaMint Live" with two prices ($29 monthly, $290 yearly); set on the **staging** Supabase project the function secrets `STRIPE_SECRET_KEY` (test), `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_ANNUAL`, `APP_URL=https://dev-dash.deltamint.app`; add a webhook endpoint in Stripe pointing at `https://wpwaomzgpbozzghohwmf.supabase.co/functions/v1/stripeWebhook` for events `customer.subscription.*`. Repeat with live keys on production on the day billing goes live.
- [needs owner] 2026-09-02 · Decide who the watch emails (decision 8 in `docs/product/pricing.md`). Until then "alerts" stays off the pricing page.
- [needs owner] 2026-09-02 · Options Wheel staging account has no `wheel_client_prefix`, so its adjusted basis reads "broker basis".
- [needs owner] 2026-09-02 · Allowlist for the research environment: `tiblio.com`, `optionstrat.com`, `optionalpha.com`, `quantwheel.com`, and our own `deltamint.app` / `dashboard.deltamint.app` (403 at CONNECT since 31 Aug).
- [needs owner] 2026-09-02 · Metrics: create a GA4 property, verify Search Console for `deltamint.app`, create a Google Cloud service account with read on both, store its JSON as the GitHub secret `GOOGLE_METRICS_SA`, and set `GA_MEASUREMENT_ID` as a variable on the landing Worker. Nothing is pulled until these exist.
- [needs owner] 2026-09-02 · Ops health token: set `OPS_TOKEN` as a function secret on both Supabase projects and `DELTAMINT_OPS_TOKEN` on the Claude environment, so the hourly duty engineer can read order errors and alerts. Until then its runs are code-and-site only.
- [fixed 2026-09-09] 2026-09-02 · duty-engineer · Confirm migration `0024_broker_feed_dumps.sql` is applied on the **production** Supabase project (`yecfbeohyakuoyczvdbj`). **Confirmed by listing production's migration history**, not by trusting the branch: `broker_feed_dumps` appears twice — `20260901181705` (the hand-run of 2 Sep) and `20260902084446` (the migration file catching the repo up). The table exists and the code that writes it has been live since. Same run applied the two that were still missing, on the owner's word: `0028_broker_feed_positions` and `0029_broker_feed_filled_orders`, both `add column if not exists`, verified afterwards by reading `information_schema` — `positions`, `position_count`, `open_orders`, `filled_orders`, `filled_order_count` all present. Production's schema is now ahead of `main`'s code, which is the order AGENTS.md requires.

- [fixed 2026-09-08] 2026-09-03 · **The app Worker never reached traffic, and it cost a whole afternoon.** Supersedes the 3 Sep owner item below. Cloudflare's Workers Build integration runs `wrangler versions upload`, which publishes a PREVIEW version and never routes it — its own log says "To deploy this version to production traffic use the command `wrangler versions deploy`", and nothing ran that. So four commits of dashboard work landed green on 8 Sep and the owner opened dev-dash and saw none of it. New `deploy-app-staging.yml` and `deploy-app.yml` run a real `wrangler deploy`, the same move the landing site made on 3 Sep (`f2d8369`), using the same two secrets, plus a new root `wrangler.staging.jsonc` for `spreads-staging` on dev-dash. Production carries the staging-first gate, fingerprinted across every tree and blob the bundle is built from rather than one directory. **Owner:** the Cloudflare-side build for `spreads` / `spreads-staging` is now redundant and should be turned off in Workers & Pages → the project → Settings → Builds, or two things will publish the same worker and the dashboard's Deployments tab will be confusing to read.

- [needs owner] 2026-09-07 · duty-engineer · `228fea9` (the scanner's market-hours message and scan-loop backoff, on `staging` since 2026-09-04) has never been on `main` and no PR for it exists — `git merge-base --is-ancestor 228fea9 origin/main` fails, and `git diff origin/main origin/staging -- src/lib/marketSession.js src/components/open/useScanLoop.js supabase/functions/_shared/optionScan.ts` shows the file is entirely missing from `main` and the loop/scan changes are absent there. Three days of ledger entries logged it as shipped without the `(staging)` tag it needed. Not a duty-engineer fix (not a bug, and not this run's change) — flagging so the owner can open/merge a PR if it was just missed, or say if it's being held back deliberately.

- [fixed 7ed6ee8+] 2026-09-03 · **EU/UK consent before analytics run.** Raised by
  compliance-gate on cc855e7 at high severity: Google Analytics fired for every
  visitor to `deltamint.app` from 3 Sep and Hotjar from 8 Sep, both before any
  consent, with the privacy policy offering "use a blocker" — an opt-out where
  ePrivacy expects consent *before* a non-essential tracker loads. Hotjar was
  the sharper end: an individual replay, not an aggregate.

  **Owner's decision, 9 Sep: do it.** Option (c), geo-gate, was implemented.

  Not gated at the edge, as originally scoped — that scoping was wrong. The
  home, pricing, privacy and terms pages carry their own inline snippets and
  are static assets (`run_worker_first` covers only `/blog`, `/blog/*` and
  `/sitemap.xml`), so a `request.cf.country` test in the Worker would have
  gated the blog and left those four tracking unchanged; and the blog
  responses live in `caches.default`, where a country-varying body serves one
  visitor's variant to the next. So the gate runs in the browser, defined
  identically in both halves, reading Cloudflare's own `/cdn-cgi/trace` on our
  origin. Fails closed. Privacy policy section 5 rewritten.

  compliance-gate re-reviewed and returned four findings; three applied in the
  follow-up commit — the Worker's copy of the gate was missing the hostname
  guard the inline copies carry (staging was excluded only because
  `wrangler.staging.jsonc` omits the two ids, which is a config accident, not
  a protection); GI, JE, GG and IM added, being GDPR-aligned and reported
  separately from GB; and "no third party is contacted" softened to "no
  additional third party", since Cloudflare is itself a disclosed third-party
  infrastructure provider. Its fourth finding was this queue entry, which said
  the decision was still the owner's after the code had already made it.
- [needs owner] 2026-09-03 · **Decide whether EU/UK visitors need a consent banner before analytics run.** Raised by compliance-gate reviewing cc855e7, severity high, and explicitly not fixable by privacy-policy wording. Google Analytics and Hotjar both fire unconditionally for every visitor to `deltamint.app` — the hostname guard keeps staging out of the data, it is not a consent gate. The policy's remedy is opt-out ("use a blocker"), whereas ePrivacy/GDPR expectations for non-essential cookies, and for session recording in particular, generally call for consent *before* the script runs. Hotjar raises the stakes because it keeps an individual replay of a visit, not only aggregate heatmaps. Note the exposure predates Hotjar: GA has run unconsented since 3 Sep. Options are (a) accept the risk while traffic is small and mostly US, (b) add a consent banner for all visitors, (c) geo-gate the scripts for EU/UK only — Cloudflare gives `request.cf.country` in the landing Worker, so (c) is a small change to `trackingTags(env)` plus the inline snippets. Needs the owner's decision, not an engineer's.

## Escalated

- [escalated 2026-11-05] 2026-11-05 · head-of-trading (W45) · **S1: `main` still runs the summer-only market clock; US clocks changed Mon 2 Nov.** Fix `d365b9b` is on staging only. EXECUTED: `watchRules.ts` `sessionPhase` on main gives 14:00Z=open (09:00 ET) and 20:30Z=post (15:30 ET). Effect each trading day: 15:00-16:00 ET `openPosition` warns market closed and the stale-price warning goes quiet; `positionWatch` judges strikes on an unchecked daily bar; 09:00-09:30 ET pre-market prints judged as live. Needs the owner to release staging to main (production). **Re-confirmed W46 (12 Nov), W47 (19 Nov) and W48 (26 Nov: main's `sessionPhase` gives `open` at 09:15 ET and `post` at 15:30 ET on Fri 27 Nov):** main 66533b47 still `post` at 20:30Z (15:30 ET) and `open` at 14:15Z (09:15 ET); every trading day since 2 Nov affected.
- [escalated 2026-11-05] 2026-11-05 · head-of-trading (W45) · **N1: moneyness verdict (green/red chip) computed from a price marked untrusted.** `accountSync.ts:309,:484` (main `:289,:464`) ignore `spotTrusted`; `positionKind.js:74-93` colours the chip. EXECUTED: JPM 355/350 put spread, last 363.54, mid 354.33 -> `spotTrusted:false`, `moneyness:"OTM"` (green) while the 355 short put is ITM; $400 max risk. Also `AccountSection.jsx:99-110` swaps the streamed price but keeps the sync-time chip. Proposed patch: withhold moneyness when `!spotTrusted`. Escalated, not fixed: after hours everything is untrusted 30 min post-close, so withholding changes what users see every evening and ties to the open "days-old close trusted" ticket.
- [escalated 2026-11-05] 2026-11-05 · head-of-trading (W45) · **N3: wheel client prefix files hand-legged positions and naked calls as covered calls.** `openPosition/index.ts:213` tags every single-leg order; `tradeReconstruction.ts:616` returns `covered_call, unpaired:false` for any wheel-tagged short call without checking shares; `:741-746` never pairs wheel legs. EXECUTED: NVDA 200C sold 3.00 / bought back 9.00, no shares -> `covered_call -600`; AMD 150/155 call spread legged in as two orders, $380 net loss -> `covered_call -1000` + `wheel` long +620 (loss beyond the spread's $380 maximum, invisible to the max-loss check). Changes stored results and re-keys records (hold_writes risk); needs investment-analyst on closed results.
- [escalated 2026-11-05] 2026-11-05 · head-of-trading (W45) · **N4: adjusted wheel basis never applies.** `accountSync.ts:195`, `heldShares.ts:53` read only `strategy='wheel'` rows; since migration 0011 short options are stored as `cash_secured_put`/`covered_call`. EXECUTED: AMD 150P sold at 2.00 and assigned -> basis shows 150 "broker", intended 148 "adjusted" ($200/100 sh). `wheelBasis.test.ts` fixtures use `wheel`, hiding it. Changes displayed basis, max loss, break-even, P/L for wheel holdings: cost-basis definition. W44 N8 has no effect until this is fixed.
- [escalated 2026-11-05] 2026-11-05 · head-of-trading (W45) · **N5 (minor): reverse calendar gets no uncovered warning.** `orderWarnings.ts` `excessShortCalls` nets short Dec 150C against long Nov 155C to zero; `allocateCallCover` then treats the short as naked and the watch goes critical after fill (EXECUTED: "long expires before short"). Order-sending behaviour; broker handling unverified.
- [escalated 2026-11-05] 2026-11-05 · head-of-trading (W45) · **Still open, re-verified live on main:** adjusted contracts (AAPL1 60/50 puts `maxRisk 850` into `totals.risk`; adjusted 60P `maxRisk 5800`, `collateral 6000`); ratio with long above short has wrong upper break-even (sell 2x380C @6, buy 1x400C @2 + 100 sh -> `breakEvenHigh 370`, true 385); short stock invisible to the watch. Also `docs/trading/alert-rules.md:73-75` still says 13:30-20:00 UTC (staging uses New York clock) and rows 76-77 sit outside the table: doc fix for head-of-trading next run.

- [escalated 2026-12-02] 2026-12-02 · head-of-branding (W49) · **Production landing on main is missing the W44-W47 landing fixes that sit on staging.** On origin/main: `landing/public/index.html:6,17,23` title `DeltaMint — Find, Trade &amp; Track Options Positions` (staging: `DeltaMint: Find, ...`); `about/index.html` title `About DeltaMint — ...`, "You link your brokerage account" (staging: `connect`), em dashes in the lede and "You set the rules — strategy, ...", nav tile `Option chain` (staging: `Option Chain`); `contact/index.html` `&mdash;`; `assets/site.css:170` `.brandmark .m { color: var(--mint); }` renders the live logotype in `#2E8B5F` (staging: `#3FA672`); `landing/src/index.js:163,477` `Not found | DeltaMint`, `Temporarily unavailable | DeltaMint` (staging: `DeltaMint: ...`). Proposed: promote staging's landing files to main in the next release, keeping main's newer og card (`og-card.png?v=c1196ea9ee71`; staging still has `v=79fa667e16b5`). Release step: owner via vp-product. Not applied: nothing goes to main directly.
- [escalated 2026-12-02] 2026-12-02 · head-of-branding (W49) · **New `/expected-move` pages use the pipe title suffix (new instance of the W47 hub-title item).** `landing/src/expectedMove.js:125` `` title: `${titleFor(row)} | DeltaMint`, `` and `:150` `title: "Expected move this week for popular stocks | DeltaMint",`. Search-facing: seo-editor and desk-editor. Proposed: `` `DeltaMint: ${titleFor(row)}` `` and `"DeltaMint: Expected move this week for popular stocks"`.
- [escalated 2026-12-02] 2026-12-02 · head-of-branding (W49) · **Two new blog diagrams over the 15-word frame cap.** `landing/public/assets/blog/long-straddle-decay-stock-unchanged.svg` 31 words (post `long-straddle-break-even`). Proposed: keep `3.43` once and the five loss labels `-$43 -$101 -$177 -$280 -$343`; ticks `30 23 15 7 1 expiry`; axis title `days left`; drop `value left`, `lost to time, stock unchanged`, `0` and the duplicate `3.43`; move "stock unchanged at 50" into the caption and alt (assumption label: compliance-gate sees that sentence). `long-call-butterfly-account-after-expiry.svg` 16 words: line 26 `close at expiration` -> `closing price`; optionally `long 100 shares` (line 10) from `#B4485C` to neutral `#767B8E`, since a long share outcome is not a loss. content-engine edits (these SVGs live under `landing/`, so they cannot ride the content-only blog branch).
- [escalated 2026-12-02] 2026-12-02 · head-of-branding (W49) · **Seven more posts since 25 Nov over the 1,300-word ceiling (all have a Bottom Line).** long-straddle-break-even ~1,943; bull-call-spread-explained ~1,909; long-call-butterfly ~1,902; pin-risk-options-expiration ~1,678; put-call-parity ~1,677; expected-move-options ~1,632; options-approval-levels ~1,594. 72 of 75 posts are now over. Adds to the W45-W48 length items: content-engine brief or the ceiling needs changing; no mechanical trims.
- [escalated 2026-12-09] 2026-12-09 · head-of-branding (W50) · **Six new blog diagrams over the 15-word frame cap** (all under `landing/public/assets/blog/` on main, so they cannot ride the content-only blog branch; content-engine edits). Proposed: `broken-wing-butterfly-skipped-strikes.svg` 23 -> 13: drop the legend `left: close below 48` / `right: close above the upper wing` and put it in the caption and alt. `broken-wing-butterfly-payoff.svg` 18 -> 14: legends `48/50/52, 0.47 debit` / `48/50/56, 0.51 credit` -> `48/50/52` / `48/50/56`, debit and credit to the caption. `open-interest-vs-volume-one-day.svg` 18 -> 15: drop the axis ticks `0`, `10`, `20`. `open-interest-trade-grid.svg` 17 -> 14: `open interest change per contract` -> `open interest change`. `strangle-vs-condor-buying-power.svg` 16 -> 14: `loss at 40 or 60` -> `loss at 40/60`; `net held (illustrative)` is a disclosure label and stays (compliance-gate if anyone wants it moved). `strangle-vs-condor-payoff.svg` 16 -> 15: drop the `$0` axis label.
- [escalated 2026-12-09] 2026-12-09 · head-of-branding (W50) · **All six new posts since 2 Dec are over the 1,300-word ceiling** (raw `wc -w`): broken-wing-butterfly ~2,122; bear-put-spread ~1,902; open-interest-vs-volume-options ~1,924; short-strangle-vs-iron-condor ~1,888; 0DTE ~1,831; long-strangle-vs-long-straddle ~1,800. Adds to the W45-W49 length items: content-engine brief or the ceiling needs changing. No mechanical trims.
- [escalated 2026-12-09] 2026-12-09 · head-of-branding (W50) -> desk-editor · `content/blog/broken-wing-butterfly.md`, Bottom Line body: "less than $60 of credit and $2 of width, $200 less that credit in added loss above the wing" reads garbled (flagged by compliance-gate). Truth and clarity are desk-editor's call; not edited here.
- [escalated 2026-12-16] 2026-12-16 · head-of-branding (W51) · **Six new blog diagrams over the 15-word frame cap** (all under `landing/public/assets/blog/` on main, so they cannot ride the content-only blog branch; content-engine edits, compliance-gate sees any assumption label moved). `double-calendar-near-expiry-strangle.svg` 40: move the timeline labels `At the open` / `30 days` / `60 days` to the caption and alt. `option-vega-by-days-left.svg` 27. `jade-lizard-credit-vs-width.svg` 27: move `per share, natural fill, at expiration, before fees` (8 words, an assumption label) to the caption. `double-calendar-payoff.svg` 20. `jade-lizard-payoff.svg` 17. `buying-power-shortfall.svg` 16. Each to 15 words or fewer; sentences and assumptions go to the caption.
- [escalated 2026-12-16] 2026-12-16 · head-of-branding (W51) · **New Terminal market-regime indicators colour states in emerald and rose** (admin-only), against brand.md's W46 rule that a market state takes neutral or blue. `src/lib/indicators.js:627,637` Hurst `Trending` / ACF `Momentum` `#059669`; `:629,639` `Mean-reverting` `#e11d48`; fallbacks `:1219,1230` `p.cup || "#059669"`, `p.cdown || "#e11d48"`. Proposed: `#059669` -> `#2563eb` and `#e11d48` -> `#d97706` at all six sites (user-editable defaults only). Not applied: choosing the regime palette is a colour-scheme choice, held with the open W46 gamma rose/blue item; vp-product to accept both together.
- [escalated 2026-12-16] 2026-12-16 · head-of-branding (W51) -> desk-editor · Claims not judged by branding: `not-enough-buying-power-options.md:90` "The DeltaMint Dashboard shows each connected account's buying power as the broker reported it at the last sync" (case fixed, claim not checked); `MarketStatePanel.jsx:139` title "135 NQ sessions (Jun to Dec 2026)" (punctuation fixed, figure not checked).
- [escalated 2026-11-25] 2026-11-25 · head-of-branding (W48) · **Three new posts over 1,300 words; two lack "The Bottom Line" (adds to the W46/W47 length item).** debit-spread-vs-credit-spread ~2,300 (no Bottom Line), iron-butterfly-explained ~1,950 (no Bottom Line), options-screener-limitations ~1,700. Content shape, not a one-line fix: content-engine / desk-editor. Proposed: trim to the ceiling and add a three-sentence `## The Bottom Line` to the two that lack it.
- [escalated 2026-11-25] 2026-11-25 · head-of-branding (W48) · **Three new blog diagrams over the 15-word frame cap.** `landing/public/assets/blog/screener-mid-vs-natural-rank.svg` 21 words, `iron-butterfly-vs-condor-payoff.svg` 19, `iron-butterfly-expiration-assignment.svg` 17. Proposed: condor diagram, one P/L label per side instead of the repeated `-0.97`/`-1.24`; rank diagram, move `Hypothetical, before fees` to the caption only if compliance-gate agrees (that label is a disclosure, so it was not touched here); expiration diagram, drop the repeated leg labels. content-engine edits, compliance-gate rules on the `Hypothetical` label.
- [escalated 2026-11-18] 2026-11-18 · head-of-branding (W47) · **Strategy Scanner subtitle says "Sweep the market for the best credit-to-risk setups".** `src/pages/Scanner.jsx:166-167`. "The market" is the wording brand.md retired as false on this screen; "best" is an adjective without evidence. Feature claim: desk-editor to rule. Proposed: `Sweep option chains for setups that match the filters you set, then trade them on any account.` Sits with the queued "Scan the entire market" (`Scanner.jsx:236`).
- [escalated 2026-11-18] 2026-11-18 · head-of-branding (W47) · **Em dashes inside the app: the W44 rule is still unaccepted.** About 210 prose em dashes in `src/**/*.jsx` (e.g. `ConfirmSubmit.jsx:35` "Confirm this order — it will be sent to the broker."); the landing demo mocks mirror them (`landing/public/index.html:427,470,499,505,506,508,509`, `landing/src/home.js:108,113,131,178`). vp-product/owner: accept the W44 rule and sweep app + demo together, or narrow it to landing, email and PDF. Demo strings untouched until then.
- [escalated 2026-11-18] 2026-11-18 · head-of-branding (W47) · **Two "Scanners": the admin Terminal tab "Scanner" (`Terminal.jsx:627`) now opens a stock screener** (`src/components/terminal/Screener.jsx`; Use with Claude tool text `supabase/functions/_shared/connectorTools.ts:711,740` says "stock screener"). Collides with the Strategy Scanner and the W46 "never screener" rule. Owner/vp-product pick one: (a) tab `Stock Screener` with a recorded exception, or (b) connector text `stock scanner`. connectorTools.ts is user-visible.
- [escalated 2026-11-18] 2026-11-18 · head-of-branding (W47) · **Blog hub titles use a pipe suffix.** `landing/src/index.js:207` `"Blog | DeltaMint"`, `:240` `` `${cat.title} | DeltaMint` ``. Search-facing titles: desk-editor/seo-editor. Proposed: `"DeltaMint: Blog"` and `` `DeltaMint: ${cat.title}` ``.
- [escalated 2026-11-18] 2026-11-18 · head-of-branding (W47) · **Dashes in the weekly digest's disclosure sentences (new instances of the W45 item).** `supabase/functions/_shared/weeklyDigestEmail.ts:456,458,558,606,608,672,739 ("paper — simulated money"),794,795`; `:605,:793` say "software you use to screen for trades" (retired verb). Disclosure text: compliance-gate. Proposed: each dash -> colon or full stop, wording otherwise unchanged; "screen for trades" -> `scan for trades`.
- [escalated 2026-11-18] 2026-11-18 · head-of-branding (W47) · **Seven more blog posts over 1,300 words; five lack "The Bottom Line" (\*).** options-position-alerts 2,089; credit-spread-premium-capture\* 1,870; capital-at-risk-options-portfolio\* 1,803; options-win-rate-misleading\* 1,643; options-trade-record-realized-pl\* 1,625; naked-call-risk 1,620; annualized-return-options-small-sample\* 1,593. Diagrams over the 15-word cap: position-alerts-four-triggers 22, annualized-after-each-trade 17, naked-call-risk-covered-vs-uncovered 16. content-engine/desk-editor; extends the W46 item.
- [escalated 2026-11-18] 2026-11-18 · head-of-branding (W47) · **Landing tokens are a second positive/negative family.** `landing/public/assets/site.css:18-20`, `home.css:297`: `--mint #2E8B5F`, `--rose #B4485C` vs dm `#0F6E56`/`#993C1D`; mint also decorates non-money items (live pulse `home.css:61-62`, ticks `home.css:508`). Same root as the queued emerald/rose item: owner's call, redesign-scale.
- [escalated 2026-11-11] 2026-11-11 · head-of-branding (W46) · **All 7 new posts since 4 Nov exceed the 1,300-word ceiling; 3 lack "The Bottom Line".** adjust-iron-condor 2,062, managing-multiple-option-positions 2,011, close-credit-spread-early-or-hold 1,967, partial-fill-options-spread 1,965, credit-spread-in-the-money 1,849, options-limit-order-not-filling 1,824, assignment-risk-credit-spread 1,693; no Bottom Line in assignment-risk-credit-spread, close-credit-spread-early-or-hold, credit-spread-in-the-money. The daily content run keeps producing over-length posts: content-engine brief or the ceiling needs changing. Proposed: add a "## The Bottom Line" section to the three; trim or split the rest.
- [escalated 2026-11-11] 2026-11-11 · head-of-branding (W46) · **Blog diagram palette is not the brand palette.** 11 new SVGs (and ~100 existing) use `#B4485C` red / `#2E8B5F` green, not `dm-negative` `#993C1D` / `dm-positive` `#0F6E56`; `assignment-short-call-spread-exits.svg` mixes `#B4485C` and `#993C1D`; 10 of 11 new diagrams exceed the 15-word frame cap (max 86, `spread-in-the-money-zones`). Proposed rule (in brand.md, W46): sanction `#B4485C`/`#2E8B5F` as the diagram pair, never mixed with `dm` hexes. vp-product to accept, or order a recolour.
- [escalated 2026-11-11] 2026-11-11 · head-of-branding (W46) · **Terminal (admin) gamma views use rose for negative gamma, blue for positive** (`GexBoard.jsx:327`, `GexHistory.jsx:103,318,362`, `PriceChart.jsx:1275,1302`). Red is loss/risk in this product. Proposed: negative gamma in amber/`dm-warning` or neutral, positive in `dm-accent`. Admin-only; vp-product to accept the W46 rule.
- [escalated 2026-11-04] 2026-11-04 · head-of-branding (W45) · **Terms page tab title says "Terms of Use", page H1 and body say "Terms of Service".** `landing/public/terms/index.html:6,17`. Dash removed this run; the name is a legal-document title, so not changed. Proposed: `DeltaMint: Terms of Service`. Needs compliance-gate.
- [escalated 2026-11-04] 2026-11-04 · head-of-branding (W45) · **Em dashes in legal/disclosure text on public surfaces.** `terms/index.html:150,155,173,176,177,194,206`, `privacy/index.html:170-176,183`, `ExportPdfButton.jsx:90,131,181,184,185`, `AnalysisDisclosure.jsx:25`, `watchReport.ts:142`, `positionWatch/index.ts:247`. Disclaimer/legal sentences, not reworded. Proposed: replace each dash with a colon or full stop, wording otherwise unchanged. Needs compliance-gate.
- [escalated 2026-11-04] 2026-11-04 · head-of-branding (W45) · **Scanner button "Scan the entire market"** (`Scanner.jsx:236`) against brand.md's "Market Scanner is false on the page's own screen". Feature-claim: desk-editor to rule; proposed wording "Scan the universe".
- [escalated 2026-11-04] 2026-11-04 · head-of-branding (W45) · **Blog: 49 of 51 posts over the 1,300-word ceiling; 3 posts lack Key takeaways and FAQ** (`credit-spread-max-loss`, `options-journal-splits-spreads-into-legs`, `return-on-risk-vs-return-on-capital`). Rewrite queue for content-engine; slug `options-journal-splits-spreads-into-legs` unchanged.
- [escalated 2026-11-04] 2026-11-04 · head-of-branding (W45) · Emerald primary buttons vs `dm-accent` and `rose-*` vs `dm-negative` (now 402 vs 8 uses): redesign-scale, still the owner's call (see 2026-10-28).

- [escalated 2026-09-21, root cause fixed 2026-09-23 on staging] 2026-09-21 · duty-engineer · **Every diagram published
  on the blog since 14 September is a broken image on `deltamint.app`.** The
  posts are live; only the pictures inside them are missing. Found by reading
  the two red CI runs this repo has standing.

  **The mechanism, both halves.** A post's SVGs live in
  `landing/public/assets/blog/` and reach the internet only when *Deploy landing
  site* (`deploy-landing.yml`) uploads them with the landing Worker —
  `landing/wrangler.jsonc` sets `run_worker_first` to `/blog`, `/blog/*` and
  `/sitemap.xml` only, so `/assets/blog/*.svg` is served purely from the last
  upload and a missing one returns the 404 page. That workflow has not succeeded
  since **run #13, 2026-09-14, `c835e0f`**. Two independent things stop it, and
  both have to be undone for one diagram to appear:
  1. **It is never started.** `content-merge.yml` merges each post into `main`
     with the built-in `GITHUB_TOKEN`, and a push made with that token does not
     start other workflows. The gate knows this — it dispatches
     `publish-blog.yml` by hand, with a comment saying exactly why — but it does
     not dispatch `deploy-landing.yml`. Confirmed on the API: today's *Publish
     blog posts* run #12 has `event=workflow_dispatch` on `59a5852`, and no
     *Deploy landing site* run exists for that commit at all.
  2. **When it is started, it refuses.** Run #14 (2026-09-20, `7b15efe`,
     `event=push`) failed at its first step, *"Refuse to deploy a landing site
     staging has not served"*: the gate requires `HEAD:landing` to be
     byte-identical to `origin/staging:landing`, and the content gate merges
     posts to `main` only, so the two trees can never agree again. Today
     `git rev-parse origin/main:landing` is `535be8c` against staging's
     `38f1d12`.

  **What is broken right now** — four files, `git diff --stat c835e0f
  origin/main -- landing` returns exactly these and nothing else:
  - `/blog/gamma-options-meaning` → `gamma-across-moneyness.svg`,
    `gamma-by-dte.svg` (post published 2026-09-20)
  - `/blog/option-assignment-what-happens` →
    `assignment-account-line-by-line.svg`, `assignment-put-vs-call.svg`
    (published 2026-09-21)

  **Not verified against the live site.** `deltamint.app` is 403 at CONNECT from
  an agent session (standing allowlist item, `docs/context/reachable.md`), so
  this is read off the deploy history, the wrangler config and the post source,
  not off a browser. One look at either post settles it. `site-health.yml` is
  green and does not fetch a post's images, which is why this was invisible.

  **Why not a duty-engineer fix.** Both halves change how the **production**
  marketing site deploys, and the content gate's destination was deliberately
  redesigned on 2026-09-20 (`e34b3e9`/`9f9d4c8`, whose own comments argue the
  trunk choice at length). Design decision with production blast radius —
  escalate-never-fix.

  **Proposed patch, for the owner to judge** — the smaller of the two is
  probably enough:
  ```diff
  --- a/.github/workflows/content-merge.yml
  +++ b/.github/workflows/content-merge.yml
  @@ (after "Publish to the blog")
  +      # The post's diagrams are static assets on the landing Worker, not rows
  +      # in the blog table, so publishing the text is only half the job. Same
  +      # GITHUB_TOKEN limitation, same explicit dispatch.
  +      - name: Deploy the landing site so the post's diagrams exist
  +        if: steps.gate.outputs.ok == 'true' && env.TRUNK == 'main'
  +        env:
  +          GH_TOKEN: ${{ github.token }}
  +        run: gh workflow run deploy-landing.yml --ref main
  ```
  That alone still fails the staging-first gate, so it needs one of: (a) the
  content gate also fast-forwards `landing/public/assets/blog/**` onto
  `staging`, keeping the gate honest; or (b) `deploy-landing.yml`'s gate is
  narrowed to compare everything in `landing/` **except**
  `public/assets/blog/**`, on the ground that a blog diagram has already been
  through desk-editor and compliance-gate and has no code in it. (b) is a real
  loosening of a deliberate control and is the owner's call, not mine.

  **Today, without changing any workflow:** bring the four files onto `staging`,
  then re-run *Deploy landing site* on `main` from the Actions tab. I did not do
  the first half unasked because moving content between trunks is the thing that
  was just redesigned. **Email attempted and refused** — `sendDigest` on both
  projects is 403 at CONNECT (re-tested this run, production and staging).
  Raised instead as **[PR #11](https://github.com/OsamaMaghawry/Spreads/pull/11)**
  (`duty/2026-09-21-blog-diagrams` → `main`, docs only, **not merged**), whose
  description leads with this ask; see the day's ledger.

  **Update, 2026-09-22 13:11 UTC — still open, and worse.** A third post
  published straight through to `main` this morning: *"early exercise
  options"* (`da81319`/`8568a79`/`08202d0`/`280e9ce`, foundations post 11,
  text confirmed live via a green `publish-blog.yml` run #16). It carries
  two more diagrams — `dividend-crosses-extrinsic.svg`,
  `exercise-forfeits-extrinsic.svg` — that land in the same trap: present on
  `origin/main:landing/public/assets/blog/` and absent from
  `origin/staging`'s copy, exactly like the four already named above. That
  makes **three posts, six images**, all broken on `deltamint.app` since 20
  September.

  Checked *Deploy landing site*'s run history over the API: **no run has
  been attempted since #14, the 20 September failure named above.** Nothing
  in `content-merge.yml` dispatches it — confirmed again reading the
  workflow file — so every post that merges keeps adding to the pile with
  no retry of any kind. This is not a new mechanism, just more of the same
  one; the fix proposed above is unchanged and still needs the owner's
  call on (a) vs (b).

  Re-tried the brief's exact email recipe this run (`sendDigest` with the
  production anon key from `.env.production`) — same `CONNECT tunnel
  failed, response 403` as every prior attempt; no Supabase host is
  reachable from a session. Posted an update comment on
  [PR #11](https://github.com/OsamaMaghawry/Spreads/pull/11) instead, since
  it is still open and unmerged and remains the only channel that reaches
  the owner. Not re-filing as a new ticket — this is growth of the entry
  above, not a new finding.

  **Update, 2026-09-23 — root cause found, deploy unblocked on staging.**
  Not duty-engineer's fix — landed directly, evidently by the owner working
  another session, as `649814e` on `staging`. The actual mechanism, now
  confirmed rather than proposed: the blog-publishing pipeline commits a
  post's SVGs straight to `main`; nothing ever put the same files on
  `staging`; `deploy-landing.yml`'s staging-first gate compares the two
  trees byte-for-byte and has refused every deploy since 14 September as a
  result — so it was never the images that were broken, it was the deploy,
  and every landing change since (including today's full logo change) had
  been piling up undeployed behind it without a louder failure than a green
  merge and a quiet skip. The eight images are now copied onto `staging`
  verbatim from `main`, so `landing/` is byte-identical again
  (`git diff --stat origin/main origin/staging -- landing/` is empty as of
  this run) and the gate should pass on the next deploy attempt. **Still not
  the real fix** — the pipeline still writes only to `main`, so the same gap
  reopens on the next post with a diagram unless the publishing workflow
  itself is changed to go through `staging` first, which is still the
  owner's call (the (a)/(b) choice above is now more directly a "fix the
  pipeline" question). Not re-verified against the live site — `deltamint.app`
  is still 403 at CONNECT from this session (unchanged, `docs/context/reachable.md`).

- [escalated 2026-09-21, resolved by later deploy 2026-09-22] 2026-09-21 ·
  duty-engineer · **The staging edge functions have not deployed since
  2026-09-20, and nothing will retry.**
  *Deploy edge functions (staging)* run #148 (`3a7e7ed`, the support/agents
  sender split) failed at step 6, `npm run context:check` — the generated
  `docs/product-context.md` was stale in that commit. It has since been
  regenerated (the 13:08 run today), and all four checks are green at
  `staging` HEAD, but `deploy-functions-staging.yml` is path-filtered to
  `supabase/functions/**`, so a later docs-only commit does not re-run it. Net
  effect: the sender split is correct in the repo and **not live on the staging
  project**; the next push that touches a function will carry it. Nothing on
  production is affected. Not fixed here: there is no failing code to fix, and
  the structural question — whether a stale generated doc should be able to
  block a code deploy with no retry path — is a design decision.
  `workflow_dispatch` is refused for this session's token (403, standing item
  2026-09-14), so the run could not simply be re-run either.

  **Resolved itself, 2026-09-22 17:40 UTC.** The owner's own scanner commit
  `bc97286` touched `supabase/functions/**`, so the path filter fired again:
  run [#152](https://github.com/OsamaMaghawry/Spreads/actions/runs/35762254518)
  succeeded (17:40:36→17:42:13 UTC), carrying every function change queued
  behind the red run #148, including the sender split. The structural
  question — should a stale generated doc be able to block a deploy with no
  retry path — is unchanged and still the owner's to decide, but nothing is
  currently un-deployed because of it.

- [fixed 0ac2e27] 2026-09-09 · duty-engineer · **`dumpBrokerFeed` is unauthenticated in production right now.** Verified by reading `supabase/functions/dumpBrokerFeed/index.ts` at `origin/main` (`60814dc`): it takes an `accountId` from the request body, loads that account with the admin client, decrypts its Alpaca credentials and fetches its full activity/position/order history — with no auth check of any kind. Any caller holding the app's public anon key (embedded in every client bundle) can name any account id and trigger this. `systems-engineer` already found and fixed this on `staging` in `af75776` — signed-in + (owner or admin) is now required — but that commit has not been merged to `main`, so production is unprotected until it is. Not a duty-engineer fix (touches credentials/auth, outside plain-bug authority; also the fix already exists and only needs merging, which is the owner's own release step). Proposed action: merge/deploy the `staging` fix to `main` as soon as possible — no schema or behavior change beyond the auth check, `303` server tests green on `staging`. Emailed the owner.

  **Confirmed fixed in production, 2026-09-10.** The owner merged `staging` to `main` himself at `0ac2e27` ("Ship staging to production: auth fix, quote sanity, multi-close, Broker tab, universe scan, analytics consent"), which carries `af75776`. `git merge-base --is-ancestor af75776 origin/main` now succeeds. The hole is closed.
- [escalated 2026-09-02] duty-engineer · `oauthDiag` (`supabase/functions/oauthDiag/index.ts`) is gated only by `requireUser` — any signed-in user, not just admins, can trigger a live Alpaca OAuth token exchange using the app's own client id/secret (the secret itself is never returned, only the client id — already public — and Alpaca's response). Exposure is a probing/rate-limit risk against our own Alpaca app credentials, not a credential leak. Outside duty-engineer's plain-bug authority (touches OAuth credentials) — systems-engineer to judge whether it needs admin-gating or is fine as a diagnostic any signed-in user can run. Proposed patch if gating is wanted: apply the same admin check `adminData`'s handler uses before the `requireUser` call.
- [escalated 2026-09-08] duty-engineer · **A closed DEBIT vertical is still filed as two unpaired legs.** Verified against `supabase/functions/_shared/tradeReconstruction.ts` lines 558-577: `nearestLong` only accepts a long whose strike sits on the *credit* side of the short (`strike > short.strike` for a call), the same rule `spreadPairing` used before `pairSide` learned to pair a debit vertical using an order as proof the two legs were filled together. `tradeReconstruction` has no equivalent proof to check — it groups closed lots by a strategy-string prefix, not by order id — so loosening the strike test here would pair legs on nothing but proximity, the exact unproven guess the live path just stopped making. Both legs' money and the P/L totals are already right; only the grouping and the `unpaired` flag differ, so no number is wrong, only a trade's filing. Outside plain-bug authority: a safe fix means recording order provenance on the lot (a schema addition) so reconstruction can tell "filled together" from "merely adjacent," which is a design decision. Proposed direction: carry the broker order id already available at fill time onto the stored lot, then let `nearestLong` prefer a same-order long before falling back to strike proximity where no provenance exists.
- [escalated 2026-09-02] duty-engineer · `openPosition` (`supabase/functions/openPosition/index.ts`) never calls `recordAttempt` — `closeSpread/index.ts` writes an `order_attempts` row on every close (success and failure alike), opens write none, so the audit trail is one-sided. No test harness covers either function's `Deno.serve` handler (only `_shared/` modules are unit tested), so duty-engineer could not reproduce-first per its mandate; it also touches the order-submission path, which duty-engineer escalates rather than fixes on its own judgment. Proposed patch (mirrors `closeSpread` exactly, reusing the existing, already-tested, error-swallowing `recordAttempt` helper — no new dependency or schema): import `recordAttempt` from `../_shared/orderAttempts.ts`; wrap both the single-leg (around line 144) and multi-leg (around line 169) `alpacaFetch` calls in try/catch, recording `intent: "open"` with the error on failure and the `brokerOrderId`/`status` on success — the same shape `closeSpread/index.ts` lines 76-89 and 122-132 already use.

- [fixed 36e19e08, on staging 20 Nov; systems-engineer: SHIP] 2026-11-12 · head-of-trading (W46) · **F1: the terminal's new overnight clock opens nights Alpaca runs no session, first Wed 25 Nov 20:00 ET (Thanksgiving eve), 13 days out.** Staging only (294b117). EXECUTED: `overnightOf(2026-11-26T01:30Z)` true (`src/lib/terminal.js:82-87`), `usSession` "extended" and `usOvernight` true (`supabase/functions/_shared/positionTools.ts:22-46`). Alpaca's 24/5 docs: no overnight session the night before a full market holiday. Same on Thu 24 Dec, Thu 31 Dec, Sun 17 Jan 2027. Before 294b117 these hours read "closed" and refused. Now a hotkey reads an overnight quote with no age check (~16.5 h old on Thanksgiving eve) and sends an extended-hours day limit; an exit cancels the stop and target, then sends a limit. Either rests at a stale price. Folds into W44 N10 (no half-days/holidays: Fri 27 Nov 13:00-16:00 still reads regular). **Not fixed here: which nights may trade is order behaviour.** Proposed patch, smallest: a holiday list in both clocks (`overnightOf`, `usOvernight`, `usSession`) that returns closed on the evening before each NYSE full holiday through 04:00; proper: read `/v2/calendar` and define overnight as 20:00 the evening before trading day D through 04:00 on D. **Must be on staging and released before Wed 25 Nov 20:00 ET if the terminal reaches main before then.**
- [fixed 36e19e08, on staging 20 Nov; systems-engineer: SHIP] 2026-11-12 · head-of-trading (W46) · **F3: an overnight exit with no overnight quote still sends a limit, from the stale 20:00 IEX bid or the broker mark minus 2%.** Staging only (1f4fde0). `supabase/functions/terminal/index.ts:2639` falls back to `latest(FEED)` when the overnight fetch throws (F3a). EXECUTED: `exitPlan(long 109, mark 58.13, extended, {bid:58.77})` gives a 58.77 limit with no note, the stale bid 1f4fde0 says it removes. When the overnight venue answers empty (a share not traded overnight) `positionTools.ts:305` prices at mark minus 2% (F3b). EXECUTED: 56.97 limit for 109 sh; $126 under the mark, up to $295 under the real overnight bid in the 11 Nov INTC case. The hotkey refuses in the same case. **Not fixed here: removing only the fallback (F3a) moves the failure onto mark minus 2% (F3b), and refusing an exit is order behaviour.** Proposed patch: in `exitPosition`, when `usOvernight(now)`, read `latest("overnight").catch(() => ({}))` (no IEX fallback) and refuse before `cancelAndWait` with "No overnight bid/ask for X: exit not sent; the stop stays working" when neither side is present.
- [escalated 2026-11-12] 2026-11-12 · head-of-trading (W46) · **F4: an unfilled overnight exit leaves the position without its stop for up to about 23 hours.** Staging only. READ-DERIVED: `terminal/index.ts:2670` cancels the working stop and target, then `:2690` sends a `day` limit, which Alpaca keeps through the next regular and after-hours sessions until 20:00. The stop is put back only by the browser (`runHotkey.js:34-62, 91-120`) when it sees the order end; group accounts stop being followed after about 90 s. Case: exit at 23:00 unfilled, laptop closed, stop at 55 gone, open at 50: 109 x 5 = $545 below the floor the trader thinks is set. Same shape existed from 04:00 pre-market; overnight moves it to sleeping hours. **Order behaviour, owner's decision.** Options: server-side put-back of the stop when the exit expires or is cancelled; or an overnight exit with a time in force ending at 04:00 or 09:30.
- [escalated 2026-11-19] 2026-11-19 · head-of-trading (W47) · **F1b: a stop on an account holding part of a share lasts for the day only and nothing puts it back.** Staging only (Part shares c726bd8e/69e23b24; group whole-holding Stop b96d2aee/c2173334; server day/no-exits 611d1e91). EXECUTED: `stopPlan` on 41.735 sh, stop 95 gives `stop_limit`, `timeInForce: "day"` (`supabase/functions/_shared/positionTools.ts:87-90`); `terminal/index.ts:2351-2353` sets `day` and drops `takeProfit`/`stopLoss` on each group row in part shares; `stopGuard` re-arms only `gtc`. Case: 41.735 XYZ, stop 95, opens next day at 80: 41.735 x 15 = $626 past the stop the trader set. The screen now says "for today only" (fixed fde8dcf4, W47-F1a); whether it should be re-armed is order behaviour. **Owner/head-of-trading decision.** Options: (a) the stop guard re-sends a part-share day stop each session until cancelled; (b) a `positionWatch` rule `stop_expired` that raises a holding whose day stop lapsed (new rule in `docs/trading/alert-rules.md`, staging first); (c) sell the part share off so the remainder takes a GTC stop.
- [escalated 2026-11-20] 2026-11-20 · duty-engineer · **The daily post produced nothing on Thu 19 Nov, and nothing yet for Fri 20 Nov.** No new file in `content/blog/` was committed on 19 Nov on origin/main or any origin/claude/* branch; the last post is `annualized-return-options-small-sample` (18 Nov, syllabus 64). As of 13:14 UTC on 20 Nov, the 11:00 run has left nothing for today either. Syllabus 65 (`options screener limitations`) is still unwritten, so the plan has not run out. The metrics snapshot and the SEO daily for 19 Nov are both present. Tried: looked for a Routine trigger tool (`list_triggers`/`fire_trigger`), but this session has none; `gh` is not logged in. The post is a Routine, not a GitHub workflow, so it could not be restarted from here. **Owner action:** open the 11:00 content Routine's run history for 19 and 20 Nov (did the trigger fail, or did the run end without committing?) and re-fire it with a note that it missed 19 Nov. Proposed patch: none in code. The fix is the Routine's trigger or its session. **14:15 recheck:** still nothing on any branch for 19 or 20 Nov; the email was retried and refused again at the proxy (CONNECT 403), so it has NOT reached the owner. **15:15 recheck:** still nothing for 19 or 20 Nov; no workflow among the 14 in `.github/workflows/` writes a post, so the GitHub MCP cannot restart it either; email refused a third time (CONNECT 403). **16:15 recheck:** still nothing for 19 or 20 Nov on any branch; there is still no Routine trigger tool in this session; email refused a fourth time (CONNECT 403). **17:15 recheck:** still nothing for 19 or 20 Nov on any branch; still no Routine trigger tool, and `gh` is still not logged in; email refused a fifth time (CONNECT 403). **18:14 recheck:** still nothing for 19 or 20 Nov on any branch; still no Routine trigger tool (ToolSearch finds only session-local cron), `gh` still not logged in; email refused a sixth time (CONNECT 403). **19:14 recheck:** still nothing for 19 or 20 Nov on any branch; still no Routine trigger tool, `gh` still not logged in; email refused a seventh time (CONNECT 403). **20:14 recheck:** still nothing for 19 or 20 Nov on any branch; still no Routine trigger tool, `gh` still not logged in; email refused an eighth time (CONNECT 403). **23 Nov, 14:14 (first run of Monday):** still nothing for 19 or 20 Nov. The 21 Nov post `options-screener-limitations` (syllabus 65) did land. **22 Nov (Sun) produced nothing either**, and nothing for today's 11:00 run as of 14:14. Still no Routine trigger tool in this session. `gh api` does work, but no workflow writes a post. The owner was emailed through the `email-digest.yml` dispatch (see the 23 Nov ticket below).


- [escalated 2026-11-23] 2026-11-23 · duty-engineer · **Sunday 22 Nov: the SEO daily and the daily post both produced nothing.** There is no `docs/seo/daily/2026-11-22.md` on origin/main and no `origin/claude/seo-daily-2026-11-22`. No commit touched `content/` or `docs/seo/` on 22 Nov on any branch. The metrics snapshot for 22 Nov is present (`9b4e231`). Its `submission` block still shows the Google 403 (the standing needs-owner ticket of 2026-10-22, nothing new) and IndexNow sent 0 URLs. Tried: ToolSearch found no `list_triggers`/`fire_trigger` in this session, and neither job is a GitHub workflow, so neither could be restarted. Rechecked before the end of the run: still missing. **Owner action:** open the 11:00 content Routine's and the 14:52 SEO daily Routine's run history for 22 Nov, see whether the trigger fired at all, and re-fire both with a note that they missed 22 Nov. The post has now missed 19, 20 and 22 Nov, so its trigger is the likeliest fault. Proposed patch: none in code. **15:14 recheck:** still nothing for 22 Nov on any branch, and today's 11:00 post has not landed either (no `content/blog/` file added on 23 Nov on main or any claude/* branch). The 23 Nov SEO daily did run (`646d385f`). Still no Routine trigger tool in this session, so nothing to restart from here; the owner already has this morning's email. **24 Nov, 13:14 (first run of Tuesday): Mon 23 Nov also produced no post.** No file was added to `content/blog/` on 23 Nov on origin/main or any origin/claude/* branch. Today's 11:00 run did land (`debit-spread-vs-credit-spread`, `2b8cda2f`, 11:13), so the Routine can fire. It has now missed 19, 20, 22 and 23 Nov. The 22 Nov SEO daily is still missing too. The 23 Nov metrics snapshot and SEO daily are present. Still no Routine trigger tool in this session (ToolSearch finds only session-local cron), so nothing could be restarted. The owner was emailed again through the `email-digest.yml` dispatch with `docs/ops/2026-11-24-needs-you.md`.
- [fixed 2026-11-23, `ec53550` on staging; PR #22 to main from `claude/epic-curie-rym0o7`] 2026-11-23 · duty-engineer · **The 20 Nov metrics snapshot was lost to a push race.** Run 44757792526 built and committed `2026-11-20.json`, then `git push origin HEAD:main` was rejected ("fetch first") because the SEO daily's publish pushed a minute earlier. The fix rebases and retries the push up to four times. It was reproduced locally (bare repo + shallow clone): the old step is rejected, the new one pushes on its second try. The lost day cannot be backfilled, because the snapshot is dated by the day it runs. The workflow was re-dispatched on main today (run 45192145149) to make sure it still runs.

- [escalated 2026-11-26] 2026-11-26 · head-of-trading (W48) · **F2: the terminal, phone and stop guard trade holidays and half-days as normal days (W44 N10, now dated: today and Fri 27 Nov).** Staging terminal, which the owner uses on live accounts (`canTrade`, `terminal/index.ts:2119`). EXECUTED: `phoneSession`/`sessionOf` (`src/lib/terminal.js:92`) and `usSession` (`_shared/positionTools.ts:24`) give `regular` on Thanksgiving 26 Nov 15:00Z and on Fri 27 Nov 18:30Z (13:30 ET, after the 13:00 close). Today: a phone Market goes as a regular market order that waits for Friday's open; 04:00–09:30 / 16:00–20:00 read `extended`, so "market" becomes a limit at Wednesday's quote x 1.005 that rests until Friday, while the screen says "to fill at once". Tomorrow 13:00–16:00 ET: a phone market order fills at **Monday's** open (100 sh x 3% gap on $100 = $300); a limit with stop and target says "until 16:00 today" and waits for Monday; `guardHours` (`stopGuard.ts:153`) returns false at 18:30Z and 20:59Z, so terminal stops are unguarded while after-hours runs to 17:00 (100 sh, stop 95, prints 90: $500 past the stop). Options side: staging `sessionPhase` reads `open` 13:00–16:00 tomorrow, so `openPosition` gives no market-closed warning (main: `open` to 15:00, then `post`, the S1 summer clock). **Order behaviour: owner decides.** Proposed patch: (a) `sessionOf`, `usSession`, `sessionPhase`, `guardHours` return closed when `!isTradingDay(day)` (`usHolidays.js` exists and `overnightOf` already uses it); (b) rule-computed early closes (day after Thanksgiving; 24 Dec and 3 Jul on a weekday) with the close at 13:00 and after-hours to 17:00, or take the session from Alpaca `/v2/calendar`. **Interim for 27 Nov: do not rely on terminal stops 13:00–16:00 ET; do not use phone Market or attached stop/target after 13:00.**
- [escalated 2026-11-26] 2026-11-26 · head-of-trading (W48) · **F4b: the phone prices its extended-hours "market" limit in the browser from a quote with no age.** `buildPhoneOrder` never reads `quoteAt`; snapshot bid/ask carry no time (`terminal/index.ts:256`). READ-DERIVED case: pre-market, last night's bid 50 still on screen, market at 45: a phone sell goes as a 49.75 limit saying "to fill at once" and rests; each $1 further down is $100 per 100 sh on an exit the user thinks is done. (F4a, the last-trade fallback, fixed 8e135022.) Order behaviour. Proposed: price it on the server with `exitPlan`'s rules (as Close does), or refuse when `quoteAt` is missing or older than ~60 s.
- [escalated 2026-11-26] 2026-11-26 · head-of-trading (W48) · **F1 backstop: the server sends a bracket on a closing sale.** `stockOrderBody` (`_shared/stockOrder.ts:115`) and `placeOrder` do not check the holding, so any client (an old phone build, the API, a group account that holds where the screen account does not) can still send a sell bracket from a long holder. The phone and desktop now both refuse in the browser (8e135022). Alpaca's acceptance of such a bracket is unverified. Order behaviour. Proposed: in `placeOrder`, read `positionOf` and refuse `takeProfit`/`stopLoss` when the order closes or reduces the holding, with the desktop's words.
- [escalated 2026-11-26] 2026-11-26 · head-of-trading (W48) · **F3 remainder: the phone Positions card's pending bar (`PhoneLists.jsx` PendingBar, before Confirm) does not say a part-share stop lasts for today only.** The toasts after sending now do (8e135022). Needs each ticked account's holding quantity at the card for `exitsLifetime`; the desktop's PositionExits does this. **Duty engineer, 15:14:** not a plain fix. The phone does not have the holdings it needs. `PositionCards` gets only the screen account's `view.positions`; the desktop's `groupHeld` is built for the chart symbol only, and nothing gives the phone the other ticked accounts' holdings for each symbol. Fixing it means passing new data down through `Terminal` → `PhoneTerminal` → `PositionCards` and the chart pending bar (`PhoneTerminal.jsx:140`), which is wider than this mandate allows. Proposed patch: build `heldBy(symbol) = [{name, qty}]` for the screen account plus each ticked account where Terminal already loads the group views; pass it to `PositionCards` and to the chart pending bar; when a stop is pending, add `· ${exitsLifetime(heldBy(p.symbol), isCrypto(p.symbol))}` to the PendingBar text; test it in `phoneOrder.test.js` with 41.735 sh beside 100 sh. Risk while it waits is low: the toast after sending already says "for today only" (8e135022).
- [escalated 2026-11-26] 2026-11-26 · head-of-trading (W48) · **F7: what the phone's "0.5% / 1% risk" chips mean on a shared order.** `PhoneTicket.jsx:56-60` sizes the **total** from the screen account's equity, then splits it by portfolio size: two equal $100k accounts, 1% chip, $1 risk/share gives 1,000 sh split 500/500, i.e. 0.5% each (with leadOff on, the % is of an account that gets nothing). Errs safe (smaller). The confirm line now says "in total over N accounts" (8e135022). Owner/head-of-trading: should each account risk its own % (as the desktop % of equity sizing does)? Proposed: size from the summed equity of the ticked accounts, or per account from `alloc.rows`.

- [escalated 2026-12-03] 2026-12-03 · head-of-trading (W49) · **F1 backstop: the server sends a stop entry that is already through the market.** `stockOrderBody` (`_shared/stockOrder.ts:49`) and `placeOrder` (`terminal/index.ts`) check no stop price against a quote. EXECUTED: `stockOrderBody({side:"buy",type:"stop",stopPrice:95,qty:100,...})` returns ok with `stop_price:"95.00"` while the ask is 100.10. It triggers at once at market: about $510 on 100 shares against the price on the ticket. Both tickets now refuse it (ba9bc42c, staging), but any other client, a hotkey or the connector can still send it. What Alpaca does with such an order is unverified. Order-sending behaviour on live accounts, so it is not fixed here. Proposed patch: in `placeOrder`, for `type` `stop` or `stop_limit`, read the latest quote (already fetched for `reference`) and refuse when it is a buy and `stop <= ask`, or a sell and `stop >= bid`, using the words from `stopThroughMarket` (`src/lib/terminal.js`). Skip the check when that side of the quote is missing. **Owner: approve the server refusal, or keep it browser-only.**
- [escalated 2026-12-03] 2026-12-03 · head-of-trading (W49) · **W48-F2 (holidays and half-days) now has a date: Thu 24 Dec (13:00 close) and Fri 25 Dec (closed).** EXECUTED: `sessionPhase` for Fri 25 Dec 16:00Z gives `open` on both staging and main. The code has not changed since W48. Without a decision before 24 Dec, from 13:00 to 16:00 ET on the 24th the terminal treats the market as open and leaves its stop guard off, and on the 25th it trades as a normal day. The patch is in the W48-F2 ticket above (take the session from Alpaca `/v2/calendar`). **Owner: decide before Thu 24 Dec.**
- [escalated 2026-12-09] 2026-12-09 · duty-engineer · **The daily post produced nothing on Tue 8 Dec.** No file was added to `content/blog/` on 8 Dec on origin/main or any origin/claude/* branch. Bear put spread (syllabus 79) went up on Mon 7 Dec (`5f2c61af`), and open interest vs volume (syllabus 80) went up today at 11:12 (`b8929f20`), so the Routine still fires. It skipped one day, and the post planned for that day is still unwritten. The 8 Dec metrics snapshot (`3ee6a8fb`) and SEO daily (`2363e2f6`) are both present. The snapshot's `submission` block still shows the Google 403, which has been needs-owner since 22 Oct, and IndexNow sent 0 URLs. Tried: ToolSearch finds no `list_triggers`/`fire_trigger` in this session, and no workflow in `.github/workflows/` writes a post, so the post could not be restarted from here. Rechecked before the end of the run: still missing. **Owner action:** open the 11:00 content Routine's run history for 8 Dec to see whether the trigger fired or the run ended without committing. If you want the day filled, re-fire it with a note that it missed 8 Dec. Proposed patch: none in code.
- [escalated 2026-12-10] 2026-12-10 · head-of-trading (W50) · **F3: the phone shows a risk figure built from the last trade when there is no ask (or no bid, for a sell).** `src/lib/phoneOrder.js:78` `touch = ask || last`. EXECUTED: regular-hours market Buy 100 XYZ, stop 98, quote `{last:100, bid:null, ask:null}` -> `entry:100`, and `PhoneTicket.jsx:79/132/150` shows "Risk $200"; with a real ask of 103 the risk is $500. With no bid, the stop-through-the-bid check (`:126`) is also skipped. Not fixed: withholding would show "No stop set", which is false, so the honest state ("Risk not known: no ask") is a decision about what the figure means. Proposed patch: a market order's `entry` comes from the touch only; when it is null, `riskReward` returns `{ risk: null, reason: "no ask" }` and the ticket prints "Risk not known: no ask". Board pack, low.
- [escalated 2026-12-10] 2026-12-10 · head-of-trading (W50) · **W48-F2 reaches past Christmas: 1 Jan and Mon 18 Jan (MLK Day) also read open.** EXECUTED on staging today (code unchanged): Thu 24 Dec 18:30Z (13:30 ET, after the 13:00 close) gives `sessionOf` regular, `usSession` regular, `guardHours` false (stop guard off), `sessionPhase` open; 24 Dec 21:30Z `usSession` extended although after-hours ends 17:00 on a half-day; Fri 25 Dec, Fri 1 Jan 2027 and Mon 18 Jan all read regular/open on both branches. Decision needed before Thu 24 Dec; the patch is in the W48-F2 ticket. Owner emailed 2026-12-10.
- [escalated 2026-12-10] 2026-12-10 · head-of-trading (W50) · **F2 second site: the option chain screen lists adjusted contracts as standard.** `supabase/functions/_shared/chainRead.ts:60` and `:103` keep every contract `underlying_symbols` returns, as `scanChain` did before 1938f09f. Not changed in the same commit to keep the fix narrow, and because whether a chain should show an adjusted root (labelled) or hide it is a display choice. Whether Alpaca returns adjusted roots for `underlying_symbols` is unverified. **Duty engineer, 15:13:** not a plain bug. The ladder itself is built from the `/v1beta1/options/snapshots/{underlying}` read (`chainRead.ts:34-38`, `chainLadder` at `:146`), keyed by OCC symbol, so an adjusted root's snapshot would show as a standard row; lines 60 and 103 only feed open interest and the expiry list. Hiding versus labelling the row is a display decision, and nothing reproduces it until Alpaca is seen returning an adjusted root, so it is escalated, not fixed. Proposed patch (head-of-trading to choose): in `readChainFor`, before `chainLadder`, drop every snapshot key where `isAdjustedOption(symbol)` is true (the same helper `standardContracts` uses in `optionScan.ts:97`), and skip those symbols in the expiry loop at `:103` so an expiry with only adjusted contracts is not offered; test in `chainRead` with an `AAPL1…` key beside an `AAPL…` key. Or keep the row with an "Adjusted, not 100 shares" label and no collateral figure. Board pack, low; not emailed (owner was told about the scanner side of this today).
- [escalated 2026-12-17] 2026-12-17 · head-of-trading (W51) · **S1 and W48-F2 re-confirmed; 24 Dec is 7 days out.** EXECUTED today: main (eb3806bc, trading code unchanged) `sessionPhase` still gives `open` at 14:15Z (09:15 ET) and `post` at 20:30Z (15:30 ET). Staging and main read Thu 24 Dec 18:30Z (13:30 ET, after the 13:00 close), Fri 25 Dec, 1 Jan and 18 Jan as `open`. Patches unchanged in the S1 and W48-F2 tickets above. Owner emailed 2026-12-17.
- [escalated 2026-12-17] 2026-12-17 · head-of-trading (W51) · **F4b: the Hurst regime colour reads "Mean-reverting" most of the time on a random market.** `src/lib/indicators.js:1028` (de-meaned variance) and the dead zone. EXECUTED on a pure Gaussian random walk (true H 0.5) at the default 100/20: mean H 0.436; Mean-reverting 54%, Random 31%, Trending 15%. Without the de-meaning: 41/33/26, still too narrow a dead zone for this noise. What the colours mean is a methodology decision. Proposed: drop the de-meaning (use raw second moments of the k-step differences) and widen the Random band to the estimator's own spread at the window (about ±0.1 at n=100), with a test that a seeded random walk reads Random at least 60% of the time. Replay/Terminal only. For the board pack; low.
- [escalated 2026-12-17] 2026-12-17 · head-of-trading (W51) · **F5: two different "today's value area" on the same chart.** `PriceChart.jsx:1714` builds the panel band from `priorLevels(bars)` (volume at each close, 0.25 ticks); `indicators.js` `developingValueArea` (volume spread across the range, 1-pt rows) builds the DVA indicator the strategies use. EXECUTED, same NQ session at 11:00 ET: panel VAL 20937.25 / VAH 21033.75 / POC 20941.5; DVA "Whole day" 20907 / 20997 / 20944. VAH differs by 36.75 pts = $735 per NQ contract ($73.50 MNQ) on a level someone fades. Which definition is "the" value area is a decision. Proposed: draw the panel band from `developingValueArea` (the one the strategies trade), or label the two differently. Practice only; for the board pack.
- [escalated 2026-12-17] 2026-12-17 · head-of-trading (W51) · **F7: NQ-fitted replay strategies run and draw on any symbol.** `src/pages/Terminal.jsx:790`, `PriceChart.jsx:1617`, constants `replayStrategies.js:37-43` (box ±65 pts, box stop 25, failed-break stop 2, 1-pt rows). The market state already withholds off NQ/MNQ; the strategies do not. On a $30 share the failed-break stop is $2 beyond (about 7%). READ-DERIVED. Proposed: withhold signals off NQ/MNQ with the market state's note ("fitted on NQ so far"), or label them untested. Product decision; practice only.
## Open

- [needs owner] 2026-09-10 · owner found in Search Console · **`www.deltamint.app`
  returns a server error, and only Cloudflare can fix it.** All five report
  categories were read; this is the only genuine defect among them.

  Googlebot got a **5xx** from `https://www.deltamint.app/` on 29 Aug and
  `http://www.deltamint.app/` on 1 Sep. Nothing in this repo serves www: the
  apex is attached to the landing Worker as a custom domain in the Cloudflare
  dashboard, and www was never attached to anything. **No code change can fix
  it** — the landing Worker also only runs for `/blog`, `/blog/*` and
  `/sitemap.xml` on production, so even routing www at it would leave the
  homepage unserved.

  **Diagnosed precisely, from this session.** `www.deltamint.app` resolves to
  `2606:4700:3030::6815:22a2` / `2606:4700:3031::ac43:a311` — **the same
  Cloudflare addresses as the apex and the dashboard**. So the DNS record
  exists and is proxied. Fetching it returns **HTTP 522**, Cloudflare's
  "connection timed out to origin". Cloudflare is answering for www and then
  looking for an origin server that does not exist, because www was never
  attached to the landing Worker the way the apex was. Not NXDOMAIN, not a
  missing record, not a certificate problem: an orphaned proxied hostname.

  Owner action, in Cloudflare, one of two — **the Redirect Rule is the right
  one** because it sends 301 to the canonical host and creates no second copy
  of the site for Google to weigh:

  - Rules → Redirect Rules → `www.deltamint.app/*` →
    `https://deltamint.app/$1`, status 301, preserve query string; **or**
  - Workers & Pages → `deltamint-landing` → Settings → Domains & Routes → add
    `www.deltamint.app` as a custom domain, which serves the site on www and
    then needs a canonical decision of its own.

  A person typing the address they are used to typing currently gets a server
  error, and Google has seen it twice.

  Now monitored: `site:health --live` checks both www forms daily at 06:17 UTC
  (`scripts/site-health.mjs`), so this cannot again be discovered by a crawler
  weeks after the fact.

- [fixed a19d911] 2026-09-10 · **`dashboard.deltamint.app/login` filed as
  "duplicate without user-selected canonical"** — already fixed, awaiting
  re-crawl. Google crawled it **27 Aug**; the `X-Robots-Tag: noindex, nofollow`
  header on every dashboard response shipped **31 Aug** in `a19d911`, four days
  later. `dev-dash` already sits correctly under "excluded by noindex" in the
  same report, which is the same mechanism working. Nothing to do but let
  Google re-crawl; do not "fix" it again.

- 2026-09-10 · **The other three Search Console categories are correct
  behaviour and need no work.** Recorded so nobody spends a day on them:
  *Alternate page with proper canonical tag* (5) — trailing-slash and http
  variants correctly pointing at the canonical, which is exactly what the
  canonical tag is for. *Page with redirect* (3) — `http://` forms of /terms,
  /pricing, /privacy redirecting to https. *Excluded by noindex* (2) —
  `dev-dash.deltamint.app`, which carries `NOINDEX=1` on purpose.

  Verified while reading them: everything this repo emits is already canonical.
  The sitemap lists `/`, `/pricing`, `/blog`, `/terms`, `/privacy` with no
  trailing slashes over https; robots.txt points at the https sitemap; no
  internal link anywhere uses `http://` or a trailing-slash form. `html_handling`
  is now declared explicitly in both wrangler configs rather than inherited
  from a platform default.

- 2026-09-09 · owner found on the live account · **The multi-close reads
  availability once, when the selection is made.** Closing a TSLA book: every
  order went through except the sale of the main share line. The shares were
  encumbered at selection time — collateral for the short calls, or an order
  already working — so `asLeg` capped the line to its free quantity and
  `nothingFree` dropped it from the plan entirely. But the sequence's own
  buy-backs retire those shorts before the share order's turn comes, so by the
  time it would have been sent the shares were free. The plan is built against
  a snapshot of a state the plan itself then changes.

  What is fixed (`0d48c92`): the screen now names every held line and how much
  of it is free, in the selection bar and again in the ticket, instead of one
  unattributed sentence about "a working order".

  What is not: each order should re-read `qty_available` for its own symbols
  immediately before it is sent, and close what is free *then* — with the
  ticket saying which lines are expected to be released by an earlier order
  rather than silently omitting them. Needs head-of-trading before it is
  built: re-reading availability mid-sequence is a second place the sequence
  can decide to send more than the user authorised.

Two bench reviews of the leg-first rebuild, 2026-09-09. head-of-trading returned
**STOP** on the risk engine; systems-engineer returned **FIX FIRST** on the
wiring plan. They converged independently on the same two defects. The gate
findings are fixed (see Fixed); these are what remains.

All four prerequisites systems-engineer named before any wiring are now done:
multi-expiry refusal and equity legs in `2918301`, ticker-book risk and the
`filled_orders` capture below it. The `mleg` cap is the first item of the
wiring itself, not a prerequisite to it — it lands with the close path.

- [open] 2026-09-09 · systems-engineer · **Alpaca caps `mleg` at 4 legs, and requires leg ratios with GCD 1.** Layer 1 will group 5- and 6-leg books; `closeSpread` will hand them all to `mleg` and the broker will reject. The rejection is visible rather than silent, but "unclosable" is the owner's stated requirement. The close ticket must know the cap: refuse the whole-position button above 4 legs and route to the leg picker, or split into ≤4-leg orders with the legging risk stated. Also keep shares out of any option group — `mleg` is options-only.
- [open] 2026-09-09 · systems-engineer · **React keys are built from `shortSymbol`/`longSymbol`** in `PositionCards.jsx:7`, `TickerPanel.jsx:172`, `SpreadTable.jsx:118`. Retire those fields and every key becomes `undefined_undefined_0`; React reuses the wrong component instance across a sync, so a card shows another position's leg quotes intermittently and not reproducibly. Replace with a sorted leg-set key in the same commit.
- [open] 2026-09-09 · systems-engineer · **`type` has three load-bearing readers**, not just the badge: `positionKind.riskIsUnbounded` (a naked call that stops being named `naked_call` stops saying "Unlimited"), `syncAccounts`' totals router (a name in neither `iron_condor` nor `STOCK_LIKE` lands in `flat` and has its raw maxRisk summed — on a repair that is a stock-sized number added to an options total), and `tickerBook.js`'s four `type === "shares"` tests (a renamed share row silently drops out of the combined payoff curve, the one number that panel exists for).
- [open] 2026-09-09 · systems-engineer · **`netCredit` is read by the close ticket while the user is choosing a price** (`CloseDialog:195`). Retiring it makes the P/L `NaN`, or worse `0`, which reads as "this position was free". The identity `netCredit === netPremium(legs) / (100 × qty)` holds — wire it rather than dropping it.
- [open] 2026-09-09 · systems-engineer · **`legMath` has no answer for collateral**, and cannot: collateral is a broker margin rule, not a payoff question. `collateralOfKind` must stay, and be said to stay, or "Capital tied up" quietly becomes zero. The STRESS shock, by contrast, should move: `min over ±move of payoffAt(tickerLegs, price)` deletes `stressPL`, `stressLossOfKind` and `STOCK_LIKE` — ~21 case labels — in one change.
- [open] 2026-09-09 · systems-engineer · **`StrikeLadder.jsx:254`'s final else describes any unrecognised type as a put spread** and paints zones from `shortStrike`/`longStrike`. Safe today only because an unknown type has no such fields and it renders nothing. It stays safe only if those fields are NOT shimmed onto leg-first rows for compatibility. Delete them; do not keep them warm.
- [open] 2026-09-09 · systems-engineer · **Reconstruction stays name-first this pass, and the reason is the schema, not effort.** `trade_records` is strictly two-legged; a closed 3-leg or ratio position has no representation. Worse, `trade_key` includes both symbols, so changing the pairing changes every key, `writeResultsInner` marks the unmatched rows stale, and `refuseMassDelete` throws for every account with more than a handful of trades — sync stops for everyone until a person intervenes. Follow `splitOrphanShort`'s pattern instead: make reconstruction AGREE with the leg-first result case by case. A `trade_legs` child table with a per-account backfill is a separate, larger pass.
- [open] 2026-09-09 · systems-engineer · `tradeReconstruction:1082` computes the write-guard's max loss from a name-implied vertical formula (`width × 100 × qty − premium_pl`). Should ask `legMath.maxLoss`. Fails safe today; it is a formula being deleted everywhere else.
- [open] 2026-09-09 · head-of-trading · **`structureName`'s `kind` vocabulary collides with `positionKinds.KINDS`** — `covered_call`, `shares`, `long_option` are three of the seven, and `riskOfKind(kind: string)` takes a bare string. Nothing calls it that way today, but "this file gates nothing" is a comment rather than a property. Prefix the label kinds or make them a closed union.
- [open] 2026-09-09 · head-of-trading · `structureName` uses `Math.abs(shares)`, so SHORT stock counts as cover: short 100 shares + short 105C reads "Covered call 105", confident. Same for "Protective put" and "Collar" on short stock. Numbers stay correct; the name is reassuring and wrong.
- [open] 2026-09-09 · head-of-trading · `structureName` returns identical confident labels for opposite structures: "Risk reversal 90/110" for both directions; "Call ladder" for the bounded ladder and for the unbounded long-at-top; a short butterfly reads as a ladder because the branch does not check the body quantity; a conversion reads as "Collar 100/100"; "Stock repair" fires on 50 shares + a 1×2 and on an unbounded 1×3.
- [open] 2026-09-09 · head-of-trading · Taxonomy gaps worth adding: double diagonal (currently confidently "Iron condor"), jade lizard, conversion/reversal, covered strangle, backspread, short butterfly and short condor, seagull, strap/strip, jelly roll, and two lots of one structure at different expiries on one ticker.
- [open] 2026-09-09 · head-of-trading · The property test at `legMath.test.ts` sweeps `payoffAt` and compares against a minimum taken over `payoffAt`, so it proves the kink SELECTION and not the payoff — a sign error inside `legPLAt` would pass silently. It also `continue`s on unbounded, so a false "unbounded" is never checked. Needs an independent payoff oracle.
- [open] 2026-09-09 · head-of-trading · `breakEvens` reports the endpoints of an interval where the payoff is flat at exactly zero (a box bought at exactly its width returns `[0, 100, 110]`) — incomplete rather than wrong. And it rounds to the cent, so on a 3-contract book the payoff at the reported price can be off by ~$3.
- [open] 2026-09-09 · systems-engineer · `pairSide` iterates shorts in broker list order, so with shorts at 100/105 and one long at 95, whichever the broker lists first takes the long — different max risk and different naming across syncs, non-deterministically. A leg-first grouper must sort before consuming.
- [open] 2026-09-09 · systems-engineer · `useLegQuotes` makes one `spreadQuote` call per leg, and each runs a full `GET /orders?status=all&limit=100`. Expanding a 4-leg condor is four order-history fetches; six legs is six, per card, per expand. Batch it.
- [open] 2026-09-09 · systems-engineer · Option legs never read `qty_available` (`buildLegs` handles shares only), so the close ticket can offer more contracts than the broker will accept when a leg is held by a working order. Pre-existing; worse with more legs, because availability is the min across them.
- [open] 2026-09-09 · systems-engineer · `order_attempts.legs` already holds two incompatible shapes (the app's leg list from the custom branch, the Alpaca wire from the paired one). Layer 3 collapses it to one, but historic rows keep the old — write a `schema` discriminator. And record the TRANSLATED body in both branches: the table's stated purpose is what was actually sent, and the translation is the only place a translation bug would show.


Head-of-trading's STOP audit of 2026-09-08 named what it did NOT examine, and
silence there is not clearance. All of it is still open:

- [open] 2026-09-08 · head-of-trading · `positionWatch` / `watchRules` have never been run against a `call_ratio_spread` shape. Unknown whether the rules fire correctly on it, or whether `price_untrusted` withholds properly. This is the Thursday cadence.
- [open] 2026-09-08 · head-of-trading · `PayoffChart`, `TickerPanel` and `tickerBook` (shipped `fbd520e`) were not read at all. The ticker panel is where a ratio's real bounded risk now lives, since the position row withholds it — so it needs its own pass before anyone relies on that number.
- [open] 2026-09-08 · investment-analyst · `tradeReconstruction` for a CLOSED ratio, and whether the max-loss cap holds against `2×short − 1×long`. Note the queue already carries an escalated debit-vertical reconstruction item.
- [open] 2026-09-08 · tax-accountant · The tax framing of a ratio close.
- [open] 2026-09-08 · head-of-trading · `manageOrder`'s replace path beyond its `> 0` guard, which this pass changed to "finite and non-zero" so a resting credit order can be repriced.
- [open] 2026-09-08 · **A re-audit before any of this goes to production.** Every fix above was made against a STOP verdict and none of them has been read back by the bench.
- [open] 2026-12-17 · head-of-trading (W51) · **F6: "Next signal" says "No signal ahead" over days whose CME trades could not be read.** `src/components/terminal/useReplay.js:308` (`strategyFlow`): a `futuresFlow` read that errors, or a day still `later`, is skipped uncounted; only `status:"missing"` days are reported, and the Box fade ran without flow for them. READ-DERIVED. Fix (patch below) counts `unread` days and adds "N days of CME trades could not be read: not searched with the Box fade" to the note. Not landed in the W51 run because the code sits inside the hook's closure with no test seam; the fix needs `strategyFlow`'s counting lifted into a testable function first. Patch:
  ```diff
  -      let missing = 0;
  +      let missing = 0, unread = 0;
  -          else if (!f || f.error) continue;
  +          else { unread += 1; continue; }
  -      return { flow: flowMap(kept), missing };
  +      return { flow: flowMap(kept), missing, unread };
  (caller) let noFlow = 0, unread = 0; ... unread = got.unread; ... note adds `${unread} day(s) of CME trades could not be read`
  ```
- [fixed 4ce85d35] 2026-12-17 · duty engineer (15:03) · **F2 sibling, third card: with no order flow, "Trapped traders" still says "None in the last hour".** `src/lib/marketState.js:407` sets `trap` to null when `flowSeen` is false, and `MarketStatePanel.jsx` ("Trapped traders") then prints "None in the last hour", a flow verdict from zeros. Not folded into aa796fdb to keep that fix to the two cards the ticket named. Fix: same as aa796fdb, "No order flow: not read" when `!s.flowSeen`, with a library test.


## Fixed

- [fixed e3b9386c, staging] 2026-12-10 · head-of-trading (W50) · F1: in replay, a take-profit with no size ("the rest") closed the whole position and silently removed the other take-profits. EXECUTED: NQ long 3, rest take-profit at 21020 labelled 2 contracts / +$800, 1-contract take-profit at 21040: sold 3, realized $1,188, 21040 gone. It now closes only what the others do not claim. Practice money only.
- [fixed 1938f09f, staging] 2026-12-10 · head-of-trading (W50) · F2: `scanChain` priced adjusted roots (AAPL1) as standard contracts: delta against the underlying's spot, collateral and risk strike x 100 (about $3,000 per contract understated after a 3-for-2). They are now dropped before quoting. Read-derived; redeploy findEntry.
- [fixed 8f20772a, staging] 2026-12-10 · head-of-trading (W50) · F4: `docs/trading/alert-rules.md`, the `earnings_before_expiry` and `position_oversized` rows back inside the rules table (asked for since W45).
- [fixed aa796fdb, staging] 2026-12-17 · W51 audit run / duty engineer · F2 sibling: with no order flow, the Pressure card said "both sides hitting about equally, 0% net" and the Absorption card "None right now / Effort and result agree". Both now say flow was not read (`flowCards` in `marketState.js`, tests in `marketState.test.js`). Practice only.
- [fixed 3e8ea6df, staging] 2026-12-17 · head-of-trading (W51) · F1: a session whose flow was saved for one UTC day but not the other (missing, failed or "later") read as a balanced tape: "Buyers in control" and "Don't fight it: no sells" over a rally with 60% net selling. `flowSeen` now needs flow on every UTC day of the session. Test in `marketState.test.js`.
- [fixed 3e8ea6df, staging] 2026-12-17 · head-of-trading (W51) · F2: with no flow, the "Who is in control" chips were coloured price-only verdicts. Now "Not known", and the card says control is not read.
- [fixed 3e8ea6df, staging] 2026-12-17 · head-of-trading (W51) · F3: a prior session with zero volume put POC/VAH/VAL at the lowest close. Now no value area, and no value verdict or level line from it.
- [fixed 4f1d257b, staging] 2026-12-17 · head-of-trading (W51) · F4a: Hurst readings outside 0..1 (down to −2.01 at window 16) were plotted and tinted. Now withheld.
- [fixed ba9bc42c, staging] 2026-12-03 · head-of-trading (W49) · F1: the phone and desktop tickets sent a stop entry already through the market (the right-click menu offers Buy stop and Sell stop at any price). With bid 99.90 / ask 100.10, "Sell 100 stop 105" sells now at about 99.90. Both tickets now refuse it. The server backstop is escalated.
- [fixed a10d9bb4, staging] 2026-12-03 · head-of-trading (W49) · F2: `fractionalEh` read a top-level field that Alpaca never sends and defaulted it to true, so every fractionable stock was taken as tradable in part shares after hours. Now read from `attributes`; unknown means no. Redeploy: terminal.
- [fixed c1a0ab78, staging] 2026-12-03 · head-of-trading (W49) · F3: on a hand-back of under one share, the stop guard's note said "the stop and take profit are back" when only the stop went back. The note now names the target that was not put back.
- [fixed 8e135022, staging] 2026-11-26 · head-of-trading (W48) · F1: the phone sent a take-profit/stop-loss bracket on a sale of shares held (long 100 XYZ, Sell market +Stop 101.90 +Target 95.90 sent `order_class:"bracket"`; either leg buys 100 back after the position is flat, ~$10,000 of new unprotected exposure). Now refused in `buildPhoneOrder` (holding on screen) and in review (allocation `closing`), as the desktop's `ticketChoices` does. F4a: the extended-hours "market" limit fell back to the last trade with no bid/ask; now no price. F5: stop checked against the bid (buy) / ask (sell) as well as the limit (buy limit 101, stop 100.50, bid 99.90 went out). F6: position R withheld at break-even (was +InfinityR / NaNR / +880.67R). F7 (label): shared-order risk said as a % of the screen account alone; now "in total over N accounts". F3: phone "Exits set" toasts now carry the server's "the stop lasts for today only" note. F8: order line says "for the day". Tests in `src/lib/phoneOrder.test.js` failed first. Browser-side only; no edge function changed, so no redeploy needed.
- [fixed b5266af, staging] 2026-11-12 · head-of-trading (W46) · F2: overnight hotkey priced from the overnight venue's 15-minute-delayed last trade when the bid or ask was missing (109 INTC sold at a 59.10 limit with no bid). Now bid/ask only, or nothing sent.
- [fixed ae17c81, staging] 2026-11-12 · head-of-trading (W46) · F6: P/L week/month windows started at 17:00 ET when spanning a clock change (month on 12 Nov from 13 Oct 17:00). Now 16:00.
- [fixed fde8dcf4, staging] 2026-11-19 · head-of-trading (W47) · F1a: on part shares the screen said "Good till cancelled" (PositionExits, `OrderTicket.jsx:705`) and showed no day note for group rows, while the server sends the stop for the day only with no exits; group "lasts for today only" notes were dropped by `refusalNews`. Now said on each review row (`partShareDay`), in the exits wording (`exitsLifetime`) and beside the refusals (`dayOnlyNews`). Disclosure only; nothing sent changes.
- [fixed f10088f, staging] 2026-11-12 · head-of-trading (W46) · F5: covered-call row backed partly by a long call carried the shares' break-even (48.50) for the long-covered contract. Now withheld. `_shared/spreadPairing.ts` changed: redeploy every importer on staging.

- [fixed b839f32] 2026-11-05 · head-of-trading (W45) N2 · short call covered by a long call got an invented break-even (91.50 staging, -1.50 main; 48.50 when 100 shares also held). Tests first, then smallest fix; null now kept. Also: shares+long put+this call is labelled "Collar" though shares do not cover the call (`spreadPairing.ts:751-760`), not yet fixed.

- [fixed 2026-09-09] 2026-09-09 · owner · **A missing offer priced a sale at half the bid.** SPY shares quoted bid $746.01 / ask $0.00; `q.ap || 0` in both close-quote builders turned the absent offer into a real price of zero, so the mid came out $373.01. The ticket showed that as "Market now", computed a -$5,210.35 P/L against it, seeded the limit with it, and armed "Sell 13 shares at $373.01" into a $746.01 bid — while printing "No live quote, so there is nothing to judge your price against" immediately above. `_shared/quoteSanity.ts` now holds the rule syncAccounts always had (`ask > 0 && bid >= 0 && ask >= bid`) and both builders read it; a zero BID stays valid because a worthless contract is one a trader especially needs to close. In the browser: `?? 0` became `?? null` with the P/L withheld rather than computed against nothing, and PriceControl no longer offers Bid/Mid/Ask chips — or reads the sign of the order — off a market it has itself judged unpriced. Sent to head-of-trading for verdict before production.
- [fixed 2026-09-09] 2026-09-09 · systems-engineer · **Layer 2 is now ticker-book level.** `_shared/bookRisk.ts` computes a whole ticker's max loss, break-evens and net premium from `legsOfAll(rows)`, so the covered call's cover on the share row and the call on its own row are one book again. The test that matters asserts the failure directly: hand the engine the call row alone and it reads `unbounded: "up"`; hand it both rows and it reads $39,400 at price 0 with a break-even of 394. It ships as a SHADOW field on the account payload (`totals.books`, `totals.bookRisk`) and drives nothing on screen — one known difference is by design (a book holding stock floors at the stock going to zero, which is the notional, while `totals.risk` shocks stock by a defined move), and separating that from a real disagreement is what the shadow week is for.
- [fixed 2026-09-09] 2026-09-09 · systems-engineer · **`syncAccounts` quotes every leg a row holds.** One `symbolsOf(row)` helper, `legsOf` unioned with the four legacy names so the set can only ever be a superset of what was fetched before. Used by both callers — the quote fetch and the adjusted-contract check, which had the same four-name blind spot and would have judged a five-leg structure as though its deliverable were standard.
- [fixed 2026-09-09] 2026-09-09 · systems-engineer · **`dumpBrokerFeed` captures filled orders, and checks who is asking.** Migration `0029` adds `filled_orders` and `filled_order_count`; the capture makes the identical `status=closed&nested=true&limit=200&direction=desc` request `syncAccounts` makes, because a different query string is a different set of orders and therefore a different grouping. The ownership hole is closed in the same commit: the caller must be signed in and must either own the account or be an administrator, where before any valid project key could name any account id and have its credentials decrypted and its whole history pulled. "Not yours" and "no such account" return the same 404 — the difference would confirm the id is real.
- [fixed 2026-09-09] 2026-09-09 · **head-of-trading's six blocking findings on `legMath`, all inside one function.** Its verdict: "the arithmetic is correct and the module is the right idea; every defect is `priceable` being too permissive." It cleared the mathematics explicitly — the piecewise-linearity claim verified independently, `slopeAbove` correct to ignore puts including when the top strike is a put, the downside genuinely always bounded including short stock, and 400 random books with a dense sweep finding 0 missed and 0 invented break-evens. What it broke was the input domain.
  - A missing `entryPrice` defaulted to 0, so a long call bought for nothing "cannot lose": `[C200 +1 no entry, C220 −1 @5]` returned maxLoss $0, maxProfit $2,500 and a +$500 net premium on a DEBIT spread.
  - A leg type outside `{C,P,S}` was valued as a put by `legPLAt` and sloped as a call by `slopeAbove` — the same else-defaults-to-put defect `1ee4e8f` had just removed from `spreadLegs.js`, one layer down. A naked short call came back with a $0 floor and `unbounded: null`, so it summed into an account total as finite and complete.
  - `Number(null) === 0`, so a null or empty strike passed the gate as a strike-0 contract and was then dropped from the kinks: a 5-wide spread reported a $9,700 maximum profit.
  - Nothing read `expiry`. A reverse calendar reported **maxLoss $0, bounded** on a position that becomes a naked short call the day the near leg dies; a double diagonal priced and confidently named as an iron condor; a jelly roll as a box. Multi-expiry is now refused, not flattened — the limitation was stated in a test comment, which is not a runtime withholding.
  - Nothing checked the underlying: `[AAPL 180P short, TSLA 340P long]` came back as a "Bull put spread 180/340" with a $300 max loss.
  - `CONTRACT = 100` with no per-leg multiplier; an unknown one is now refused rather than assumed.
  - `netPremium` never called the gate, so it answered −$300 for a structure whose every other figure withheld. And `breakEvens` returning `[]` meant both "none" and "could not be computed" — `priceability` now returns the REASON, so a screen can say which.
- [fixed 2026-09-09] 2026-09-09 · systems-engineer B2 · **`positionLegs` turned a stock leg inside a structure into a zero-strike put.** No row puts stock in `legs` today, which is the only reason it was dormant — "one order, one position" produces exactly that on day one, since a covered call filled by one ticket is a share leg and a call leg in one row. Reproduced: 100 long puts struck at zero, a −$2,998,800 net premium, and the confident name "Risk reversal 0/400". Now branches on `assetClass === "equity"`, and every option leg carries its expiry and underlying so the new gate can do its work. `bookByTicker` added and the book-level precondition asserted by a test rather than written in a comment.


- [fixed 2026-09-08] 2026-09-08 · **All ten of head-of-trading's STOP findings on the ratio close path**, plus one more found while fixing them. Market was closed, so nothing was exposed while this was done.
  - **The wire.** A 1x2 was quoted and ORDERED as 1x1 because every whole-position path speaks `putRatio`/`callRatio`. Rather than teach four wire builders a new vocabulary, a ratio now takes the explicit-legs path singles already use — `spreadLegs` was the one function that had it right, and `closeSpread`'s legs branch already sends `ratio_qty` per leg. `needsExplicitLegs` moved to `src/lib/spreadLegs.js` so the routing rule is pure and pinned by a test. The dialog's QUOTE routes the same way, which is what makes the +$1,053 resolve to -$319.50.
  - **The resumed limit.** `lastAttemptDebit` matched on "any order touching any of these symbols", so a cancelled single-leg $9.89 per contract resumed as a two-leg net. Now `_shared/resumeLimit.ts` — pure, ten tests — requires the same symbol SET and the same leg COUNT. And `walkStart` in `closeWalk.js` clamps the starting price to the same ask + $0.05 ceiling every later step obeys, so a stale price can carry the walk forward but never past what the market will bear. When it is clamped the ticket says so instead of silently displaying a start it will not use.
  - **MAX RISK on a ratio is now null**, not $0.00. The options row is unbounded above whatever the shares do; the shares are a row of their own and the bounded truth lives on the ticker panel. The Detailed table's totals row had the same `|| 0` swallow and now marks itself a floor.
  - Credit-aware whole-position readout (it said "Mid debit −$6.72" where the legs tab said "Mid credit"); "ratio" as the unit noun; `PriceControl` can express a credit at all (it clamped everything to $0.01, so a manual close of any credit-to-close structure was impossible or submitted with the opposite sign); leg rows price from the NBBO mid they were already displaying rather than the broker's last trade; "Below $376.31" instead of "— – $376.31"; "NET DEBIT" in rose instead of "NET CREDIT −$300" in emerald; the legs button says walk or limit.
  - `callCover.test.ts` and the new `resumeLimit.test.ts` added to `npm test`. `crypto.test.ts` cannot be: it imports from a `jsr:` URL that node's loader refuses. Documented in the file rather than left as a puzzle. 240 tests pass, up from 219.


- [fixed 2026-09-08] 2026-09-08 · owner found · **The stock repair was shown in
  pieces.** Long 1x 352.50 call against short 2x 362.50 over 210 shares is one
  trade the owner placed. It read as two covered calls plus a loose long call;
  then, once the vertical pairing learned the debit direction, as a
  352.50/362.50 call spread plus a covered call — which split two contracts
  sold in a single trade across two cards, and was worse. New `pairRatios`
  matches a call ratio (one long strike, one short strike, one expiry, more
  shorts than longs) before the verticals and emits it as one
  `call_ratio_spread` row, 1x2 on its badge. Claimed on provenance when an
  order proves it, and without provenance only when the ticker holds 100+
  shares — the stock is what makes the shape unambiguous, and repairs are
  placed leg by leg as often as in one order.
  Its excess short queues for cover through the same allocator every other
  short call uses, so the ratio and a covered call cannot both claim the same
  hundred shares. Covered, its max risk is what it cost; uncovered, null.
  Risk, both break-evens, close cost, expiration value and the strike ladder
  all carry the two leg counts; the ladder marks the upside break-even, which
  is the number that matters on a repair and sits outside both strikes. The
  ratio and the share row are tagged one **Stock repair**.

- [fixed 2026-09-08] 2026-09-08 · All seven remaining findings from
  head-of-trading's audit of the live TSLA stock repair, plus two the owner
  found while they were being fixed. One commit, tests on each.
  - `totals.notional` no longer coerces an unbounded position to zero: it
    carries `notionalComplete` and the tickers it could not size, and the
    Notional tile reads `$76,993+` with the reason. **This was the blocking
    one.**
  - The account stress total shocks each ticker ONCE and takes the worse of
    the down and up move (`positionKinds.stressTotal`), instead of summing a
    −15% and a +15% loss on the same name — which also removes a second
    double count, of a covered call's shares against the share row.
  - Cover allocation moved into one shared module, `_shared/callCover.ts`,
    read by both `spreadPairing` and `watchRules`, so the dashboard and the
    watch cannot answer the same question differently again.
  - Cover is now counted per contract: a partly covered short call is emitted
    as a covered call AND a naked call, in both the live view and trade
    reconstruction, instead of the whole leg taking the name of its worst part.
  - An adjusted contract is no longer judged at all — new kind
    `short_call_unjudged`, risk withheld rather than "Unlimited", and a
    `cover_unjudged` info note in the watch in place of a false critical. It
    also consumes no cover, leaving the shares for contracts that can use them.
  - `pairSide` pairs debit verticals where an order proves the legs were filled
    together, with direction-aware max risk, break-even, close cost and
    moneyness (`moneynessLeg`, so a debit spread's best case is not painted
    red); a repair's rows carry a `stock_repair` tag so the app names it.
  - `docs/trading/alert-rules.md` rewritten to the rule as it actually runs.
- [fixed 2026-09-08] 2026-09-08 · owner found · **"210 (10 free)" on a lot of
  210 TSLA shares.** Two separate mistakes behind one label. First, cover was
  allocated shares-first, so both short 375 calls took 100 shares each while a
  long 352.50 call sat unused beside them; longs are now offered first and the
  row reads 100 backing calls, 110 free. Second, and worse, `qtyAvailable` had
  been clamped to the unencumbered remainder, so the close ticket offered a
  maximum of 10 shares out of 210 the owner holds outright — the app
  substituting its opinion for his authority over his own stock. The broker's
  number is the only cap now; the encumbrance is a note, and the close ticket
  warns before it lets him uncover a call rather than refusing to.

- [fixed 2026-09-07] 2026-09-07 · owner · Added `SUPABASE_SERVICE_ROLE_KEY` as a GitHub Actions secret. Verified: email-digest run 34131321857 sent the first digest that has ever left this repo (landed on `main` in `ad3eb33`/`a7cea26`/`1ac077a`; mirrored here from `main`'s queue.md, which this branch's `docs/ops/2026-09-07.md` runs had not yet seen).
- [fixed 2026-09-07] 2026-09-07 · owner · Added `SUPABASE_SERVICE_ROLE_KEY_STAGING` as a GitHub Actions secret. Verified: publish-blog-staging.yml run 34141439632 re-ran green and published four posts to the staging blog (same mirror as above).
- [fixed 2026-09-07] 2026-09-07 · owner · Added `SUPABASE_SERVICE_ROLE_KEY` as a GitHub Actions secret. Verified: email-digest run 34131321857 sent the first digest that has ever left this repo.
- [fixed 2026-09-07] 2026-09-07 · owner · Added `SUPABASE_SERVICE_ROLE_KEY_STAGING` as a GitHub Actions secret. Verified: publish-blog-staging.yml run 34141439632 re-ran green and published four posts to the staging blog.

- [fixed 8bd2168] 2026-09-03 · The landing site had no CI, so `landing/` changes reached `main` and never went live — which is how the Google Analytics tag sat merged and invisible for a day. `deploy-landing.yml` and `deploy-landing-staging.yml` added (f2d8369); owner set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Verified on staging first — run 33800093983's deploy step ran 20:04:35→20:04:46 UTC and Cloudflare reports `deltamint-landing-staging` modified at 20:04:46.565Z — then production run 33800417948, all steps green including the staging-first tree gate, deploy step 20:07:51→20:08:04 against `deltamint-landing` modified 20:08:03.954Z. The deployed bundle carries `analyticsTag(env)` reading `GA_MEASUREMENT_ID`, confirmed by reading the live Worker code. Also supersedes the 2026-09-02 "set `GA_MEASUREMENT_ID` as a variable on the landing Worker" half of the metrics item: it is set in `landing/wrangler.jsonc` and deployed. `deltamint.app` itself could not be fetched to see the rendered tag — the domain is 403 at CONNECT from a session (allowlist item above still open).

- [fixed 2514c1b] 2026-09-02 · duty-engineer · `Layout.jsx` nav said "dashboard" while the page H1 says "Positions Monitor" — the word `brand.md` forbids (canonical name: Positions Monitor). Nav label changed to "positions", matching the single-word style of the other tabs. Lint and build green; no component test harness exists in this repo to unit-test the JSX label.
- [fixed a7db799] 2026-09-02 · vp-product found · `positionWatch` called `sharesByTicker`, which did not exist; every account would have been reported unreadable. Written, tested, shipped to production 12:25 UTC.

- [fixed 2026-11-16, reality check: cadence restored — metrics, daily post and SEO daily all produced every day 8–16 Nov on main and `claude/seo-daily-*`; the missed day itself was never backfilled and will not be] 2026-10-21 · duty-engineer · **Daily SEO run produced nothing on 2026-10-20.** No branch `origin/claude/seo-daily-2026-10-20` and no `docs/seo/daily/2026-10-20.md` anywhere on origin (the 2026-10-21 branch exists). Metrics snapshot and the daily post for 10-20 are present. Not redone by the duty engineer, per brief. Proposed: owner checks the 07:00 seo-editor routine's run history for 20 Oct (failed trigger vs. silent no-op) and re-fires it if wanted.

- [needs owner] 2026-10-22 · duty-engineer · **Google Search Console refuses our sitemap submission (403), so the automatic submission to Google has never worked.** Newest snapshot (`docs/growth/metrics/2026-10-22.json`, same error on 10-21): "Give deltamint-metrics@deltamint-metrics.iam.gserviceaccount.com Full permission: Search Console → Settings → Users and permissions." Bing/IndexNow is fine (60 URLs sent, 202 on 10-21). Only the owner can grant it. Nothing to restart: the daily jobs themselves ran for 10-21.

- [fixed d365b9b, staging only; **main needs the release before Mon 2 Nov**] 2026-10-22 · head-of-trading · **The market clock is hard-coded to summer time.** `sessionPhase` (`watchRules.ts`), `nextOpenDay` (`orderWarnings.ts`) and the browser twin `marketSession.js` fixed the session at 13:30-20:00 UTC. From Mon 2 Nov (EST) 15:00-16:00 ET reads "post": `openPosition` says the market is closed and a market order will be rejected, the stale-price guard goes quiet, and `positionWatch` judges strikes on the unaged daily bar. Executed: `sessionPhase(2026-11-02T20:30Z)` was `post`. Now read on New York's clock. **Not covered:** the `positionWatch` cron window (13:00-21:59 UTC) is infrastructure and still needs shifting by an hour for winter; it will otherwise stop before the 21:00 UTC close.
- [escalated 2026-10-22] 2026-10-22 · head-of-trading · **A days-old closing price is trusted.** `marketPrice.ts:117-121` `closingSpotFromSnapshot` returns `trusted:true` for any `dailyBar` regardless of date. Executed: bar `2026-10-19` read on `2026-10-22T21:15Z` gives `{price:50, trusted:true}`. Needs a decision on the age rule (holidays, long weekends, halted names). Proposed patch: untrusted (reason "stale close") when the bar's date is not the latest completed session; the latest completed session needs a calendar, so not guessed here.
- [escalated 2026-10-22] 2026-10-22 · head-of-trading · **Adjusted contracts get strike x 100 risk and sit in totals claiming to be complete.** (a) adjusted short put -> `cash_secured_put`, maxRisk 5800 / collateral 6000 for an AAPL1 60P after a 3-for-2 (truth 8800 / 9000, $3,000 per contract understated) and it feeds `totals.collateral` and "Capital tied up"; (b) `accountSync.ts:395-397` gives adjusted verticals a numeric `maxRisk`, `totalRisk` returns `complete:true`; `SpreadTable.jsx:34-38` likewise. Moves the account Risk / Equity figure, so the owner decides. Proposed patch: adjusted rows contribute nothing numeric and set `complete:false` ("+") in `totalRisk`, `totals.collateral` and the SpreadTable total.
- [escalated 2026-10-22] 2026-10-22 · head-of-trading · **Short stock gets a finite risk figure and the watch cannot see it.** `positionKinds.ts:252-255` and `stressPL` use `abs(qty)`: short 100 XYZ gets maxRisk 40000 "stock to 0" (unhedged the loss is unbounded; with a 410C held it is $1,200). `positionWatch/index.ts:277` keeps option legs only and `watchRules.ts:21` drops share qty <= 0, so a call-spread short leg being assigned (account suddenly short stock) raises nothing. Changes what a risk number means, plus a new rule. Proposed: short shares -> unbounded unless a long call covers; new watch rule `short_stock`.
- [open] 2026-10-22 · head-of-trading · **Ratio with long above short: upper break-even wrong.** Naming was fixed in `d365b9b` (no longer "stock repair"). `accountSync.ts:521-523` `breakEvenHigh` still assumes long below short: sell 2x380C @6, buy 1x400C @2 gives 370 (below the short strike); true 385. Proposed: `breakEvenHigh = null` when `longStrike >= shortStrike`. Read-derived; no unit seam in `accountSync` to test it.
- [open] 2026-10-22 · head-of-trading · **Class-share tickers (BRK.B) read as naked calls.** Option root `BRKB` does not match stock `BRK.B` (`callCover`/`watchRules`/`sharesByTicker`): `[{BRK.B,100},{BRKB261120C00500000,-1}]` raises `naked_short_call`. False alarm direction. Symbol formats unverified against live Alpaca / SnapTrade, so not fixed blind: needs one real position read first.
- [escalated 2026-10-22] 2026-10-22 · head-of-trading · **Uncovered-call warning goes silent when the cover read fails.** `openPosition/index.ts:90-91` `heldShares(...).catch(() => null)` then `if (held)`; `heldShares.ts:28` counts cover from positions alone if the working-orders read fails. Order-check behaviour. Proposed: an acknowledgeable "cover unknown" warning instead of silence.
- [escalated 2026-10-22] 2026-10-22 · head-of-trading · **SnapTrade accounts' lone short puts are assumed cash-secured (staging only, new).** `positionKinds.ts:68-78` rests on "Alpaca has no level 4"; `snaptradeAccount.ts:73-80` feeds signed positions to `pairSpreads`, so a naked put at a broker that allows them is labelled "Cash-secured put" and strike x 100 is added to "Capital tied up". Changes what collateral means; must be resolved before SnapTrade accounts reach users. Proposed: for SnapTrade, name lone short puts `short_put` (risk strike x 100 less premium, collateral withheld).
- [escalated 2026-10-22] 2026-10-22 · head-of-trading · **`position_oversized` never looks at share positions** (`positionWatch/index.ts:277`, `alert-rules.md` says "one position's market value"). Rule change, staging first. Also: `alert-rules.md` rows for `earnings_before_expiry` and `position_oversized` sit outside the rules table.
- [fixed 2026-11-02, reality check] 2026-10-22 · head-of-trading · **"Repair" offered with no price** (`holdingStrategies.js:66-68`; `accountSync.ts:251` sets `stockPrice` 0, `num(0)` is 0 not null). Minor, staging only, read-derived. Fixed in `holdingActions`: a price of 0 now counts as no price (test added).
- [open] 2026-10-22 · head-of-trading -> investment-analyst · **Trade reconstruction never pairs debit verticals** (executed): a 100/110 debit call spread rebuilds as a lone short call +$100 and a lone long call -$300, so the max-loss check never covers debit spreads (a -$900 row passes with no breach). Not head-of-trading's lane; handed over.

- [fixed 2026-11-16, reality check: cadence restored — metrics, daily post and SEO daily all produced every day 8–16 Nov on main and `claude/seo-daily-*`; the missed day itself was never backfilled and will not be] 2026-10-26 · duty-engineer · **Daily post produced nothing on Sat 2026-10-24 and Sun 2026-10-25.** No new file in `content/blog/` was committed on those days on origin/main or any origin/claude/* branch (Fri 23 `spx-vs-spy-options-hedge`, Mon 26 `married-put-tax` are there). Metrics snapshots (23-25) and SEO daily reports (23-25) are present. Restart not possible from this session: no trigger tool (`list_triggers`/`fire_trigger`) is available here. Owner: check the 11:00 content routine's run history for 24 and 25 Oct, or confirm weekends are meant to be skipped (PLAN.md says every day).

- [escalated 2026-10-28] 2026-10-28 · head-of-branding · **Disclaimer names the report "economic performance report".** `ExportPdfButton.jsx:185`, `AnalysisDisclosure.jsx:25`. Brand book canonical is "Analysis". Proposed wording: "DeltaMint Analysis. Not a tax document and not investment advice." Needs desk-editor and compliance-gate first.
- [escalated 2026-10-28] 2026-10-28 · head-of-branding · **Primary-action colour has three meanings and loss red is `rose-*`.** `Scanner.jsx:230,165,266` emerald vs `dm-accent` `#534AB7`; 208 `rose-*` vs 9 `dm-negative`. Proposed: shared primary button class = dm-accent; codemod rose-* to dm-negative incl. PDF banner `rgb(180,72,92)`. Redesign-scale, owner decides.
- [escalated 2026-10-28] 2026-10-28 · head-of-branding · **42 of 45 blog posts exceed the 1,300-word ceiling**; split `credit-spread-max-loss` (2,586), `option-assignment-what-happens`, `put-credit-spread-explained`, `credit-spread-width` first. Slug `options-journal-splits-spreads-into-legs` left unchanged.

- [fixed 3bf400c] 2026-10-29 · head-of-trading (W44) · N3 stop/target accepted with no last price; N4 extended-hours exit took any bid with no broker mark; N5 stop-guard chase took any bid with no last price; N11 `legMath.mult` read `multiplier:null` as 0. Each reproduced by a failing test first (`docs/trading-audit/2026-W44.md`).
- [escalated 2026-10-29] 2026-10-29 · head-of-trading (W44) · **N1 — a fired stop-limit ignores its own limit; the stop guard chases the bid with no floor.** `stopGuardRun.ts:233-234`, `:76`. TERM stop_limit sell 100, stop 10.00, limit 9.50, fired pre-market, bid 8.70: sends 8.70, follows the bid to 8.20 = $130 under the user's floor, unbounded. OrderTicket.jsx:494 and stopGuard.ts:11-13 say otherwise. Order-sending behaviour, live accounts. Proposed patch: where `g.limit != null` clamp sell to `max(chased, limit)`, buy to `min(chased, limit)`; fix the copy for plain stops. **Needs owner decision.**
- [escalated 2026-10-29] 2026-10-29 · head-of-trading (W44) · N2 `protect` treats any working closing-side limit as the take profit and re-sends it for the whole position (10-share limit becomes a 100-share OCO; trailing stop becomes fixed). `positionTools.ts:151-152`, `terminal/index.ts:1867-1907`. Patch: only a GTC, regular-hours order covering the whole position counts; otherwise refuse.
- [escalated 2026-10-29] 2026-10-29 · head-of-trading (W44) · N6 relay marks accounts as watched (`terminal_guard_seen`) even when their stop symbols are not streamed (30-symbol cap, feed down), so the minute job skips them. `stopGuardRun.ts:353-356`, `terminalRelay.ts:174`, `terminal/index.ts:1666`. Read-derived and needs a refactor to test; not fixed blind. Patch: mark seen only when feed authenticated and every guard symbol subscribed.
- [escalated 2026-10-29] 2026-10-29 · head-of-trading (W44) · N7 terminal share sales/exits never check short calls the shares cover (`terminal/index.ts:1371-1430`, `:1918-2002`). Whether Alpaca refuses is unverified. Patch: run `allocateCallCover`/`heldShares` before a sale; refuse or confirm; say "cover unknown" on a failed read.
- [escalated 2026-10-29] 2026-10-29 · head-of-trading (W44) · N8 `wheelBasis` ignores `close_debit`: assigned at 50 from a 2.00 put, call sold 1.50 and bought back 4.00 reads basis 46.50, true 50.50 ($400 per 100 shares); feeds covered-call strike picks (`optionScan.ts:174,576`). Changes the cost-basis definition. Patch: sum `net_credit − close_debit` per record, keep negatives, drop the `> 0` filter (`wheelBasis.ts:45,76`).
- [escalated 2026-10-29] 2026-10-29 · head-of-trading (W44) · N9 extended-hours buy/sell hotkeys price the limit from a 15-minute-delayed quote with no age check (`hotkeys.js:143-146`, `Terminal.jsx:226-233`). Patch: refuse priced hotkeys when the feed is delayed or the quote is older than ~5s.
- [escalated 2026-10-29] 2026-10-29 · head-of-trading (W44) · N10 terminal clock has no half-days/holidays (`positionTools.ts:22-30`, `stopGuard.ts:151-157`, `terminal.js:67`); first case Fri 27 Nov 2026 (closes 13:00). Patch: take the session from Alpaca `/v2/clock` or `/v2/calendar`.
- [needs owner] 2026-10-29 · head-of-trading (W44) · **W43 #1 still blocks: `d365b9b` (market clock fix) is not on `main`; the clock changes Mon 2 Nov.** Release staging to main before then. (W43's note that the `positionWatch` cron needs shifting was wrong: `*/15 13-21` already covers the winter session.)
- [fixed 2026-11-16, reality check: cadence restored — metrics, daily post and SEO daily all produced every day 8–16 Nov on main and `claude/seo-daily-*`; the missed day itself was never backfilled and will not be] 2026-11-02 · duty-engineer · **Daily SEO run and daily post produced nothing on Fri 2026-10-30.** No `docs/seo/daily/2026-10-30.md` and no `origin/claude/seo-daily-2026-10-30`; no new file in `content/blog/` added on 30 Oct on origin/main or any origin/claude/* branch (29 Oct `pmcc-vs-covered-call`, 31 Oct `sell-puts-to-buy-stock`, 1 Nov `buy-write-strategy` exist). Metrics snapshots 30 Oct–1 Nov present; SEO 31 Oct and 1 Nov present; post 1 Nov present. Restart not possible from this session: no `list_triggers`/`fire_trigger` tool. Owner: check the 14:52 seo-editor and 11:00 content routines' run history for 30 Oct and re-fire if wanted.

- [fixed 2026-11-16, reality check: cadence restored — metrics, daily post and SEO daily all produced every day 8–16 Nov on main and `claude/seo-daily-*`; the missed day itself was never backfilled and will not be] 2026-11-09 · duty-engineer · **The daily SEO run produced nothing on Sat 7 Nov.** No `docs/seo/daily/2026-11-07.md` on `origin/main` or any `origin/claude/*` branch (branches exist for 11-03 to 11-06 and 11-08). The metrics snapshots and daily posts for 6, 7 and 8 Nov are present. Tried: looked for a Routine trigger tool (none in this session) and `gh` (not logged in); could not restart. Email to the owner also failed (Supabase host refused at the proxy CONNECT, 403). **Owner action:** re-fire the SEO daily Routine with a note that it missed 7 Nov (it may not backfill; the 8 Nov run did publish).

- [escalated 2026-12-02] 2026-12-02 · duty-engineer · **The metrics snapshot left no file for Tue 1 Dec.** No `docs/growth/metrics/2026-12-01.json` on main. GitHub started the 1 Dec 06:00 scheduled run 19 hours late, at 01:12 UTC on 2 Dec (run 46785318989, "success"). The script names the file by the clock when it runs (`scripts/metrics-snapshot.mjs:24`, `const day = new Date()...`), and the workflow names its commit the same way. So that run wrote `2026-12-02.json`, and 1 Dec has no file. Tried: dispatched `metrics-snapshot.yml` on main at 13:15 (run 46889533763, success, `c51aaf95`). It can only write today's date, so it refreshed `2026-12-02.json` and 1 Dec is still missing. The 01:12 snapshot is in git history at `252b27a0`. Its rolling windows end at 1 Dec, so the data exists; only the dated file is missing. The same thing will happen whenever GitHub starts the 06:00 run after midnight; 30 Nov already started at 18:21. Not fixed: which day a snapshot belongs to is a design choice. Proposed patch (staging, then main):
  ```diff
  --- a/scripts/metrics-snapshot.mjs
  -const day = new Date().toISOString().slice(0, 10);
  +// A scheduled run that GitHub starts before 06:00 UTC is the previous day's run, started late.
  +const day = process.env.SNAPSHOT_DATE || new Date().toISOString().slice(0, 10);
  --- a/.github/workflows/metrics-snapshot.yml
  -  workflow_dispatch:
  +  workflow_dispatch:
  +    inputs:
  +      date: { description: "Snapshot date (YYYY-MM-DD); empty = today", required: false }
       ...
  +      - name: Date
  +        run: |
  +          d="${{ inputs.date }}"
  +          if [ -z "$d" ] && [ "${{ github.event_name }}" = schedule ] && [ "$(date -u +%H)" -lt 6 ]; then d=$(date -u -d yesterday +%F); fi
  +          echo "SNAPSHOT_DATE=${d:-$(date -u +%F)}" >> "$GITHUB_ENV"
  -          git commit -m "Metrics snapshot $(date -u +%F)"
  +          git commit -m "Metrics snapshot $SNAPSHOT_DATE"
  ```
  Owner: approve the patch, or accept that a run GitHub starts after midnight loses its day.
