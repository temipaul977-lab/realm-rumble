#!/usr/bin/env bash
# Copies the packages into dist/ with the placeholder namespace "ns" replaced
# by a real one, ready to deploy with gnokey.
#
#   NS=g1youraddress ./scripts/build.sh
#
# The source uses gno.land/p/ns/... and gno.land/r/ns/... so it can run on a
# local gnodev node as is.
set -euo pipefail
: "${NS:?set NS to your g1 address (or registered namespace)}"
root="$(cd "$(dirname "$0")/.." && pwd)"
rm -rf "$root/dist"
mkdir -p "$root/dist/p" "$root/dist/r"
cp -r "$root/p/ns" "$root/dist/p/$NS"
cp -r "$root/r/ns" "$root/dist/r/$NS"
cp -r "$root/scripts/launch" "$root/dist/launch"  # launch-day seed and claim scripts and transactions
grep -rl 'gno.land/[pr]/ns/' "$root/dist" | while read -r f; do
  sed -i.bak "s#gno.land/p/ns/#gno.land/p/$NS/#g; s#gno.land/r/ns/#gno.land/r/$NS/#g" "$f"
  rm -f "$f.bak"
done
find "$root/dist" -name "*_test.gno" -delete  # tests stay in the repo; deploying them only costs storage
echo "built dist/ for namespace $NS"
