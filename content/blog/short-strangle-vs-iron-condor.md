---
title: "Short strangle vs iron condor: the same short strikes, with and without wings"
slug: short-strangle-vs-iron-condor
search_title: "Short Strangle vs Iron Condor: Credit, Margin, Max Loss"
excerpt: A short strangle and an iron condor can sell the same two strikes; the condor's bought wings cost part of the credit and cap the loss on each side, which the strangle leaves open.
meta_description: "Short strangle vs iron condor on one hypothetical chain: the same 48 put and 52 call for a 2.75 credit, uncapped above, or 1.03 with wings and a $97 max loss."
author: Osama Safwat Maghawry
category: income
series_order: 76
tags: short strangle, iron condor, naked options, buying power, options
---

A **short strangle** is a short out-of-the-money put and a short
out-of-the-money call on the same stock and expiration, sold together for one
credit, with nothing bought behind either of them. An iron condor sells the
same two options and also buys a put further below and a call further above,
called the wings, which cap the loss on each side.

This post continues the [income series](/blog/income) from [iron condor
explained](/blog/iron-condor-explained), on the same hypothetical XYZ chain.
It compares the two on the same short strikes: credit, loss on a large move,
buying power, and assignment.

## Key takeaways

- On the example chain the wings cost 1.72 of the 2.75 strangle credit.
- The condor's loss stops at width less credit; the strangle's keeps growing.
- The payoffs cross at 44.28 and 55.72; beyond them the strangle loses more.
- A strangle is typically margined as two uncovered options, by a moving formula.

## A short strangle is an iron condor with the wings left off

Both positions start from the same pair of sales. What differs is what sits
behind each short option:

- **The short put.** A lower long put sits behind it in the condor only.
- **The short call.** A higher long call caps it in the condor only.
- **The credit.** The strangle keeps all of it; the condor spends part on the wings.

Whatever the buyer of those two options could make, the seller of a strangle
can lose, which is why the call side has no ceiling.

Related: [long strangle vs long straddle](/blog/long-strangle-vs-long-straddle) takes the buyer's side: a long 48/52 strangle beside a long straddle, priced on a different hypothetical chain.

## Example: the 48/52 strangle and the 46/48/52/54 condor on one chain

Take the 30-day expiration on the hypothetical chain from the condor post,
with XYZ at $50.00. These are the four quotes the two positions draw on:

| Option | Bid | Ask | In the strangle | In the condor |
| --- | --- | --- | --- | --- |
| 46 put | 0.71 | 0.79 | Not used | Bought |
| 48 put | 1.33 | 1.43 | Sold | Sold |
| 52 call | 1.42 | 1.52 | Sold | Sold |
| 54 call | 0.85 | 0.93 | Not used | Bought |

A hypothetical trader sells each short option at its bid and buys each wing at
its ask, as an order that fills immediately would. Per share, and per one-lot:

- **Strangle credit.** 1.33 + 1.42 = 2.75, or $275.
- **Strangle break-evens.** $48.00 − $2.75 = $45.25 and $52.00 + $2.75 = $54.75.
- **Cost of the wings.** 0.79 + 0.93 = 1.72.
- **Condor credit.** 2.75 − 1.72 = 1.03, or $103.
- **Condor max loss.** ($2.00 − $1.03) × 100 = $97, with break-evens at $46.97 and $53.03.

Settling every leg against its own strike at expiration gives these results
for one of each:

| XYZ closes at | Short strangle | Iron condor |
| --- | --- | --- |
| $40.00 | −$525 | −$97 |
| $45.00 | −$25 | −$97 |
| $47.00 | +$175 | +$3 |
| $50.00 | +$275 | +$103 |
| $53.00 | +$175 | +$3 |
| $55.00 | −$25 | −$97 |
| $60.00 | −$525 | −$97 |

Each strangle row is the credit less the losing option's value at the close:
at $40.00 the 48 put is worth $8.00, so $2.75 − $8.00 = −$5.25 a share. The
[iron condor post](/blog/iron-condor-explained) works the condor rows leg by
leg.

![At expiration the hypothetical short strangle keeps 275 dollars between 48 and 52 but keeps falling past its break-evens, while the iron condor keeps 103 dollars and stops at a 97 dollar loss, and the two lines cross at 44.28 and 55.72.](/assets/blog/strangle-vs-condor-payoff.svg)

## Short strangle max loss: the payoffs cross at 44.28 and 55.72

Between the short strikes the strangle's result is larger by 1.72, the price
of the wings it did not buy.

That gap stays at 1.72 all the way out to the wing strikes, 46 and 54, and narrows only beyond them, where the wings start to pay. At
$45.00 the strangle is down $25 while the condor is down its full $97: the
condor has reached its floor, and the strangle has used up only part of its
larger credit.

The crossing points follow from the credit. The strangle loses 0.97 a share,
the condor's maximum, once the stock is 2.75 + 0.97 = 3.72 past a short
strike: $48.00 − $3.72 = $44.28 below, and $52.00 + $3.72 = $55.72 above.

Beyond those closes the condor stays at −$97 and the strangle keeps falling a
dollar a share for every dollar the stock travels: $525 at $40.00 or $60.00.

The two sides of the strangle do not end the same way. The put side is
bounded only by the stock reaching zero: ($48.00 − $2.75) × 100 = $4,525 on
one strangle. The call side has no bound at all, because a stock has no
ceiling, which is the case the [naked call risk post](/blog/naked-call-risk)
takes apart. None of this says which shape anyone ought to hold, only where
each one stops.

Related: a [jade lizard](/blog/jade-lizard) sells the same 48 put and 52 call at these bids and adds a long 53 call to cap the call side, priced on the same hypothetical chain.

## Short strangle buying power: a formula that moves with the stock

The condor's reserve usually follows its payoff: the width less the whole
credit, $97, because only one wing can lose. That is the exchange treatment most
brokers apply, not a guarantee.

A strangle has no long legs, so it is typically margined as two uncovered
options, by a formula that varies by firm (see the [buying power
post](/blog/options-buying-power-requirement)). Below is one commonly cited
exchange minimum, as an illustration only: not any broker's quote, and brokers
may require more.

Under that minimum, each uncovered side needs the option's price plus 20% of
the stock's price, less any amount the option is out of the money, and never
less than the option's price plus 10% of the stock's price (of the strike, for
a put). A strangle then needs the larger side plus the other side's price.
At the fill the formula uses the prices the options were sold at:

- **Call side.** 1.42 + 10.00 (20% of $50) − 2.00 (out of the money) = 9.42, or $942.
- **Put side.** 1.33 + 10.00 − 2.00 = 9.33, or $933.
- **The strangle.** $942 + $133 (the put's price) = $1,075. That total includes both premiums; less the $275 received, if the broker nets it that way, it holds $800, beside the condor's $97 ($200 width less credit).

The figure does not sit still: once the position is open it is recalculated with the options' current prices. Suppose XYZ rises to $54.00 with 20 days left
and implied volatility unchanged, and a Black-Scholes model prices the 52 call
near 3.14 and the 48 put near 0.24; those prices are hypothetical. The call is
now in the money, so nothing is subtracted: 3.14 + 10.80 (20% of $54) = 13.94,
or $1,394, plus the put's $24, for $1,418, or $1,143 less the $275 received. The condor's reserve is still $97: its $200 width has not moved.

![Held at the fill, the hypothetical condor reserves 97 dollars and the strangle an illustrative 800 dollars, a 1,075 dollar requirement less the 275 dollar credit; if XYZ closes at 40 or 60, the condor loses 97 dollars and the strangle 525.](/assets/blog/strangle-vs-condor-buying-power.svg)

## Before expiration the strangle carries the exposure the wings would have offset

Before expiration, each wing offsets part of the exposure of the short option
beside it, every day the position is open.

- **Implied volatility.** A rise lifts both costs to close; the wings gain too, so the condor's rises less.
- **Gamma.** Near a short strike the strangle's delta changes faster, with no long option to slow it.
- **Time decay.** The same short options decay in both; in the condor the wings' own decay offsets part of it.

One figure for the first point: with XYZ at $50.00 and 30 days left, the
same model prices the strangle's two options at 2.85 at 40% [implied
volatility](/blog/implied-volatility-options-explained) and 3.39 at 45%. That
five-point rise adds about $54 to the cost of closing the strangle, and about
$8 to the condor's, from 1.21 to 1.29. These are model figures, not quotes.

## Assignment and approval: the strangle has nothing behind either short option

Either short option can be assigned in both positions (see the [assignment
post](/blog/option-assignment-what-happens)). What differs is what is left
afterwards, and which accounts can hold the position.

- **Put assigned.** Long 100 shares at $48.00, with no long put beneath them in the strangle.
- **Call assigned.** With no shares held, short 100 shares at $52.00, with nothing capping a rise in the strangle.
- **Approval tier.** The uncovered call commonly puts a strangle in a broker's naked-call tier; see [options approval levels](/blog/options-approval-levels).

In the condor, the wing on the assigned side still stands behind the shares
for as long as it remains open. Early assignment on the call is most likely
just before an ex-dividend date, as on any short call, and short shares owe
that dividend.

Related: the [iron butterfly](/blog/iron-butterfly-explained) moves both
short strikes to one price; the [max loss post](/blog/credit-spread-max-loss)
derives the condor's width-less-credit formula.

## Frequently asked questions

- **What is the difference between a short strangle and an iron condor?** The condor adds a long put below and a long call above, which cap the loss.
- **Does a short strangle have unlimited risk?** On the call side, yes: it is undefined risk. On the put side the loss stops at zero, $4,525 on the example.
- **How much buying power does a short strangle need?** It varies by broker and moves with the stock. On the example, one illustrative exchange minimum gives $1,075, or $800 net of the credit, against $97 for the condor.

## The bottom line

A short strangle and an iron condor can sell the same two strikes. The
condor's wings take part of the credit and put a floor under the loss on each
side; the strangle keeps the full credit, with no cap on the call side and only zero under the put.

On this chain that comes to 2.75 against 1.03, a crossing at 44.28 and 55.72,
and a reserve that holds still for the condor and moves with the stock for
the strangle. The [income series](/blog/income) continues on the same
hypothetical chain.

All figures on this page are hypothetical and are there to show the
mechanics. This post is educational and is not investment advice.
