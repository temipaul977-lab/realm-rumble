#!/usr/bin/env bash
# Checks that the site's JavaScript engine (site/js/engine.js) plays exactly
# the same matches as the Gno code: 40 maps x 30 pairings = 1,200 matches,
# compared replay string by replay string. Needs Go and Node.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/trails" "$work/cmd"
(cd "$work" && go mod init parity >/dev/null 2>&1)
for f in trails helpers tuned render; do cp "$repo/p/ns/trails/$f.gno" "$work/trails/$f.go"; done
for b in flood hugger rookie; do
  python3 - "$repo/r/ns/bots/$b/$b.gno" "$b" > "$work/cmd/$b.go" <<'PY'
import re, sys
src = open(sys.argv[1]).read(); name = sys.argv[2]
src = re.sub(r'(?s)^.*?\nimport \((.*?)\)\n', lambda m: 'package main\n\nimport (\n' + '\n'.join(l for l in m.group(1).splitlines() if 'rumble' not in l and 'strconv' not in l) + '\n)\n', src, count=1)
src = src.replace('gno.land/p/ns/trails', 'parity/trails')
src = re.sub(r'(?s)func init\(cur realm\).*?\n}\n', '', src)
src = re.sub(r'(?s)func Render\(.*?\n}\n', '', src)
for a, b in [(r'\bBot\b', name.capitalize() + 'Bot'), (r'\bbot\b', name + 'Inst'), (r'\babs\b', name + 'Abs'), (r'\bterritory\b', name + 'Territory')]:
    src = re.sub(a, b, src)
print(src)
PY
done
cp "$here/parity_main.go.txt" "$work/cmd/main.go"
(cd "$work/cmd" && go run .) > "$work/go.txt"
node "$here/parity.js" > "$work/js.txt"
if diff -q "$work/go.txt" "$work/js.txt" >/dev/null; then
  echo "parity OK: $(wc -l < "$work/go.txt") matches identical"
else
  diff "$work/go.txt" "$work/js.txt" | head -20
  echo "parity FAILED"; exit 1
fi
