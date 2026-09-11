#!/bin/sh
# Dumps each self-checking test page headlessly and reports its result line,
# how many checks it ran, and how much virtual time it spent doing it.
#
# Usage: sh run-tests.sh [page ...]   (default: all of them)
#
# It counts the checks as well because it has the dumped DOM in its hand
# already: `count-checks.sh` used to render all six pages a second time to count
# what this script had just rendered, so every verification paid twice.
# `count-checks.sh` is still there and still works — it calls this.
CHROME="/c/Program Files (x86)/Google/Chrome/Application/chrome.exe"
PAGES="${*:-index sim ui game estimate storage}"
# 8777 is the port the run configuration serves on. It is overridable only so a
# second checkout (a worktree) can be tested while the main one is being served
# — `py -m http.server` binds one directory, and running the suite against the
# wrong checkout is a silent way to test somebody else's code.
PORT="${TT_PORT:-8777}"
# Virtual time, not wall time: Chrome fast-forwards timers while the page is
# idle, so a page's sleeps and its playback cost almost nothing on the clock — a
# 60s sleep dumps in under a second. What the budget buys is *nominal* time, and
# a page that runs out of it is cut off mid-run. Every page reports what it
# actually spent (`vt` in the output below), so a budget that is getting tight
# is visible before it starts failing rather than afterwards.
#
# 200s because `ui.html` spends 67s of nominal time and nothing else spends 10.
# It was 90s, which left ui a hair over two thirds of the way through its own
# budget with nothing saying so. **A bigger budget is free**: once a page is
# idle the clock jumps straight to the end of the budget and Chrome dumps, so
# the pages that finish in a second still finish in a second — measured at 90s
# and at 200s, same 60s for the whole suite.
BUDGET="${TT_BUDGET:-200000}"
STATUS=0
TOTAL=0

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
cleanup() {
  rm -rf $TMP_PROFILES 2>/dev/null
  rm -f $TMP_ERRS 2>/dev/null
  [ -n "$TMP_NONCE" ] && rm -f "$TMP_NONCE" 2>/dev/null
  return 0
}
TMP_PROFILES=""
TMP_ERRS=""
TMP_NONCE=""
trap 'cleanup' EXIT INT TERM HUP

# --- the port has to serve *this* checkout -----------------------------------
#
# `py -m http.server` binds one directory, and this script defaults to 8777 —
# which is the *main* checkout, the one the owner plays the game on. So a run
# launched from a worktree without TT_PORT tests somebody else's code and
# reports it as your result. That is not hypothetical: iteration 55 did it four
# times and two real failures hid behind the greens. The tell — a check count
# that does not move after checks are added — is also CLAUDE.md's symptom for a
# stale Chrome cache, so it was misdiagnosed as one first.
#
# A nonce file is the only honest probe. Comparing HEAD, or fetching a file both
# trees happen to share, passes whenever the two checkouts agree about the one
# thing being compared and differ about the source under test, which is exactly
# the case that bites. Not a dotfile: PyCharm's built-in server refuses those
# (that is why `.env` 404s under it), and a false alarm here would be worse than
# the bug.
ROOT=$(cd "$(dirname "$0")" && pwd)
NONCE="tt-port-check-$$.txt"
TMP_NONCE="$ROOT/$NONCE"
printf 'tt-%s
' "$$" > "$TMP_NONCE"
served=$(curl -fsS --max-time 5 "http://127.0.0.1:$PORT/$NONCE" 2>/dev/null)
rm -f "$TMP_NONCE"
TMP_NONCE=""
if [ "$served" != "tt-$$" ]; then
  # A port that answers *anything* has a server on it serving the wrong
  # directory; a port that answers nothing has no server at all. They need
  # different things done about them, so they are told apart here rather than
  # left to six identical DID NOT LOAD lines. Any HTTP status counts, 404
  # included — `-f` is deliberately absent, because a wrong tree replying "not
  # found" for our nonce is still a wrong tree and not an absent server.
  # curl writes 000 when it never got a reply at all, which is the whole of the
  # distinction being drawn here.
  code=$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}'     "http://127.0.0.1:$PORT/" 2>/dev/null)
  if [ -n "$code" ] && [ "$code" != "000" ]; then
    printf 'port %s is serving a different checkout, not %s
' "$PORT" "$ROOT" >&2
    printf 'serve this one and pass its port:
' >&2
    printf '    py -m http.server <port> --bind 127.0.0.1   # from %s
' "$ROOT" >&2
    printf '    TT_PORT=<port> sh run-tests.sh
' >&2
  else
    printf 'nothing is serving http://127.0.0.1:%s
' "$PORT" >&2
    printf '    py -m http.server %s --bind 127.0.0.1   # from %s
' "$PORT" "$ROOT" >&2
  fi
  exit 1
fi

for page in $PAGES; do
  # Everything here carries $$, because two agents run this suite at the same
  # time. The profiles always did; the error file did not, and iteration 31 read
  # *another worktree's* console output under its own title — which is worse
  # than no output, because it is believable. Both still match `/tmp/tt-*`, so
  # `clean-chrome.sh` still sweeps them. /tmp, never $TEMP: Git Bash sets TEMP
  # to a backslashed Windows path the shell will not glob.
  err="/tmp/tt-$$-$page.err"
  profile="/tmp/tt-profile-$$-$page"
  TMP_PROFILES="$TMP_PROFILES $profile"
  TMP_ERRS="$TMP_ERRS $err"
  out=$("$CHROME" --headless=new --disable-gpu --user-data-dir="$profile" \
    --enable-logging=stderr --log-level=0 --virtual-time-budget="$BUDGET" \
    --dump-dom "http://127.0.0.1:$PORT/tests/$page.html?v=$$$page" 2>"$err")
  # Each of these is about 150MB, and a fresh one per page per run once filled
  # the disk — writes started failing with ENOSPC mid-session. A cold profile
  # is deliberate (Chrome caches the page otherwise), so it has to be deleted
  # here rather than reused.
  rm -rf "$profile"

  # The pages report through <title>, and list every failing check in #out.
  # Since this iteration they also report progress: `RUNNING n` from the first
  # check onwards, so a page that never finishes says how far it got.
  title=$(printf '%s' "$out" | sed -n 's/.*<title>\([^<]*\)<\/title>.*/\1/p' | head -1)

  # An *empty* dump is Chrome losing the page, not the page failing: under load
  # it drops roughly one page in a run, and the same page passes immediately
  # afterwards. It has been read as a real failure three times (iterations 28,
  # 30, 44), so try once more before saying anything. Only ever on an empty
  # dump — never on FAIL, and never on a page that was cut off, both of which
  # are results and must not be re-rolled until they look better.
  if [ -z "$title" ]; then
    rm -rf "$profile"
    out=$("$CHROME" --headless=new --disable-gpu --user-data-dir="$profile" \
      --enable-logging=stderr --log-level=0 --virtual-time-budget="$BUDGET" \
      --dump-dom "http://127.0.0.1:$PORT/tests/$page.html?v=$$$page-retry" 2>"$err")
    rm -rf "$profile"
    title=$(printf '%s' "$out" | sed -n 's/.*<title>\([^<]*\)<\/title>.*/\1/p' | head -1)
    [ -n "$title" ] && printf '%-10s (dumped nothing the first time; this is the re-run)\n' "$page"
  fi
  # index.html wraps each result in a <div>; sim.html and ui.html write the
  # whole list as one text node. Both are covered by "start of line, or just
  # after a tag" — and `.PASS { color` in the stylesheet is neither.
  n=$(printf '%s' "$out" | grep -oE '(^|>)(PASS|FAIL) ' | wc -l)
  # Virtual time spent, written on <html> by every page's `check`.
  vt=$(printf '%s' "$out" | sed -n 's/.*data-vtime="\([0-9]*\)".*/\1/p' | head -1)
  vtnote=""
  [ -n "$vt" ] && vtnote=$(printf 'vt %ss/%ss' "$((vt / 1000))" "$((BUDGET / 1000))")

  case "$title" in
    PASS)
      printf '%-10s %-9s %5s checks   %s\n' "$page" PASS "$n" "$vtnote"
      TOTAL=$((TOTAL + n))
      # A page that has eaten most of its budget is one check away from being
      # cut off, which reads as a mystery rather than as a failure. Say so while
      # it is still passing.
      if [ -n "$vt" ] && [ "$vt" -gt $((BUDGET * 4 / 5)) ]; then
        printf '    near the budget — raise TT_BUDGET before adding to this page\n'
      fi ;;
    FAIL*)
      STATUS=1
      printf '%-10s %-9s %5s checks   %s\n' "$page" "$title" "$n" "$vtnote"
      TOTAL=$((TOTAL + n))
      # Only what the page itself printed: the results live inside #out, and
      # the stylesheet above it also contains the word FAIL.
      #
      # Cut out with awk rather than sed, because `sed` works a line at a time
      # and only `index.html` writes its results as one line of `<div>`s. Every
      # other page writes them as text with newlines in it, so the old one-line
      # pattern matched nothing and a failing `ui.html` printed its FAIL count
      # and not one word about *which* check failed.
      printf '%s' "$out" \
        | awk 'BEGIN { RS = "<pre id=\"out\">" } NR == 2' \
        | awk 'BEGIN { RS = "</pre>" } NR == 1' \
        | tr '<' '\n' | grep -o 'FAIL [^<]*' | grep -v '^FAIL ($' | sed 's/^/    /' | head -20
      grep -a 'INFO:CONSOLE' "$err" | sed 's/^/    /' | head -10 ;;
    RUNNING*)
      # The page loaded, ran, and stopped part way — never a failing check,
      # which would have printed FAIL. Before the pages reported progress this
      # dumped no title at all, and "NO TITLE" cost three separate diagnoses
      # (iterations 28, 30 and 44) because it could not tell this apart from a
      # page that never loaded.
      STATUS=1
      printf '%-10s CUT OFF after %s checks\n' "$page" "${title#RUNNING }"
      # Two very different reasons to stop, and the console says which: a script
      # that threw is dead and no budget will help it, where a page still
      # ticking has simply run out of nominal time.
      if grep -a -q 'Uncaught' "$err"; then
        printf '    the script threw — the checks below it never ran\n'
      else
        printf '    %ss of virtual time was not enough: raise TT_BUDGET, or a check\n' "$((BUDGET / 1000))"
        printf '    is waiting for something that never comes\n'
      fi
      grep -a 'INFO:CONSOLE' "$err" | sed 's/^/    /' | head -10 ;;
    '')
      # No <title> at all means no DOM: Chrome dumped nothing. Under load it
      # occasionally loses one page out of six, and a re-run finds it there.
      STATUS=1
      printf '%-10s DID NOT LOAD — Chrome dumped no DOM (re-run; happens under load)\n' "$page"
      grep -a 'INFO:CONSOLE' "$err" | sed 's/^/    /' | head -10 ;;
    *)
      # A title, but the page's own static one: the document parsed and the
      # module never reached its first check. Almost always a module that failed
      # to parse or an import that 404ed, both of which say so on the console.
      STATUS=1
      printf '%-10s DID NOT RUN — the page loaded but no check ran (title "%s")\n' "$page" "$title"
      grep -a 'INFO:CONSOLE' "$err" | sed 's/^/    /' | head -10 ;;
  esac
  rm -f "$err"
done

printf '%-10s %-9s %5s checks\n' TOTAL '' "$TOTAL"

exit $STATUS
