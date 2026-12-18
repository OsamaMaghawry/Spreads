---
title: "Option vega explained: one call priced at three implied volatilities"
slug: option-vega-explained
search_title: "Option Vega Explained With Example: Dollars Per IV Point"
excerpt: Vega is the change in an option's price for one point of implied volatility. Priced on one hypothetical call at three volatilities and seven expirations, it comes out as a dollar figure per contract that shrinks as expiration nears.
meta_description: "Option vega explained with one worked example: a 50 call at 30%, 40% and 50% IV, about $5.71 per contract per point, and why vega falls near expiration."
author: Osama Safwat Maghawry
category: foundations
series_order: 85
tags: vega, implied volatility, option greeks, time to expiration, foundations
---

**Vega** is the estimated change in an option's price for a one-point change in its implied volatility, with the stock price and the days left held still. It is quoted per share, like the premium, so a vega of 0.057 means about $0.057 a share, or $5.70 on one contract of 100 shares, for each point implied volatility rises or falls.

This post adds to the [foundations series](/blog/foundations) after [implied volatility explained](/blog/implied-volatility-options-explained), which introduced vega in a paragraph. Here it gets a worked example of its own: one hypothetical at-the-money call and its 60-day neighbour, each priced at three implied volatilities, then the same call followed from 120 days to one. It describes how the number behaves and does not suggest anyone trade on it.

## Key takeaways

- **Vega is dollars per point.** Multiply the per-share figure by 100 for one contract.
- **More days, more vega.** The 60-day call carried about 1.4 times the 30-day call's vega.
- **It falls near expiration.** With one day left, the call's vega was under a fifth of its 30-day figure.
- **The side sets the sign.** A bought option gains when implied volatility rises; a sold one loses.

## One call at three implied volatilities shows what vega measures

The example uses the hypothetical XYZ chain from the [calendar spread](/blog/calendar-spread-explained) post: the stock at $50, a Black-Scholes model, no interest rate and no dividend. Every price is the model's estimate per share. Nothing changes between the columns below except the implied volatility fed into the model.

![The hypothetical XYZ 50 call with the stock at 50: the 30-day call costs 1.72, 2.29 and 2.86 at 30, 40 and 50 percent implied volatility, and the 60-day call costs 2.42, 3.23 and 4.04, so ten points add 0.57 and 0.81.](/assets/blog/option-vega-three-iv-levels.svg)

| 50 call, XYZ at $50 | IV 30% | IV 40% | IV 50% | Vega per share | Vega per contract |
| --- | --- | --- | --- | --- | --- |
| 30 days left | 1.72 | 2.29 | 2.86 | 0.057 | $5.71 |
| 60 days left | 2.42 | 3.23 | 4.04 | 0.081 | $8.06 |

Read the 30-day row first. Moving from 30% to 40% added 0.57, and moving from 40% to 50% added another 0.57. Ten points at 0.057 a point is 0.57, so the vega figure predicts both steps. On one contract that is $57.11 for ten points, or about $5.71 for each single point.

The 60-day row does the same with a larger step: 0.81 for every ten points, a vega of about 0.081, or $8.06 per contract per point. Same strike, same stock price, same volatility; the only difference is the extra 30 days, and those days carry more time value for a change in volatility to act on.

Two things make this example unusually tidy. The first is that the call is at the money, where vega barely changes as implied volatility moves, which is why the two steps came out equal. Away from the money it does change, as the strike table further down shows.

The second is that only one input moved. On a real screen the stock, the date and implied volatility all move at once, so the change in a mark is never vega alone: [delta](/blog/option-delta-explained) and [theta](/blog/theta-decay-explained) act on the same price at the same time. Vega answers a narrower question, how much of a change came from the volatility input, and it answers it only approximately.

Vega acts only on time value, the part of the premium above [intrinsic value](/blog/intrinsic-vs-extrinsic-value-options). Time value peaks at the money, which is why the 50 call carries the most vega on its expiration.

## Vega falls as expiration approaches, and not in a straight line

Hold the same 50 call at 40% and the stock at $50, and change only the days left. The vega shrinks each time, but it does not shrink at a constant rate.

![The vega of the hypothetical at-the-money XYZ 50 call at 40 percent implied volatility falls from about 11.36 dollars per contract with 120 days left to 8.06 at 60 days, 5.71 at 30 days, 2.76 at 7 days and 1.04 with one day left.](/assets/blog/option-vega-by-days-left.svg)

In this model, at-the-money vega grows with the square root of the time left rather than with the time itself, and that gives the chart its shape. Twice the days gives about 1.4 times the vega: the 60-day call's $8.06 is 1.41 times the 30-day call's $5.71. Four times the days gives about twice the vega: the 120-day call's $11.36 is just under double the 30-day figure.

Run the same arithmetic the other way and the last week stands out. From 7 days to 1, vega falls from $2.76 to $1.04, more than three fifths of what was left, while the 30 days from 120 to 90 took only about an eighth.

The reason is the same one behind [theta](/blog/theta-decay-explained). Near expiration there is little time value left, so a change in the volatility assumption has little to revalue. With one day left, ten points of implied volatility move this call by about $10 per contract; with 120 days left, the same ten points move it by about $114.

That does not make a short-dated option immune to volatility. Implied volatility on near expirations tends to move in larger jumps, especially around a scheduled event, as [selling options before earnings](/blog/selling-options-before-earnings) prices out. A small vega multiplied by a large move can still be a large change in dollars.

Related: [LEAPS delta, theta and vega](/blog/leaps-delta-theta) puts the same question to a two-year call, where vega is far larger than here.

## Strikes away from the money carry less vega, and theirs moves with volatility

Vega is largest at the strike nearest the stock and falls off on both sides, because time value does. The table holds the expiration at 30 days and reads vega per contract per point for four strikes at three levels of implied volatility.

| 30-day call, XYZ at $50 | Vega at IV 30% | Vega at IV 40% | Vega at IV 50% |
| --- | --- | --- | --- |
| 45 (in the money) | $2.56 | $3.55 | $4.13 |
| 50 (at the money) | $5.71 | $5.71 | $5.70 |
| 55 (out of the money) | $3.24 | $4.24 | $4.80 |
| 60 (further out) | $0.66 | $1.77 | $2.78 |

The 50 row is why the first example came out in equal steps: at the money, the vega figure hardly moves across 20 points of volatility. The other rows do move. At 30% the 55 call has $3.24 of vega; at 50% it has $4.80, so a vega read at one level understates what the next ten points do at that strike.

That is the same limit [delta](/blog/option-delta-explained) and [gamma](/blog/gamma-options-meaning) carry: each Greek is a local estimate at today's inputs, and the estimate itself changes as the inputs do.

## A position's vega is the sum of its legs, with the sign of each side

The contract's vega is positive for calls and puts alike: more priced-in movement makes either option worth more. Which side of the fill the trader is on sets the sign of the position.

- **One long 30-day 50 call.** About +$5.71 per point.
- **One short 30-day 50 call.** About -$5.71 per point, marked down by the same rise.
- **A [calendar spread](/blog/calendar-spread-explained) on that strike.** Short the 30-day, long the 60-day: +$8.06 - $5.71 = about +$2.35 per point, net long vega.
- **A 48/46 [put credit spread](/blog/put-credit-spread-explained) at 30 days, 40%.** Short 48 put (-$5.25), long 46 put (+$4.20): about -$1.05 per point, net short vega.

Ten of any of these carry ten times the figure. That is the after-the-fill view the [managing posts](/blog/managing) take up: a book of positions on one underlying has one net vega, and a change in implied volatility reaches every line of it at once. The [double calendar](/blog/double-calendar-spread) shows the same addition across four legs.

## Frequently asked questions

- **Is vega quoted per point or per percent?** Per point of implied volatility, so a move from 40% to 41% is one point. It is not a 1% change in the figure itself, which would be 40% to 40.4%.
- **Do puts have vega too?** Yes. In the model a put and a call on the same strike and expiration have the same vega, which [put-call parity](/blog/put-call-parity) explains: the two differ by stock and cash, which have none.
- **Does vega say how far the stock will move?** No. The [expected move](/blog/expected-move-options) reads a range off implied volatility; vega says nothing about direction or size.

## The bottom line

On the hypothetical XYZ chain, the 30-day 50 call moved 0.57 for every ten points of implied volatility, a vega of about $5.71 per contract per point, and the 60-day call moved 0.81, about $8.06. Followed toward expiration, the same call's vega fell to $1.04 with one day left, shrinking with the square root of the days rather than in a straight line. Away from the money vega is smaller, and it changes as volatility does; across a position it adds up leg by leg with the sign of each side.

Vega joins [delta](/blog/option-delta-explained), [theta](/blog/theta-decay-explained) and [gamma](/blog/gamma-options-meaning) in the [foundations series](/blog/foundations) as the sensitivity to the input the price implies.

Read next: [option rho explained](/blog/option-rho-explained) prices the same chain's 50 call and put at two interest rates.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
