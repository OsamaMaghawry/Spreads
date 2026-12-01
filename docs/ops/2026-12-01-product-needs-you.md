# Product, 1 Dec: pick the credit-spread desk as the first thing customers can buy

The app your customers use hasn't changed in 13 weeks. All of this week's engineering went into the private trading terminal, which now has order-flow charts too. My recommendation: make the **credit-spread desk** the first thing a stranger can pay for, and keep building the terminal alongside it.

## The one decision

**Name the first paid product. I recommend the credit-spread desk.** It's been open two weeks, and waiting is now costing more than picking wrong would. Four reasons:

- **It's what we already sell.** All 73 blog posts, the homepage and the pricing plan are about options. Nobody arriving from the blog is looking for stock order flow.
- **The live version is wrong today.** Production has used the summer market clock since 2 Nov, so its stale-price warning goes quiet from 3 to 4 pm New York every trading day. Releasing the desk fixes that for the four people already using it.
- **The release doesn't have to be all of staging.** We can ship the number fixes and whatever the release reviewer clears. The ~1,750 commits don't need to go out together.
- **The terminal isn't ready to sell.** It still has an open STOP from the trading audit and order questions you haven't answered. It now also pays for a live data feed that $29 a month was never meant to cover.

If you'd rather sell the terminal or futures practice first, just say so. I'll rewrite pricing and positioning for that market this week, and drop the desk proposal below.

## What shipped this week

- **To customers:** eight blog posts. No change to the app.
- **On staging (private, terminal only):** the phone layout and the audit's order-safety fixes, volume profile and VWAP, order flow from the tape, right-click menus, and an always-on paid data feed.

None of it touches the backlog.

## Backlog: 2 of 5 slots used, unchanged

1. **Decide what to release** (the decision above).
2. **Show the real cost of getting out of a spread on scanner results.** This is the AMD problem. It only matters if the desk is chosen. The test is still blocked, so one of these would unblock it:
   - one paper scan by you (about 10 minutes), or
   - an Alpaca paper data key in the scheduled environment, so I can run it myself.

No kills, and nothing new: no new user, signup, quote or screenshot came in this week.

## Pricing and competitors

- **Pricing:** no change. Paper stays free, Live stays $29 a month or $290 a year, and the nine decisions stand. One new fact: if the terminal becomes the product, its data feed is a running cost that has to sit under the price. The vendor's price isn't in the repo.
- **Competitors:** no change. Tiblio's and Puthouse's sites are still blocked from here.

## Nothing else needs you from product.
