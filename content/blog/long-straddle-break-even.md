---
title: "Long straddle break-even with an example: at expiration and a week later"
slug: long-straddle-break-even
excerpt: A long straddle buys a call and a put at one strike and expiration. On one hypothetical chain it breaks even 3.43 either side of the strike at expiration, closer in before then, and a week with the stock and implied volatility unchanged costs $43.
meta_description: "Long straddle break-even on one hypothetical chain: strike ± the debit at expiration, where it sits before then, and the $43 a flat week costs."
search_title: "Long Straddle Break-Even Example: At Expiry and Before"
author: Osama Safwat Maghawry
category: foundations
series_order: 72
tags: long straddle, break-even, theta, implied volatility, foundations
---

A **long straddle** buys a call and a put on the same stock, at the same strike and the same expiration, for one combined debit. The long straddle break-even at expiration is the strike plus the debit on the upside and the strike minus the debit on the downside, and the debit is the most the position can lose.

That formula is the expiration picture. Before expiration the same straddle has two other break-evens, closer to the strike, and they move outward every day it is held. A straddle bought on a quoted chain and looked at a week later shows why: with the stock and implied volatility unchanged, it is worth less than it cost.

This [foundations](/blog/foundations) post builds one straddle on the hypothetical XYZ chain from [expected move from options](/blog/expected-move-options), where the same 50 straddle was read as a range. Here it is read as a position.

## Key takeaways

- **Two long options, one debit.** A call and a put at one strike and one expiration.
- **Break-evens at expiration are strike plus or minus the debit.** On the example, 46.57 and 53.43.
- **Before expiration the break-evens sit closer in.** They widen toward the expiration pair as days pass.
- **Time and lower implied volatility both cost the holder.** A week with no move and no change in implied volatility takes $43 on the example.

## A long straddle pays for a move in either direction, and the debit is the whole risk

The two legs do opposite jobs. The call gains if the stock rises above the strike, and the put gains if it falls below it. At expiration only one of them can finish in the money, so the position is worth the distance from the stock to the strike, in either direction. The [call vs put](/blog/call-vs-put-option-explained) post shows each leg alone.

What the buyer pays for is both legs' time value at once. At the money, an option is all [extrinsic value](/blog/intrinsic-vs-extrinsic-value-options), so the whole debit is a price for the chance of a move, not for anything the stock has already done.

At expiration the result follows from where the stock closes:

- **At the strike.** Both options expire worthless and the full debit is lost.
- **Between the break-evens.** One leg has some value, less than the debit, so part of the debit is lost.
- **Exactly on a break-even.** The leg in the money is worth the debit, and the result is zero before fees.
- **Beyond a break-even.** The leg in the money is worth more than the debit, by one dollar per share for each dollar further out.

The upside is open, because the call has no cap. The downside gain is large but limited, because the stock can fall only to zero. The loss is capped at the debit, which is why the maximum loss of a long straddle is easy to state and the maximum gain is not.

## Long straddle break-even example: a 3.43 straddle breaks even at 46.57 and 53.43

XYZ is hypothetical, trading at $50.00, with 30 days to expiration, implied volatility of 30% at the strike and interest at 4%. These are invented mid prices, the same chain the expected move post used, there to show the mechanics and nothing about any result.

The 50 call is 1.80 and the 50 put is 1.63, so the straddle costs 3.43 at the mid, or $343 for one contract of each. From that one number:

1. **Maximum loss.** $343, if XYZ closes exactly at 50.00 at expiration.
2. **Upper break-even.** 50 + 3.43 = 53.43.
3. **Lower break-even.** 50 - 3.43 = 46.57.
4. **Maximum gain.** Unlimited above; on the downside, 46.57 x 100 = $4,657 if XYZ went to zero.

The fill moves all of these. If the order filled ten cents above the mid, at 3.53, the maximum loss would be $353 and the break-evens 46.47 and 53.53. The [bid-ask spread](/blog/options-bid-ask-spread) post covers why two legs bought at the ask cost more than one.

The two break-evens are the same numbers as the straddle reading of the expected move, 50 plus or minus 3.43. That is not a coincidence: both are the straddle's price, read once as a range and once as the distance the stock has to travel by expiration for the position to recover its cost.

## Long straddle break-even before expiration: closer in, and moving out every day

Before expiration the straddle is worth more than its expiration value, because both legs still carry time value. So the stock does not have to reach 53.43 or 46.57 for the straddle to be worth 3.43 again; it has to move far enough that the intrinsic value one leg picks up covers the time value both legs have lost since the fill.

The prices below are where the same straddle is worth its 3.43 cost, with implied volatility held at 30% and interest at 4%:

| Days left | Lower price | Upper price | Value at 50 |
| --- | --- | --- | --- |
| 23 | 47.70 | 51.79 | 3.00 |
| 15 | 46.98 | 52.72 | 2.42 |
| 7 | 46.61 | 53.28 | 1.66 |
| 0 | 46.57 | 53.43 | 0.00 |

With 23 days left, a move to 51.79 is enough. With 7 days left, the stock has to be at 53.28, almost the expiration figure. The band where the position shows a loss is narrow at first and widens toward the expiration pair as time value drains out of both legs.

![On a hypothetical XYZ 50 straddle bought for 3.43 at 30% implied volatility, the curve with 15 days left crosses the cost at about 46.98 and 52.72, inside the expiration break-evens of 46.57 and 53.43.](/assets/blog/long-straddle-break-even-by-dte.svg)

The band is also not symmetric. The lower price is further from 50 than the upper one because the straddle starts with a small positive delta, +0.06 on the example, from interest and the lognormal shape of prices in the model: with 15 days left a $2 rise leaves it worth 3.01, a $2 fall 2.85.

## Time and falling implied volatility both work against the holder

A straddle is long two options, so it has the [theta](/blog/theta-decay-explained) of both. On the example, the position loses about 0.057 a day at the fill, $5.70 per straddle. With 7 days left, the daily loss at an unchanged price has roughly doubled, to about $11.80, which is the same acceleration the theta post shows for one option.

![If XYZ stays at 50 and implied volatility stays at 30%, the 3.43 straddle is worth 3.00 after a week, 2.42 with 15 days left and 0.63 with one day left, losing $43, $101 and $280 of its $343 cost.](/assets/blog/long-straddle-decay-stock-unchanged.svg)

[Implied volatility](/blog/implied-volatility-options-explained) is the second cost. The straddle's vega at the fill is about 0.11 per volatility point, $11.40 per straddle. A fall in implied volatility takes value even if the stock moves. A straddle bought before an earnings report gives up the volatility premium when it leaves the chain the next morning, so the move has to cover that loss as well as the decay, the repricing the [earnings post](/blog/selling-options-before-earnings) works through from the seller's side.

A week after the fill, with 23 days left, the same position reads very differently depending on what moved:

| One week later | Straddle value | Change per straddle |
| --- | --- | --- |
| XYZ 50, IV 30% | 3.00 | -$43 |
| XYZ 50, IV 25% | 2.50 | -$93 |
| XYZ 52, IV 30% | 3.52 | +$9 |
| XYZ 52, IV 25% | 3.09 | -$34 |
| XYZ 48, IV 30% | 3.31 | -$12 |

A $2 rise in a week covered the decay at 30% implied volatility; a $2 fall did not, and neither did the rise once volatility had also fallen to 25%. The move and the volatility act on the same position at once, and the expiration diagram shows neither.

## After the fill, a long straddle is one position whose delta changes with every move

At the fill the straddle's [delta](/blog/option-delta-explained) is close to zero, about +0.06 on the example: the call's +0.53 and the put's -0.47 nearly cancel. As soon as the stock moves, they stop cancelling. At 52 with 30 days left the position's delta is about +0.41; at 48 it is about -0.31. That curvature is [gamma](/blog/gamma-options-meaning), and a long straddle is one of the plainest ways to hold it.

Three things follow for anyone reading the position after the fill:

- **The legs are one position.** Judged leg by leg, a straddle usually shows one losing option; the result that matters is the pair against the 3.43 debit.
- **The directional exposure is not fixed.** A straddle that started flat can carry a sizeable delta a few days later without any trade being placed.
- **Expiration can leave stock.** An in-the-money leg is normally [exercised automatically](/blog/what-happens-options-expiration): the call leaves 100 long shares bought at 50, which takes $5,000 the original debit did not, and the put leaves 100 shares short at 50, which needs a margin account. A broker may close the leg before the close if the account cannot carry the result.

The short side of the same structure, a short straddle, is the body of an [iron butterfly](/blog/iron-butterfly-explained), where long wings cap the loss that the bare short straddle leaves open.

## Frequently asked questions

**How do you calculate the break-even of a long straddle?** Add the total debit to the strike for the upper break-even, and subtract it for the lower one. A 50 straddle bought for 3.43 breaks even at 53.43 and 46.57 at expiration.

**When does a long straddle break even before expiration?** When its value is back to the debit paid. With days left, that happens inside the expiration break-evens: on the example, with 23 days left and implied volatility unchanged, at about 47.70 and 51.79.

**What is the maximum loss on a long straddle?** The debit paid for both options, reached only if the stock closes exactly at the strike at expiration. On the example, $343 per straddle.

**What is the maximum profit on a long straddle?** In theory unlimited above the strike, because the call has no cap, though that needs a very large move. Below it, the most is the strike minus the debit, reached only if the stock goes to zero: 46.57 per share, $4,657 per straddle on the example. These are limits of the formula, not outcomes to expect.

**Can a long straddle lose money if the stock moves?** Yes. A move smaller than the distance to a break-even loses part of the debit, and a fall in implied volatility can cost more than a modest move gains.

**What is the difference between a straddle and a strangle?** A [strangle](/blog/long-strangle-vs-long-straddle) buys the call and the put at different strikes, usually both out of the money, so it costs less and its break-evens sit further apart.

## The bottom line

A long straddle's break-evens at expiration are the strike plus and minus the debit, and its maximum loss is the debit. Before expiration the break-evens sit closer in and move outward each day, because time value leaves both legs at once, and a fall in implied volatility moves them too. Reading the position the week after the fill takes the stock price, the days left and the volatility together.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
