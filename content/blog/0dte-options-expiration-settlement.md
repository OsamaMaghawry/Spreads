---
title: "0DTE options at expiration: how same-day contracts settle"
search_title: "0DTE Options Expiration and Settlement: Cash vs Shares"
slug: 0dte-options-expiration-settlement
excerpt: A contract traded on its last day expires that same afternoon, settling in cash for most broad index options and in shares for fund options, and the next morning's account shows which.
meta_description: "0DTE options expiration and settlement: broad index options settle in cash, fund options in shares. One hypothetical put spread, $300 down, worked both ways."
author: Osama Safwat Maghawry
category: managing
series_order: 77
tags: 0dte, expiration, cash settlement, index options, assignment
---

**0DTE options** are option contracts traded on the day they expire, with zero days to expiration. It is an ordinary weekly or daily option on its last day, and it expires that afternoon and settles by the same rules as any other expiring option, in cash or in shares depending on what the contract is written on.

That last part is where two positions that look identical on a screen stop being identical. This [managing](/blog/managing) post follows one hypothetical same-day put spread through the close twice, once on a cash-settled index and once on a share-settled fund that tracks it, into what each account holds the next morning. The general rules are in [what happens at options expiration](/blog/what-happens-options-expiration).

## Key takeaways

- **A 0DTE option is just an option on its last day.** It settles by the contract's own rules.
- **Most broad index options settle in cash.** An in-the-money contract becomes a cash debit or credit, and the account holds nothing afterwards.
- **Fund and stock options settle in shares.** An in-the-money short option becomes 100 shares per contract, bought or sold at the strike.
- **The same close can leave a small cash entry or a large stock position.** The loss at the close can match while the morning account does not.

## How 0DTE options settle: in cash or in shares

Options on broad indexes and options on funds that track those indexes now list expirations on most or all trading days. The pair most often compared is SPX and SPY, set side by side as hedges in the [SPX vs SPY post](/blog/spx-vs-spy-options-hedge).

They share an index and differ in the contract, which is all that matters on expiration day:

| | Cash-settled index option | Share-settled fund option |
| --- | --- | --- |
| Exercise style | European: only at expiration | American: any business day |
| Last trade on expiration day | The 4:00 p.m. Eastern close, for the PM-settled series | Up to 4:15 p.m. Eastern for the larger index funds, as exchange rules set; the 4:00 p.m. close decides in or out of the money |
| What decides in or out of the money | The index's official closing value | The fund's closing price, then any holder instructions |
| In the money by a cent or more | Cash: the difference times 100 | Shares: 100 per contract at the strike |
| Can an after-hours price move change in or out of the money | No: the settlement value is fixed at the close | Yes: holders can still file until the broker's cutoff |
| What the account holds next morning | Cash only | Shares, if any short contract was assigned |

One exception matters for anyone reading a chain. The standard monthly index contract that expires on the third Friday is AM-settled: it stops trading the day before, and its settlement value comes from the opening prices on Friday morning. The same-day index series are the PM-settled ones, settled on the close. A contract's specification says which it is.

## Time value runs out by the close, and most of it goes late

Every option's extrinsic value is zero at expiration. A common rule of thumb, which assumes the session's volatility is spread evenly, scales an at-the-money option's time value with the square root of the time left. [Theta decay explained](/blog/theta-decay-explained) shows the same curve across days.

Take a hypothetical at-the-money put on the fund that expires today, priced at 1.20 at the 9:30 a.m. open, with the fund sitting on the strike all session. Under that rule the put is still worth about 0.94 at noon and 0.60 at 2:22 p.m., with a quarter of the session left. It is worth 0.33 at 3:30 and 0.19 at 3:50, and nothing at the close.

![A hypothetical at-the-money put expiring today, with the underlying on the strike all session, loses its value along a curve that is shallow in the morning and steep at the end, falling to half of its 1.20 opening value by 2:22 p.m.](/assets/blog/zero-dte-time-value-by-hour.svg)

The other side of that decay is [gamma](/blog/gamma-options-meaning): with minutes left, a one-dollar move in the fund can take a put sitting on the strike from a few cents of value to a dollar in the money.

## Worked example: one put spread, settled in cash or in shares

All figures here are invented to show the mechanics. Assume a hypothetical index at 5,000.00 and a fund that tracks it at exactly one tenth, 500.00. On the morning of expiration, two traders open the same [put credit spread](/blog/put-credit-spread-explained) at the same size:

- **On the index.** Short one 4,990 put, long one 4,980 put, for a 2.00 credit. That is $200 received against a $1,000 width, and a [max loss](/blog/credit-spread-max-loss) of $800.
- **On the fund.** Short ten 499 puts, long ten 498 puts, for a 0.20 credit per spread. That is also $200 received against $1,000 of total width, and the same $800 max loss.

At 4:00 p.m. the index closes at 4,985.00 and the fund at 498.50, between the strikes in both cases. Measured at the close, the two positions are the same: each short side is worth $500, and against the $200 credit each trader stands $300 behind.

What happens next is not the same. The index spread settles in cash. The 4,990 put is in the money, so it is exercised automatically and the short side is assigned: the account is debited 5.00 times 100, $500, on the next business day. The long 4,980 put expires worthless. Net of the credit the result is the same $300, and the account holds no position at all.

The fund spread settles in shares. Each 499 put is fifty cents in the money, so holders' contracts are exercised by exception under the one-cent rule, and the account is assigned on its ten short puts. It buys 1,000 shares at 499.00, a $499,000 debit, and the ten long 498 puts expire worthless. Marked at 498.50 the shares sit $500 below cost, and with the credit that is the same $300, but it is now a stock position.

![The same hypothetical same-day put spread closing between its strikes leaves the index account with a $500 cash debit and nothing open, and the fund account with 1,000 shares bought for $499,000, at the same $300 loss measured at the close.](/assets/blog/zero-dte-settled-cash-vs-shares.svg)

## The fund account opens with shares, the index account opens with nothing

The $800 max loss was a property of the two legs held together. On the index the legs settled together, in cash, and the number held. On the fund the long puts expired and the shares did not, so the cap went with the puts.

The next morning the fund account is a different position in three ways:

- **The cap is gone.** If the fund opens at 496.00, the shares are $3,000 below cost and the trade stands $2,800 behind, past the $800 that was the most it could lose the afternoon before.
- **The size is new.** Every dollar the fund moves is now $1,000 to the account, in either direction, from a position that risked $800 in total.
- **The account has to carry it.** $499,000 of shares needs cash or margin. If neither covers it, the broker can issue a margin call and sell on its own timing, as in the [buying power post](/blog/options-buying-power-requirement).

A close near the strike adds a second difference. If the fund closes at 499.05, five cents above the short strike, its puts expire by default. A holder who sees the fund trade at 498.70 after the close can still file to exercise until the broker's cutoff, and any of the ten short contracts can be assigned. [Pin risk at expiration](/blog/pin-risk-options-expiration) follows that after-hours case contract by contract.

| Close | Index account next morning | Fund account next morning |
| --- | --- | --- |
| Above the short strike | Nothing open, both puts expired | Nothing open unless holders file after hours |
| Between the strikes | Cash debit of the in-the-money amount ($500 at 4,985), nothing open | 1,000 shares at 499.00, long puts expired |
| Below the long strike | $1,000 cash debit, nothing open | Shares bought at 499 and sold at 498, a $1,000 net debit |

Below the long strike the two accounts meet again, because the short puts are assigned and the long puts are exercised, and the shares bought and sold offset each other.

## Frequently asked questions

**What does 0DTE mean in options?** Zero days to expiration: the contract expires at the end of the current session.

**Are 0DTE options cash-settled?** It depends on the underlying. Most broad index options are cash-settled. Options on funds and stocks, including funds that track those indexes, settle in shares.

**Can a 0DTE option be assigned?** A share-settled one can, at expiration and, being American-style, during the day as well. A short European-style index option is assigned only at expiration, and the assignment is a cash debit rather than shares.

**When do 0DTE options stop trading and settle?** Same-day PM-settled index options stop trading at the 4:00 p.m. Eastern close. Expiring options on the larger index-tracking funds can trade until 4:15 p.m. where exchange rules allow, but the fund's 4:00 p.m. closing price decides whether they are in the money. Both stop earlier on early-close days. An index option's settlement value is fixed at that close and the cash moves on the next business day; a fund option is exercised or assigned after the close, and the account shows it the next morning.

## The bottom line

A cash-settled index spread that closes between its strikes ends as one cash entry and an empty account. The same spread on a share-settled fund ends as a stock position the size of the whole contract, with its protection already expired.

Both traders were $300 behind at the close, yet one woke up with nothing open while the other woke up holding $499,000 of shares and exposure that the $800 max loss no longer described. Which one a position is was settled when the contract was chosen, before the trade was opened.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
