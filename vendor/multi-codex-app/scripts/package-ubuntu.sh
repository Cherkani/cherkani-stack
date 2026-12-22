#!/bin/sh
# Package an existing Linux executable without changing the host installation.
set -eu
if [ "$#" -ne 4 ]; then
  echo "Usage: $0 BINARY VERSION amd64|arm64 OUTPUT_DIR" >&2
  exit 2
fi
binary=$1
version=${2#v}
arch=$3
out=$4
case "$arch" in amd64|arm64) ;; *) echo "Unsupported architecture: $arch" >&2; exit 2 ;; esac
[ -f "$binary" ] || { echo "Binary not found: $binary" >&2; exit 2; }
# Debian prerelease versions sort before their corresponding final releases.
version=$(printf '%s' "$version" | sed 's/-/~/')
dpkg --validate-version "$version" >/dev/null
mkdir -p "$out"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT HUP INT TERM
mkdir -p "$work/DEBIAN" "$work/usr/bin"
install -m 0755 "$binary" "$work/usr/bin/multi-codex-app"
cat > "$work/DEBIAN/control" <<CONTROL
Package: multi-codex-app
Version: $version
Architecture: $arch
Maintainer: Multi Codex App contributors <noreply@github.com>
Section: devel
Priority: optional
Depends: python3, python3-tk, xdg-utils
Description: Manage separate Codex desktop profiles
 Provides a command-line setup and profile manager for an existing
 compatible Codex desktop installation.
CONTROL
asset="multi-codex-app_${version}_${arch}.deb"
dpkg-deb --build --root-owner-group "$work" "$out/$asset"
(cd "$out" && sha256sum "$asset" > "$asset.sha256")
