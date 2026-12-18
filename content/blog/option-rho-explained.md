---
title: "Option rho explained: what a one-point rate move does to a call and a put"
slug: option-rho-explained
search_title: "Option Rho Explained With Example: Calls, Puts and Time"
excerpt: Rho is the change in an option's price for a one-point change in interest rates. On one hypothetical chain it is about $2 per contract for a 30-day option and about $41 to $51 for a two-year one, and the rate it measures already shows on the chain as the gap between a call and a put on one strike.
meta_description: "Option rho with one worked example: a 50 call and put at 4% and 5%, about $2 per contract at 30 days and $41 at two years, and why calls gain and puts lose."
author: Osama Safwat Maghawry
category: foundations
series_order: 89
tags: rho, interest rates, option greeks, put-call parity, foundations
---

**Rho** is the estimated change in an option's price for a one-point change in the interest rate, with the stock price, implied volatility and the days left held still. A call's rho is positive and a put's is negative, so a rise in rates nudges calls up and puts down. Like the other Greeks it is quoted per share: a rho of 0.02 means about $0.02 a share, or $2 on one contract of 100 shares, for each point the rate moves.

This post continues the [foundations series](/blog/foundations) after [option vega explained](/blog/option-vega-explained), and it uses the same hypothetical XYZ chain. It prices one 30-day and one two-year option at two interest rates, shows rho growing with the time left, and ties it back to [put-call parity](/blog/put-call-parity), where the rate already shapes the gap between a call and a put. It describes how the number behaves and does not suggest anyone trade on it.

## Key takeaways

- **Rho is dollars per rate point.** Multiply the per-share figure by 100 for one contract.
- **Calls gain, puts lose.** A higher rate raises a call's model price and lowers a put's.
- **Time drives it.** The two-year call carried about twenty times the 30-day call's rho.
- **The chain already prices it.** At the money, call minus put on one strike is roughly the interest on the strike, and rho is how that gap moves.

## One point of interest barely moves a 30-day option and moves a two-year one by dollars

The worked example is hypothetical: XYZ at $50.00, no dividend, implied volatility 40%, a Black-Scholes model, and every price the model's estimate per share. Each option is priced twice, once with the interest rate at 4% and once at 5%. Nothing else changes between the two columns.

| XYZ 50 strike, stock $50, IV 40% | Rate 4% | Rate 5% | Change per share | Rho per contract at 4% |
| --- | --- | --- | --- | --- |
| 30-day call | 2.37 | 2.39 | +0.02 | +$2.00 |
| 30-day put | 2.20 | 2.18 | -0.02 | -$2.09 |
| Two-year call | 12.73 | 13.15 | +0.42 | +$40.96 |
| Two-year put | 8.89 | 8.39 | -0.50 | -$51.35 |

Read the 30-day rows first. A full point of interest moved the call up by two cents and the put down by two cents. On one contract that is about $2 either way, less than the [bid-ask spread](/blog/options-bid-ask-spread) on many option rows and smaller than a day of [theta](/blog/theta-decay-explained) at this strike.

The two-year rows are a different size. The same point moved the call up 0.42 and the put down 0.50, about $42 and $50 per contract. That is [LEAPS](/blog/leaps-options-explained) territory, where the interest on a strike two years away is no longer a rounding error.

The signs come from what each option does with the strike's cash:

- **A call defers paying the strike.** The holder buys the shares later and keeps the $5,000 until then. A higher rate makes that delay worth more, so the call is priced higher.
- **A put defers receiving the strike.** The holder sells the shares later and collects the $5,000 only then. A higher rate makes money that arrives later worth less today, so the put is priced lower.

The change column and the rho column differ slightly on the two-year put, 0.50 against 0.51 a share. Rho is the slope at 4%, and the slope shifts as the rate rises (the put's rho is about -0.49 at 5%), the same local-estimate limit that [vega](/blog/option-vega-explained) and [delta](/blog/option-delta-explained) carry. On the two-year call, 0.42 against 0.41 is mostly rounding in the two prices.

## Rho grows roughly in step with the time left and fades toward zero near expiration

Hold the strike, the stock and implied volatility still, set the rate at 4%, and change only the days to expiration. Rho shrinks toward zero as expiration nears, on both the call and the put.

![The rho of the hypothetical at-the-money XYZ 50 call and put at 4 percent interest grows with time left: about plus 2.00 and minus 2.09 dollars per contract at 30 days, plus 22.11 and minus 25.93 at one year, and plus 40.96 and minus 51.35 at two years.](/assets/blog/option-rho-by-days-left.svg)

The bars are evenly spaced, so the days along the bottom are not to scale.

The shape is close to a straight line, not the square-root curve vega follows. Twelve times the days, 30 to 365, gave the call about eleven times the rho, $2.00 to $22.11. Vega on the same call rose only about three and a third times over that stretch, so the two Greeks trade places on long-dated options:

- **At 30 days, rate 4%.** Vega is about $5.70 per contract per point (the vega post's $5.71 used a zero rate) and rho about $2.00, so a point of implied volatility moves the call nearly three times as much as a point of interest.
- **At two years, rate 4%.** Vega is about $25.78 and rho about $40.96, so a point of interest now moves the call more than a point of implied volatility does.

In this model, the interest on a strike due in one week is a few cents, and the interest on a strike due in two years is several dollars.

Two cautions keep the comparison honest. First, the rate in the model is the rate for the option's own term, so a two-year option responds to two-year rates, which do not move in lockstep with the overnight rate a central bank sets. Second, the points are not the same size in practice: implied volatility on a single stock can move several points in one session, while a policy rate can sit unchanged for months. A large rho times a small move can still be a small change in dollars.

Strike matters too, less dramatically. At 30 days the in-the-money 40 call carries about $3.19 of rho and the out-of-the-money 60 call about $0.26, because a call that is likely to be exercised is more fully a deferred payment of the strike.

## The rate already sits in the chain through put-call parity

[Put-call parity](/blog/put-call-parity) says a call minus a put at the same strike and expiration equals the stock minus the present value of the strike. At the money, that gap is roughly the interest on the strike, which makes rho easy to see on a chain without any model at all.

| XYZ 50 strike, call minus put | Rate 0% | Rate 4% | Rate 5% |
| --- | --- | --- | --- |
| 30 days | 0.00 | 0.16 | 0.21 |
| Two years | 0.00 | 3.84 | 4.76 |

At a zero rate the at-the-money call and put cost the same. At 4%, the two-year call costs 3.84 more than the put, about $384 per pair. One more point widens the gap by about 0.92, close to the call's rho minus the put's at 4%: 0.41 minus a negative 0.51. A call's rho minus a put's rho on the same strike is, in this model, always the rate sensitivity of the strike's present value, whatever the volatility.

That makes position rho a sum, leg by leg, with the sign of each side. Model price change per one-point rate move, by position:

- **One long two-year 50 call.** About +$40.96 per rate point.
- **One short 30-day 50 put, the [cash-secured put](/blog/cash-secured-put-explained).** About +$2.09, since selling a put flips its negative rho (the reserved cash earning more interest is separate).
- **A [poor man's covered call](/blog/poor-mans-covered-call).** Long a deep in-the-money two-year 40 call (about +$44.30), short a 30-day 55 call (about -$0.88): about +$43.42, almost all of it from the long leg.
- **Synthetic long stock.** Long the two-year call, short the two-year put: about +$92 per point, one point of interest on $5,000 for two years, discounted.

A short-dated book carries little rho however many contracts are in it. A book holding long-dated options carries most of its rho in those few lines, which is why the [LEAPS Greeks](/blog/leaps-delta-theta) post treats the interest term as part of what a deep call costs to hold.

## Frequently asked questions

- **Is rho quoted per point or per percent?** Per percentage point of the annual rate, which is what most pages mean by "a 1% change": 4% to 5% is one point. Some platforms show it per basis point, a hundredth of a point, so the unit on the screen is worth checking.
- **Do dividends change rho?** Not directly, but they lower the call relative to the put through parity. A separate Greek, sometimes called phi or epsilon, measures the dividend input.
- **Does rho affect early exercise?** For a deep in-the-money American-style put, a higher rate makes collecting the strike now worth more. The [early exercise](/blog/early-exercise-options) post covers when that applies, and why it is uncommon.
- **Why is the put's rho larger than the call's here?** In this model the strike's rate sensitivity is split between them by the chance of exercise. At 40% volatility and a 4% rate, the at-the-money call's chance of finishing in the money is a little under half, so the put carries the larger share: $2.09 against $2.00 at 30 days, $51 against $41 at two years.

## The bottom line

On the hypothetical XYZ chain, one point of interest moved the 30-day 50 call and put by about $2 per contract each way, and the two-year call and put by about $41 and $51. Rho is positive for calls and negative for puts because a call defers paying the strike and a put defers receiving it, and it grows roughly in step with the time left. On a chain it shows up as the gap between a call and a put on one strike, and across a position it adds leg by leg with the sign of each side.

Rho joins [delta](/blog/option-delta-explained), [theta](/blog/theta-decay-explained), [gamma](/blog/gamma-options-meaning) and [vega](/blog/option-vega-explained) in the [foundations series](/blog/foundations) as the sensitivity to the one input nobody reads off the quote.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
