#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT HUP INT TERM
printf '#!/bin/sh\necho fixture\n' > "$work/binary"
chmod 755 "$work/binary"
for arch in amd64 arm64; do
  sh "$root/scripts/package-ubuntu.sh" "$work/binary" v1.2.3-rc.1 "$arch" "$work/out"
  asset="multi-codex-app_1.2.3~rc.1_${arch}.deb"
  (cd "$work/out" && sha256sum -c "$asset.sha256")
  [ "$(dpkg-deb -f "$work/out/$asset" Architecture)" = "$arch" ]
  [ "$(dpkg-deb -f "$work/out/$asset" Version)" = '1.2.3~rc.1' ]
  dpkg-deb -x "$work/out/$asset" "$work/extracted-$arch"
  cmp "$work/binary" "$work/extracted-$arch/usr/bin/multi-codex-app"
done
echo 'Ubuntu package checks passed'
