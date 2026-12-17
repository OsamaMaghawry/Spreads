---
title: "Naked put vs cash-secured put: one 48 put held two ways"
slug: naked-put-vs-cash-secured-put
search_title: "Naked Put vs Cash Secured Put: Margin, Risk and Example"
excerpt: A naked put and a cash-secured put are the same short put with the same payoff; what differs is the collateral behind it, whether that collateral moves, and how many puts the same account can hold.
meta_description: "Naked put vs cash-secured put on one hypothetical 48 put: the same $4,667 max loss, $4,800 cash vs an illustrative $933 margin, and a gap to 42 on each."
author: Osama Safwat Maghawry
category: income
series_order: 88
tags: naked put, cash-secured put, margin, buying power, income
---

A **naked put** is a short put with no cash set aside to buy the shares, backed instead by a margin requirement, while a **cash-secured put** is the same short put with the strike times 100 reserved in cash for as long as it is open. The contract, the obligation to buy 100 shares at the strike if assigned, and the payoff at expiration are identical; only what stands behind the obligation differs.

Pages that compare the two often say in one paragraph that the risk is the same and in the next that a naked put is far riskier. This [income](/blog/income) post holds one hypothetical 48 put both ways on one account to separate the two claims. It describes how each behaves and does not suggest anyone hold either.

## Key takeaways

- **Per contract, the payoff is the same.** Same break-even, same loss at zero.
- **The collateral is not.** $4,800 of cash against an illustrative $933 of margin.
- **Only the naked requirement moves.** It rises as the stock falls.
- **The count differs most.** A smaller requirement lets one account hold more puts.

## A naked put and a cash-secured put have the same payoff

The worked example is hypothetical: XYZ at $50.00, 30 days to expiration, 40% implied volatility, no interest rate and no dividend, priced with a Black-Scholes model. The 48 put's model value is 1.38, quoted 1.33 bid and 1.43 ask, the same quote the [short strangle vs iron condor](/blog/short-strangle-vs-iron-condor) post uses.

Selling one 48 put at the 1.33 bid brings in $133. Fees are left out. From that fill, expiration is plain arithmetic, and none of it depends on how the put is held:

- **At or above 48.** The $133 is kept.
- **At 46.67.** Break-even: 48 less 1.33.
- **At 45.** -$167: $300 lost on the shares, $133 kept.
- **At 40.** -$667.
- **At zero.** -$4,667, the worst case.

![One hypothetical 48 put sold for 1.33 has one payoff, crossing zero at 46.67, whether $4,800 of cash or an illustrative $933 of margin stands behind it.](/assets/blog/naked-vs-cash-secured-put-payoff.svg)

That last line settles one common confusion. A naked put does not carry unlimited loss; a stock cannot fall below zero, so the most one short 48 put can lose is $4,667 however it is held. Unlimited loss belongs to the [naked call](/blog/naked-call-risk), whose stock has no ceiling. The [maximum loss](/blog/credit-spread-max-loss) of a short put is a fixed number from the fill.

So, per contract, a naked put is not riskier than a cash-secured put at expiration. What differs is what each leaves the account holding, and how many the account can hold.

## The difference is cash or margin, and the account behind it

A [cash-secured put](/blog/cash-secured-put-explained) reserves the strike times 100: $4,800 for one 48 put, or $4,667 net if the broker counts the $133 premium toward it. That figure is what assignment would cost, and it does not move with the stock.

A naked put's requirement comes from a formula in exchange rules, plus whatever the broker adds. Below is one commonly cited exchange minimum, as an illustration only: not any broker's quote, and brokers may require more. Each uncovered put needs the option's price plus 20% of the stock's price, less any amount the put is out of the money, and never less than the option's price plus 10% of the strike.

At the fill that is 1.33 + 10.00 (20% of $50) - 2.00 (out of the money) = 9.33, or $933. The floor, 1.33 + 4.80, is lower, so $933 applies. That total includes the premium; net of the $133 received, if the broker counts it that way, the put holds $800.

| | Cash-secured 48 put | Naked 48 put |
| --- | --- | --- |
| Collateral | $4,800 cash ($4,667 net) | $933, illustrative ($800 net) |
| Moves with the stock | No | Yes |
| Account and approval | Cash or margin, commonly a lower tier | Margin, commonly at or near the top tier |
| Max loss | $4,667 | $4,667 |
| Break-even | 46.67 | 46.67 |
| After assignment | Shares paid from cash held | Cash, then margin for any shortfall |

The account row is the practical gate. A cash account cannot hold a naked put at all, because nothing may be borrowed in it. Many brokers place uncovered puts at or near the top of their [options approval levels](/blog/options-approval-levels), above spreads and cash-secured puts, so the same order can be refused in one account and accepted in another.

The [buying power post](/blog/options-buying-power-requirement) covers how each reserve is held and released. Neither column says which anyone should prefer.

## A naked put's margin requirement moves with the stock

The cash reserve is the strike, and the strike does not change. The naked requirement is recalculated with the put's current price, so it changes every time the stock or implied volatility does.

![With 29 days left, the cash-secured 48 put holds a flat $4,800 while the illustrative naked requirement rises from about $935 at 50 to $1,469 at 42.](/assets/blog/naked-put-requirement-vs-price.svg)

Priced by the same model with 29 days left and implied volatility unchanged, the illustrative requirement is roughly:

- **XYZ at 54.** About $524.
- **XYZ at 50.** About $935.
- **XYZ at 48.** About $1,176.
- **XYZ at 42.** About $1,469, put near 6.29.
- **XYZ at 40.** About $1,611, put near 8.11.

Above 48 the formula subtracts the put's out-of-the-money distance, which shrinks as the stock falls. At and below 48 nothing is subtracted, and the put's own price climbs instead.

Now suppose XYZ opens at $42 the morning after the fill. The put marks near 6.29 against the 1.33 it was sold for, about -$496 on one contract, and that mark is the same whichever way the put is held. What the account has to do about it is not.

Held cash-secured, the reserve is still $4,800 and nothing new is needed; the loss is unrealized. Held naked, the requirement has risen from $933 to about $1,469.

## On one account, the smaller requirement changes how many puts fit

Take a hypothetical account with $10,000 in cash and nothing else open. Held cash-secured, as a cash account would require and as a margin account can choose to hold it, it fits two 48 puts: $9,600 reserved, $266 of premium in, and $666 of buying power left.

By the illustrative formula, the same $10,000 in a margin account could carry ten naked 48 puts, using $8,000 of buying power net of the $1,330 received. Each put has exactly the payoff in the first section. What changed is the count, and the count multiplies everything:

- **Gap to 42, cash-secured.** Two puts mark about -$992; the $9,600 reserve already covers assignment, so nothing more is required.
- **Gap to 42, naked.** Ten puts mark about -$4,960. The requirement, which includes the puts' current price, is about $14,690 against $11,330 of cash, roughly $3,360 short: a margin call, and the broker can close positions before it is met.
- **Assigned at 42, cash-secured.** 200 shares bought for $9,600 from cash held, worth $8,400, with $666 left.
- **Assigned at 42, naked.** 1,000 shares for $48,000 against $11,330 of cash: a margin loan of about $36,670 against shares worth $42,000, which bring their own requirement.

The worked numbers show why both claims about risk circulate. Per contract they are the same trade; per account, the smaller requirement allows a larger position, and a larger position gains and loses more on the same move. Neither number says which anyone should prefer.

What the [assignment post](/blog/option-assignment-what-happens) describes for one contract happens here a thousand shares at a time, and an American-style put can be assigned early, most often when it is deep in the money. The same naked put also sits inside the [jade lizard](/blog/jade-lizard), whose downside is this put's downside less a small call spread credit.

## Frequently asked questions

- **Is a naked put riskier than a cash-secured put?** At expiration, no: both lose $4,667 at zero on the example. What differs is the moving collateral, and how many contracts the smaller requirement lets one account hold.
- **How much margin does a naked put need?** It depends on the broker; under the illustrative exchange minimum, about $933 at the fill and $1,469 at 42.
- **Can a cash account sell a naked put?** No. It can sell a put only with the full strike reserved, which makes it cash-secured.
- **What happens if a naked put is assigned?** The account buys 100 shares at the strike, borrowing on margin whatever its cash does not cover.

## The bottom line

One hypothetical 48 put sold for 1.33 has one payoff: $133 kept at or above 48, a break-even at 46.67 and -$4,667 at zero, whether $4,800 of cash or an illustrative $933 of margin stands behind it. The naked requirement then moves with the stock, about $1,469 after a gap to 42, while the cash reserve does not.

The larger difference is what the account can hold. Two cash-secured puts or ten naked ones on the same $10,000 have the same payoff per contract, and very different results on the same gap. The [short strangle vs iron condor](/blog/short-strangle-vs-iron-condor) post and the rest of the [income series](/blog/income) follow the same put further.

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
