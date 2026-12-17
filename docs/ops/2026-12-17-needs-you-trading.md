# Trading audit — STOP: Christmas Eve's 13:00 close is a week away and still needs your decision; main still runs the summer clock

**Needs a decision before Thu 24 Dec (7 days).** The terminal doesn't know about holidays or half-days, on staging or on main. Re-checked today, and nothing has changed.
- **24 Dec:** the market closes at 13:00 ET. From 13:00 to 16:00 the terminal and phone treat it as open, and the stop guard is off.
  - A market order sent after 13:00 waits for Monday's open and takes the gap: a 3% gap on 100 shares of a $100 stock is $300.
  - A stop at 95 with prints at 90 is $500 past your stop, and nothing sells.
- **Fri 25 Dec, Fri 1 Jan and Mon 18 Jan** all read as normal trading days.

There are two ways out:
- approve the patch in the W48-F2 ticket (`docs/ops/queue.md`) for staging and a release;
- or decide not to trade from the terminal on those days.

**Still wrong on the live site (since 2 Nov).** Main's market clock is still on summer hours:
- 09:00 to 09:30 ET is read as open;
- 15:00 to 16:00 ET is read as closed.

The fix (d365b9b) is on staging. **Only you can release it to main.**

**Fixed today on staging (practice replay only, not live):**
- When a day of saved CME trades was missing, the market-state panel read the tape as balanced. On one session it said "Buyers in control, don't fight it: no sells" over a rally that had 60% net selling behind it. It now says order flow was not read.
- With no order flow, the "who is in control" chips no longer show coloured verdicts.
- With no volume, the prior value-area lines are no longer drawn at the session low.
- Impossible Hurst readings (below 0) are no longer plotted.

**For Friday's board, no action now:**
- The panel's "today's value area" and the DVA indicator disagree by up to 36.75 points ($735 per NQ contract). Pick one.
- The Hurst colour reads "mean-reverting" 54% of the time on a random market.
- The NQ-fitted strategies run on any symbol.

Full report: `docs/trading-audit/2026-W51.md`.
