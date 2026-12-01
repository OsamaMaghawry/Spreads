import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from livefeed import PrintFilter, Candles


def test_bad_print_left_out_real_move_kept():
    f = PrintFilter()
    for p in [152.0, 152.1, 151.9, 152.05, 152.0, 151.95]:
        assert f.accept(p) == [p]
    assert f.accept(127.67) == []          # one wild print: left out
    assert f.accept(152.02) == [152.02]    # the run goes on
    out = []
    for p in [160.0, 160.1, 160.05]:       # a real jump: confirmed by three trades
        out += f.accept(p)
    assert out == [160.0, 160.1, 160.05]


def test_minute_candles():
    c = Candles()
    for i, p in enumerate([10.0, 10.1, 10.05, 10.02, 10.03]):
        c.trade("XYZ", p, 100, 60_000 * 5 + i * 1000)
    c.trade("XYZ", 10.04, 50, 60_000 * 6)
    bars = c.take_changed()
    assert [(b["t"], b["o"], b["h"], b["l"], b["c"], b["v"], b["n"]) for b in bars] == [(300, 10.0, 10.1, 10.0, 10.03, 500, 5), (360, 10.04, 10.04, 10.04, 10.04, 50, 1)]
    assert c.take_changed() == []
