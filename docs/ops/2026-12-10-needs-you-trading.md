# Trading audit — STOP: main still runs the summer clock, and Christmas Eve's 13:00 close needs your decision

**Still wrong on the live site (since 2 Nov).** Main's market clock is still on summer hours:
- From 09:00 to 09:30 ET, pre-market prints are judged as if the market were open.
- From 15:00 to 16:00 ET, the product says the market is closed. Opening a position warns it's closed, the stale-price warning goes quiet, and the position watch judges strikes on yesterday's bar.

The fix (d365b9b) has been on staging since early November. **Only you can release it to main.**

**Needs a decision before Thu 24 Dec.** The terminal doesn't know about holidays or half-days, on staging or on main.
- **24 Dec:** the market closes at 13:00 ET. From 13:00 to 16:00 the terminal and phone treat it as open, and the stop guard is off. A market order sent after 13:00 waits until Monday's open and takes the gap: a 3% gap on 100 shares of a $100 stock is $300. A stop at 95 with prints at 90 means $500 past your stop and nothing sells.
- **Fri 25 Dec, Fri 1 Jan and Mon 18 Jan (MLK Day)** all read as normal trading days.

The patch is in the W48-F2 ticket in `docs/ops/queue.md`. Either approve it for staging and a release, or decide not to trade from the terminal on those days.

**Fixed today on staging (not live):**
- **Replay:** a "rest" take-profit closed the whole position and silently deleted your other take-profits. On an NQ practice trade it booked $1,188 where the screen said $800. Practice money only.
- **Scanner:** it could have priced an adjusted contract (such as AAPL1) as a normal one. That understates collateral by about $3,000 per contract after a 3-for-2. It is now never offered. Whether Alpaca ever returns these contracts is unconfirmed.
- **Alert-rules document:** tidied.

**For Friday's board, no action now:** when there's no ask, the phone's risk figure uses the last trade. With a last of 100 and an ask of 103, it shows "Risk $200" when the true risk is $500. Saying "risk not known" instead is your call on what the figure means.

Full report: `docs/trading-audit/2026-W50.md`.
