#!/bin/sh
# Runs tests/live-video.html (section 20) — a day filmed to an MP4 with real
# WebCodecs and read back by a <video> — and prints its checks, without putting
# a browser window on anybody's screen. After the whole day at 1080p it films
# the first 30 seconds again at 4K (iteration 69) and checks that file too.
# Both files carry the soundtrack (iteration 70), which is read back through
# Chrome's own demuxer: two tracks, the sound as long as the picture, the
# speech sound at every spoken line and in step with it, none at a title card,
# music where only music plays. And the track's name in the corner (iteration
# 71): every track named, each within a frame of its start, fully up for ten
# seconds, no frame of a fade skipped, and a decoded frame showing the name
# mid-hold and none after it. It needs `assets/music/` (gitignored — copy it
# in from the main checkout); without it the video has no music and the page
# says so rather than failing.
#
# Usage:
#   sh run-live-video.sh                       # headless, software raster and encoder
#   sh run-live-video.sh --headful             # a real window (GPU), parked off-screen
#   sh run-live-video.sh --headful 'players=10&actions=10'   # a bigger day
#   sh run-live-video.sh --headful 'res=4k&short4k=0'        # the whole day at 4K
#   sh run-live-video.sh --headful 'players=6&actions=4&sound=0'  # silent, to measure the sound's cost
#
# **A whole day headless is ten minutes, and at 4K about twenty-five.** The
# SubagentStop hook sweeps any `tt-*` Chrome older than five minutes, which is
# how a 1080p run was killed at 98% during iteration 69; `clean-chrome.sh`
# gives `tt-livevid-` profiles two hours instead. For a 4K day set
# TT_LIVE_SECONDS=2400, or this script gives up at twenty-five minutes.
#
# Why this page is not in `run-tests.sh`: the suite is dumped under
# `--virtual-time-budget`, and under virtual time WebCodecs never answers —
# `VideoEncoder.flush()` neither resolves nor rejects, exactly the wall
# IndexedDB hits (see run-live-store.sh, whose shape this copies). With no
# budget flag the encoder runs, and the page reports by asking its own server
# for `/LIVE-RESULT/…`, which this script reads out of the access log.
#
# It takes minutes, not seconds: it films a whole generated day. Not part of
# routine verification — run it after touching `src/video/` or the film half of
# `views/day.js`.
set -e
HEADFUL=0
case "$1" in --headful) HEADFUL=1; shift ;; esac
QUERY="${1:-players=6&actions=4}"

CHROME="/c/Program Files (x86)/Google/Chrome/Application/chrome.exe"
PORT="${TT_LIVE_PORT:-8780}"
# /tmp, never $TEMP — Git Bash sets TEMP to a backslashed Windows path the shell
# will not glob. `tt-*` so `clean-chrome.sh` sweeps whatever this leaves behind.
LOG="/tmp/tt-livevid-$$.log"
PROFILE="/tmp/tt-livevid-$$"
ROOT="$(cd "$(dirname "$0")" && pwd)"

cleanup() {
  # By profile directory, not by name: `clean-chrome.sh --all` would take out
  # another agent's suite run, and this one's Chrome is seconds old so the age
  # guard would spare it anyway.
  powershell.exe -NoProfile -Command "
    Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" |
      Where-Object { \$_.CommandLine -match 'tt-livevid-$$' } |
      ForEach-Object { try { Stop-Process -Id \$_.ProcessId -Force -ErrorAction Stop } catch {} }
  " >/dev/null 2>&1 || true
  [ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null
  sleep 1
  rm -rf "$PROFILE" 2>/dev/null
  rm -f "$LOG" 2>/dev/null
}
trap 'cleanup' EXIT INT TERM HUP

sh "$ROOT/clean-chrome.sh" >/dev/null 2>&1
rm -rf "$PROFILE"

cd "$ROOT"
py -m http.server "$PORT" --bind 127.0.0.1 >"$LOG" 2>&1 &
SERVER_PID=$!
sleep 2

# Whose server is on that port? If the bind failed — a stray from an earlier run
# is the usual reason — the page is still served, by somebody else's process,
# and its result goes into somebody else's log where this script waits two
# minutes for a line that will never arrive. Ask for something and see whether
# *this* log records it.
curl -s -o /dev/null "http://127.0.0.1:$PORT/tests/live-video.html?probe=$$" || true
if ! grep -a -q "probe=$$" "$LOG"; then
  printf 'live-video  PORT %s IS NOT MINE — something else is already serving it\n' "$PORT"
  printf '    stop it, or run again with TT_LIVE_PORT=<free port>\n'
  exit 1
fi

if [ "$HEADFUL" -eq 1 ]; then
  # A real window, parked where no display covers it (see run-live-store.sh).
  # It matters here for speed: a headful window rasterises on the GPU and was
  # measured about twice as fast as headless's software path.
  WINDOW="--window-position=-32000,-32000 --window-size=1200,900"
else
  WINDOW="--headless=new --disable-gpu"
fi

# No --virtual-time-budget. That is the whole point; see the top of this file.
"$CHROME" $WINDOW --user-data-dir="$PROFILE" \
  --no-first-run --no-default-browser-check \
  "http://127.0.0.1:$PORT/tests/live-video.html?$QUERY&v=$$" >/dev/null 2>&1 &

# A whole day is filmed. Twenty-five minutes is a hang rather than a slow machine: the
# default run (a 1080p day, then 30s of 4K) took 11–12 minutes headless in iteration 69,
# and one run gave no result within the old fifteen while other agents shared the machine.
result=""
i=0
while [ "$i" -lt "${TT_LIVE_SECONDS:-1500}" ]; do
  sleep 1
  i=$((i + 1))
  # `<checks>/<failures>/<payload>`. The two numbers come first so that the
  # slice the page has to take cannot hide either of them — it counted 26 of a
  # truncated list once, with the tail missing and nothing saying so.
  result=$(grep -a -o 'GET /LIVE-RESULT/[0-9]*/[0-9]*/[^ ]*' "$LOG" | head -1 \
    | sed 's|GET /LIVE-RESULT/||')
  [ -n "$result" ] && break
done

if [ -z "$result" ]; then
  printf 'live-video  NO RESULT after %ss — the page never reported\n' "$i"
  # The title says how far it got: the page reports `RUNNING n` from its first
  # check onwards, exactly like the suite pages.
  printf '    nothing was asked of /LIVE-RESULT/. Try --headful to watch it, or\n'
  printf '    open http://127.0.0.1:%s/tests/live-video.html yourself.\n' "$PORT"
  exit 1
fi

# Percent-decoded with py, which is already what serves the page. The payload
# may have been cut off; the two numbers in front of it cannot have been, so
# they are what gets reported and the printed list says how much arrived.
total=$(printf '%s' "$result" | cut -d/ -f1)
failures=$(printf '%s' "$result" | cut -d/ -f2)
printf '%s' "$result" | py -c "
import sys, urllib.parse
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = sys.stdin.read().strip().split('/', 2)
shown = 0
for line in urllib.parse.unquote(raw[2] if len(raw) > 2 else '').split(' || '):
    if line:
        print('    ' + line)
        if line.startswith(('PASS ', 'FAIL ')):
            shown += 1
expected = int(raw[0])
if shown != expected:
    print('    (%d of %d lines arrived; the rest did not fit the access log)'
          % (shown, expected))
"

if [ "$failures" -eq 0 ]; then
  printf '%-10s %-9s %5s checks   (real WebCodecs, %s)\n' live-video PASS "$total" \
    "$([ "$HEADFUL" -eq 1 ] && echo 'off-screen window' || echo headless)"
  exit 0
fi
printf '%-10s FAIL (%s)  %s checks\n' live-video "$failures" "$total"
exit 1
