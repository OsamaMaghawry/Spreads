---
title: "Pin risk at options expiration: an example, assigned or not"
slug: pin-risk-options-expiration
excerpt: When a stock closes on a short option's strike at expiration, the seller cannot trade out and learns only afterwards whether the contracts became shares, in full, in part or not at all.
meta_description: "Pin risk example: a put spread closes on its short strike, the stock moves after hours, and Monday's account is assigned, partly assigned or flat."
search_title: "Pin Risk Example: None, Some or All Contracts Assigned"
author: Osama Safwat Maghawry
category: managing
series_order: 73
tags: pin risk, expiration, assignment, credit spread, managing
---

**Pin risk** is the uncertainty a seller carries when a stock closes at expiration at, or within a few cents of, a short option's strike. Whether that option is exercised is decided afterwards, by its holder, on after-hours prices, when the seller can no longer trade the option.

The rules behind it, exercise by exception at one cent in the money and the instruction cutoff, are in [what happens at options expiration](/blog/what-happens-options-expiration). This [managing](/blog/managing) post follows one hypothetical spread that closes exactly on its short strike, from Friday's close to each account it can wake up to on Monday.

## Key takeaways

- **On the strike, there is no automatic answer.** The holder decides after the close, until the broker's cutoff.
- **The option stops trading at 4:00 p.m.** The stock does not, and its after-hours price is what the holder sees.
- **Assignment is allocated contract by contract.** Three short contracts can produce none, some or all of the shares.
- **The long leg five dollars away does not help.** It expires, so assigned shares have nothing beneath them.

## Pin risk: the holder decides after the close, not the closing price

At most expirations the closing price settles the question. Pin risk is the case where the close sits so near the strike that the automatic rule is only a default, and the holder can cheaply reverse it.

Three closes fall inside that band:

- **A few cents below a put's strike.** Exercised by default; a holder who sees the stock rise after hours can file a do-not-exercise instruction.
- **Exactly on the strike.** Nothing happens by default; a holder can still file to exercise.
- **A few cents above the strike.** Expires by default; a holder can still file to exercise if the stock falls after the close.

The window is the gap between two clocks. On a normal trading day, a stock option stops trading at the 4:00 p.m. Eastern close on its last day, but the shares keep trading in extended hours, and holders can submit exercise instructions until their broker's cutoff. FINRA rules put the latest possible cutoff at 5:30 p.m. Eastern, and many brokers set an earlier one.

![On expiration Friday a hypothetical XYZ closes at exactly 50.00, on the short put's strike, then trades down to 49.70 after the close, while the options can no longer be traded and holders can still file to exercise until the cutoff.](/assets/blog/pin-risk-after-hours-drift.svg)

## Pin risk example: a three-contract put spread closes at exactly 50.00

Take a hypothetical XYZ [put credit spread](/blog/put-credit-spread-explained) in three contracts: short three 50 puts, long three 45 puts, same expiration, opened for a 1.00 credit. That is $300 received against a $5.00 width, or $1,500 across three contracts. The [max loss](/blog/credit-spread-max-loss) is the width less the credit, $1,200. The figures are invented to show the mechanics only.

At 4:00 p.m. on expiration Friday, XYZ closes at exactly 50.00. The account still shows minus three 50 puts, plus three 45 puts and the $1,500 requirement, $1,200 net of the credit. The 50 puts are at the money, not in it, so none is exercised automatically, and the 45 puts will expire.

By 5:15 p.m. XYZ has traded down to 49.70 after hours. At that price exercising a 50 put sells 100 shares at 50.00 that trade at 49.70, a $30 difference per contract before fees. A holder who owns the shares and bought the put as protection has a plain reason to file; one who stopped watching at 4:00 may file nothing.

Exercises filed that evening go to the Options Clearing Corporation, which assigns them to clearing firms at random. Each firm then allocates among its own short customers by a method it discloses, commonly random or first-in, first-out, as the [option assignment post](/blog/option-assignment-what-happens) explains. Because allocation runs one contract at a time, three short puts can be assigned in any number from none to three.

## After 4:00 p.m. the seller can wait, but cannot trade the option out

Between the close and the cutoff, the outcome is being decided by other people. What the seller can still do is short, and most of it does not touch the problem:

- **The short puts cannot be bought back.** Trading in the expiring series ended at 4:00.
- **The outcome cannot be seen.** No screen shows how many holders filed; the answer arrives as a notice, or does not.
- **The long 45 puts cannot help.** Exercising one at 49.70 would sell shares at 45, so they expire, and the floor goes with them.
- **The shares can be traded in extended hours, where the broker offers it,** usually with thinner liquidity and wider quotes. A share trade changes the account's share count in every branch, including the one where nothing is assigned, and it does not change what holders decide.

The last chance to close the whole position was before 4:00. Suppose that at 3:45 p.m., with XYZ at 50.00, the spread was quoted 0.05 bid, 0.15 ask. Buying all three back at the ask is a $45 debit; at the 0.10 mid it would be $30, if an order there filled.

That cost is a fact about closing, not an argument for or against it. It is what ending the position at the 3:45 quote would have taken out of the account, before anyone knew which Monday branch would have arrived. The same trade-off on an ordinary day is in [closing a credit spread early or holding](/blog/close-credit-spread-early-or-hold), and the [bid-ask spread post](/blog/options-bid-ask-spread) covers why the ask is the price that fills reliably.

## Monday's account: none, some or all of the contracts assigned

Notices usually reach accounts over the weekend or before Monday's open. In every branch the 45 puts have expired, the $1,500 hold is released, and the $300 received at the fill stays where it is. What differs is the stock.

![A pinned three-contract 50/45 put spread can open Monday with no shares or with 100, 200 or 300 shares bought at 50; three of those four accounts are drawn here, and in every branch the long 45 puts have already expired.](/assets/blog/pin-risk-monday-branches.svg)

| Short 50 puts assigned | Shares held Monday | Cash paid at 50.00 | Floor under the shares |
| --- | --- | --- | --- |
| None | 0 | $0 | Not needed |
| One | 100 | $5,000 | None |
| Two | 200 | $10,000 | None |
| All three | 300 | $15,000 | None |

Take the two-of-three branch. The account bought 200 shares at 50.00, a $10,000 debit dated Friday, and the third short put expired. If XYZ opens Monday at 49.70, those shares are marked $60 below cost, and every further dollar the stock moves is $200 either way.

That is a different position from Friday's in three ways:

- **The cap is gone.** On Friday the worst case was $1,200; on Monday the shares can lose as far as the stock can fall.
- **The account has to carry it.** $10,000 of stock needs cash or margin, or the broker may issue a margin call and sell on its own timing.
- **The weekend left no exit.** The shares could not be sold until trading next opened for the account, whatever news arrived in between.

All three assigned is the same position at a larger size, 300 shares for $15,000. [A credit spread in the money](/blog/credit-spread-in-the-money) covers the related case where the close lands clearly between the strikes.

Related: [assignment risk on a credit spread](/blog/assignment-risk-credit-spread), what the long leg does once the short leg of a spread is assigned.

## A pinned short call leaves the account short shares

The call side runs the same way in reverse. Take a hypothetical short 50 call with a long 55 call above it, XYZ closing at 50.00 and trading up to 50.30 after hours. A holder who files buys shares at 50.00 that trade at 50.30, and the seller allocated that exercise opens Monday short 100 shares per contract, with the 55 call expired.

Short stock has no ceiling on what it can cost, needs a margin account and a borrow, and any gap up on Monday belongs to the account.

An [iron butterfly](/blog/iron-butterfly-explained) sells a put and a call at one strike, so a close there carries the pin on both sides: the account can come back long shares, short shares or neither. Cash-settled index options deliver no shares, so a close near the strike decides an amount rather than a holding.

## Frequently asked questions

**What is pin risk in options?** It is the seller's uncertainty when the stock closes at or within a few cents of a short strike at expiration. The outcome depends on holders' choices after the close, which the seller can neither see nor close out, because the option has stopped trading.

**Can an option be assigned if it closes exactly at the strike?** Yes. It is not exercised automatically, but a holder can file to exercise until the broker's cutoff, and a seller is then assigned.

**Can only part of a position be assigned?** Yes. Exercises are allocated one contract at a time, so some contracts can be assigned while the rest expire.

## The bottom line

A short option that closes on its strike has no automatic outcome. The holder decides after the option has stopped trading, and allocation runs contract by contract, so Monday can show none, some or all of the shares. The long leg five dollars away has expired in every branch.

The hypothetical spread above had a max loss of $1,200 on Friday afternoon and, in three of its four Monday states, a loss bounded only by the stock's fall to zero. Trading in the options ended at 4:00 p.m., so any order to close the whole position had to fill before then, at whatever the market quoted.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
