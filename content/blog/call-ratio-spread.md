---
title: "Call ratio spread example: max loss, break-evens and the backspread"
slug: call-ratio-spread
search_title: "Call Ratio Spread Example: Max Loss and Break-Evens"
excerpt: A 1x2 call ratio spread buys one call and sells two at a higher strike. Priced on one hypothetical chain, it is a bull call spread plus one uncovered call, and the backspread is the same trade reversed.
meta_description: "Call ratio spread max loss on one hypothetical 1x2: $51 below 50, a $349 peak at 54, no cap above 57.49, and the backspread with every sign reversed."
author: Osama Safwat Maghawry
category: income
series_order: 86
tags: call ratio spread, ratio spread, backspread, naked call, income
---

A **call ratio spread** buys one call and sells more calls than it buys, commonly two, at a higher strike in the same expiration. The usual form is the 1x2: one long call, two short calls. Because one of the two short calls has no long call behind it, the position's loss above the upper strike has no cap.

This [income](/blog/income) post prices one hypothetical 1x2 on the XYZ chain used across the series, follows it to expiration and back to the day of the fill, and then sets it beside the call backspread, the same three contracts with every side reversed. Some pages use "ratio spread" for both, which can make their max-loss figures look inconsistent. It describes how the structures behave and does not suggest anyone trade either.

**Key Takeaways:**

- **It is a spread plus one naked call.** The second short call has nothing behind it.
- **The loss is small on one side and open on the other.** The debit below the long strike; no limit above the upper break-even.
- **The peak needs time.** The best case exists only at expiration.
- **The backspread is the reverse.** Same strikes, opposite sides: a defined loss at 54 and an open gain above.

## A 1x2 call ratio spread is a bull call spread plus one uncovered call

The worked example is hypothetical: XYZ at $50.00, 30 days to expiration, 40% implied volatility, no interest rate and no dividend, priced with a Black-Scholes model. Each price is the model's value per share and the mark on the [series chain](/blog/how-to-read-an-option-chain); fees are left out.

| Leg | Side | Price per share | Cash per contract |
| --- | --- | --- | --- |
| 50 call | Buy one | 2.29 | -$229 |
| 54 call | Sell two | 0.89 each | +$178 |
| Net | | 0.51 debit | -$51 |

At the natural, paying the 50 call's 2.34 ask and taking the 54 call's 0.85 bid twice, the debit is 0.64: each result below is $13 worse and each break-even sits 0.13 closer to 54.

The long 50 call and one short 54 call form a [bull call spread](/blog/bull-call-spread-explained) on a $4.00 width. The second short 54 call stands alone: a [naked call](/blog/naked-call-risk) that brought in $89 and has nothing in the account to deliver if it is assigned.

That split decides how the account treats the position after the fill:

- **Approval.** The uncovered call commonly needs the highest [options approval level](/blog/options-approval-levels), the one that permits naked calls, and a margin account.
- **Margin.** The requirement on the uncovered call is a formula recalculated as the stock moves, so it rises as the stock rises; the [buying power post](/blog/options-buying-power-requirement) shows how such formulas work.

At the fill the position is close to flat on direction: the long call carries about +52 deltas and the two shorts about -54. It is not flat on volatility. [Vega](/blog/option-vega-explained) is about -$3.76 per point of implied volatility, $5.71 on the long call against $9.47 on the two shorts, so a rise in implied volatility marks the position down with the stock unchanged.

The ratio need not be 1x2. The open side's slope is set by how many short calls outnumber the long ones: a 2x3 still leaves one uncovered and loses $100 per dollar above its upper break-even, while a 1x3 leaves two uncovered and loses $200 per dollar. The count of uncovered calls, not the ratio's name, is what to read.

## Call ratio spread max loss: the debit below 50, no limit above 57.49

At expiration only intrinsic value is left, so each outcome can be written down at the fill.

![The hypothetical 1x2 call ratio spread at expiration loses the $51 debit at or below 50, peaks at plus $349 with XYZ at 54, crosses zero at 57.49 and then loses $100 for every dollar higher.](/assets/blog/call-ratio-spread-payoff.svg)

The chart has four zones, each one plain arithmetic:

- **At or below 50.** All three calls expire worthless and the $51 debit is lost.
- **Between 50 and 54.** Only the long call has value. The lower break-even is 50 plus the debit, 50.51.
- **At 54.** The long call is worth $4.00: $400 less the $51 debit is $349, the most the position can make.
- **Above 54.** Two short calls gain against one long, a net dollar lost per dollar of rise. The $349 is gone by 57.49, the upper break-even, and the loss keeps growing.

At 60 the position is down $251; at 70, $1,251. The line never flattens, because the stock has no ceiling.

What is left in the account also differs by zone. A close between 50 and 54 leaves the long call [exercised by exception](/blog/what-happens-options-expiration) and the shorts expired, so the account holds 100 shares bought at 50 with nothing against them. A close above 54 exercises the long call and assigns both shorts: 100 shares come in at 50, 200 go out at 54, and the account opens the next session short 100 shares. A close at or very near 54 is the best case and the least certain one: whether the two short calls are assigned is unknown until after the close, the [pin risk](/blog/pin-risk-options-expiration) problem.

## Before expiration, the peak at the short strike has not formed yet

The payoff chart describes one moment. With time left, the two short calls still carry time value, and there are two of them against one long call.

![The same hypothetical 1x2 call ratio spread marked with 30 and 15 days left sits near zero around 50 and below the expiration line from about 51 up, so the peak at 54 appears only as expiration approaches.](/assets/blog/call-ratio-spread-before-expiry.svg)

Priced by the same model, the position's value with the stock at 54 changes like this as the days pass:

| XYZ at 54 | 30 days left | 15 days left | 1 day left | Expiration |
| --- | --- | --- | --- | --- |
| Position, per contract set | -$56 | +$38 | +$259 | +$349 |

A move straight to the short strike the day after the fill marks a loss, not the peak. The peak is built by time decay on the two short calls, and about two-thirds of it arrives in the final ten days, the same shape [theta](/blog/theta-decay-explained) gives any short option near expiration.

Well above 54 the marks stay close to the expiration line, because deep in the money all three calls trade near intrinsic value. At 62 the position marks about -$517 with 30 days left against -$451 at expiration, so time does not cushion the open side.

The uncovered call can also be assigned before expiration. A short call deep in the money is a candidate for early exercise, commonly the day before an ex-dividend date when the dividend exceeds its remaining time value, as the [dividend post](/blog/covered-call-dividend-risk-assignment) sets out. Assigned there, the account is short shares across the ex-date and owes the dividend.

Gaps are the other exposure: a stock that opens at 62 after overnight news has skipped every price in between, and the position marks about -$517 there with 30 days left.

## Call ratio spread vs backspread: the same three contracts reversed

A **call backspread** sells one call and buys two at a higher strike. On the same chain that is short one 50 call and long two 54 calls, and the cash runs the other way: 2.29 received, 1.78 paid, a 0.51 credit.

| | 1x2 call ratio spread | 1x2 call backspread |
| --- | --- | --- |
| At the fill | $51 debit | $51 credit |
| At or below 50 | -$51 | +$51 |
| At 54 | +$349, its best case | -$349, its worst case |
| Break-evens | 50.51 and 57.49 | 50.51 and 57.49 |
| Above 57.49 | Loses $100 per dollar, no cap | Gains $100 per dollar, no cap |
| Vega at the fill | About -$3.76 per point | About +$3.76 per point |

Every dollar figure flips sign, because every contract does; the break-evens stay where they are. That can explain apparent disagreement between published max-loss figures: a page describing the backspread gives a defined loss at its upper strike, 54, and a page describing the front 1x2 gives a small loss on one side and an open one on the other. Both are right about different trades. In the backspread the short 50 call is covered by a long 54 call, which commonly lets it sit at the spread approval tier rather than the uncovered one.

The structure is related to the [broken wing butterfly](/blog/broken-wing-butterfly) on this chain: adding a long call above 54 to the 1x2 would cap the open side and turn it into a butterfly: balanced with the long call at 58, a broken wing at any other strike.

## Frequently asked questions

- **What is the max loss on a call ratio spread?** On the 1x2 above, $51 at or below the long strike, and no limit above the upper break-even of 57.49.
- **Where are the break-evens on a call ratio spread?** Here 50.51, the long strike plus the debit, and 57.49, the short strike plus the $4.00 width less the debit.
- **Is a ratio spread a credit or a debit?** Either, depending on the strikes. Here two 54 calls at 0.89 did not pay for one 50 call at 2.29, so it cost a 0.51 debit; strikes closer together can produce a credit.
- **What is the difference between a call ratio spread and a call backspread?** The ratio spread sells more calls than it buys; the backspread buys more than it sells.

## The bottom line

On the hypothetical XYZ chain, the 1x2 call ratio spread cost a 0.51 debit, lost at most $51 below the 50 strike, reached $349 only at expiration with the stock at 54, and lost without limit above 57.49 because one of its two short calls was uncovered. Before expiration the peak was far smaller, and the open side was not cushioned at all. The backspread on the same strikes reversed every figure, including which side carries the open-ended exposure.

The [bull call spread](/blog/bull-call-spread-explained) and [call credit spread](/blog/call-credit-spread-explained) in the [income series](/blog/income) are the defined-risk pieces it is built from.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
