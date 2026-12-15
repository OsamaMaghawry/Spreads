---
title: "Bull call spread explained with an example: priced at the mid and the natural"
slug: bull-call-spread-explained
excerpt: A bull call spread buys a call and sells a higher-strike call on the same expiration for a net debit; on one hypothetical chain the fill price moves the risk, the gain and the break-even, and the spread only reaches its full width at expiration.
meta_description: "Bull call spread on one hypothetical chain: max loss $82 at the mid or $92 at the natural, break-even, and its value before expiration."
search_title: "Bull Call Spread Explained With Example: Mid vs Natural"
author: Osama Safwat Maghawry
category: income
series_order: 71
tags: bull call spread, debit spread, vertical spread, max loss, options
---

A **bull call spread** is a vertical spread that buys a call and sells a call with a higher strike on the same stock and expiration, for a net debit. The debit is the most it can lose, the width between the strikes less the debit is the most it can gain, and the break-even is the lower strike plus the debit.

In a bull call spread example worked on a quoted chain, two more things show up that a payoff diagram leaves out: the price of the fill moves all three of those numbers, and the spread is worth less than its full width until the last days before expiration.

This [income series](/blog/income) post builds one bull call spread on the hypothetical XYZ chain from [how to read an option chain](/blog/how-to-read-an-option-chain). The [debit spread vs credit spread](/blog/debit-spread-vs-credit-spread) post already set a call debit spread beside a put credit spread on the same strikes; this one stays with the debit spread alone, from the order to the close.

## Key takeaways

- **Two calls, one debit.** A long lower-strike call and a short higher-strike call, same expiration.
- **The debit is the maximum loss.** The width less the debit is the maximum gain.
- **The fill price moves every number.** On the example chain, mid and natural differ by $10 of risk per spread.
- **The full width arrives only at expiration.** Before then, with the stock above both strikes, the short call carries more time value than the long, which holds the spread below its width.

## How does a bull call spread work?

The long call is the lower strike, so it is the more expensive option, and the short call at the higher strike pays back part of its cost. The sold call also caps what the position can make: at expiration, above the higher strike, every dollar the long call gains, the short call loses.

At expiration the result depends only on where the stock closes against the two strikes:

- **Below the lower strike.** Both calls expire worthless; the whole debit is lost.
- **Between the strikes.** Only the long call has value, the stock price less its strike.
- **Above the higher strike.** The pair is worth exactly the width, however far the stock has risen.

Every formula follows from those three cases. Between the strikes, the position is ahead only once the long call's value is more than the debit paid for the pair, which is why the break-even sits above the lower strike. The structure is the bull spread built from calls; the same view expressed with puts is the [put credit spread](/blog/put-credit-spread-explained), opened for a credit instead.

## Worked example: a 50/52 bull call spread costs 0.82 at the mid and 0.92 at the natural

XYZ is hypothetical, at $50.00, with 30 days to expiration. These are the call quotes from the series chain, with the mark, the midpoint of bid and ask, beside them:

| Strike | Call bid | Call ask | Mark |
| --- | --- | --- | --- |
| 50 | 2.24 | 2.34 | 2.29 |
| 52 | 1.42 | 1.52 | 1.47 |

The spread buys the 50 call and sells the 52 call. Its price depends on which side of each quote the order fills on:

- **At the natural.** Buy the 50 call at the ask, 2.34, and sell the 52 call at the bid, 1.42. The debit is **0.92**, or $92 per spread. Maximum gain ($2.00 less $0.92) × 100 = **$108**. Break-even $50.00 plus $0.92 = **$50.92**.
- **At the mid.** Pay the marks: 2.29 less 1.47 is **0.82**, or $82. Maximum gain $118. Break-even **$50.82**.

![Two bars, each the full 2.00 width of a hypothetical XYZ 50/52 bull call spread: bought at the mid, 0.82 is at risk and 1.18 is the most it can gain; bought at the natural, 0.92 is at risk and 1.08 is the most it can gain.](/assets/blog/bull-call-spread-mid-vs-natural.svg)

The two fills are ten cents apart, and those ten cents are not a fee charged on the side. They come out of the maximum gain and go into the maximum loss, and the break-even moves up by the same amount. Set side by side as [return on risk](/blog/return-on-risk-vs-return-on-capital) sets them, the maximum gain against the maximum loss is $118 against $82 at the mid and $108 against $92 at the natural. The ratio comes from the price paid and says nothing about what the spread will do.

A limit at the mid is not certain to fill, and the [options bid-ask spread](/blog/options-bid-ask-spread) post explains why a two-legged order crosses two quotes. [Working a limit order](/blog/options-limit-order-not-filling) covers what moving the price a cent at a time gives up. These figures show mechanics on an invented chain, not a result anyone should expect.

Related: the [long call butterfly](/blog/long-call-butterfly) post joins a bull call spread to a bear call spread at one short strike and prices the 46/50/54 version on this same chain.

Related: the [bear put spread](/blog/bear-put-spread) post builds the mirror of this spread with puts on the same chain.

Related: the [call ratio spread](/blog/call-ratio-spread) post buys the same 50 call on this chain and sells two 54 calls against it, a wider bull call spread plus one uncovered call.

## Why is a bull call spread worth less than its width before expiration?

The payoff diagram in most explanations shows the spread at expiration only. Between the fill and that day, each call still carries time value, and the short call's time value works against the position when the stock rises.

Using the same model the chain is built on, with implied volatility held at 40% and nothing else changing, the spread's mark at four stock prices looks like this:

| XYZ at | 30 days left | 15 days left | 1 day left | Expiration |
| --- | --- | --- | --- | --- |
| $48.00 | 0.56 | 0.44 | 0.01 | 0.00 |
| $50.00 | 0.82 | 0.78 | 0.40 | 0.00 |
| $52.00 | 1.09 | 1.16 | 1.58 | 2.00 |
| $54.00 | 1.34 | 1.49 | 1.98 | 2.00 |

Read across the bottom row. If XYZ jumped to $54.00 the day after the fill, the spread would be marked at about 1.34, not 2.00, because the short 52 call would still hold time value that the stock could lose. With 15 days left it would be about 1.49, and only in the last days does it close in on the full width. The [theta decay post](/blog/theta-decay-explained) shows why that time value bleeds out faster near the end.

![The value of a hypothetical XYZ 50/52 bull call spread against the stock price at 30 days, 15 days and expiration: before expiration the curve is flatter, worth less than 2.00 above the strikes and more than zero below them, with the 0.82 debit marked across.](/assets/blog/bull-call-spread-value-before-expiry.svg)

The flat curve cuts both ways:

- **A move up pays slowly at first.** At the fill the spread's delta is about 0.13: about $13 per spread for a $1.00 rise, against about $52 for the 50 call alone.
- **A move down costs slowly at first.** At $48.00 with 30 days left the mark is still 0.56, not zero.
- **Time works against it at the lower strike, and for it at the upper.** With XYZ unchanged at $50.00, the mark slides from 0.82 to 0.40 a day before expiration; at $52.00 it climbs from 1.09 to 1.58.

Those marks are midpoints. Selling the spread to close crosses the same two quotes in the other direction, the 50 call at its bid and the 52 call at its ask, so a close at the natural comes in about 0.10 below the mark on a chain quoted like this one.

## What happens to a bull call spread at expiration and before it?

After the fill, the account holds one long call and one short call, and each can turn into shares on its own schedule. This is the part that decides what the account holds on Monday:

- **XYZ closes above $52.00.** The long call is exercised and the short call assigned: 100 shares bought at $50.00 and sold at $52.00, and the account receives the $200 width.
- **XYZ closes between $50.00 and $52.00.** The long 50 call is typically exercised automatically, as the [expiration post](/blog/what-happens-options-expiration) describes, and the short call expires, unless XYZ closes close enough to $52.00 for its holder to exercise it anyway. The account starts Monday long 100 shares bought at $50.00, a $5,000 position.
- **XYZ closes below $50.00.** Both calls expire worthless.
- **Early, before an ex-dividend date.** An in-the-money short 52 call can be assigned early when the dividend exceeds its time value, as the [dividend risk post](/blog/covered-call-dividend-risk-assignment) sets out. The account is then short 100 shares over the ex-date and owes the dividend on them, with the long 50 call still capping the loss on the shares.

The middle case is the one a payoff diagram hides. With no option left in the account, nothing caps a gap in the shares over the weekend. A spread that ends between its strikes is a share position on Monday morning, and a closing trade before the final bell is the only way to end at the spread's value without one. Whether to close early or hold is the subject of [closing early vs holding](/blog/close-credit-spread-early-or-hold), worked there on the credit side.

## Frequently asked questions

**What is the max loss on a bull call spread?** The net debit paid, times 100. On the 50/52 spread that is $82 at the mid or $92 at the natural.

**What is the break-even of a bull call spread?** The lower strike plus the debit: $50.82 or $50.92 on this hypothetical chain, at expiration. Before expiration the mark at that price is not the debit: on this chain's model, with implied volatility unchanged, the spread at $50.82 is worth about 0.93 with 30 or 15 days left, closing in on 0.82 only on the last day.

**Is a bull call spread the same as a call debit spread?** Yes. A call debit spread always buys the lower strike, so it is a bull call spread; "bull" names the direction it profits from.

**How is a bull call spread different from buying the call alone?** On this chain the 50 call bought alone at the 2.34 ask risks $234, breaks even at $52.34 and has no cap on the upside. The spread at the natural risks $92, breaks even at $50.92 and is capped at $108. The short call pays for part of the long call and gives up everything above $52.00.

**Can I close a bull call spread before expiration?** Yes, by selling the long call and buying back the short call, usually as one order. It closes at the spread's market price at that moment, which before expiration is usually less than the width.

## The bottom line

A bull call spread is a position with a capped loss and a capped gain, both set when it is opened and the debit is paid. The debit, the maximum gain and the break-even all come from the width and the fill, and on the example chain a ten-cent difference between the mid and the natural moves $10 of risk per spread. Before expiration the spread is worth less than its width with the stock above both strikes, and an expiration between the strikes leaves 100 shares in the account.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
