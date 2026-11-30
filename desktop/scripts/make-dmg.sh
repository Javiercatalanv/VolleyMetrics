#!/bin/sh
# Wraps each VolleyMetrics.app electron-builder made into a drag-to-Applications .dmg.
# hdiutil does it in seconds; electron-builder's own DMG step took hours on an Intel Mac.
set -eu

cd "$(dirname "$0")/../release"
version=$(node -p "require('../package.json').version")

for dir in mac mac-arm64; do
  [ -d "$dir/VolleyMetrics.app" ] || continue
  arch=$([ "$dir" = mac ] && echo x64 || echo arm64)
  stage=$(mktemp -d)
  ditto "$dir/VolleyMetrics.app" "$stage/VolleyMetrics.app"
  ln -s /Applications "$stage/Applications"
  hdiutil create -quiet -volname "VolleyMetrics $version" -srcfolder "$stage" -ov -format UDZO \
    "VolleyMetrics-$version-$arch.dmg"
  rm -rf "$stage"
  echo "release/VolleyMetrics-$version-$arch.dmg"
done
