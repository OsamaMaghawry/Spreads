# DeltaMint live feed (PythonAnywhere)

Keeps today's minute candles for shares on the server, from EODHD's live
trades, so the Terminal's charts open with no gap and keep what streamed.
See the top of `livefeed.py` for what it does.

## Set up (once)

1. **Make a token** in a PythonAnywhere Bash console:
   `python3 -c "import secrets; print(secrets.token_urlsafe(32))"`
2. **Supabase** (staging project first): Edge Functions → Secrets → add
   `LIVEFEED_TOKEN` with that value.
3. **PythonAnywhere**: copy `livefeed.py` to your home folder, then
   `pip3 install --user websockets requests`.
4. **Always-on task** (Tasks tab), command:
   `EODHD_API_TOKEN=... LIVEFEED_URL=https://wpwaomzgpbozzghohwmf.supabase.co/functions/v1/liveFeed LIVEFEED_TOKEN=... python3 /home/<you>/livefeed.py`
   (or put the three in a `.env` you source first).

Its log shows "connected" and "following N symbols". The keys stay on
PythonAnywhere and Supabase; nothing here is a broker key.
