---
title: "Weekly vs monthly options: one strike priced at 7 days and at 30"
slug: weekly-vs-monthly-options
search_title: "Weekly vs Monthly Options Selling: Theta, Gamma and Fills"
excerpt: A weekly and a monthly put at the same strike on one hypothetical chain differ in premium, daily decay and gamma, and four weeklies are four trades to place and manage where one monthly is one.
meta_description: "Weekly vs monthly options selling on one hypothetical 48 put at 7 and 30 days: the extra daily decay comes with gamma in the same ratio, and four fills."
author: Osama Safwat Maghawry
category: managing
series_order: 90
tags: weekly options, monthly options, theta, gamma, expiration
---

**Weekly options** are listed options with an expiration in most weeks, usually on a Friday and listed only a few weeks ahead, while **monthly options** are the standard contracts that expire once a month, on the third Friday. On a stock that lists both, a seller can sell the same strike with 7 days left or with about 30. Only the date differs, and it changes how the short position behaves after the fill.

This post continues the [after-the-fill series](/blog/managing). It prices one 7-day put and one 30-day put at the same strike on one hypothetical chain, then sets four weekly fills beside one monthly fill. It describes how the two behave and does not suggest anyone sell either, and it carries no annualised figure, for the reasons in [annualized return on options](/blog/annualized-return-options-small-sample).

## Key takeaways

- **The hypothetical weekly holds less premium.** $36.40 a contract against $138.08.
- **The weekly decays faster.** About $5.99 a day against $3.53, stock flat.
- **More decay comes with more gamma.** Both are about 1.7 times the monthly's.
- **A $2 drop hits the weekly harder against its premium.** Its mark nearly triples.
- **Four weeklies are four trades.** Four fills and four expiration checkpoints, against one.

## A 7-day put holds a quarter of the premium and loses it faster

The worked example uses [the hypothetical XYZ chain](/blog/how-to-read-an-option-chain) from earlier posts: stock at $50.00, implied volatility 40% on every expiration, no interest rate, no dividend, a 365-day year and a Black-Scholes model. Every price is the model's estimate per share at the midpoint, not a quote. One contract is 100 shares.

The strike is the 48 put, $2 below the stock. It is priced at 7 and at 30 days left, then again the same day with XYZ at $48. Thirty is a round model figure: sold on a Friday, a monthly sits 28 or 35 days out.

| XYZ 48 put, stock $50 | 7 days left | 30 days left |
| --- | --- | --- |
| Premium per share | 0.364 | 1.381 |
| Premium per contract | $36.40 | $138.08 |
| One day of decay, stock flat | $5.99 | $3.53 |
| Put delta | -0.22 | -0.34 |
| Gamma, per $1 move | 0.108 | 0.064 |
| Rise in the mark per contract | $69.66 | $81.40 |
| Rise against the premium | 1.9 times | 0.6 times |
| Put delta at $48 | -0.49 | -0.48 |

The weekly's premium is about a quarter of the 30-day put's, yet its daily decay is about 1.7 times larger, so each day takes a much bigger bite of what is left. That is the curve the [theta post](/blog/theta-decay-explained) described.

A short put gains when its mark falls, all else equal; nothing in the model says the stock will sit at $50.

![With the hypothetical XYZ held at 50, a 30-day 48 put decays from 1.38 along a steepening curve; four 7-day puts each fall from 0.36 to zero.](/assets/blog/weekly-vs-monthly-put-decay.svg)

The 30-day put, left alone with the stock at $50, is worth 0.364 when it reaches 7 days left: it has become the weekly. A monthly seller who holds to expiration spends one week in the steep part of the curve. A seller who sells a new weekly each week spends every week there.

## Faster decay arrives with more gamma, in the same proportion

[Gamma](/blog/gamma-options-meaning) is how much an option's delta changes for a $1 move in the stock. A seller is short gamma: as the stock falls toward a short put, the position's delta grows against it, and it grows faster the higher the gamma.

In this model, with no interest rate, theta and gamma are tied together at a given stock price. Per share, each day of decay on either put works out to about 0.55 times its gamma, so the weekly cannot carry more decay without carrying more gamma in the same ratio:

- **Theta.** $5.99 against $3.53 a day, about 1.7 times.
- **Gamma.** 0.108 against 0.064 per $1, also about 1.7 times.
- **Left over.** Nothing, in this model: the extra decay is the price of the extra gamma, not an amount on top of it.

On a real chain each expiration carries its own implied volatility, so the 0.55 differs from one date to the next. A weekly that spans an earnings date can carry a far higher implied volatility than this model uses, and one that does not can carry a lower one than the monthly. The tie between decay and gamma holds on each date all the same, at that date's volatility.

![A same-day fall in the hypothetical XYZ from 50 to 48 lifts the 7-day 48 put from 0.36 to 1.06 and the 30-day put from 1.38 to 2.19.](/assets/blog/weekly-vs-monthly-two-dollar-drop.svg)

In dollars the monthly's mark rises more, $81.40 against $69.66, because it started with more delta. Against what was collected the weekly's move is the larger one: about 1.9 times its own premium, where the monthly moves about 0.6 times.

The weekly put's delta went from -0.22 to -0.49 on the $2 move, about 0.27 of change. The monthly's went from -0.34 to -0.48, about 0.14. The weekly got there with less time left to recover, which is the case [credit spread DTE](/blog/credit-spread-dte) works through for a spread.

## Four weeklies are four trades to place, watch and settle

Four weekly cycles cover 28 days, close to one 30-day monthly, but they are four positions, each opened, held and ended on its own.

| Over about one month | Four 7-day puts | One 30-day put |
| --- | --- | --- |
| Opening orders | 4 | 1 |
| Bid-ask crossings, held to expiration | 4 | 1 |
| Bid-ask crossings, each closed early | 8 | 2 |
| Half a hypothetical $0.05 quote, opening | $10.00 | $2.50 |
| Strike and size decisions | 4 | 1 |
| Expirations to handle | 4 | 1 |
| [Cash-secured](/blog/cash-secured-put-explained) collateral at the 48 strike | $4,800, released and reposted weekly | $4,800 for 30 days |

The bid-ask row assumes both puts quote $0.05 wide and each sale fills at the bid, giving up half of that against the mid. On those assumptions every weekly fill gives up $2.50, about 7% of its $36.40 premium, while the monthly's single fill gives up the same $2.50, under 2% of $138.08. Real quotes differ by expiration and stock, as the [bid-ask spread post](/blog/options-bid-ask-spread) shows.

[Each expiration](/blog/what-happens-options-expiration) is also its own checkpoint for [assignment](/blog/option-assignment-what-happens). A short put that finishes in the money is normally assigned by automatic exercise, and the holder can still decide either way after the close, on a price nobody was watching. That changes the month in specific ways:

- **Four Fridays carry expiration risk, not one.** Each can finish near the strike, where [pin risk](/blog/pin-risk-options-expiration) lives.
- **An assignment changes what the account holds.** Assigned on the second weekly, it holds 100 shares bought at $48, a $4,800 debit, and no put.
- **The monthly still carries early assignment.** American-style puts can be assigned on any business day, so the monthly has fewer expirations, not fewer assignment days.

One more line does not belong in the table without its condition. If XYZ came back to exactly $50 every Friday, with implied volatility at exactly 40%, four 48 puts would be sold for 4 × $36.40 = $145.60 at the mid, against $138.08 for the monthly; at the bid on the $0.05 quote above, $135.60 against $135.58. Neither condition holds on a real chain, so only the first weekly's premium is known when the month starts.

That sum is not income and not a result. It is four prices for four weeks of weekly gamma, each of which could cost 1.9 times its premium on a $2 fall. The [0DTE post](/blog/0dte-options-expiration-settlement) carries the same mechanics down to a single day.

## Frequently asked questions

- **Do weekly and monthly options have the same strikes?** Strikes near the stock usually overlap, though a weekly can list them closer together; a monthly, listed longer, often has more strikes far from it.
- **Does this apply to weekly vs monthly covered calls?** The same arithmetic holds for a short call, except that assignment takes the shares away at the strike, as the [covered call post](/blog/covered-call-explained) shows.
- **Why do weekly options have more gamma risk?** Near the stock, gamma rises into expiration, so a move swings delta harder.
- **Do all stocks list weekly options?** No. Many large stocks and funds do, as do some indexes, where a weekly can settle differently from the monthly; many names do not.

## The bottom line

On the hypothetical XYZ chain, the 7-day 48 put held $36.40 and decayed about $5.99 a day; the 30-day put held $138.08 and decayed about $3.53. The weekly's gamma was larger in the same proportion, and a $2 drop moved its mark by 1.9 times its premium against 0.6 times for the monthly.

Four weeklies across a month are four fills, four crossings of the bid-ask spread and four expirations where assignment can change the account, against one of each for the monthly, which can still be assigned early. Holding many positions at once is covered in [managing multiple option positions](/blog/managing-multiple-option-positions).

All figures on this page are hypothetical and are there to show the mechanics. This post is educational and is not investment advice.
