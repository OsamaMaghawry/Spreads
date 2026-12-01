"""DeltaMint live feed: today's minute candles for shares, from EODHD's live
trades, kept on the server all day (1 Dec 2026, the owner's charts: gaps,
jumping prices, everything read again on each open).

Runs as one always-on task on the owner's PythonAnywhere account. It:
  1. asks functions/liveFeed which symbols to follow (charted lately in the
     Terminal, then the watchlists), every minute;
  2. holds one EODHD websocket for US trades and subscribes to them;
  3. leaves bad prints out: a trade far from the recent run of trades is
     held back until the next trades confirm the new level (NVDA printed
     127.67 and 168.51 inside one minute on 30 Nov while trading near 152);
  4. builds each symbol's minute candle (open, high, low, close, volume,
     trades) and sends the changed ones to functions/liveFeed every few
     seconds, where the Terminal's charts read them.
From 4:00 to 20:00 New York time, Monday to Friday; it sleeps otherwise.

It holds the EODHD key and its own feed token, nothing else: no Supabase key,
no broker key. Environment:
  EODHD_API_TOKEN   your EODHD key
  LIVEFEED_URL      https://<project>.supabase.co/functions/v1/liveFeed
  LIVEFEED_TOKEN    the same value as the LIVEFEED_TOKEN secret on Supabase
  LIVEFEED_SYMBOLS  optional: most symbols to follow (default 50, EODHD's
                    usual limit for one connection)
Needs: websockets, requests (pip install --user websockets requests).
"""
import asyncio
import json
import logging
import os
import statistics
import time
from collections import deque
from datetime import datetime
from zoneinfo import ZoneInfo

import requests
import websockets

NY = ZoneInfo("America/New_York")
WS_URL = "wss://ws.eodhistoricaldata.com/ws/us?api_token={token}"
POST_EVERY = 5        # seconds between sends of changed candles
SYMBOLS_EVERY = 60    # seconds between reads of the symbols to follow
JUMP = 0.02           # a trade more than 2% from the recent median is held back...
CONFIRM = 3           # ...until this many trades confirm the new level

log = logging.getLogger("livefeed")


def market_hours(now=None):
    """4:00 to 20:00 New York, Monday to Friday (exchange holidays not known here)."""
    t = datetime.now(NY) if now is None else now
    return t.weekday() < 5 and 4 * 60 <= t.hour * 60 + t.minute < 20 * 60


class PrintFilter:
    """Leaves out a print far from the recent run of trades, unless the next
    trades confirm it (a real gap or a halt's reopen moves every trade)."""

    def __init__(self):
        self.recent = deque(maxlen=50)
        self.held = []

    def accept(self, price):
        if len(self.recent) < 5:
            self.recent.append(price)
            return [price]
        mid = statistics.median(self.recent)
        if abs(price - mid) / mid <= JUMP:
            self.held = []
            self.recent.append(price)
            return [price]
        # Far away: held until CONFIRM trades agree on the new level.
        self.held.append(price)
        level = statistics.median(self.held)
        agree = [p for p in self.held if abs(p - level) / level <= JUMP / 2]
        if len(agree) >= CONFIRM:
            self.recent.clear()
            self.recent.extend(agree)
            self.held = []
            return agree
        return []


class Candles:
    """Each symbol's minute candles for the day, and which have changed since the last send."""

    def __init__(self):
        self.bars = {}
        self.changed = set()
        self.filters = {}

    def trade(self, symbol, price, size, ms):
        f = self.filters.setdefault(symbol, PrintFilter())
        for p in f.accept(price):
            t = int(ms // 60000) * 60
            key = (symbol, t)
            b = self.bars.get(key)
            if b is None:
                self.bars[key] = {"s": symbol, "t": t, "o": p, "h": p, "l": p, "c": p, "v": size, "n": 1}
            else:
                b["h"] = max(b["h"], p)
                b["l"] = min(b["l"], p)
                b["c"] = p
                b["v"] += size
                b["n"] += 1
            self.changed.add(key)

    def take_changed(self):
        out = [self.bars[k] for k in sorted(self.changed, key=lambda k: k[1]) if k in self.bars]
        self.changed.clear()
        # Only today's candles are kept in memory.
        cutoff = int(time.time()) - 20 * 3600
        for k in [k for k in self.bars if k[1] < cutoff]:
            del self.bars[k]
        return out


def feed_session():
    s = requests.Session()
    s.headers["x-livefeed-token"] = os.environ["LIVEFEED_TOKEN"]
    return s


def read_symbols(http, url, limit):
    r = http.get(url, params={"action": "symbols", "limit": limit}, timeout=20)
    r.raise_for_status()
    return r.json().get("symbols", [])


def send(http, url, bars):
    for i in range(0, len(bars), 1000):
        r = http.post(url, json={"bars": bars[i:i + 1000]}, timeout=20)
        r.raise_for_status()


async def run_once(candles, http, url, limit):
    """One websocket session: until it drops or the market's hours end."""
    token = os.environ["EODHD_API_TOKEN"]
    async with websockets.connect(WS_URL.format(token=token), ping_interval=20, max_size=2 ** 22) as ws:
        hello = await asyncio.wait_for(ws.recv(), 15)
        log.info("connected: %s", hello)
        following = set()
        last_symbols = 0.0
        last_post = time.time()
        while market_hours():
            now = time.time()
            if now - last_symbols >= SYMBOLS_EVERY:
                last_symbols = now
                want = set(await asyncio.to_thread(read_symbols, http, url, limit))
                add, drop = sorted(want - following), sorted(following - want)
                if drop:
                    await ws.send(json.dumps({"action": "unsubscribe", "symbols": ",".join(drop)}))
                if add:
                    await ws.send(json.dumps({"action": "subscribe", "symbols": ",".join(add)}))
                if add or drop:
                    log.info("following %d symbols (+%d -%d)", len(want), len(add), len(drop))
                following = want
            try:
                raw = await asyncio.wait_for(ws.recv(), 1)
            except asyncio.TimeoutError:
                raw = None
            if raw:
                m = json.loads(raw)
                if "s" in m and "p" in m and m.get("v"):
                    candles.trade(m["s"], float(m["p"]), int(m["v"]), int(m.get("t") or m.get("ms") or time.time() * 1000))
                elif m.get("status_code") or m.get("message"):
                    log.info("eodhd: %s", m)
            if time.time() - last_post >= POST_EVERY:
                last_post = time.time()
                changed = candles.take_changed()
                if changed:
                    await asyncio.to_thread(send, http, url, changed)


async def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    url = os.environ["LIVEFEED_URL"]
    limit = int(os.environ.get("LIVEFEED_SYMBOLS", "50"))
    http = feed_session()
    candles = Candles()
    wait = 2
    while True:
        if not market_hours():
            changed = candles.take_changed()
            if changed:
                send(http, url, changed)
            await asyncio.sleep(60)
            continue
        try:
            await run_once(candles, http, url, limit)
            wait = 2
        except Exception as e:  # noqa: BLE001 - logged; the loop connects again
            log.warning("feed dropped: %s; again in %ss", e, wait)
            changed = candles.take_changed()
            if changed:
                try:
                    send(http, url, changed)
                except Exception as e2:  # noqa: BLE001
                    log.warning("send failed: %s", e2)
            await asyncio.sleep(wait)
            wait = min(60, wait * 2)


if __name__ == "__main__":
    asyncio.run(main())
