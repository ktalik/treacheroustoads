#!/bin/sh
# Kills stray headless Chrome and deletes the throwaway profiles it leaves behind.
#
# Why this exists rather than a `rm -rf` at the end of the thing that made the
# profile: in-process cleanup only runs when the process gets to the end. A
# Ctrl-C, a killed agent or a crashed shell skips it entirely — and that is the
# common case, not the rare one. 108 orphaned chrome.exe once survived a batch
# of killed test runs, holding every profile directory locked (so `rm -rf`
# silently did nothing) and eating enough RAM that unrelated commands started
# failing with "insufficient system resources". Free space was down to 224MB.
#
# So the guarantee is: sweep *before* you need the space, not after you are done
# with it. `run-tests.sh` calls this on the way in.
#
# Usage:
#   sh clean-chrome.sh          # kill hung/orphaned runs, delete unlocked profiles
#   sh clean-chrome.sh --all    # also kill runs that started seconds ago
#
# Only ever touches Chrome started with a --user-data-dir under /tmp named
# `tt-*`. A real browsing profile can never match, so the user's own Chrome is
# never at risk — that filter is the whole safety argument and must not be
# loosened to something like "every chrome.exe".

# `/tmp`, never `$TEMP`. Git Bash sets TEMP to a Windows path with backslashes
# (`C:\Users\...\Temp`), which the shell will not glob — the loop below silently
# matched nothing and reported success. /tmp is the same directory, mounted.
#
# **And there are two of them, which cost 177MB before anybody noticed.** Git
# Bash mounts /tmp at `C:\Users\<user>\AppData\Local\Temp`, but a
# `--user-data-dir=/tmp/tt-…` handed to Chrome **by PowerShell** is resolved by
# Windows against the current drive root and lands in `C:\tmp\tt-…` — a real,
# different directory this sweep never looked in. Six orphaned profiles were
# found there by hand. The kill below has always caught both, because it reads
# the command line rather than the filesystem; only the deleting half was
# half-blind.
#
# So both roots are swept, and `/c/tmp` may not exist, which `find` is guarded
# for. A third is possible in principle — the same trick run from another drive
# would give `D:\tmp` — but nothing here has ever run from one, and guessing at
# drive letters is worse than the bug.
ROOTS="/tmp /c/tmp"

# A headless dump is given a 40s virtual-time budget, so anything still alive
# after five minutes is wedged, not slow. --all drops the age test, for when
# you know nothing is running.
MAX_AGE_MIN=5
ERR_AGE_MIN=10
case "$1" in --all) MAX_AGE_MIN=0; ERR_AGE_MIN=0 ;; esac

powershell.exe -NoProfile -Command "
  \$max = $MAX_AGE_MIN
  \$procs = @(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" |
    Where-Object { \$_.CommandLine -match 'user-data-dir=.*[/\\\\]tt-' })
  \$killed = 0
  foreach (\$p in \$procs) {
    \$started = \$p.CreationDate
    if (\$max -gt 0 -and \$started -and \$started -gt (Get-Date).AddMinutes(-\$max)) { continue }
    try { Stop-Process -Id \$p.ProcessId -Force -ErrorAction Stop; \$killed++ } catch {}
  }
  if (\$killed) { Start-Sleep -Seconds 2 }
  Write-Output \"chrome killed: \$killed\"
" 2>/dev/null

# Now that nothing holds them open, the directories delete. Anything still
# locked belongs to a run that is genuinely in flight, so leave it alone and
# say so rather than failing.
removed=0
locked=0
for root in $ROOTS; do
  for dir in $(find "$root" -maxdepth 1 -type d -name 'tt-*' 2>/dev/null); do
    [ -d "$dir" ] || continue
    if rm -rf "$dir" 2>/dev/null && [ ! -d "$dir" ]; then
      removed=$((removed + 1))
    else
      locked=$((locked + 1))
    fi
  done
done

printf 'profiles removed: %s' "$removed"
[ "$locked" -gt 0 ] && printf ' (%s still in use)' "$locked"
printf '\n'

# The console output each run captures is a file, not a directory, so the loop
# above never touched it. `run-tests.sh` deletes its own on the way out and they
# are tiny, but they are left behind by exactly the same killed runs the sweep
# above exists for. Same `tt-*` filter, same safety argument.
#
# **Age-guarded, unlike the profiles.** A profile that belongs to a run still in
# flight is locked, so deleting it simply fails; an .err file is not locked, and
# deleting another agent's while their Chrome is still writing to it would take
# away the one thing their failure line has to say. Ten minutes is twice the
# process guard above, because the file outlives the browser that wrote it.
errs=0
for root in $ROOTS; do
  for file in $(find "$root" -maxdepth 1 -type f -name 'tt-*.err' -mmin "+$ERR_AGE_MIN" 2>/dev/null); do
    rm -f "$file" 2>/dev/null && errs=$((errs + 1))
  done
done
printf 'console logs removed: %s\n' "$errs"

# Anything else called `tt-*` is **named, never deleted**, and that asymmetry is
# deliberate. CLAUDE.md forbids the prefix to anything but a profile or an .err
# file precisely because this sweep matches on the prefix and does not care what
# is inside: a scratch copy of two source files parked in `/tmp/tt-save-47/` was
# deleted by it once and took an hour of `locations.js` and `stage.js` with it.
# A broader `rm` here is the one change this file must never take.
#
# Saying so is still worth doing. The rule is broken regularly — server logs,
# DOM dumps and notes have all turned up under this prefix — every one of them
# is a thing the sweep could have destroyed, and silence is what let them
# accumulate. Scratch files belong in the session's scratchpad directory.
strays=""
for root in $ROOTS; do
  for entry in $(find "$root" -maxdepth 1 -name 'tt-*' ! -name 'tt-*.err' ! -type d 2>/dev/null); do
    strays="$strays $entry"
  done
done
if [ -n "$strays" ]; then
  printf 'stray tt-* files (not swept — nothing but a profile or an .err may use this prefix):\n'
  for entry in $strays; do printf '    %s\n' "$entry"; done
fi
