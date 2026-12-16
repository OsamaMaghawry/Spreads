---
title: "Long strangle vs long straddle: an example on one chain, at expiration and before"
slug: long-strangle-vs-long-straddle
excerpt: A long strangle buys an out-of-the-money call and put, a long straddle buys both at one strike. On one hypothetical chain the strangle costs 1.84 against 3.49, and for the first two weeks the two need almost the same move to get back to cost.
meta_description: "Long strangle vs long straddle on one hypothetical chain: 1.84 against 3.49 at the ask, break-evens and max loss at expiration, and the move needed before it."
search_title: "Long Strangle vs Long Straddle Example: Cost and Break-Even"
author: Osama Safwat Maghawry
category: foundations
series_order: 78
tags: long strangle, long straddle, break-even, theta, foundations
---

A **long strangle** buys an out-of-the-money call and an out-of-the-money put on the same stock and expiration, for one combined debit. A long straddle buys the call and the put at one strike, usually the one nearest the stock price. Both pay for a move in either direction, and in both the debit is the most the position can lose.

The usual comparison prices the two on separate made-up premiums and stops at expiration. This post prices both on one quoted chain, bought at the ask, and follows them before expiration as well.

It belongs to the [foundations](/blog/foundations) series and builds on [long straddle break-even](/blog/long-straddle-break-even), which works the straddle alone on the same chain.

## Key takeaways

- **The strangle costs about half as much.** 1.84 against 3.49 at the ask.
- **Its expiration break-evens sit further out.** 46.16 and 53.84, against 46.51 and 53.49.
- **The payoffs cross at 48.35 and 51.65.** Inside, the strangle loses less; beyond 48 and 52 its result is $35 lower.
- **Before the last week both need almost the same move.** With 23 days left, near 47.55 and 51.9.
- **Both decay at nearly the same dollars a day.** About $5.13 against $5.70 at the fill.

## Long strangle vs long straddle example: 1.84 against 3.49 on one chain

XYZ is hypothetical, trading at $50.00, with 30 days to expiration, implied volatility of 30% at every strike shown and interest at 4%. It is the chain from the straddle post and [expected move from options](/blog/expected-move-options), now with a bid and an ask. The prices are invented to show the mechanics and say nothing about any result.

| Option | Bid | Ask | Mid | Straddle | Strangle |
| --- | --- | --- | --- | --- | --- |
| 50 call | 1.77 | 1.83 | 1.80 | Bought | Not used |
| 50 put | 1.60 | 1.66 | 1.63 | Bought | Not used |
| 52 call | 0.96 | 1.00 | 0.98 | Not used | Bought |
| 48 put | 0.80 | 0.84 | 0.82 | Not used | Bought |

An order that fills at once pays the ask on each leg, which is called the natural price. For one contract of each, per share and per position:

1. **Straddle debit.** 1.83 + 1.66 = 3.49, or $349.
2. **Strangle debit.** 1.00 + 0.84 = 1.84, or $184.
3. **Straddle break-evens.** 50 - 3.49 = 46.51 and 50 + 3.49 = 53.49.
4. **Strangle break-evens.** 48 - 1.84 = 46.16 and 52 + 1.84 = 53.84.
5. **Maximum loss.** $349 for the straddle, only at 50.00; $184 for the strangle, anywhere from 48 to 52.

At the mid the straddle would cost 3.43 and the strangle 1.80, so the natural adds 0.06 to one and 0.04 to the other. The strangle's quotes are narrower, but not in proportion to its price, so crossing them costs about 2.2% of its debit against about 1.7% of the straddle's. The [bid-ask spread](/blog/options-bid-ask-spread) post covers the quotes themselves.

The strangle's 1.84 is all time value. Both of its options are out of the money, so none of the debit is intrinsic, and at expiration neither leg is worth anything until the stock passes 48 or 52.

## At expiration the strangle loses less near 50 and finishes $35 lower beyond its strikes

At expiration each position is worth how far the stock has closed past a strike it owns. The straddle's call or put gains from the first cent away from 50; the strangle has nothing until the close is below 48 or above 52. Against each natural debit, a close at 50.00 leaves the straddle $349 down and the strangle $184 down; a close at 56.00 leaves them $251 and $216 up.

![At expiration the hypothetical strangle loses a flat 1.84 between 48 and 52, the straddle up to 3.49 at 50, and they cross at 48.35 and 51.65.](/assets/blog/long-strangle-vs-straddle-payoff.svg)

The two lines split the price range into three parts:

- **Between 48.35 and 51.65.** The strangle loses less: a flat 1.84, against up to 3.49 for the straddle at 50.
- **At 48.35 and 51.65.** Both lose 1.84, because the straddle's in-the-money leg is worth 1.65 there.
- **Outside that band.** The straddle's result is higher, by up to 0.35, and by exactly 0.35 beyond 48 and 52.

The fixed 0.35, $35 per position, is arithmetic, not a forecast. The strangle saved 1.65 on the debit but owns strikes 2.00 further from the stock, and 2.00 - 1.65 = 0.35. Beyond the strikes both gain a dollar per share for each dollar of move, so the gap never closes or widens.

Neither upside has a cap. On the downside the stock can only reach zero, which caps both gains: a limit of the formula, not an outcome to expect.

## Before expiration the two need almost the same move until the last week

Before expiration both positions are worth more than their expiration value, because their options still carry time value. So each is worth its natural cost again somewhere inside its expiration break-evens, as the straddle post showed.

![With implied volatility held at 30%, the straddle and strangle get back to cost at nearly the same prices until the last week.](/assets/blog/long-strangle-vs-straddle-break-evens.svg)

For the first two weeks the two need nearly the same move. With 23 days left a rise to about 51.9 brings either back to cost (51.94 for the straddle, 51.88 for the strangle); with 15 days left the upper price is 52.81 for both.

They separate only in the last week. The strangle's options are out of the money at 50, and out-of-the-money time value goes to nothing at expiration. At 50 the strangle is worth 1.80 at the mid with 30 days left, 0.37 with 7 and almost nothing with 1, while the straddle still holds 1.66 and 0.63 at those points. With one day left the strangle's break-evens are 46.16 and 53.83, already the expiration pair.

The cost of holding either, per position at the fill:

- **Theta.** About $5.70 a day against $5.13: nearly the same dollars of [time decay](/blog/theta-decay-explained) on half the debit.
- **Vega.** About $11.40 against $10.20 per point of [implied volatility](/blog/implied-volatility-options-explained).
- **The last week.** At 50 with 7 days left, $11.80 a day against $7.45, on a strangle then worth $37.

One week after the fill, with 23 days left, each hypothetical scenario is measured against its natural cost. These are scenarios, not forecasts:

| One week later | Straddle | Strangle |
| --- | --- | --- |
| XYZ 50, IV 30% | 3.00 (-$49) | 1.42 (-$42) |
| XYZ 50, IV 25% | 2.50 (-$99) | 1.00 (-$84) |
| XYZ 52, IV 30% | 3.52 (+$3) | 1.89 (+$5) |
| XYZ 54, IV 30% | 4.71 (+$122) | 2.97 (+$113) |
| XYZ 48, IV 30% | 3.31 (-$18) | 1.68 (-$16) |

In every row the dollar changes are close, although one position cost almost twice the other.

## After the fill, each is one position whose delta and exercise follow its strikes

At the fill both positions are close to direction-neutral, with a [delta](/blog/option-delta-explained) of about +0.065 per share each. A move changes that without any trade being placed, which is [gamma](/blog/gamma-options-meaning): 0.185 for the straddle and 0.166 for the strangle at the fill. With 30 days left, at 52 the straddle's delta is about +0.41 and the strangle's +0.38; at 48 they are -0.31 and -0.27.

They also differ in what they can leave in the account:

- **The pair is the position.** Leg by leg, each usually shows one losing option; what matters is the pair against its debit.
- **The strangle can expire into nothing.** Any close from 48 to 52 leaves both options worthless and the account flat.
- **The straddle almost always leaves a leg in the money.** Only a close exactly at 50.00 leaves neither.
- **An in-the-money leg becomes stock.** It is normally [exercised automatically](/blog/what-happens-options-expiration): the 52 call leaves 100 shares bought for $5,200, the 48 put 100 shares short at 48, which needs a margin account.

The seller's side of the same strikes is the short strangle, set beside its winged version in [short strangle vs iron condor](/blog/short-strangle-vs-iron-condor). A short straddle is the body of an [iron butterfly](/blog/iron-butterfly-explained).

## Frequently asked questions

**What is the difference between a long strangle and a long straddle?** A straddle buys a call and a put at one strike; a strangle buys them at two strikes, usually both out of the money. On the example it costs 1.84 against 3.49.

**Why is a long strangle cheaper than a long straddle?** Its options are further from the stock price. Out-of-the-money options carry only time value, and less of it than options at the money.

**What is the maximum loss on a long strangle?** The debit paid, lost in full on any close from the put strike to the call strike at expiration: $184 on the example.

**How do you calculate a long strangle's break-evens?** At expiration: the put strike less the debit and the call strike plus it, 46.16 and 53.84 on the example.

**Does a long strangle need a bigger move than a long straddle?** At expiration, yes: 3.84 from 50 against 3.49 on the example. With two or three weeks left, under the example's assumptions, the moves needed are almost the same.

## The bottom line

A long strangle and a long straddle both buy a call and a put for one debit, and both can lose at most that debit. Moving the strikes apart roughly halves the cost, widens the expiration break-evens and turns the straddle's V into a flat floor between the strikes. Until the last week the two need almost the same move to get back to cost, losing nearly the same dollars a day.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
