#!/bin/sh
# Prints how many checks each test page ran, plus the total.
#
# `run-tests.sh` does that itself now — it has the dumped DOM in its hand
# already, so counting there costs nothing, where counting here meant rendering
# all six pages a second time and every verification paid twice. This is kept
# because CLAUDE.md, tests/README.md and every iteration record name it.
exec sh "$(dirname "$0")/run-tests.sh" "$@"
