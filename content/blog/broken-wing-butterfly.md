---
title: "Broken wing butterfly options example: one wing moved a strike at a time"
slug: broken-wing-butterfly
excerpt: A broken wing butterfly, or skip strike butterfly, has one wing farther from the body than the other; moving that wing out can turn the debit into a credit and puts a larger loss on that side.
meta_description: "Broken wing butterfly options example on one hypothetical chain: moving the upper wing from 52 to 56 turns a 0.47 debit into a 0.51 credit, max loss $349."
search_title: "Broken Wing Butterfly Options Example, Strike by Strike"
author: Osama Safwat Maghawry
category: income
series_order: 75
tags: broken wing butterfly, butterfly spread, skip strike butterfly, call spread, options
---

A **broken wing butterfly**, also called a skip strike butterfly, is an options butterfly spread whose two wings sit at
different distances from the middle strike. In the call version, one call is
bought below the body, two are sold at the body, and one is bought farther
above it than the lower wing sits below. The wider wing changes the price,
often from a debit to a credit, and moves the risk to one side.

The [long call butterfly post](/blog/long-call-butterfly) priced a balanced
butterfly on the hypothetical XYZ chain. This post keeps that chain, fixes the
lower wing and the body, and moves the upper wing out one strike at a time to
show what each skipped strike does, as part of the [income series](/blog/income).

## Key takeaways

- A broken wing butterfly, also called a skip strike butterfly, is, in the call version, a balanced butterfly plus a call credit spread above it, entered as one order.
- Each strike the upper wing moves out adds $2 of width above it and less credit than the strike before.
- On a credit, nothing is lost if the stock closes below the lower wing; the whole maximum loss sits on the broken side.
- Before expiration, the position behaves like a small short stock position, not like a neutral butterfly.

## A broken wing butterfly is a butterfly with one wing pushed out

A balanced call butterfly has wings the same distance from the body. The
48/50/52 below is $2 wide on each side. Moving the upper long call from 52 to
56 makes the upper wing $6 wide while the lower stays $2 wide. That is the
"broken" wing, and the structure reads most easily in two ways:

- **A butterfly plus a credit spread.** The 48/50/56 is the balanced 48/50/52 plus a short 52/56 call spread: sell the 52 call, buy the 56 call. The two 52 calls cancel, which is why it trades as three strikes.
- **Two verticals of unequal width.** It is also a $2 [bull call spread](/blog/bull-call-spread-explained), 48/50, joined to a $6 [bear call spread](/blog/call-credit-spread-explained), 50/56. The wider credit spread brings in more than the narrow debit spread costs.

The first reading explains the price and the risk together. The added
52/56 call spread pays a credit, which is what pulls the debit down, and it can lose its $4 width less that credit, which is the extra risk above 56.

## Broken wing butterfly example: the upper wing moved from 52 to 58

Take the 30-day expiration from the [option chain post](/blog/how-to-read-an-option-chain),
with XYZ at $50.00 and implied volatility at 40%. That post listed strikes 46
to 54. The 56 and 58 rows below extend it with quotes set around model prices at the same volatility, so they are as hypothetical as the rest:

| Strike | Call bid | Call ask |
| --- | --- | --- |
| 48 | 3.33 | 3.43 |
| 50 | 2.24 | 2.34 |
| 52 | 1.42 | 1.52 |
| 54 | 0.85 | 0.93 |
| 56 | 0.48 | 0.54 |
| 58 | 0.25 | 0.31 |

A hypothetical trader buys one 48 call, sells two 50 calls and buys one upper
call, as one order. At the natural, buying at the ask and selling at the bid, the 48 call costs 3.43 and the two 50
calls bring in 2 × 2.24 = 4.48, so those three legs alone take in 1.05. The upper call's ask is subtracted from that. The mid uses the midpoint of each bid and ask instead:

| Upper wing | Net at the natural | Net at the mid | Close below 48 | Close at 50 | Close above the upper wing | Upper break-even |
| --- | --- | --- | --- | --- | --- | --- |
| 52 (balanced) | 0.47 debit | 0.27 debit | −$47 | +$153 | −$47 | $51.53 |
| 54 | 0.12 credit | 0.31 credit | +$12 | +$212 | −$188 | $52.12 |
| 56 | 0.51 credit | 0.69 credit | +$51 | +$251 | −$349 | $52.51 |
| 58 | 0.74 credit | 0.92 credit | +$74 | +$274 | −$526 | $52.74 |

The results are per butterfly at expiration, at the natural, before fees.
Take the 48/50/56 line. Below $48 every call expires and the $51 credit is
the result. At exactly $50.00 the 48 call is worth $2.00, so the result is
$200 + $51 = **$251**. From $50 the two short calls lose two dollars for every dollar the stock rises, with the 48 call gaining only one, so the result falls $100 per dollar and crosses zero at $52.51. At $56.00 and above, the calls net to a $4.00 loss
per share, which against the credit is **−$349**.

![Below 48, the hypothetical 48/50/56 broken wing butterfly keeps its 51 dollar credit where the balanced 48/50/52 loses its 47 dollar debit, but above 56 it loses 349 dollars.](/assets/blog/broken-wing-butterfly-payoff.svg)

The balanced 48/50/52 has a break-even on each side, $48.47 and $51.53. Each
credit version has only the upper one, because below 48 it keeps its credit.
These are mechanics, not a forecast: the table says nothing about how likely
any close is.

## Each skipped strike adds $2 of width and a smaller credit

Read the table down the rows instead of across. Moving the upper wing from 54
to 56 adds 0.39 of credit at the natural, $39, and adds $161 to the loss above
the wing. Moving it from 56 to 58 adds $23 and $177. The arithmetic behind
the pattern:

- **The width grows by the full $2.** Every strike the wing moves out widens the short call spread inside the position by $2, so the loss above the wing grows by $200 less whatever extra credit the move brings in.
- **The credit grows by less each time.** Each move adds a $2 call credit spread one strike farther out of the money, and farther out the gap between neighbouring calls shrinks, so each extra strike brings in less than the one before: 0.59, then 0.39, then 0.23 at the natural.
- **The peak rises by the same small amount.** Whatever credit is added also lifts the result at $50.00 and below $48, which is why the peak climbs from $153 to $274 by small steps.

![Moving the hypothetical upper wing from 52 to 58 turns a 47 dollar loss below 48 into a 74 dollar gain, while the loss above the wing grows from 47 to 526 dollars.](/assets/blog/broken-wing-butterfly-skipped-strikes.svg)

None of this makes one version better than another: each is a different
price for a different shape. What the bars show is that the credit kept below
48 is paid for on the other side. The [credit spread max loss post](/blog/credit-spread-max-loss)
works the same width-minus-credit arithmetic for a plain vertical.

The mid column tells the same story with a twist. At the midpoints the
balanced 48/50/52 costs 0.27 and the 48/50/56 takes in 0.69, but the gap
between the natural and the mid stays near 0.20 on every line, because every
version crosses the bid-ask spread on three strikes. On a credit of half a
dollar, that gap is a large share of the price, which the
[bid-ask spread post](/blog/options-bid-ask-spread) breaks down leg by leg.

## Before expiration, a broken wing butterfly leans short

A balanced butterfly with its body at the stock price starts with almost no
delta: on this chain the 48/50/52 is close to zero. The 48/50/56 does not.
Priced with a standard model at 40% and zero rates, its [delta](/blog/option-delta-explained)
at the fill is about −0.21 per share, so per butterfly it moves roughly like
21 shares sold short. That is the short 52/56 call spread inside it.

Closing at the model value, after the 0.51 natural credit, would give these
results per butterfly before fees. The 30-day column is the moment of the
fill: the −$17 at $50 is the gap between the natural and the model value.

| XYZ at | 30 days left | 10 days left | 1 day left | Expiration |
| --- | --- | --- | --- | --- |
| $46.00 | +$41 | +$69 | +$52 | +$51 |
| $50.00 | −$17 | +$46 | +$168 | +$251 |
| $54.00 | −$117 | −$119 | −$147 | −$149 |
| $58.00 | −$221 | −$281 | −$347 | −$349 |

With the stock unchanged, most of the move toward the peak arrives in the
last days, as with the balanced butterfly. A rise shows up at once: at $54
the result is already most of the way to its expiration value with 30 days left. A real
close crosses the bid-ask spread on three strikes again, so it fills worse
than the model unless it fills at the mid. These are model figures for one
hypothetical chain, not prices anyone has quoted.

## At expiration, a close between 50 and 56 leaves the account short 100 shares

At expiration, a close between the wings leaves shares, as it does for any
call butterfly. Options a cent or more in the money are
[exercised by exception](/blog/what-happens-options-expiration):

- **Below $48.** Every call expires. The account keeps the credit and holds nothing.
- **Between $48 and $50.** The 48 call is exercised: the account buys 100 shares at $48.00 and holds them. That takes $4,800 of cash or margin.
- **Between $50 and $56.** The 48 call is exercised and both 50 calls are assigned: the account buys 100 at $48 and sells 200 at $50, ending **short 100 shares**. Short stock needs a margin account and has no cap.
- **Above $56.** All four calls settle and the shares net to zero. The cash is the $4.00 loss per share.

A close at or within a few cents of $50 or $56 is [pin risk](/blog/pin-risk-options-expiration),
and the short calls can be assigned early. Because the loss sits on one side,
the collateral does too: on a credit version no premium was paid up front against the loss, so a broker commonly holds an amount near the broken side's loss. The
exact figure is set by the broker, and the [buying power post](/blog/options-buying-power-requirement)
covers how it is computed.

## The bottom line: the broken wing moves the risk, it does not remove it

A broken wing butterfly is a balanced butterfly with a call credit spread
added on the side of the wider wing. On this chain each skipped strike added
less than $60 of credit and $2 of width, $200 less that credit in added loss above the wing, and turned a
neutral position into one that leans short.

## Frequently asked questions

- **Is a broken wing butterfly the same as a skip strike butterfly?** Yes, both names describe the same structure: one wing is wider than the other because a strike is skipped.
- **Is a broken wing butterfly opened for a credit or a debit?** Either: on this chain the 48/50/52 costs 0.47 at the natural, and moving the upper wing to 54 or beyond turns it into a credit, with a larger loss above the wing.
- **What is the max loss on a broken wing butterfly?** The wider wing's width less the narrower wing's width, less any credit or plus any debit, times 100: on the 48/50/56, ($6 − $2 − $0.51) × 100 = $349, before fees.
- **Can a put broken wing butterfly do the same?** Yes, mirrored: skipping strikes on the lower put wing moves the risk below the position instead of above it.

Read it as a butterfly plus one credit spread and its price, its lean and its
account after expiration follow. The rest of the [income series](/blog/income)
keeps the same chain.

All figures on this page are hypothetical and are there to show the mechanics.
This post is educational and is not investment advice.
