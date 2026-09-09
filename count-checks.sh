#!/bin/sh
# Prints how many checks each test page ran, plus the total.
#
# Companion to run-tests.sh, which only reports PASS/FAIL. The pages do not all
# print a count (sim.html says "all sim checks passed" with no number), so this
# counts the PASS/FAIL lines in the dumped DOM instead.
CHROME="/c/Program Files (x86)/Google/Chrome/Application/chrome.exe"
PAGES="${*:-index sim ui game estimate storage}"
sh "$(dirname "$0")/clean-chrome.sh" >/dev/null 2>&1
TOTAL=0
for page in $PAGES; do
  profile="/tmp/tt-count-$$-$page"
  out=$("$CHROME" --headless=new --disable-gpu --user-data-dir="$profile" \
    --enable-logging=stderr --log-level=0 --virtual-time-budget=40000 \
    --dump-dom "http://127.0.0.1:8777/tests/$page.html?v=$$$page" 2>/dev/null)
  rm -rf "$profile"
  # index.html wraps each result in a <div>; sim.html and ui.html write the
  # whole list as one text node. Both are covered by "start of line, or just
  # after a tag" — and `.PASS { color` in the stylesheet is neither.
  n=$(printf '%s' "$out" | grep -oE '(^|>)(PASS|FAIL) ' | wc -l)
  # A zero means the page did not load, not that it ran no checks — six Chrome
  # instances in a row occasionally lose one. Say so rather than quietly
  # under-counting the total.
  if [ "$n" -eq 0 ]; then
    printf '%-10s %s\n' "$page" "0 (did not load — re-run)"
  else
    printf '%-10s %s\n' "$page" "$n"
  fi
  TOTAL=$((TOTAL + n))
done
printf '%-10s %s\n' TOTAL "$TOTAL"
