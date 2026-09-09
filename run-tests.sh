#!/bin/sh
# Dumps each self-checking test page headlessly and reports its result line.
# Usage: sh run-tests.sh [page ...]   (default: all of them)
CHROME="/c/Program Files (x86)/Google/Chrome/Application/chrome.exe"
PAGES="${*:-index sim ui game estimate storage}"
# 8777 is the port the run configuration serves on. It is overridable only so a
# second checkout (a worktree) can be tested while the main one is being served
# — `py -m http.server` binds one directory, and running the suite against the
# wrong checkout is a silent way to test somebody else's code.
PORT="${TT_PORT:-8777}"
# Virtual time, not wall time: Chrome fast-forwards timers while the page is
# idle, so a bigger budget costs nothing for a page that finishes early. It was
# 40s, and ui.html now plays a beat and a card against a call that is genuinely
# in flight (`setFakePace`), which is another ~15s of *played* time. A page cut
# off by the budget dumps no <title> at all and reports "NO TITLE", which is
# what to look for if this ever needs raising again.
STATUS=0

# Sweep before we start, not just after we finish. The `rm -rf` below only runs
# when this script reaches it — a Ctrl-C, or an agent being killed mid-run,
# skips it and leaves both the profile *and* about eight live chrome.exe holding
# it open. That is how 108 orphans once took the disk down to 224MB. Sweeping on
# the way in is the only step that survives however the last run died.
sh "$(dirname "$0")/clean-chrome.sh" >/dev/null 2>&1

# And clean up on the way out however we leave — including Ctrl-C, which is the
# way a slow run actually ends. EXIT alone does not fire for a signal in every
# shell, so the signals are named too. Nothing can be done about SIGKILL; that
# is what the sweep above is for.
cleanup() { rm -rf "$TMP_PROFILES" 2>/dev/null; }
TMP_PROFILES=""
trap 'cleanup' EXIT INT TERM HUP

for page in $PAGES; do
  err="/tmp/tt-$page.err"
  profile="/tmp/tt-profile-$$-$page"
  TMP_PROFILES="$TMP_PROFILES $profile"
  out=$("$CHROME" --headless=new --disable-gpu --user-data-dir="$profile" \
    --enable-logging=stderr --log-level=0 --virtual-time-budget="${TT_BUDGET:-90000}" \
    --dump-dom "http://127.0.0.1:$PORT/tests/$page.html?v=$$$page" 2>"$err")
  # Each of these is about 150MB, and a fresh one per page per run once filled
  # the disk — writes started failing with ENOSPC mid-session. A cold profile
  # is deliberate (Chrome caches the page otherwise), so it has to be deleted
  # here rather than reused.
  rm -rf "$profile"

  # The pages report through <title>, and list every failing check in #out.
  title=$(printf '%s' "$out" | sed -n 's/.*<title>\([^<]*\)<\/title>.*/\1/p' | head -1)
  printf '%-10s %s\n' "$page" "${title:-NO TITLE}"
  case "$title" in
    PASS) ;;
    *) STATUS=1
       # Only what the page itself printed: the results live inside #out, and
       # the stylesheet above it also contains the word FAIL.
       printf '%s' "$out" \
         | sed -n 's/.*<pre id="out">\(.*\)<\/pre>.*/\1/p' \
         | tr '<' '\n' | grep -o 'FAIL [^<]*' | grep -v '^FAIL ($' | sed 's/^/    /' | head -20
       grep 'INFO:CONSOLE' "$err" | sed 's/^/    /' | head -10 ;;
  esac
done

exit $STATUS
