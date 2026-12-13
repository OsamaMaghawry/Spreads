---
title: "Double calendar spread: one worked example, two hills and a dip"
slug: double-calendar-spread
search_title: "Double Calendar Spread Example: Break-Evens, Debit, IV Risk"
excerpt: A double calendar is a put calendar below the stock and a call calendar above it, opened for one debit. Priced on one hypothetical chain, its payoff has two hills with a dip between them, and what is left after the near expiration is a long strangle.
meta_description: "A double calendar spread worked on one hypothetical chain: the 1.59 debit, two hills and a dip, break-evens found by pricing, and the long strangle it leaves."
author: Osama Safwat Maghawry
category: income
series_order: 84
tags: double calendar spread, calendar spread, long vega, long strangle, time spread
---

A **double calendar spread** is two calendar spreads opened together: a put calendar at a strike below the stock and a call calendar at a strike above it. In each, the nearer expiration is sold and a later one is bought at the same strike, so the whole position is opened for a net debit. It earns from the near options losing time value faster than the far ones, across a wider range of prices than one calendar covers, and it carries more exposure to implied volatility.

This post continues the [income series](/blog/income) from [the calendar spread](/blog/calendar-spread-explained), on the same hypothetical XYZ chain. It prices one double calendar, draws its payoff at the near expiration, and follows the position past that date. It describes how the structure behaves and does not suggest anyone open one.

**Key Takeaways:**

- **It is a debit.** Both far options cost more than the near options sold, and in this model the debit paid is the most the position can lose while all four legs are held.
- **The payoff has two hills.** Each calendar peaks at its own strike, so between the strikes the line dips instead of peaking.
- **Width costs a debit.** Against a single calendar at the money, the double calendar's break-evens sit further apart, and it pays a larger debit to put them there.
- **It is long vega, about twice as much.** Two far options carry more exposure to implied volatility than one, so a fall in implied volatility costs it more.
- **The near expiration leaves a strangle.** With the stock between the strikes, both short legs expire and the trader is left holding a long put and a long call.

## Two calendars at two strikes make one debit position

A [single calendar](/blog/calendar-spread-explained) uses one strike and two dates. The double calendar keeps the two dates and adds a second strike, one on each side of the stock. Below the stock the legs are puts and above it they are calls, so every option sold starts out of the money.

The worked example uses the hypothetical XYZ again, trading at $50, priced with a Black-Scholes fit at 40% implied volatility for both expirations, no interest rate and no dividend. Every price is a model's estimate per share; one contract is 100 shares. The strikes are 46 and 54, each $4 from the stock.

| Leg | Action | Days to expiration | Price |
| --- | --- | --- | --- |
| 46 put, near | Sell | 30 | 0.75 |
| 46 put, far | Buy | 60 | 1.50 |
| 54 call, near | Sell | 30 | 0.89 |
| 54 call, far | Buy | 60 | 1.73 |
| Net | **Debit** | | **1.59** |

The put calendar costs 0.75 and the call calendar 0.84, so the trader pays 1.59, or $159 per double calendar. The model prices stand in for midpoint marks. A real order crosses the [bid-ask spread](/blog/options-bid-ask-spread) on four legs instead of two, so the debit actually paid is usually higher than the figure here, and the far, out-of-the-money options are often the thinnest quotes on the chain.

Because each far option expires after the near one at the same strike, a broker can treat each pair as a spread. The [buying power post](/blog/options-buying-power-requirement) sets out that condition. The amount held is commonly the debit, with nothing extra for the short options, but the broker's own rule governs.

![At the open the hypothetical double calendar sells the 30-day 46 put and 54 call and buys the 60-day 46 put and 54 call, a 1.59 debit; thirty days later with XYZ at 50 the short legs have expired and a long strangle worth 1.64 is left.](/assets/blog/double-calendar-near-expiry-strangle.svg)

## At the near expiration the payoff is two hills with a dip between them

At the near expiration each short option is worth only its intrinsic value, what it costs to buy back or what assignment leaves behind. Each long option still has 30 days left and is priced at 40%. The double calendar's value is the two long options less whatever the two short options owe.

| XYZ at near expiration | Long 46 put | Long 54 call | Short legs owe | Value | Gain or loss vs 1.59 |
| --- | --- | --- | --- | --- | --- |
| 40 | 6.27 | 0.01 | 6.00 | 0.27 | −1.32 |
| 44 | 3.21 | 0.08 | 2.00 | 1.29 | −0.30 |
| 46 | 2.10 | 0.21 | 0.00 | 2.31 | +0.72 |
| 50 | 0.75 | 0.89 | 0.00 | 1.64 | +0.05 |
| 54 | 0.21 | 2.47 | 0.00 | 2.68 | +1.09 |
| 56 | 0.10 | 3.64 | 2.00 | 1.74 | +0.15 |
| 60 | 0.02 | 6.63 | 6.00 | 0.65 | −0.94 |

![At the near expiration the hypothetical double calendar gains 0.72 at 46 and 1.09 at 54 but only 0.05 at 50, breaks even near 44.67 and 56.40, and falls toward the 1.59 debit outside them, while the single 50 calendar draws one taller, narrower hill.](/assets/blog/double-calendar-payoff.svg)

Each calendar does best at its own strike, where its near option expires worth nothing and its far option, now at the money, keeps the most time value. Halfway between them, at 50, each far option is still $4 out of the money and worth about what its calendar cost, so the line sags to a gain of 0.05. Pricing every stock price at 40% puts the break-evens near 44.67 and 56.40.

The two hills are not the same height. The 54 call and the 46 put are each $4 from the stock, but a lognormal model measures distance in ratios, not dollars: 54 is 8.0% above 50, while 50 is 8.7% above 46. The call is the closer of the two, so its calendar is worth more. Further out the long options lose time value and the line runs down toward the debit on both sides, never past it while all four legs are held.

Set beside the single 50 calendar from the earlier post, the trade is plain:

- **The range is wider.** The single calendar broke even near 46.70 and 53.80, about $7 apart; the double calendar's break-evens are about $11.70 apart.
- **The cost is higher.** The debit, which is also the most either can lose in the model, is 1.59 against 0.94.
- **The peak is lower and moves.** The single calendar's best case, 1.35, came with the stock at 50. The double calendar's best case, 1.09, comes at 54, and at 50 it is barely ahead.

## Two far options make it about twice as exposed to implied volatility

Each far option carries more vega, the price change per point of implied volatility, than the near option at its strike. At the open the four legs net to about 0.053 per share, roughly $5.30 per double calendar for each point. The single 50 calendar was about $2.35. The [implied volatility post](/blog/implied-volatility-options-explained) explains why the longer option carries more.

Hold XYZ at three prices on the near expiration and move only the far options' implied volatility:

| Implied volatility at near expiration | XYZ at 46 | XYZ at 50 | XYZ at 54 |
| --- | --- | --- | --- |
| 30% | 1.63 | 0.82 | 1.90 |
| 40% | 2.31 | 1.64 | 2.68 |
| 50% | 3.10 | 2.58 | 3.56 |

With the stock unchanged at 50, ten points lower turns a 0.05 gain into a 0.77 loss, and ten points higher turns it into a 0.99 gain. At 46 and 54 the same ten points move the value by between 0.68 and 0.88. This is the [IV crush](/blog/selling-options-before-earnings) from the earnings post running the other way: a double calendar is hurt when the far options' implied volatility drops, though across an announcement the near options it sold can drop further, which offsets part of that loss.

The model moves only the far options on one day. On a real chain the two expirations carry their own implied volatilities and rarely move together, and the near date usually swings further, so a real result also depends on the gap between them.

## After the near expiration, what is left is a long strangle

If XYZ finishes between 46 and 54 on the near (front-month) expiration, both short options expire out of the money. What remains is a long 46 put and a long 54 call with 30 days left, which is a [long strangle](/blog/long-strangle-vs-long-straddle). At 50 that strangle is worth 1.64, close to the 1.59 paid for the whole structure.

That changes the position's character. The double calendar earned from decay; the strangle loses to it. Held without a decision, the remaining options keep losing time value every day the stock stays put, which is the [theta](/blog/theta-decay-explained) working against the holder instead of for them. The choices at that point are a new trade, not a continuation:

- **Close the long options.** The strangle is sold at its bid, and the result is fixed.
- **Sell new near options against them.** That opens a new double calendar on the same far legs, at whatever the chain then pays; [rolling](/blog/rolling-options-explained) covers what that is and is not.
- **Hold the strangle.** The position becomes a bet on a move in either direction, with its own break-evens and its own decay.

If XYZ finishes outside the range, one short option is in the money. Left open, it is assigned, and the trader is short 100 shares above 54 or long 100 shares below 46 against the long option at that strike.

## What can go wrong with four legs on two dates

The debit is the worst case while each short option is matched by its long option. The mechanics that can change the position, or the cost of carrying it:

- **Early assignment of a short leg.** A short put deep in the money can be exercised early with no dividend involved, and a short call can be exercised just before an ex-dividend date, as the [early exercise post](/blog/early-exercise-options) describes. The trader then holds shares, or a short stock position, against a long option.
- **A dividend owed on a short stock position.** A short call assigned before the ex-date leaves the trader owing the dividend, which can take the loss past the debit.
- **Four spreads to cross, not two.** Each leg has its own bid and ask, and the net price of a four-leg order is built from all of them, on the way in and again on the way out.
- **Two term structures.** Put and call implied volatilities can move differently from each other as well as across dates, so the two hills need not move together.

## Frequently asked questions

**Is a double calendar the same as an iron condor?** No. An [iron condor](/blog/iron-condor-explained) sells two strikes and buys two wings on one date for a credit, and it is short vega. A double calendar uses two dates, pays a debit, and is long vega.

**Where does a double calendar break even?** No closed formula gives it, because the far options still have time left at the near expiration. Pricing them at each stock price, at 40% here, puts the break-evens near 44.67 and 56.40.

**What is the most a double calendar can lose?** In this model, the debit, as long as each short option is matched by its long option at the same strike. A dividend owed on short stock after a short call is assigned can take the loss past it, and carrying assigned shares or a short stock position adds margin interest or borrowing costs. Holding the long options past the near expiration risks at most what is left of the debit.

**Why use puts below the stock and calls above it?** So that every option sold starts out of the money. The same strikes built entirely from calls would hold an in-the-money short call at 46, which is more exposed to early assignment.

## The bottom line

On the hypothetical XYZ, a double calendar at 46 and 54 cost 1.59. In the model, at the near expiration with implied volatility unchanged, it gained 0.72 at 46, 1.09 at 54 and only 0.05 at 50, broke even near 44.67 and 56.40, and moved by about $5.30 per point of implied volatility. With the stock between the strikes, what it left behind was a long strangle, a different position with its decay running the other way. More of the [income series](/blog/income) builds on the same two dates: a [diagonal spread](/blog/diagonal-spread-explained) moves the far strike as well as the date.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
