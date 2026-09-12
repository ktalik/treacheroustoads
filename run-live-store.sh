#!/bin/sh
# Runs tests/live-store.html — the one page the suite cannot run — and prints
# its checks, without putting a browser window on anybody's screen.
#
# Usage:
#   sh run-live-store.sh            # no window at all (headless, real IndexedDB)
#   sh run-live-store.sh --headful  # a real window, parked off-screen
#
# Why this page is not in `run-tests.sh`: it is the only check of a *real*
# IndexedDB, and `--virtual-time-budget` — which is how every other page is
# waited for — breaks IndexedDB. `indexedDB.open()` then fires neither
# `onsuccess` nor `onerror`, ever, in `--headless=new` and in `--headless=old`
# alike. It is **virtual time, not headlessness**: with no budget flag, headless
# Chrome opens a real IndexedDB and a 30MB day round-trips through it in 68ms.
#
# What virtual time was buying was a moment to dump the DOM at. This script buys
# that a different way: the page ends by asking its own server for
# `/LIVE-RESULT/…`, so the run is read out of an access log instead of out of a
# window. That is what the page was built to do (6.3) — it just needed a server
# whose log somebody reads.
#
# So it serves the project itself, on a port of its own, rather than borrowing
# 8777: the dev server's log goes to PyCharm's console where no script can see
# it, and this way the run cannot be confused by whatever else is on 8777.
set -e
HEADFUL=0
case "$1" in --headful) HEADFUL=1 ;; esac

CHROME="/c/Program Files (x86)/Google/Chrome/Application/chrome.exe"
PORT="${TT_LIVE_PORT:-8779}"
# /tmp, never $TEMP — Git Bash sets TEMP to a backslashed Windows path the shell
# will not glob. `tt-*` so `clean-chrome.sh` sweeps whatever this leaves behind.
LOG="/tmp/tt-live-$$.log"
PROFILE="/tmp/tt-live-$$"
ROOT="$(cd "$(dirname "$0")" && pwd)"

cleanup() {
  # By profile directory, not by name: `clean-chrome.sh --all` would take out
  # another agent's suite run, and this one's Chrome is seconds old so the age
  # guard would spare it anyway.
  powershell.exe -NoProfile -Command "
    Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" |
      Where-Object { \$_.CommandLine -match 'tt-live-$$' } |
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
curl -s -o /dev/null "http://127.0.0.1:$PORT/tests/live-store.html?probe=$$" || true
if ! grep -a -q "probe=$$" "$LOG"; then
  printf 'live-store  PORT %s IS NOT MINE — something else is already serving it\n' "$PORT"
  printf '    stop it, or run again with TT_LIVE_PORT=<free port>\n'
  exit 1
fi

if [ "$HEADFUL" -eq 1 ]; then
  # A real window, at a position no display covers: measured with GetWindowRect
  # at (-32000,-32000)-(-30800,-31100) on this machine, which Windows honours
  # rather than clamping back onto the desktop. It still gets a taskbar button —
  # there is no way to open a headful window without one — so headless is the
  # default and this is for when the difference matters. It does for two lines:
  # `navigator.storage.persist()` and `estimate()` answer for the browser they
  # are asked in, and a headless profile is not the browser Konrad uses.
  WINDOW="--window-position=-32000,-32000 --window-size=1200,900"
else
  WINDOW="--headless=new --disable-gpu"
fi

# No --virtual-time-budget. That is the whole point; see the top of this file.
"$CHROME" $WINDOW --user-data-dir="$PROFILE" \
  --no-first-run --no-default-browser-check \
  "http://127.0.0.1:$PORT/tests/live-store.html?v=$$" >/dev/null 2>&1 &

# The page writes a 30MB day into IndexedDB and reads it back; it takes about
# ten seconds here, and two minutes is a hang rather than a slow disk.
result=""
i=0
while [ "$i" -lt 120 ]; do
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
  printf 'live-store  NO RESULT after %ss — the page never reported\n' "$i"
  # The title says how far it got: the page reports `RUNNING n` from its first
  # check onwards, exactly like the suite pages.
  printf '    nothing was asked of /LIVE-RESULT/. Try --headful to watch it, or\n'
  printf '    open http://127.0.0.1:%s/tests/live-store.html yourself.\n' "$PORT"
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
  printf '%-10s %-9s %5s checks   (real IndexedDB, %s)\n' live-store PASS "$total" \
    "$([ "$HEADFUL" -eq 1 ] && echo 'off-screen window' || echo headless)"
  exit 0
fi
printf '%-10s FAIL (%s)  %s checks\n' live-store "$failures" "$total"
exit 1
