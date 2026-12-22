#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
command -v node >/dev/null 2>&1 || { echo 'Install Node.js 18 or newer first.' >&2; exit 1; }
exec node "$root/bin/cherkani-stack.mjs" setup "$@"
