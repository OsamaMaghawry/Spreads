---
title: "Open interest vs volume in options: what each number counts, on one chain row"
slug: open-interest-vs-volume-options
excerpt: Volume counts the option contracts traded today and open interest counts the contracts still open from the last session; on one hypothetical chain, three trades show how open interest moves, and a thin row shows what the two numbers do and do not say about a fill.
meta_description: "Open interest vs volume in options on a hypothetical chain: which trades raise or lower open interest, why it updates overnight, and what a thin row costs."
search_title: "Open Interest vs Volume in Options: How Each Changes"
author: Osama Safwat Maghawry
category: foundations
series_order: 80
tags: open interest, volume, option chain, liquidity, options
---

**Open interest** is the number of option contracts on one strike and expiration that are still open, counted once a day after the close. **Volume** is the number of contracts that changed hands on that row today, counted as they trade. The two sit side by side on every option chain, and the question of open interest vs volume in options is mostly a question of what each one counts and when.

Volume rises with every trade. Open interest moves only when a trade opens a new position or closes an old one, and the chain does not show the change until the next morning.

This [foundations series](/blog/foundations) post reads both columns on the hypothetical XYZ chain from [how to read an option chain](/blog/how-to-read-an-option-chain), which left them aside. It reads them as counts and as a clue about the fill, not as a forecast of where the stock will go.

## Key takeaways

- **Volume counts trades today.** Every contract that trades adds one, whoever opens or closes, and it resets at the next open.
- **Open interest counts positions still open.** One contract open is one long position and one short position.
- **Open interest changes only on opening and closing trades.** A trade that hands an existing position to someone new leaves it where it was.
- **The chain shows last night's open interest all day.** Volume moves through the session; open interest is updated overnight.
- **Neither number sets the price.** The bid and ask do; open interest and volume say how often anyone has met them.

## What do volume and open interest each count?

Each contract traded has one buyer and one seller, and both numbers count the contract once, not once per side. The difference is in what they keep:

| Question | Volume | Open interest |
| --- | --- | --- |
| What it counts | Contracts traded on the row today | Contracts on the row not yet closed, exercised or expired |
| When it changes | With every trade, through the session | Once a day, from the previous session's trades |
| Starts from | Zero at each open | Yesterday's figure |
| Can it fall? | No, until it resets | Yes, when positions close |
| After expiration | The series no longer trades | Zero: every contract has expired or been exercised |

Open interest is a running count of positions and volume is a tally of trades. A row can trade heavily with no change in open interest, if every trade passes an existing position from one holder to another. A row can also show volume above its open interest: on the first days of a new expiration, or when contracts are bought and sold again the same day, each trade adds to volume while the overnight count barely moves.

Open interest is not split into buyers and sellers. Every open contract is held long by someone and written short by someone else, so a figure of 610 means 610 long positions and 610 short positions, not 610 bets in one direction.

## Open interest moves only when a trade opens or closes a position

Whether open interest moves depends on what each side of the trade is doing. A buyer can be opening a new long position or closing an old short one; a seller can be opening a new short position or closing an old long one. Put the two together and there are four cases:

![Each contract traded adds one to volume, but it raises open interest only when both sides open, lowers it only when both close, and leaves it unchanged when one opens and the other closes.](/assets/blog/open-interest-trade-grid.svg)

- **Both sides open.** A new long and a new short are created: open interest rises by one per contract.
- **One opens, one closes.** An existing position changes hands, so the count stays the same.
- **Both sides close.** A long and a short cancel out: open interest falls by one per contract.

Positions also leave the count without a trade. When a long option is exercised, it and the short assigned against it both close, and [assignment](/blog/option-assignment-what-happens) turns them into shares (or cash, for cash-settled index options). At [options expiration](/blog/what-happens-options-expiration), every contract still open on the series either expires or is exercised, and the row's open interest goes to zero.

A spread counts on each of its rows. A ten-lot 46/44 put spread adds 10 to volume on the 46 row and 10 on the 44 row, and up to 10 to open interest on each, depending on whether the other side of each leg opens or closes.

### Worked example: three trades on the XYZ 44 put

XYZ is hypothetical, at $50.00, with 30 days to expiration. The 44 put shows open interest of 610 at the open, the count from the night before. Three trades print on the row during the day:

| Time | Contracts | Buyer | Seller | Open interest change | Volume so far |
| --- | --- | --- | --- | --- | --- |
| 10:15 | 10 | Opens a long | Opens a short | +10 | 10 |
| 11:40 | 6 | Opens a long | Closes a long | 0 | 16 |
| 1:30 | 4 | Closes a short | Closes a long | −4 | 20 |

At the close the row has traded 20 contracts. The next morning it shows open interest of 610 plus 10, plus 0, less 4: **616**. Twenty contracts traded and the count rose by six, because only the first trade created positions and only the last removed any.

![On one hypothetical day on the XYZ 44 put, volume climbs from 0 to 20 with each trade while open interest reads 610 all day and changes to 616 only the next morning.](/assets/blog/open-interest-vs-volume-one-day.svg)

Through the whole session the chain shows 610. The Options Clearing Corporation tallies open contracts after each trading day, and platforms carry that figure until the next one arrives. Mid-afternoon, a reader comparing volume of 20 with open interest of 610 is comparing today's flow with yesterday's stock.

Nobody watching the row can tell, from the two numbers, which side opened. A rise of six says that, net, six more positions exist; it does not say whether the new buyers or the new writers were the ones who wanted them. These figures show counting on an invented chain, not activity to expect on any real one.

## What a thin row says about the fill, and what it does not

Most chains show open interest and volume beside the quote, and the question a trader usually brings to them is practical: if I trade this row, what will the fill cost? Here is the put side of the same chain at 2:00 p.m., with open interest from the night before:

| Strike | Bid | Ask | Width | Width / mark | Volume | Open interest |
| --- | --- | --- | --- | --- | --- | --- |
| 50 | 2.24 | 2.34 | 0.10 | 4% | 1,050 | 4,870 |
| 48 | 1.33 | 1.43 | 0.10 | 7% | 410 | 3,200 |
| 46 | 0.71 | 0.79 | 0.08 | 11% | 260 | 2,150 |
| 44 | 0.31 | 0.41 | 0.10 | 28% | 20 | 610 |
| 42 | 0.05 | 0.25 | 0.20 | 133% | 0 | 14 |

The mark is the midpoint of bid and ask. On this chain the row with the least activity also has the widest quote against its price, which is a common pairing and not a rule. What it means in dollars:

- **The 48 put, bought and sold straight back.** Pay the 1.43 ask, sell at the 1.33 bid: $10 per contract lost to the [bid-ask spread](/blog/options-bid-ask-spread), on $143 paid.
- **The 42 put, the same round trip.** Pay 0.25, sell at 0.05: $20 lost on $25 paid. Ten contracts make it $200.
- **A limit at the mark.** On the 42 row that is 0.15. Volume of zero says no one has traded the row today at any price, so whether anyone comes to 0.15 is an open question; the post on [a limit order that is not filling](/blog/options-limit-order-not-filling) follows that out.

The columns can also mislead in the other direction. Open interest is a count of old positions and volume is a count of trades already done, and neither is an offer. A row with large open interest can still be quoted wide at a given moment, and a row with 14 contracts open can be quoted tight. The prices on offer are the bid and the ask on the screen, with the size shown beside each where the platform displays one.

Low open interest also does not lock a position in. An owner of the 42 put is part of its 14; closing needs someone on the other side at an agreed price, as every order does, and on this row that price is the 0.05 bid. Open interest neither supplies that buyer nor stands in the way.

## Frequently asked questions

**What is the difference between open interest and volume?** Volume counts contracts traded on a row today and resets each morning. Open interest counts contracts still open after the last session, and changes only when trades open or close positions, or when contracts are exercised or expire.

**When is open interest updated?** Once a day. Platforms generally show the count from the previous session through the trading day, so trades made today appear in it the next morning, as the 44 put's 610 became 616.

**Can volume be higher than open interest?** Yes. A new expiration starts at zero open interest, and contracts opened and closed within the same day add to volume twice without changing the overnight count.

**Does rising open interest mean buyers are bullish?** It means more positions are open, each with a long side and a short side. The count alone does not say which side started the trade or why.

## The bottom line

Volume is how much traded on a row today; open interest is how many positions on it are still open, as of last night. Open interest rises only when both sides open, falls only when both close, and on the example chain rose by six on a day of 20 contracts. For a fill, the two say how busy a row has been; the bid and ask say what it costs.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
