---
title: "Jade lizard options strategy example: the upside rule and the downside it leaves"
slug: jade-lizard
search_title: "Jade Lizard Options Strategy Example: Max Loss and Upside"
excerpt: A jade lizard sells a put and a call spread for one credit. Priced on one hypothetical chain, at expiration the credit-over-width rule leaves no loss above the call strikes before fees, and leaves the put's downside almost untouched.
meta_description: "Jade lizard example on a hypothetical chain: 1.56 credit over a 1.00 call spread, break-even 46.44, max loss $4,644 at zero, and where the width rule fails."
author: Osama Safwat Maghawry
category: income
series_order: 87
tags: jade lizard, short put, call credit spread, naked put, income
---

A **jade lizard** is a short out-of-the-money put combined with a short out-of-the-money call spread on the same stock and expiration, sold together for one credit. When that total credit is larger than the width of the call spread, the position shows no loss at expiration, before fees, with the stock above the call strikes, because the most the call spread can cost is less than what was collected.

This [income](/blog/income) post prices one hypothetical jade lizard on the XYZ chain used across the series, follows it to expiration at every price, and then sets the rule beside what it leaves out. It describes how the structure behaves and does not suggest anyone trade it.

## Key takeaways

- **It is three legs, one credit.** A short put, a short call and a long call above the short call.
- **The upside rule is arithmetic.** Credit larger than call spread width means no loss above the call strikes at expiration, before fees.
- **The rule is checked at the fill.** The same strikes can pass at the mid and fail at the natural.
- **The downside is a naked put.** Below the put strike, the call spread's small credit is the only difference.

## A jade lizard is a short put plus a short call spread, for one credit

The worked example is hypothetical: XYZ at $50.00, 30 days to expiration, 40% implied volatility, no interest rate and no dividend, priced with a Black-Scholes model.

The quotes are the ones the [short strangle vs iron condor](/blog/short-strangle-vs-iron-condor) post uses, plus the 53 call, whose 1.15 model value is quoted 1.11 bid, 1.19 ask. The order fills at the natural: each short at its bid, the long at its ask. Fees are left out.

| Leg | Side | Fill per share | Cash per contract |
| --- | --- | --- | --- |
| 48 put | Sell one | 1.33 bid | +$133 |
| 52 call | Sell one | 1.42 bid | +$142 |
| 53 call | Buy one | 1.19 ask | -$119 |
| Net | | 1.56 credit | +$156 |

Read as pieces, it is two familiar trades:

- **The short put.** The 48 put is the short put a [cash-secured put](/blog/cash-secured-put-explained) sells, whatever collateral sits behind it.
- **The call spread.** Short 52, long 53: a [call credit spread](/blog/call-credit-spread-explained) on a $1.00 width that brings in 0.23.
- **The credit that matters.** 1.33 plus 0.23 is 1.56, and 1.56 is larger than the 1.00 width.

Next to the 48/52 short strangle on the same chain, which collects 2.75, the jade lizard spends 1.19 on the 53 call. It caps the call side and gives up 1.19 of cushion on the put side.

At the fill the position leans up and short volatility. Priced by the same model, it carries about +28 deltas per set, and its [vega](/blog/option-vega-explained) is about -$5.58 per point of implied volatility, so a rise in implied volatility marks it down with the stock unchanged.

## At expiration, one break-even at 46.44 and none above the call strikes

At expiration only intrinsic value is left, so every outcome can be written down at the fill.

![The hypothetical jade lizard at expiration keeps the full $156 between 48 and 52, falls to plus $56 at 53 and stays there at any higher price, and below 48 loses a dollar a share per dollar lower, crossing zero at 46.44, about $23 above the 48 put sold alone.](/assets/blog/jade-lizard-payoff.svg)

The chart has four zones, each one plain arithmetic:

- **Between 48 and 52.** Every leg expires worthless and the account keeps $156, the most the position can make.
- **Between 52 and 53.** The short 52 call has value and the long 53 call does not yet. At 52.50 the result is $156 less $50, or $106.
- **At or above 53.** The call spread is worth its full $1.00 width. $156 less $100 is $56, and that does not change however high the stock goes.
- **Below 48.** The short put loses a dollar a share for each dollar lower. The break-even is 48 less the 1.56 credit, 46.44, and at 45 the result is -$144.

Notice where the $56 comes from. It is not a gain on the calls: the call spread loses its full $100 above 53. It is what is left of the put's 1.33 and the spread's 0.23 after that loss, and it exists only because the put's premium was large enough to cover the spread's width.

There is no upper break-even, which is the whole of the rule: the call spread can cost at most $100, and $156 was collected. That is a statement about expiration with the position held whole, not about the path there, fees, or the put.

What the account holds afterwards also differs by zone. Below 48 the put is assigned and 100 shares arrive at $48, the route [option assignment](/blog/option-assignment-what-happens) walks through. Above 53 the short call is assigned and the long call exercised, shares in at 53 and out at 52, a $100 debit inside the $156.

A close between 52 and 53 assigns the short call with nothing to deliver, and the account opens the next session short 100 shares; a close on or near either call strike carries the [pin risk](/blog/pin-risk-options-expiration) question of whether assignment happens at all.

Before expiration the same rule holds less tidily. With implied volatility unchanged, the model shows about +$63 against the fill the day after if XYZ jumps to 56, but about -$244 if it falls to 45. A ten-point rise in implied volatility with the stock still at 50 shows about -$65, of which about $56 is vega.

## The rule depends on the fill, not on the strikes

The rule is usually written about strikes. On a quoted chain it is a question about prices, including the price of the fill.

![Three hypothetical jade lizards on the same chain, each a short 48 put with a different call spread filled at the natural: the 52/53 and 53/54 versions collect more than their 1.00 width, and the 52/54 version collects 1.82 against a 2.00 width and loses $18 above 54.](/assets/blog/jade-lizard-credit-vs-width.svg)

Keeping the 48 put and changing only the call spread gives three versions on this chain:

| Call spread | Width | Credit at the mid | Credit at the natural | Above the top strike, at the natural |
| --- | --- | --- | --- | --- |
| 52/53 | 1.00 | 1.70 | 1.56 | +$56 |
| 53/54 | 1.00 | 1.64 | 1.51 | +$51 |
| 52/54 | 2.00 | 1.96 | 1.82 | -$18 |

The 52/54 version is the symmetric layout, short strikes $2 either side of the money and a $2 spread, and on this chain it misses the rule at both prices: by 0.04 at the mid and 0.18 at the natural. That shows three things a stated rule does not:

- **Wider spreads need more credit.** Each extra dollar of width adds less than a dollar of call spread credit, so the margin above width shrinks: +0.56 at 52/53, -0.18 at 52/54.
- **The natural moves the answer.** The gap between mid and natural, 0.13 or 0.14 here, decides cases near the line; the [bid-ask spread post](/blog/options-bid-ask-spread) shows where it comes from.
- **Fees count too.** Commissions on three legs, and any exercise or assignment fees, come out of the margin above width.

Two of these versions pass and one fails, but none of them changes what happens below 48.

The 53/54 version also shows the cost of moving the call spread further out. It keeps its credit above width, but the full $151 now needs the stock between 48 and 53 rather than 48 and 52, and it collects 0.05 less to start with. Neither number says which version anyone should prefer; each is just what this chain priced.

## Below the put strike, a jade lizard is a naked put with $23 more cushion

The call spread adds 0.23 a share to the credit. Below 48 that 0.23 is the only thing standing between the jade lizard and the 48 put sold alone for 1.33.

| XYZ at expiration | 48 put alone | Jade lizard | 48/52 strangle |
| --- | --- | --- | --- |
| 45 | -$167 | -$144 | -$25 |
| 40 | -$667 | -$644 | -$525 |
| 0 | -$4,667 | -$4,644 | -$4,525 |
| Break-even below | 46.67 | 46.44 | 45.25 |

If XYZ closes at 45, the put is assigned and the account buys 100 shares for $4,800 while both calls expire worthless. Counting the whole $156 credit against them, the shares cost 46.44 each, which is the break-even by another route, and they are marked at 45. The account no longer holds an option position at all; it holds stock, and the next decision is a stock decision.

The strangle does best below 48 because it keeps all 2.75, and does worse than the jade lizard above 54.19, where its uncapped call side falls through the lizard's +$56 floor. The jade lizard trades most of that downside cushion for the cap. Its worst case, the stock at zero, is $4,644 on one set: the 48 strike times 100, less the whole $156 credit, the same [maximum loss](/blog/credit-spread-max-loss) arithmetic as any short put.

How the account carries that exposure is a broker's formula, not a fixed number:

- **Approval.** An uncovered short put commonly needs a higher [options approval level](/blog/options-approval-levels) than a spread, or full cash collateral.
- **Buying power.** Held with cash behind it the put ties up close to $4,800; on margin it is charged by a formula that moves with the stock, as the [buying power post](/blog/options-buying-power-requirement) shows. How a firm combines that with the call spread's requirement varies.
- **Early assignment.** Either short leg can be assigned at any time before expiration, most often when it is deep in the money, which leaves shares, or a short share position, in the account ahead of the rest.

Related: [naked put vs cash-secured put](/blog/naked-put-vs-cash-secured-put) holds the same 48 put both ways on one account, with its margin requirement priced at 50 and after a gap to 42.

## Frequently asked questions

- **What is the max loss on a jade lizard?** On the example, $4,644 if XYZ goes to zero: the 48 strike less the 1.56 credit, times 100. At expiration, with the stock above 53, the result is +$56 before fees. Fees, or an early assignment of the short call, can change it.
- **What is the break-even on a jade lizard?** On the example there is one, 46.44: the 48 put strike less the 1.56 credit. With the credit larger than the call spread width there is no break-even above the call strikes.
- **Can a jade lizard lose money if the stock rises?** Yes. At expiration, a credit smaller than the call spread width loses above the call strikes: the 52/54 version at 1.82 against 2.00 shows -$18 above 54. Fees, and an early assignment of the short call, can also change the result of a version that passes the rule: 1.56 against 1.00 leaves +$56 at expiration before fees.
- **Is a jade lizard the same as a short strangle?** It is a short strangle with a long call bought above the short call, which caps the call side and costs part of the credit.

## The bottom line

On the hypothetical XYZ chain, the 48/52/53 jade lizard would collect 1.56 at the natural, hold $156 between 48 and 52 and $56 before fees at any expiration price above 53, and cross zero only once, at 46.44 on the way down. The credit-over-width rule applies above the call strikes, at expiration, and does nothing below the put, where the position loses almost exactly what the 48 put alone would.

The same strikes with a 52/54 call spread missed the rule by 0.18 at the natural. The [short strangle vs iron condor](/blog/short-strangle-vs-iron-condor) post and the rest of the [income series](/blog/income) price the neighbouring structures on the same quotes.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
