# AGENTS.md

## Project Context

Spread Deck is an options credit-spread trading dashboard for Alpaca brokerage accounts. The frontend is a Vite + React SPA; the backend is Supabase (Postgres + Auth + Edge Functions).

Start with `README.md` for local setup and environment variables.

## Key Files

- `src/`: frontend application source.
- `src/lib/supabaseClient.js`: the Supabase client (auth, database).
- `src/lib/functions.js`: `invokeFunction()`, a thin wrapper around `supabase.functions.invoke()` used to call edge functions.
- `supabase/migrations/`: SQL schema and row-level security policies.
- `supabase/functions/`: Edge Functions — all Alpaca broker calls, option-chain scanning, and trade-history reconstruction live here, never in the frontend (they hold each account's Alpaca API secret).
- `.env.local`: local-only environment values (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`); never commit secrets.

## Working Notes

- `npm run dev` runs the frontend against whatever Supabase project is configured in `.env.local`.
- Edge function changes need `supabase functions deploy <name>` to take effect; schema changes need a new file in `supabase/migrations/` plus `supabase db push`.
- Each function is deployed as its own bundle with a copy of whatever it imports from `_shared/`, so **a change to any file in `supabase/functions/_shared/` requires redeploying every function that imports it**, not just the one you edited. `supabase functions deploy` with no function name deploys all of them, which is the intended way to do this. Grep the importers before assuming a shared change is contained.
- Credentials are encrypted at rest by `_shared/crypto.ts` and the credential columns are revoked from the `authenticated` role (migration `0004`), so the browser cannot read or write them. Anything that needs to rewrite stored credentials belongs in an admin-only, idempotent maintenance function — see `migrateCredentials` — never in a request to users to re-enter their keys.
- Trading accounts and trade records are row-level-security scoped per `auth.uid()` — every table read/write from the frontend is implicitly scoped to the signed-in user, and edge functions load a trading account only after confirming it belongs to the caller (see `loadAccount` in `supabase/functions/_shared/alpaca.ts`).
- `docs/product-context.md` is the single current description of this product — architecture, brand, positioning and compliance in one file. Hand it to a model or a reviewer instead of explaining any of it from memory. It is **generated** by `npm run context`; never edit it directly, and CI fails when it no longer matches its sources (`npm run context:check`).
- Its judgement sections come from `docs/context/`: `brand.md` (colour, type, voice, naming), `positioning.md` (market, competitors, where the edge is), `compliance.md` (broker approval and the rules it imposes). **These are the source of truth, not the code** — when `brand.md` and the stylesheets disagree, the stylesheets are wrong. Change identity or strategy there, then apply it.
- Each edge function's describing comment feeds that file, so give a new function a one-sentence `//` summary above `Deno.serve`.
- Run the relevant checks from `package.json` before finishing code changes.
- **Market data lives in the private repo `OsamaMaghawry/market-data`** (cloned at `/home/user/market-data`, partial clone: files download on demand). Look there before buying or downloading anything, and add what is bought there so it is never paid for twice. It holds, among others: `databento/GLBX_NQ_trades/<YYYY-MM>/NQ_trades_<day>.dbn.zst` (raw CME NQ trades, every trade, 1 Jun to 4 Dec 2026; no files for 4 and 11 Oct), `databento/GLBX_NQ_ohlcv1m`, `deltamint/futures_flow/NQ` (the kept minute flow), `eodhd_cache/` (daily and 1-minute US stock bars, news), `daily_us`, `breadth`, `intraday_1m`. Research data goes only there, never in this public repo.

## Alpaca OAuth

**The authorization disclosure is shown in DeltaMint, before the redirect.**
Connect opens `AlpacaConnectConsent` — Alpaca's disclosure text, Deny and
Allow — and only Allow calls `startAlpacaOAuth({ acknowledged: true })`, which
throws without it. Alpaca's own "Authorize <app>" page follows as usual.

This reverses an earlier rule. On 27 Aug the modal was removed on the reading
that Alpaca's page *was* the disclosure the DDQ (v3, page 3) meant. Alpaca's
compliance team, reviewing the application, then set as a condition:
*"Confirm authorization disclosure is shown in DeltaMint UI before Alpaca
redirect (video starts at Alpaca auth page)."* The broker's reading of its own
requirement wins. Do not remove the modal, and do not add a Connect path that
skips it.

**`env` is deliberately not sent.** That parameter narrows Alpaca's consent
screen to only a live or only a paper account. Omitting it lists every account
the user has, live and paper, and lets them tick the ones they want — which is
the only way to authorize more than one. Which accounts to connect is the user's
choice at the moment of connecting, not a build-time setting.

**The redirect URI is configuration, never derived.** Alpaca's spec: *"It must
match one of the whitelisted redirect URIs for your application."* So it comes
from `VITE_ALPACA_OAUTH_REDIRECT_URI` per environment and must be registered on
the app. It was once `${window.location.origin}/oauth/callback`, which produced
a different URI on production, staging, localhost and every preview deploy.

Note what that change did and did not do: it made the value explicit and
checkable, but for any given environment the string it sends is the same one the
old code derived. It is a robustness fix, not a fix for a connection that is
already failing.

**Approval is not required to connect.** From the current docs: *"By default
once you have a valid client_id and client_secret, any paper account and the
live account associated with the OAuth Client will be available to connect to
your app."* Compliance approval governs going live on the Connect platform, not
whether the authorize flow runs. Do not diagnose an OAuth failure as "waiting
for approval" — that was asserted repeatedly here and was wrong every time.

`status` and `live_trading_approved` are **separate fields** on the client
record (see `reference/getoauthclient`): `status` is `ACTIVE` or `DISABLED`,
approval is its own boolean. A client can be unapproved and still `ACTIVE`.

The authorize page's failing call is documented as returning 401 for *"Client
does not exist or you do not have access to the client."*

**The cause, when this happened: the app's "Publish" toggle was off.** Turning
it on in the Alpaca Connect settings made the consent screen render immediately,
with nothing else changed. Publish is a switch on the app, separate from
Compliance approval and separate from `live_trading_approved`.

**So check Publish first.** An `invalid_client` here says nothing about the
request. Every parameter was eliminated by experiment over several hours while
the actual cause sat in a dashboard toggle nobody had looked at — because the
values that can be tested from a terminal got tested, and the one that had to be
read off a screen did not. Ask for the app's Publish state before touching a
single parameter.

The parameter eliminations below are kept only so they are not repeated:

- The page is a JavaScript shell. The real failure is `POST
  app.alpaca.markets/api/v1/oauth/client` → `401 {"code":40110000,"message":
  "invalid_client"}`. Everything else on that page returns 200, so the session
  is fine.
- `40110000` is generic. The token endpoint returns the identical code for a
  client id that cannot exist, for a third party's real client id, and for ours
  — so it says "client rejected" and nothing more specific.
- It is not the scopes. Authorizing with no `scope` parameter at all, and with
  read-only `scope=data`, both fail identically.
- It is not the request. Ours is byte-identical in shape to a working app's:
  same endpoint, same five parameters, same order, same encoding.

- It is not the `env` parameter: `env=live`, `env=paper` and omitting it all
  fail identically.

None of them was the cause. Publish was.

The DDQ asks for *"a short video **or screenshots**"* of a user connecting, so
screenshots of the flow are an accepted substitute if a recording is not
possible.

Do not be misled by the archived `alpacahq/alpaca-docs` repo, which says *"Live
trading is allowed for the app developer user without approval"*. That describes
the **older** "OAuth Apps" system at `/brokerage/apps/manage`. **Alpaca Connect**
(`/connect`) is a different, newer system with different rules, and it is the one
in use. The archived protocol reference — parameters, scopes, token exchange —
still matches the current OAS spec and is fine; its rules and dashboard paths are
not.

**Where the app lives.** `app.alpaca.markets/connect`, an individual app at
`app.alpaca.markets/connect/edit/<client_id>`. Several redirect URIs are allowed
per app, via "+ Add new redirect URI", so one app can serve production and
staging.

Each environment also needs `ALPACA_OAUTH_CLIENT_ID` and
`ALPACA_OAUTH_CLIENT_SECRET` set as Supabase secrets on its own project — the
browser's `VITE_ALPACA_OAUTH_CLIENT_ID` only covers the authorize step, and the
token exchange after Allow fails without them.

**Diagnosing "Client authentication failed due to unknown client".** Alpaca
returns it for a client id it cannot resolve *and* for a redirect URI that is
not whitelisted, on their domain, naming neither. Discriminate by sending the
same client id with a deliberately bogus redirect URI: a *different* error means
the client resolves and the real redirect URI is not whitelisted; the *same*
error means the client itself is not being found — disabled, deleted, or a
different id than the one in `.env`.

**Brand rules (DDQ page 1 and 4).** Alpaca's name must not appear on the
marketing site except when showing brokerage integration partners — the
homepage broker card is that exception. Use "link your brokerage account"
elsewhere. Never imply DeltaMint is a broker-dealer or give investment advice.

## Generated brand and legal assets: never edit by hand

`landing/public/assets/og-card.png` (the image every shared link shows) and the
PDF copies of the Terms and Privacy Policy in `docs/legal/deliverables/` are
**generated**, from the homepage and the legal pages respectively:

- `npm run og:card` after changing the homepage `<title>`, meta description,
  logo or brand colours.
- `npm run legal:pdf` after editing `landing/public/terms` or `privacy`, or the
  unpublished pricing schedule in `docs/legal/pricing/` (which must change
  whenever the prices in `src/pages/Billing.jsx` or the Stripe checkout do).

`npm run content:check` (run before every site deploy) fails if either is out
of date or was replaced by hand, and names the command. It also fails on
**retired wording** — old taglines and product descriptions listed in
`RETIRED` in `scripts/content-check.mjs`. When DeltaMint's description or
tagline changes, add the old one there in the same commit, so it cannot come
back on any page, email or the terms.

## Market prices: one source, and it says where it came from

Every price the product shows or acts on comes from `_shared/marketPrice.ts`
(stocks) or `_shared/alpaca.ts`'s `getOptionQuotes` (options). **Do not add a
second way to price something.** Two existed once, with opposite field
priorities, and the dashboard and the trade dialog showed a $9 difference for
one stock at one moment — a scan built on $363.54 sold a JPM short put that was
actually in the money at $354.33.

Rules that keep that from coming back:

- **A midpoint is a calculation; a trade is a fact.** The last print leads. A
  quote mid is used only when it corroborates the print or when there is no
  print at all, and never when the quote is crossed or wide.
- **Two sources disagreeing means the price is unknown.** Return it untrusted
  rather than picking one. The scanner refuses; the dashboard labels.
- **Never return a number without its provenance.** `{ price, source, asOf,
  trusted }`, and the UI shows it. Silently substituting a bad number is how
  both incidents reached the screen looking authoritative.
- **A delta target cannot validate a spot price.** `optionDelta` back-solves
  implied vol from the option's own mid, so a wrong spot is absorbed into an
  absurd vol and the delta still looks sane. Guards must sit on spot itself.
- **Put-call parity is the only independent witness.** When both chains are in
  hand it costs nothing — the options market had the JPM price right the whole
  time.
- **A scan result is a proposal, not a price.** `openPosition` re-checks spot
  and the short strikes at submit and returns 409 if the market has moved.

Tests: `marketPrice.test.ts` and `optionScan.test.ts`, both runnable under Node.

## The Claude connector: its token reads, nothing else

`supabase/functions/mcp` is a read-only MCP server for Claude, signed in through
Supabase Auth's OAuth server (`docs/product/connector.md`).
The token Claude holds is an ordinary login token plus a `client_id` claim, so
read-only is kept by two rules that every change must respect:

- **Functions:** check callers with `requireUser` (or `requireAdmin`), which
  refuses connector tokens. A function that verifies a token any other way must
  apply `isConnectorToken` too; `connectorToken.test.ts` fails until it does.
- **Tables:** a migration that creates a table with RLS also adds its
  `connector_no_insert/update/delete` restrictive policies (copy them from
  migration 0058). The same test fails the build until it does. Do not write
  `drop policy if exists` for them: through Supabase's SQL endpoint that stalled
  until timeout.

Where people see it: the homepage section, `/connect` and the connector's
address (`<site>/mcp`, passed through to the function) on the marketing site,
and "Use with Claude" and a Dashboard card in the app. Each site passes `/mcp`
to its own project's function; `landing/src/connector.test.js` fails if the
two are ever crossed.

## Admin access

The first operator account is created in the Supabase dashboard, not by signing
up — `auth.users` rows are customers, and operating the product is a different
job from using it. `docs/admin-access.md` has the procedure and the reasoning;
read it before changing anything about who can reach `/admin`.

## Connecting a brokerage account: OAuth only

Customers connect through Alpaca's OAuth flow. There is no customer-facing path
for pasting a raw API key and secret into DeltaMint, and adding one back is not
a UI decision — asking someone to hand a third party their brokerage
credentials is the thing Alpaca Connect exists to replace.

Manual key entry survives as an operator tool: the `manual_api_keys` row in
`app_settings` (migration 0010), off by default, toggled in **Admin →
Settings**. Both halves are enforced in `saveAccount`, not in the browser — a
request carrying credentials is refused unless the caller passes `isAdminUser`
*and* the switch is on. A non-admin is refused either way, and the refusal says
the same thing whether the switch is on or off.

Renaming an account is never gated; the check is on credentials alone, so an
account keyed before the switch existed stays manageable by its owner.

The account form no longer edits the strategy client-order-id prefixes — that
UI is coming back in a different shape. The columns, `openPosition`'s tagging
and `tradeHistory`'s attribution are all untouched, and `saveAccount` writes
those two fields only when a caller actually sends them, so a rename cannot
wipe a stored prefix.

## The review bench: nothing on a money path ships unreviewed

Five specialist agents in `.claude/agents/` exist because a defect here is
somebody's account, not a rendering glitch. They report; they never edit and
never deploy.

| Agent | Owns |
| --- | --- |
| `agent-manager` | Commissions the others, reconciles verdicts, returns one decision. The release gate. |
| `systems-engineer` | Code and trading logic: order construction, pairing, risk and collateral math, data integrity |
| `investment-analyst` | Whether reported figures are true, complete and not misleading |
| `tax-accountant` | Records defensible at tax time; the line between reporting and tax advice |
| `desk-editor` | Technical truth of anything published — text and diagrams |

## The trading terminal: tested on paper, then live means all of it

The owner builds terminal features on paper accounts and moves to live when
he is satisfied. **When he says to activate live, every terminal feature that
works on paper works on his live accounts — nothing held back, nothing chosen
on his behalf.** Do not decide that one part (a guard, a watcher, an exit)
stays paper-only; if something truly cannot run on live, ask before shipping
without it. On 26 Oct live trading was turned on but the stop guard was left
on paper by the agent's own choice; on 27 Oct a live stop went unwatched
before the open and the owner was left unable to sell. His words: "When I say
activate on live meaning everything so far not to select on your own."

Limits he set himself still hold: his own live Alpaca accounts only (never
SnapTrade, never another person's live account). The $5,000 limit per live
order that opens or adds to a position was his too, and he removed it on
28 Oct ("Remove the 5k limit for live orders"): do not put a size cap back
without his say.

**Stops and take profits are Alpaca's own orders and nothing else** (30 Oct,
after a live AMZN stop the server fired before the open sent nothing: "It has
to be in the market not just WILL WHEN situation"). Every stop is a
stop-limit at Alpaca, alone or paired with its target as one-cancels-other,
sent the moment it is set. Alpaca triggers stops 9:30-16:00 New York only and
accepts nothing but limit orders outside those hours, so outside them a stop
waits; say so plainly. The server no longer fires stops or targets itself
(the relay watcher and the minute job's watch are off). Do not bring back any
server-side "fire when hit" exit without his say.

**Every terminal setting is kept with his account, never only in the
browser.** Anything he sets or picks (sizes, ticked accounts, layout,
filters, toggles) goes through `components/terminal/useAccountSetting.js` or
`lib/terminalPrefs.js` (table `terminal_prefs`). His words, 27 Oct, after
being asked: "I said before account not browsers. What am repeating my
self?" Only caches and notices already shown may stay in the browser.

## Publishing anything a stranger reads

**Every article, without exception, passes three reviews before it is
published: `desk-editor`, then `seo-editor`, then `compliance-gate`.** This is
not a per-article decision and it is never a question to put to the owner —
he has said so twice. A post that has not passed all three does not go to the
database, and "it is only a small change" is not an exemption.

The order matters. desk-editor settles what is TRUE (arithmetic, mechanics,
product claims). seo-editor settles how it is FOUND (title, slug, meta,
headings, links) and must not be allowed to bend a fact to reach a query.
compliance-gate is last because it judges the finished words, and its findings
are binding rather than advisory.

It earns its cost. On the three Options 101 posts, desk-editor found a call
described as worthless below its strike in a Key Takeaways box — contradicted
by the next post in the same series — and an expiry dated to a Saturday three
lines after the article said options expire on a Friday.

The same three run on marketing copy, landing pages and emails. Anything a
stranger reads.

Route through `agent-manager` before any production deploy touching orders,
positions, P/L, risk or stored records. Three rules it enforces and nobody
may quietly relax:

- **Migrations before code**, verified against the target database by
  listing them, not by trusting the branch.
- **Nothing rewrites a user's history unasked** — this is why the P/L
  reconstruction was held back from production (`c7829d8`): a routine sync
  rewrites closed trades whether or not a rebuild button is pressed.
- **An approval covers what was described when it was given.** If the branch
  carries more than that, the scope question goes back to the owner.
- **Every stored series is checked against a number we did not compute.**
  `account_equity_daily` holds the broker's own `equity` on the same row as
  our `performance`; `cash_flows` holds the deposits that separate them. A
  release that changes how any derived column is computed shows the
  reconciliation on a real account holding options across an expiry —
  Δ`performance` against Δ`equity` net of cash flows, over the week containing
  the expiry — and states the residual. "The tests pass" does not discharge
  this, and neither does a green deploy: the 12 September option-book defect
  was found by the account owner reading his broker statement, next to a
  stored row that carried the broker's own contradicting figure in the
  adjacent column.
- **Acceptance evidence on a stored series is a before/after count on a real
  account, not a test count.** How many days went null, and how far the
  reconciliation moved. A bench verdict cleared on fixtures alone is a
  verdict on the fixtures.

## Never put a prompt on the owner's screen

**Ask in text. Never with an interactive picker.**

A choice rendered as clickable options appears without warning, on top of
whatever the owner is doing. It arrived mid-sentence while he was typing
somewhere else, took a stray keystroke as an answer, and that "answer" deleted
files. He never read the question.

An answer collected that way is not consent, and work done on it has to be
undone. A question written as a sentence waits for a real reply and costs the
owner nothing if he ignores it.

So: no `AskUserQuestion`, no menus, no numbered choices demanding a selection.
Put the options in a paragraph, say which you would pick, and wait. If a
decision matters enough to interrupt for, it matters enough to be readable in
his own time.

This applies to every agent in `.claude/agents/` as well. An agent that wants a
decision returns the question to whoever commissioned it; it does not surface
one to the owner directly.

## Staging first, every time

This is now enforced, not trusted. `deploy-functions.yml` refuses to deploy
unless `supabase/functions` on the commit is byte-identical to the tree
`origin/staging` holds — production cannot run function code staging never ran.
The check is on content rather than branch topology, so a merge commit passes
and a bypass does not.

The other way round the rule was broken was not through git at all: a function
was deployed straight to the production project over MCP, and the repo was
edited afterwards to match what was already live. So
`mcp__Supabase__deploy_edge_function` and `mcp__Supabase__apply_migration` are
now `ask` rather than `allow` in `.claude/settings.json`. An agent must get the
owner's explicit approval before either project is touched, and a production
deploy is never something that happens quietly on the way to something else.


**Merge to `staging`, let it deploy, exercise the change there against real
data, and only then merge to `main`.**

Not because it is tidy. Because on 30 Aug a release that had been through five
adversarial review rounds went branch to `main` directly, and staging — which
was never consulted — held 187 trade records including the exact spread that
broke it. Two defects reached production that staging would have caught in
seconds:

- a merge resolved line by line produced a syntax error, and the deploy died
  after three functions had already shipped
- an invariant refused a real, already-verified result and stopped an account's
  history from ever writing

Both were visible the moment the code met real data. Neither was visible in a
test, a lint, or a review.

Exercising it means running the thing itself: sync the staging account, open the
page, confirm records were written. A green deploy is not verification.

No exceptions for "small", "urgent", "already reviewed" or "the fix for the last
deploy". That release was all four.

## The organisation

`docs/context/org.md` is the chart: sixteen agents, four departments, one
release gate, and the owner. Three rules from it bind every agent:

1. **Agents report to their head; heads report to the owner.** A question goes
   up one level, not to the owner's screen. Heads bring decisions to the Friday
   board pack unless waiting a week costs real money or users.
2. **WIP caps are binding.** Five open product proposals; three proposals per
   teardown; one growth play per week; one blocking list per release. A cap
   ignored is a brief to fix, not a judgement call.
3. **The owner approves production, spend, pricing, and anything a stranger
   will see.** No agent, head included, holds that authority.

## Nothing touches production without approval

**Ask the owner first, every time, before any action that reaches production.**
No exceptions for "additive", "safe", "reversible" or "prerequisite". That
judgement is not yours to make on someone else's live trading data.

This covers, at minimum:

- Applying a migration to the production Supabase project (`yecfbeohyakuoyczvdbj`) — including
  pure `add column` / `create table` / widened `check` changes
- Deploying production edge functions, or merging `staging` into `main` (that merge *is* a
  production deploy)
- Editing production data, settings, secrets, or Cloudflare production Worker config

Do the work on `staging`, get it verified, then **say what you want to run and
wait**. Preparing production ahead of time so the merge "just works" is exactly
the reasoning this rule exists to overrule: the ordering convenience is yours,
the risk is the owner's.

Applying a migration to the staging project, pushing to `staging` or to a
feature branch, and running local checks are all fine without asking.

## Deployment: staging before production

There are two environments, each with its own Supabase project and its own pair of Cloudflare Workers (app + landing site):

| | App | Landing | Supabase |
|---|---|---|---|
| Staging | `dev-dash.deltamint.app` | `dev-landing.deltamint.app` | "Spread Staging" (`wpwaomzgpbozzghohwmf`) |
| Production | the live app | the live marketing site | production project |

**The flow is one-directional, with a checkpoint, not a copy:**

1. Push code changes to the `staging` branch only. This deploys automatically to the two `dev-*.deltamint.app` URLs and to the staging Supabase project's edge functions (`.github/workflows/deploy-functions-staging.yml`, `.github/workflows/deploy-landing-staging.yml`).
2. Actually check the change on the `dev-*` URLs (or verify it another way — a build passing, a function log) before doing anything else.
3. Only after that checks out, merge `staging` into `main`. That merge is what deploys to production (`.github/workflows/deploy-functions.yml` for edge functions, `.github/workflows/deploy-landing.yml` for the landing site, Cloudflare Workers Builds for the app Worker).

**A merged commit is not evidence that anything is live.** This section used to say Cloudflare "promotes `main` pushes automatically" for both Workers, and that was never true of the landing site: until 3 Sep nothing deployed `landing/` at all, and the sentence above is what made a merged Google Analytics tag look shipped while `deltamint.app` carried no tag for a day. Read the deploy path, not the paragraph:

| What | Deployed by | Live when |
|---|---|---|
| Edge functions | `deploy-functions{,-staging}.yml` | the Actions run is green |
| Landing site | `deploy-landing{,-staging}.yml` | the Actions run is green |
| App Worker | Cloudflare Workers Builds (dashboard-side, not in this repo) | **unverified** — its build runs `wrangler versions upload`, which uploads a *preview* version and does not move production traffic. Whether something else promotes it is an open question; see `docs/ops/queue.md`. |

Both landing workflows skip with a notice, rather than fail, until the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets exist. A green run that says "Deploy skipped" has deployed nothing — check the step, not the tick.

**Never push a change to `main` and `staging` in the same step.** Landing both at once is not staging, it's just copying the same untested change to two places — it defeats the entire point of having a staging environment. If a fix is trivial and low-risk (a typo, a comment), say so and ask before skipping the staging checkpoint — don't skip it by default.

Config note: `wrangler.staging.jsonc` (app) and `landing/wrangler.staging.jsonc` (landing site) are separate files from their production `wrangler.jsonc` counterparts specifically so staging deploys under different Worker names (`spreads-staging`, `deltamint-landing-staging`) and never collide with production. `.env.staging` points frontend builds at the staging Supabase project; keep it out of sync with `.env.production` only where the environment genuinely differs (it should not share `CREDENTIAL_ENCRYPTION_KEY` with production, for instance).

A nightly GitHub Actions job (`nightly-backup.yml`) `pg_dump`s the **production** database and keeps 30 days of it as workflow artifacts — the only backup that exists, since the Supabase project is on the free plan (no PITR).

## Operations

- `docs/ops/access.md` says what a session can actually do — which hosts the proxy blocks, which connectors can write as opposed to only read, and which credential ships which target. **Read it before asking the owner for any credential**, along with the "Needs owner" list in `queue.md`, which may already record the request. Asking twice for something already written down is the failure it exists to prevent.
- `docs/ops/queue.md` is the ticket queue and `docs/ops/shipped.md` the ledger of what reached `main`. A finding on the money path is fixed on `staging` within a working hour or escalated the same run, never only reported. The hourly `duty-engineer` drains the queue; see `docs/ops/README.md`.
