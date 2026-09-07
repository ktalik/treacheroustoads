#!/bin/sh
# Dumps each self-checking test page headlessly and reports its result line.
# Usage: sh run-tests.sh [page ...]   (default: all of them)
CHROME="/c/Program Files (x86)/Google/Chrome/Application/chrome.exe"
PAGES="${*:-index sim ui game estimate storage}"
STATUS=0

for page in $PAGES; do
  err="/tmp/tt-$page.err"
  out=$("$CHROME" --headless=new --disable-gpu --user-data-dir="/tmp/tt-profile-$$-$page" \
    --enable-logging=stderr --log-level=0 --virtual-time-budget=40000 \
    --dump-dom "http://127.0.0.1:8777/tests/$page.html?v=$$$page" 2>"$err")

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
