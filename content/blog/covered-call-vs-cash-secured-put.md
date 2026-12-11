---
title: "Covered call vs cash-secured put: one strike, the same payoff, and what differs"
slug: covered-call-vs-cash-secured-put
excerpt: A covered call and a cash-secured put at the same strike and expiration pay off almost identically at expiration, by put-call parity; one hypothetical 50 strike shows why, and what the payoff graph leaves out.
meta_description: "Covered call vs cash-secured put on one hypothetical 50 strike: why the payoffs match by put-call parity, and the dividend, collateral and fills that differ."
search_title: "Covered Call vs Cash Secured Put: Same Payoff, What Differs"
author: Osama Safwat Maghawry
category: income
series_order: 82
tags: covered call, cash-secured put, put-call parity, assignment, income
---

A **covered call** is a call sold against 100 shares already held in the account. A **cash-secured put** is a put sold with the strike price times 100 held back in cash, ready to buy the shares if the put is assigned. Set side by side at the same strike and expiration, covered call vs cash-secured put is a comparison of almost one line: at expiration the two payoffs nearly match once interest on the put's cash is counted.

The reason is put-call parity; what differs is what the payoff graph does not draw: the dividend, the collateral, the number of fills and the assignment that moves each position. This [income series](/blog/income) post puts both on one hypothetical strike. It builds on the [covered call](/blog/covered-call-explained) and the [cash-secured put](/blog/cash-secured-put-explained), and it reuses the 60-day XYZ chain from [put-call parity explained](/blog/put-call-parity), where the identity behind the comparison is worked out.

## Key takeaways

- **Same strike, almost the same payoff.** Shares plus a short call pay off like cash plus a short put.
- **The premium gap is interest.** At the money, the call's premium is about the put's premium plus interest on the strike.
- **The graph hides the rest.** Dividend, collateral, fills and early assignment all differ.
- **Assignment takes different routes.** Both end in cash above the strike and shares below it.

## Why do a covered call and a cash-secured put have the same payoff?

Put-call parity says a long call plus a short put at one strike behaves like 100 shares bought at that strike on the expiration date. Move the terms around and the same identity says that 100 shares plus a short call is equivalent to cash equal to the strike plus a short put. The covered call is one side of that equation and the cash-secured put is the other.

Each position has the same two endings at expiration:

- **XYZ above the strike.** The shares are called away at the strike; the put expires. Both finish with cash plus the premium.
- **XYZ below the strike.** The call expires and the shares stay; the put is assigned and the cash buys shares. Both finish with 100 shares worth less than the strike.

The premiums are not equal, and parity says they should not be. The covered call has its money in shares from the first day. The cash-secured put keeps its money as cash until the put is assigned or expires, and that cash can earn interest in the meantime. The chain prices this in: at the money, the call trades above the put at the same strike by about the interest on the strike, less the present value of any dividend due before expiration.

## Worked example: the 50 call takes in $213, the 50 put $180 plus interest

XYZ is hypothetical, trading at $50.00 (49.99 bid, 50.01 ask) with no dividend before expiration. On the 60-day chain the 50 call is quoted 2.13 bid and 2.19 ask, and the 50 put 1.80 bid and 1.86 ask. Interest on cash is taken at 4% a year. Every figure here is invented to show the mechanics, not to describe any real contract or result.

Starting from the same cash, here are both positions with each option sold at its bid:

| At the open | Covered call | Cash-secured put |
| --- | --- | --- |
| Fills | Buy 100 shares at 50.01, sell the 50 call at 2.13 | Sell the 50 put at 1.80 |
| Premium received | $213 | $180 |
| What secures it | 100 shares, $5,001 paid | $5,000 in cash, held back |
| Interest over 60 days at 4% | None; the money is in the shares | About $33 on the $5,000 |
| Break-even at expiration | 47.88 | 48.20, or about 47.87 with interest |
| Highest payoff at expiration | $212, with XYZ at 50 or above | $180, or about $213 with interest |

Below the strike the two stay together. With XYZ at $45.00 on expiration day, the covered call holds shares worth $4,500 that cost $5,001, plus the $213 premium: a $288 loss. The cash-secured put is assigned, pays $5,000 for shares worth $4,500, and has the $180 premium and about $33 of interest: a $287 loss. The dollar or so between the two lines is the cent a share the covered call paid to cross the stock's bid-ask spread.

![At expiration, the hypothetical XYZ 50 covered call and the 50 cash-secured put with interest counted draw almost one line: about $212 to $213 at or above the strike, and almost the same loss below it.](/assets/blog/covered-call-vs-cash-secured-put-payoff.svg)

The interest counts only if the cash actually earns it. Brokers set what idle cash earns, and some pay little or nothing; at zero, the cash-secured put's line sits about $33 lower and its premium alone is what it receives. The match is mechanical, on invented quotes, and says nothing about what either position would return.

## The payoff graph leaves out the dividend, the collateral and the fills

The same line at expiration does not make the two the same position along the way. Four things differ before expiration:

- **The dividend.** The shareholder receives it; the put seller is paid for it instead through a dearer put. The short call can also be exercised the day before the ex-dividend date, as [covered call dividend risk](/blog/covered-call-dividend-risk-assignment) shows.
- **The collateral.** The covered call's $5,001 is in shares the broker holds against the call. The put's cash, up to the full $5,000 depending on the broker, is reserved as a [buying power](/blog/options-buying-power-requirement) reduction until the put is closed, expires or is assigned.
- **The fills.** From cash, the covered call crosses two [bid-ask spreads](/blog/options-bid-ask-spread), shares and call, even as one [buy-write](/blog/buy-write-strategy) order; the put crosses one. Closing early repeats the count.
- **Early assignment.** Both are short American-style options, which can be [exercised early](/blog/early-exercise-options): a deep in-the-money put can turn the cash into shares early, and a deep in-the-money call can take the shares early, most often just before an ex-dividend date.

A covered call written on shares already in the account needs only the call's fill and no new cash, so the two-fill cost and the half-spread on the stock do not apply. The table above compares the two from the same pile of cash, which is why the stock's half-spread lands on the covered call's side.

## Assignment moves the two positions to the same place by different routes

The account the morning after expiration is the same in both cases on each side of the strike. What differs is which position needs an [assignment](/blog/option-assignment-what-happens) to get there, and so what the account's records show:

| The morning after | XYZ above 50 | XYZ below 50 |
| --- | --- | --- |
| Covered call | Assigned: shares out, $5,000 in | Call expires: shares kept |
| Cash-secured put | Put expires: cash released | Assigned: $5,000 out, shares in |

![On either side of the 50 strike the hypothetical covered call and cash-secured put end holding the same thing, cash above and shares below, but the covered call is assigned above the strike and the put below it.](/assets/blog/covered-call-vs-cash-secured-put-assignment.svg)

The records are where the routes show. An assigned covered call is a sale of shares at the strike: the share position closes, and its result runs from the 50.01 paid to the 50.00 received plus the premium. An assigned cash-secured put is a purchase at the strike: a new share position opens, and its cost basis is commonly read as 50.00 less the 1.80 premium, or 48.20, as [cost basis on the wheel](/blog/wheel-strategy-cost-basis) explains. Both trade 100 shares at 50.00, one a sale and one a purchase, so the records differ.

The routes also explain why the two are often described in sequence: an assigned put leaves the shares a covered call needs, and an assigned call leaves the cash a cash-secured put needs. That loop is the [wheel](/blog/wheel-strategy-explained).

## Frequently asked questions

**Is a covered call the same as a cash-secured put?** At the same strike and expiration their payoffs at expiration are almost identical, by put-call parity, once interest on the put's cash is counted. They are not the same position: the dividend, the collateral, the number of fills and the assignment route all differ.

**Why is the call's premium higher than the put's at the same strike?** At the money, the call's premium is higher than the put's by roughly the interest on the strike until expiration. A dividend due before expiration narrows that gap or reverses it, because the call holder does not receive it.

**Does one carry more risk than the other?** At the same strike, the loss below the strike is almost the same, and in both it runs down to the stock reaching zero less the premium received. The risks that differ are early assignment and the dividend, not the shape of the loss.

## The bottom line

On the hypothetical XYZ 50 strike, the covered call received $213 and the cash-secured put $180 plus about $33 of interest, and their payoffs at expiration sat about a dollar apart, the stock's half-spread. The payoff graph treats them as one position; the account does not. The dividend, the collateral, the fills and the assignment route all differ, and so does the record each leaves.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
