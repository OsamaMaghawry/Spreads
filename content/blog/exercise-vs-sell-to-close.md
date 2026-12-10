---
title: "Exercise vs sell to close an option: one in-the-money call through both exits"
slug: exercise-vs-sell-to-close
excerpt: Selling an in-the-money option to close keeps whatever time value is left in its bid, while exercising it hands over the strike and delivers shares; one hypothetical call is taken through both exits, 30 days out and on expiration day.
meta_description: "Exercise vs sell to close an option, on one hypothetical in-the-money call: the cash and shares each exit leaves, and when the bid sits below intrinsic value."
search_title: "Exercise vs Sell to Close an Option: 30 Days vs Expiration"
author: Osama Safwat Maghawry
category: managing
series_order: 81
tags: exercise, sell to close, in the money, expiration, options
---

**Selling to close** an option means selling the contract you own back into the market, at the bid, so the position leaves the account as cash. **Exercising** it means using the right inside the contract: for a call, paying the strike price and receiving 100 shares; for a put, delivering 100 shares and receiving the strike. Both end the option position. The question of exercise vs sell to close is what each one leaves behind.

The short answer on a listed American-style stock option is that a sale usually brings in more, because a buyer in the market pays for the time value still in the price and exercise pays for none of it. The longer answer is in the account: exercise turns a small option position into a large share position, and on expiration day the comparison can tip the other way by a few cents.

This [after-the-fill series](/blog/managing) post takes one hypothetical in-the-money call through both exits, first with 30 days left and then on the last afternoon. It builds on [early exercise of options](/blog/early-exercise-options), which set out why exercising before expiration is rare.

## Key takeaways

- **Selling keeps the time value.** The bid normally includes extrinsic value; exercise pays intrinsic only.
- **Exercise needs the strike in cash or margin.** One 50 call takes $5,000; selling it takes nothing.
- **Exercise changes the position.** A call whose loss stops at its price becomes 100 shares with no floor.
- **On expiration day the bid can sit below intrinsic value.** Exercise can then be worth a few dollars more, with shares held over the weekend.
- **Doing nothing is an exit too.** A contract a cent or more in the money at expiration is exercised automatically.

## Why does selling to close usually bring in more than exercising?

An option's price splits into [intrinsic and extrinsic value](/blog/intrinsic-vs-extrinsic-value-options). Intrinsic value is what exercise would capture right now: for a call, the stock price less the strike. Extrinsic value is everything above that, the price of the time and uncertainty still left on the contract.

Exercise settles the contract at intrinsic value and nothing more. The extrinsic value is not paid to anyone; for the holder who exercises, it stops existing. A sale works differently, because the buyer on the other side is paying for both parts, so the seller collects both parts, less the cost of crossing the [bid-ask spread](/blog/options-bid-ask-spread).

### Worked example: one XYZ 50 call with 30 days left

XYZ is hypothetical, trading at $56.00 (55.99 bid, 56.01 ask). The account holds one long XYZ 50 call with 30 days to expiration, quoted 6.60 bid and 6.80 ask. Intrinsic value is 56.00 less 50.00, so 6.00. At the bid the call carries 0.60 of extrinsic value, and 0.70 at the 6.70 mark.

Here are the two exits for a holder who wants to end up in cash:

| Step | Sell to close | Exercise, then sell the shares |
| --- | --- | --- |
| The option | Sold at the 6.60 bid: +$660 | Exercised: −$5,000 for 100 shares |
| The shares | None | Sold the next day at the 55.99 bid: +$5,599 |
| Cash at the end | +$660 | +$599 |
| Short of the sale | Nothing | $61: 0.60 of time value, plus a cent a share of stock spread |

![For one hypothetical XYZ 50 call with 30 days left, selling to close at the 6.60 bid brings in $660, while exercising and selling the shares brings in $599, with $61 of time value and stock spread given up.](/assets/blog/exercise-vs-sell-to-close-two-exits.svg)

The $599 also assumes the stock is still at $56.00 when the shares can be sold. Exercise instructions are processed after the close, and the shares appear in the account the next business day, so the exercise path carries the stock overnight. Some brokers also charge a fee to exercise, which the sale does not pay. All figures here are invented to show the arithmetic, not to describe any real contract or result.

## What each exit leaves in the account

The cash figure is the smaller difference. The larger one is what the account holds the next morning, because exercise is not a way out of a position so much as a trade into a different one.

| The morning after | Sell to close | Exercise and keep the shares |
| --- | --- | --- |
| Cash | Up $660 | Down $5,000, or borrowed on margin |
| Position | None | 100 XYZ shares, $5,600 at $56.00 |
| Most it can lose | Nothing; it is closed | The full share value |
| [Buying power](/blog/options-buying-power-requirement) | Up by the cash | Down by the share requirement |

The "Most it can lose" row is the one that changes the risk. As a call, the position could lose at most what the call was worth, $660 at the bid. As 100 shares bought at 50, every dollar XYZ falls costs $100, and nothing stops the fall at the strike. The same share position can also be reached by selling the call and buying 100 shares, which pays the stock's ask instead of the strike and keeps the time value.

The same split applies to puts and to spreads, with a few changes:

- **A long put, with shares in the account.** Exercise sells them at the strike, the floor of a [protective put](/blog/protective-put-explained); selling the put keeps its time value.
- **A long put, with no shares.** Exercise sells shares the account does not own and opens a short stock position, which needs a margin account.
- **The long leg of a spread after the short leg is assigned.** It can be exercised or sold, with the same time value in its bid; [assignment risk on a credit spread](/blog/assignment-risk-credit-spread) prices both.

## Exercise or sell at expiration: when the bid falls below intrinsic value

Late on the last day, the arithmetic can flip. Time value has almost run out, and the bid on an in-the-money option often sits a little below intrinsic value, because whoever buys it there has to trade the stock to lay off the shares the option will become.

Take the same XYZ 50 call on expiration Friday at 3:45 p.m. ET, with XYZ still at $56.00. The call is quoted 5.95 bid and 6.05 ask; intrinsic value is 6.00.

- **Sell at the bid.** $595, and the account is flat for the weekend.
- **Let it be exercised.** 100 shares bought at 50, $600 over the strike at Friday's $56.00. The shares arrive for Monday, when they can be sold.
- **Monday's open sets the exercised figure.** At $55.00 the shares are $500 over the strike; at $57.00, $700. Each dollar moves it $100, against the $5 exercise added on Friday.

![On expiration Friday afternoon, the hypothetical XYZ 50 call fixes $595 if sold at the bid, while letting it be exercised is worth $600 at Friday's price and anywhere from $500 to $700 depending on Monday's open.](/assets/blog/exercise-vs-sell-expiration-day.svg)

Doing nothing picks the second branch. The clearing house exercises any contract that finishes in the money by $0.01 or more unless the holder instructs otherwise, which [what happens at options expiration](/blog/what-happens-options-expiration) covers in detail. Brokers set their own cutoff for those instructions, and many close or decline to exercise a long option the account cannot pay the strike for, so the outcome for an underfunded account follows the broker's rules rather than the holder's intention.

Deep in-the-money contracts can show the same pattern well before expiration. A row with little trading can quote a bid below intrinsic value at any point, and then exercise captures more of the option's value than the sale does, at the cost of the share position described above.

## Frequently asked questions

**Does exercising an option or selling it bring in more?** With time left on the contract, selling usually brings in more, because the bid normally includes extrinsic value that exercise gives up. The exception is a bid below intrinsic value, common late on expiration day and on thinly traded deep in-the-money rows.

**What happens if I do not sell an in-the-money option before expiration?** A contract in the money by $0.01 or more is exercised automatically unless the holder instructs otherwise, so a long call becomes 100 shares bought at the strike and a long put becomes 100 shares sold at it.

**Do I need cash to exercise a call?** Yes. Exercising one call pays the strike times 100, so a 50 call needs $5,000 in cash or margin. Selling to close needs none.

**Does exercising an option cost a fee?** Some brokers charge one to exercise or be assigned; others do not. The fee schedule is the broker's; a sale to close pays its own commission instead.

## The bottom line

Selling to close and exercising both end an option position. On the hypothetical XYZ 50 call with 30 days left, the sale brought in $660 and exercise followed by selling the shares $599, the difference being mostly time value given up. On expiration Friday the sale fixed $595 while exercise was worth $600 at Friday's price and $500 to $700 at Monday's open. Exercise also asks for the strike in cash and leaves shares with no floor, which is the larger difference between the two.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
