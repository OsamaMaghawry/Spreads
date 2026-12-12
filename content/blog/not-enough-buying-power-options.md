---
title: "Not enough buying power for an options trade: why the order is refused"
slug: not-enough-buying-power-options
excerpt: An options order refused for buying power is usually refused for what the account already holds or has working, and one hypothetical account tries five orders against the same free balance.
meta_description: "Not enough buying power for an options trade? What open shorts, working orders and legging in hold, and why even a buy to close can be refused."
search_title: "Not Enough Buying Power for Options? Why Orders Get Rejected"
author: Osama Safwat Maghawry
category: managing
series_order: 83
tags: buying power, options approval level, order rejected, credit spread, cash-secured put
---

An options order refused for **not enough buying power** is one the broker has checked against what the account can still commit and found short. The check runs before the order reaches the market, and it counts more than the cash balance: the collateral already held against open short options, the requirement of orders still working, and, in a cash account, whether the money has settled.

That is why a refusal often arrives in an account that looks well funded. This [after-the-fill](/blog/managing) post walks one hypothetical account through five orders and shows which are refused and why. It builds on [the options buying power requirement](/blog/options-buying-power-requirement), which sets out what each structure holds, and on [options approval levels](/blog/options-approval-levels), which covers the other check an order meets at entry.

**Key Takeaways:**

- **Buying power is not cash.** It is what is left after open positions and working orders have taken their share.
- **Working orders count.** Many brokers hold an unfilled opening order's requirement as if it had filled.
- **Legging in costs more.** The first leg of a spread, sent alone, is held as a single option.
- **Closing can still be checked.** A buy to close is a debit, and some brokers check it before counting what it releases.

## A broker checks three things before it accepts an option order

An order screen shows a price and a quantity, but the broker's acceptance turns on the account. The checks commonly run in this order:

- **The approval tier.** Is this kind of position permitted in this account at all? An uncovered call in an account approved only for covered and defined-risk positions is refused whatever the balance.
- **The buying power reduction.** Does the account have enough left to hold what this order would require, after everything already open and working?
- **Settled funds.** In a cash or retirement account, is the money behind the order settled, or still on its way from a recent sale?

A refusal at any one of these stops the order. Brokers word the message differently: the same refusal can read as a permissions error at one firm and a buying power error at another, because a position the tier does not cover is often margined as the uncovered position it would be.

Buying power is the broker's own figure, built on top of the regulatory minimums, so two brokers can show different numbers for the same positions. The arithmetic below follows standard margin-account rules.

## Open shorts and working orders have already spent part of the account

The most common reason an account cannot afford a new short option is that earlier positions are still holding collateral. A cash-secured put holds its strike times 100 for as long as it is open, and a credit spread holds its width times 100, less the credit, until it is closed, expires or is assigned. Neither hold shrinks as the position moves in its favour.

Working orders take their share too. Many brokers reserve the requirement of an unfilled opening order from the moment it is sent, so a spread order resting away from the market at a limit that has not been reached is already counted against the account. A trader [walking a limit price](/blog/options-limit-order-not-filling) toward a fill, with other orders working elsewhere, can find a new order refused by an order that has not filled at all.

## Worked example: one hypothetical account, five orders, three refused

Take a hypothetical margin account approved for covered calls, cash-secured puts and spreads, but not for uncovered options. It holds $10,140 in cash. It is short one XYZ 50 put, sold at 1.40 and held as cash-secured, which reserves $5,000. It also has a working order to sell four ABC 45/40 put spreads at a 1.00 credit each, unfilled, which this broker reserves at 4 × (5.00 − 1.00) × 100, or $1,600. Options buying power is $10,140 − $5,000 − $1,600 = $3,540.

![In one hypothetical account, $5,000 is held against an open 50 put and $1,600 against a working order, leaving $3,540 free, short of the $4,860 a second 50 put needs.](/assets/blog/buying-power-shortfall.svg)

Each of the following orders is tried on its own against that same morning. The prices are invented to show the mechanics, are not the chain used in the approval-levels post, and describe no real contract.

| Order, each tried alone | What it requires | Free at the time | Result |
| --- | --- | --- | --- |
| Sell a second XYZ 50 put at 1.40 | $5,000 less $140 premium: $4,860 | $3,540 | Refused, $1,320 short |
| Sell one XYZ 55 call with no shares | Uncovered-option approval | Not reached | Refused by the tier |
| Sell the XYZ 45 put alone at 0.45 | $4,500 less $45: $4,455 | $3,540 | Refused, $915 short |
| Sell the XYZ 45/43 put spread as one order at 0.20 | (2.00 − 0.20) × 100: $180 | $3,540 | Accepted, $3,360 left |
| Buy to close the XYZ 50 put at 1.50 | A $150 debit | $3,540 | Accepted, $5,000 released |

The first refusal is plain arithmetic: the second put needs $4,860 and $3,540 is free. The working ABC order is holding $1,600 of that, so while it rests, that $1,600 is not available to any other order.

The second never reaches the buying power check. The third and fourth are one position, a short 45 put with a long 43 put below it, sent two different ways, and the difference is the next section's subject. The fifth is accepted here, and after it fills buying power rises to $8,390: the $3,540, less the $150 paid, plus the $5,000 no longer held.

## A spread entered as two orders is margined one leg at a time

The broker sees orders, not intentions. A [put credit spread](/blog/put-credit-spread-explained) sent as one two-leg order is held at its width less its credit, because the long leg is there from the first fill. The same spread sent as two orders starts life as whichever leg fills first.

![The same hypothetical 45/43 put spread holds $180 when sent as one order, but its 45 put sent alone is held as a $4,455 cash-secured put, more than the $3,540 free.](/assets/blog/buying-power-legging-vs-spread.svg)

In the example, the 45 put alone is a [cash-secured put](/blog/cash-secured-put-explained) until the 43 put is bought, and it needs $4,455 that the account does not have. In an account approved for uncovered options it would be margined as a naked put instead, at a requirement that moves with the stock. Either way, the first leg carries the requirement of a position the trader never meant to hold.

The same logic runs in reverse at the close. Selling the long leg of an open spread first leaves the short leg uncovered for as long as it stays open:

- **Without uncovered approval.** The order is commonly refused, because the account is not permitted to hold what would remain.
- **With uncovered approval.** The order can fill, and the requirement on the short leg moves from the width to a naked-option formula, commonly higher.
- **Closed as one order.** Both legs leave together, the hold is released at the fill, and neither leg is ever held alone.

A [partial fill](/blog/partial-fill-options-spread) on a multi-leg order that executes as one complex order fills the legs in matched ratio, so it does not produce this; legging by hand does.

## Why a buy to close can be refused for buying power

A buy to close is a purchase. It costs a debit, and some brokers check that debit against buying power before counting the collateral the close would release. In the example the $150 debit sits well inside $3,540 and the order goes through. Where free buying power is zero or negative, the same close can be refused, although filling it would leave more room, not less.

Three situations bring an account to that point:

- **A short leg assigned.** An assigned short put in a spread brings 100 shares bought at the strike, and the [assignment on a credit spread](/blog/assignment-risk-credit-spread) can push buying power negative overnight.
- **A requirement that grew.** An uncovered option's requirement is recalculated as the stock moves, and it can grow while the position is open.
- **Settlement in a cash account.** Proceeds from a sale are commonly left out of options buying power until they settle, one business day after the trade for US stocks and options.

Some brokers then route the close as one multi-leg order, or ask for another position to be closed first; the exact rule is the broker's own policy.

The DeltaMint dashboard shows each connected account's buying power as the broker reported it at the last sync, beside the open positions and their total risk: spreads at their defined maximum loss, and single-leg positions such as a cash-secured put at a defined adverse move. The buying power figure is the broker's, not a DeltaMint calculation.

## Frequently asked questions

**Why does my account have cash but not enough buying power for options?** Cash includes premium received and money already reserved as collateral. Buying power is what is left after open short options, working orders and, in a cash account, unsettled funds are set against it.

**Do working orders use buying power?** At many brokers, yes: an unfilled opening order holds its requirement until it fills or is cancelled.

**Why was my buy to close refused for buying power?** A buy to close is a debit, and some brokers check the debit before counting the collateral it would release. An account with no free buying power, or a deficit, can meet that refusal.

## The bottom line

In the hypothetical account, $3,540 of buying power refused a second 50 put that needed $4,860 and a 45 put sent alone that needed $4,455, while the same 45/43 spread sent as one order needed $180. The account had the cash for all three; what it lacked was room left after what it already held. The [managing series](/blog/managing) continues from here with what each open position goes on holding until it ends.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
