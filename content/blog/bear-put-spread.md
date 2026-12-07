---
title: "Bear put spread example: priced at the mid and the natural, before and at expiration"
slug: bear-put-spread
excerpt: A bear put spread buys a put and sells a lower-strike put on the same expiration for a net debit; on one hypothetical chain the fill price moves the risk, the gain and the break-even, and an expiration between the strikes leaves the account short 100 shares.
meta_description: "Bear put spread example on a hypothetical chain: max loss $91 at the mid, $101 at the natural, its value before expiry, and why it can end short shares."
search_title: "Bear Put Spread Example: Mid vs Natural, Before Expiration"
author: Osama Safwat Maghawry
category: hedging
series_order: 79
tags: bear put spread, put debit spread, vertical spread, max loss, options
---

A **bear put spread** is a vertical spread that buys a put and sells a put with a lower strike on the same stock and expiration, for a net debit. The debit is the most it can lose, the width between the strikes less the debit is the most it can gain, and the break-even is the higher strike less the debit.

Worked on a quoted chain, the example shows what a payoff diagram leaves out: the fill price moves all three numbers, the spread is worth less than its width until the last days, and a leg can turn into shares.

This [hedging series](/blog/hedging) post uses the hypothetical XYZ chain from [how to read an option chain](/blog/how-to-read-an-option-chain), and mirrors the [bull call spread](/blog/bull-call-spread-explained) on that chain with puts in place of calls.

## Key takeaways

- **Two puts, one debit.** A long higher-strike put and a short lower-strike put, same expiration.
- **The debit is the maximum loss.** The width less the debit is the maximum gain.
- **The fill price moves every number.** Here, mid and natural differ by $10 of risk.
- **The full width arrives only at expiration.** Before then, the short put's time value holds the spread under it.
- **Between the strikes at expiration, the account can end up short shares.** Nothing offsets the exercised put.

## How does a bear put spread work?

The long put is the higher strike and the more expensive option; the short put at the lower strike pays back part of its cost. It also caps the gain: below the lower strike, every dollar the long put gains at expiration, the short put loses.

At expiration the result depends only on where the stock closes against the two strikes:

- **Above the higher strike.** Both puts expire worthless; the whole debit is lost.
- **Between the strikes.** Only the long put has value, its strike less the stock price.
- **Below the lower strike.** The pair is worth exactly the width.

Between the strikes, the position is ahead only once the long put is worth more than the debit, which is why the break-even sits below the higher strike. It is a [debit spread](/blog/debit-spread-vs-credit-spread), paid for up front; the [bear call spread](/blog/call-credit-spread-explained) takes the same direction for a credit.

The same two puts bought against 100 shares already held are the [put spread hedge](/blog/put-spread-hedge), a floor under the shares that stops at the lower strike. Here the spread stands alone, with no shares behind it, which changes what the account holds when a leg is exercised.

## Bear put spread example: the 50/48 costs 0.91 at the mid and 1.01 at the natural

XYZ is hypothetical, at $50.00, with 30 days to expiration. The put quotes from the series chain, with the mark (the midpoint of bid and ask):

| Strike | Put bid | Put ask | Mark |
| --- | --- | --- | --- |
| 50 | 2.24 | 2.34 | 2.29 |
| 48 | 1.33 | 1.43 | 1.38 |

The spread buys the 50 put and sells the 48 put. Its price depends on where each leg fills:

- **At the natural.** Buy the 50 put at the ask, 2.34, and sell the 48 put at the bid, 1.33. Debit **1.01**, or $101. Maximum gain ($2.00 less $1.01) × 100 = **$99**. Break-even $50.00 less $1.01 = **$48.99**.
- **At the mid.** Pay the marks: 2.29 less 1.38 is **0.91**, or $91. Maximum gain $109. Break-even **$49.09**.

![On the 2.00 width of a hypothetical 50/48 bear put spread, the mid puts 0.91 at risk against 1.09 of gain, and the natural 1.01 against 0.99.](/assets/blog/bear-put-spread-mid-vs-natural.svg)

The ten cents between the fills are not a fee on the side. They come out of the maximum gain and go into the maximum loss, and the break-even moves down with them. Set side by side as [return on risk](/blog/return-on-risk-vs-return-on-capital) sets them, gain against loss is $109 against $91 at the mid and $99 against $101 at the natural. The ratio comes from the price paid and says nothing about what the spread will do.

The debit is not the 50/52 bull call spread's 0.82, and nothing says it should be. With no interest rate or dividend, a put spread and a call spread on the same strikes sum to the width, by [put-call parity](/blog/put-call-parity): the 48/50 call spread marks at 3.38 less 2.29, or 1.09, and 1.09 plus 0.91 is 2.00.

A limit at the mid may not fill; the [options bid-ask spread](/blog/options-bid-ask-spread) post explains why a two-legged order crosses two quotes. These figures show mechanics on an invented chain, not a result to expect.

## Why is a bear put spread worth less than its width before expiration?

Before expiration each put still carries time value, and the short put's works against the position when the stock falls. On the chain's model, with implied volatility (the market's priced-in size of moves) held at 40% and nothing else changing, the spread marks like this:

| XYZ at | 30 days left | 15 days left | 1 day left | Expiration |
| --- | --- | --- | --- | --- |
| $46.00 | 1.45 | 1.58 | 1.99 | 2.00 |
| $48.00 | 1.19 | 1.23 | 1.61 | 2.00 |
| $50.00 | 0.91 | 0.84 | 0.41 | 0.00 |
| $52.00 | 0.65 | 0.49 | 0.01 | 0.00 |

Read the top row. If XYZ fell to $46.00 right after the fill, the spread would mark at about 1.45, not 2.00, because the short 48 put would still hold time value. With 15 days left it would be about 1.58; only in the last days does it near the full width.

![Before expiration a hypothetical 50/48 bear put spread is worth less than 2.00 below the strikes and more than zero above them.](/assets/blog/bear-put-spread-value-before-expiry.svg)

The flat curve cuts both ways:

- **A move down pays slowly at first.** Delta, the change in the spread's price per $1 move in the stock, is about −0.14 at the fill: roughly $14 per spread for a $1.00 fall, against about $48 for the 50 put alone.
- **A move up costs slowly at first.** At $52.00 with 30 days left the mark is still 0.65.
- **Time cuts against it at the higher strike, and for it at the lower.** At an unchanged $50.00 the mark slides from 0.91 to 0.41 by the last day; at $48.00 it climbs from 1.19 to 1.61.

Those marks are midpoints. Closing sells the 50 put at its bid and buys the 48 put at its ask, so a close at the natural comes in about 0.10 below the mark on a chain quoted like this one.

## What does the account hold after a bear put spread expires?

The account holds one long put and one short put, and each can turn into shares on its own schedule. What happens at [options expiration](/blog/what-happens-options-expiration) depends on the close:

| XYZ closes | 50 put (long) | 48 put (short) | Account on Monday |
| --- | --- | --- | --- |
| Below $48.00 | Exercised: sells 100 at $50 | Assigned: buys 100 at $48 | No shares, $200 received |
| Between $48.00 and $50.00 | Exercised: sells 100 at $50 | Expires | Short 100 shares at $50.00 |
| Above $50.00 | Expires | Expires | No position |

A close at exactly $50.00 leaves the 50 put at the money, so it is not exercised automatically; a close at exactly $48.00 leaves the short put's assignment unknown, the pin case below.

The middle row is the one a payoff diagram hides. A long equity put at least $0.01 in the money is usually exercised automatically under the Options Clearing Corporation's exercise-by-exception rule, unless its holder instructs otherwise before the cutoff. With no shares to deliver, the exercise sells shares the account does not own:

- **The account is short 100 XYZ at $50.00.** A $5,000 short position, with no cap on a gap up over the weekend.
- **Short selling needs approval and a borrow.** Without them, as in a cash account, a broker may not allow the position, or may close it on its own terms.
- **A close near $48.00 is uncertain.** Whether the short put is assigned may not be known until the assignment notice arrives the next business day, which is [pin risk](/blog/pin-risk-options-expiration).

Closing the spread before the final bell ends the position at its market value rather than at one of these expiration outcomes.

The short put can also be [assigned early](/blog/early-exercise-options), since US equity options are American-style. That is uncommon and tends to happen deep in the money, when little time value is left. If it does, the account [buys 100 shares](/blog/option-assignment-what-happens) at $48.00, which needs $4,800 in cash or margin, and the long 50 put still gives the right to sell them at $50.00. That pair is a [protective put](/blog/protective-put-explained), not a missing leg.

## Frequently asked questions

**What is the max loss on a bear put spread?** The net debit paid, times 100. On the 50/48 spread that is $91 at the mid or $101 at the natural.

**What is the break-even of a bear put spread?** The higher strike less the debit: $49.09 or $48.99 here, at expiration. Before then the mark there is not the debit: at $49.09 the model gives about 1.03 with 30 days left, 1.01 with 15, and 0.94 with one.

**Is a bear put spread the same as a put debit spread?** Yes. It is also called a long put vertical. A put debit spread buys the higher strike; "bear" names the direction it gains from.

**How is a bear put spread different from buying the put alone?** On this chain the 50 put bought alone at the 2.34 ask risks $234, breaks even at $47.66 and could gain up to $4,766 if XYZ went to zero. The spread at the natural risks $101, breaks even at $48.99 and is capped at $99.

## The bottom line

A bear put spread has a capped loss and a capped gain, both set by the width and the fill. On the example chain, ten cents between mid and natural moves $10 of risk. Before expiration the spread is worth less than its width below the strikes, and an expiration between them leaves the account short 100 shares.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
