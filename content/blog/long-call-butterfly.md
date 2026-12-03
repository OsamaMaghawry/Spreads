---
title: "Long call butterfly explained: one debit, priced on a chain beside the iron butterfly"
slug: long-call-butterfly
excerpt: A long call butterfly buys one call below, sells two at the strike in the middle and buys one above, for a debit that is also its maximum loss; it pays most at one price at expiration and changes value slowly before then.
meta_description: "A long call butterfly on one hypothetical chain: a 1.30 debit that is the max loss, break-evens 47.30 and 52.70, and the iron butterfly on the same strikes."
search_title: "Long Call Butterfly Explained, Priced on One Chain"
author: Osama Safwat Maghawry
category: income
series_order: 74
tags: butterfly spread, long call butterfly, debit spread, iron butterfly, options
---

A **long call butterfly** is three call strikes on one stock and one
expiration: one call bought at a lower strike, two calls sold at a middle
strike, and one call bought at an upper strike the same distance above. It is
opened for a net debit, that debit is the most it can lose, and it pays the
most when the stock closes exactly on the middle strike at expiration.

The [iron butterfly post](/blog/iron-butterfly-explained) ended by noting that a
call butterfly on the same strikes has the same expiration shape but is bought
rather than sold. This post prices that call version on the same hypothetical
XYZ chain and follows it from the fill to the account after expiration, as
part of the [income series](/blog/income).

## Key takeaways

- A long call butterfly is a bull call spread below the middle strike plus a bear call spread above it, opened as one order.
- The debit is the maximum loss; the maximum gain is the distance between strikes less the debit, at exactly the middle strike.
- On the same strikes, it has the same expiration payoff as the iron butterfly, but the two fill at different prices.
- Before expiration its value moves slowly; at expiration a close between the wings leaves shares in the account.

## A long call butterfly is two vertical spreads that share a short strike

The four contracts read most easily as two [debit and credit verticals](/blog/debit-spread-vs-credit-spread)
joined at the middle:

- **The lower half.** Long the lower call, short one middle call: a [bull call spread](/blog/bull-call-spread-explained), bought for a debit.
- **The upper half.** Short the other middle call, long the upper call: a [bear call spread](/blog/call-credit-spread-explained), sold for a credit.

The two short calls are the body, where the payoff peaks. The two long calls
are the wings, and they cap the loss on each side. Because the upper half
takes in less than the lower half costs, the whole position is opened for a
debit.

Pages that explain the structure disagree on where the body goes. Some put it
at the strike nearest the stock; others place it above or below, at a price
the stock would have to reach. Neither is a rule: the middle strike is simply
the price where the position pays most, and moving it changes the debit and
the peak.

| Strikes | Debit at the natural | Debit at the mid | Peak at expiration | Break-evens |
| --- | --- | --- | --- | --- |
| 46/50/54 | 1.30 | 1.06 | $270 at $50.00 | $47.30 and $52.70 |
| 48/50/52 | 0.47 | 0.27 | $153 at $50.00 | $48.47 and $51.53 |
| 50/52/54 | 0.43 | 0.24 | $157 at $52.00 | $50.43 and $53.57 |

The narrower and the off-center versions cost less, but the gap between the
natural and the mid barely shrinks: 0.20 and 0.19 against 0.24. Four contracts
cross four bid-ask spreads, so on a small debit the quote's width is a large
share of the price, a cost the [bid-ask spread post](/blog/options-bid-ask-spread)
breaks down leg by leg.

Related: the [broken wing butterfly](/blog/broken-wing-butterfly) post keeps the 48/50 lower wing and body from this table and moves the upper wing from 52 to 58, turning the 0.47 debit into a credit with a larger loss above the upper wing.

## Long call butterfly example: a 1.30 debit for a $4.00-wide peak

Take the 30-day expiration on the hypothetical chain from the
[option chain post](/blog/how-to-read-an-option-chain), with XYZ at $50.00 and
implied volatility at 40%. The call rows the trade uses:

| Strike | Call bid | Call ask |
| --- | --- | --- |
| 46 | 4.65 | 4.85 |
| 50 | 2.24 | 2.34 |
| 54 | 0.85 | 0.93 |

A hypothetical trader buys one 46 call, sells two 50 calls and buys one 54
call, as one order. At the far side of each quote, the wings cost 4.85 + 0.93
= 5.78 and the two short calls bring in 2 × 2.24 = 4.48. The net debit is
**1.30** per share, **$130** per butterfly. At the midpoints it would be 1.06.

Each wing sits $4.00 from the body. The **maximum gain** is ($4.00 − $1.30)
× 100 = **$270**, at a close of exactly $50.00, where the 46 call is worth
$4.00 and the other three expire. The **maximum loss** is the **$130** debit,
at any close of $46.00 or lower, or $54.00 or higher. The **break-evens** are
$46.00 + $1.30 = **$47.30** and $54.00 − $1.30 = **$52.70**.

Settling each call against its strike gives the result at a few closes:

| XYZ closes at | What settles | Result per butterfly |
| --- | --- | --- |
| $45.00 | Nothing; all calls expire | −$130 |
| $48.00 | Long 46 call worth $2.00 | +$70 |
| $51.00 | Long 46 worth $5.00, two short 50s owe $2.00 | +$170 |
| $55.00 | Every call settles; they net to zero | −$130 |

These are mechanics, not a forecast: the table says nothing about how likely
any close is.

## Long call butterfly vs iron butterfly: one payoff, two fills

The iron butterfly on the same strikes sells the 50 put and 50 call and buys
the 46 put and 54 call. Held to expiration, the two positions pay the same
shape:

| Same 46/50/54 strikes | Long call butterfly | Iron butterfly |
| --- | --- | --- |
| Opened for | 1.30 debit | 2.76 credit |
| Maximum gain | $270 | $276 |
| Maximum loss | $130 | $124 |
| Break-evens | $47.30 and $52.70 | $47.24 and $52.76 |
| At the midpoints | 1.06 debit | 2.94 credit, so $106 max loss |

At the midpoints the two carry the same numbers: 1.06 at risk against a 2.94 peak. At the
natural the call version is 0.06 worse, because its lower wing is the
in-the-money 46 call, quoted 0.20 wide, where the iron version buys the
out-of-the-money 46 put, quoted 0.08 wide.

The other differences sit outside the payoff. The call butterfly pays its
debit up front, and a broker commonly holds nothing beyond it, since the debit
is the maximum loss; the iron butterfly takes in a credit and has a wing's
width held against it. Below the lower wing every call simply expires, where
the iron butterfly's two puts both settle and net out. Both are spreads, and
the [approval levels post](/blog/options-approval-levels) covers which tier a
broker places them in.

## Long call butterfly before expiration: the value moves slowly

The expiration payoff is a sharp peak. The position's value before then is
not. Priced with a standard model at the chain's 40% implied volatility and
zero rates, with XYZ unchanged at $50.00, the butterfly's model value rises
like this as days pass. The 1.07 at 30 days differs from the 1.06 mid only
because the quoted legs are rounded to the cent.

| Days left | 30 | 20 | 10 | 5 | 1 |
| --- | --- | --- | --- | --- | --- |
| Value at $50.00 | 1.07 | 1.29 | 1.72 | 2.22 | 3.16 |

![With the stock at 50, the hypothetical 46/50/54 long call butterfly is worth about 1.07 with 30 days left and 1.72 with 10, against a peak of 4.00 at expiration.](/assets/blog/long-call-butterfly-value-by-dte.svg)

Ten days after the fill, with the stock exactly where it started, the model
value is still 1.29, about what was paid at the natural. The forces behind
that curve:

- **Time works for it near the body.** The two short 50 calls lose [time value](/blog/theta-decay-explained) faster than the wings, so at $50 the position gains as days pass, and fastest at the end.
- **Volatility works against it.** The short calls carry more [vega](/blog/implied-volatility-options-explained) than the wings, so a rise in implied volatility lowers the value with the stock unchanged.
- **At the wings, time turns against it late.** At $46.00 the model value is about 0.81 with 30 days left and 0.91 with 10, then zero at expiration.

Closing early means selling the butterfly as one order: selling the 46 and
54 calls and buying back the two 50 calls. That order crosses the same
bid-ask spreads again and, unless it fills at the mid, fills below the model
value. These are model figures
for one hypothetical chain, not prices anyone has quoted.

## At expiration, a close between the wings leaves shares in the account

Options a cent or more in the money are
[exercised by exception](/blog/what-happens-options-expiration) unless the holder
says otherwise. For a long call butterfly that turns the payoff into a position.

![After expiration, the hypothetical 46/50/54 long call butterfly leaves nothing below 46, long 100 shares from 46 to 50, short 100 shares from 50 to 54, and no shares above 54.](/assets/blog/long-call-butterfly-account-after-expiry.svg)

Follow two closes through the account. At $48.00 the long 46 call is exercised:
the account buys 100 shares at $46.00, a $4,600 debit, and the three other calls
expire. The shares are worth $4,800, which with the $130 paid is the $70 in the
table, but the account now holds 100 shares with nothing above or below them.

At $52.00 the 46 call is exercised and both 50 calls are assigned: the account
buys 100 shares at $46.00 and sells 200 at $50.00, ending short 100 shares.
Short stock has no cap, needs a margin account, and brings a borrow cost and
any dividend owed.

A close exactly at $50.00 is [pin risk](/blog/pin-risk-options-expiration):
the 46 call is exercised, and zero, one or both 50 calls may be assigned, so
the account may wake up long 100, flat, or short 100. A close at exactly
$54.00 has the same edge: the long 54 call is at the money and is not
exercised automatically, so the account ends short 100 unless the holder
exercises it. The short calls can also be assigned before expiration, which
the [early exercise post](/blog/early-exercise-options) covers.

## The bottom line: the debit is the risk, and the peak is one price wide

A long call butterfly risks its debit to be paid the most at one closing price.
On the same strikes it is the iron butterfly bought instead of sold, and the
difference between them comes down to the quotes it crosses and what the
account holds after expiration.

## Frequently asked questions

- **Is a long call butterfly bullish or neutral?** That depends only on where the body sits. With the body at the stock's price, it pays most if the stock does not move; with the body above it, as in the 50/52/54 version, it pays most at a higher close.
- **What is the max loss on a long call butterfly?** The debit times 100, before fees: $130 at the natural or $106 at the mid on this chain.
- **Is a butterfly spread the same as an iron butterfly?** On the same strikes the two have the same expiration payoff, but the call version is bought for a debit and the iron version is sold for a credit, as the comparison above shows.

Read it as one position with two short calls at its center, and its slow value
before expiration and its shares after it stop being a surprise. The rest of
the [income series](/blog/income) keeps the same chain.

All figures on this page are hypothetical and are there to show the mechanics.
This post is educational and is not investment advice.
