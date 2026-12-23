#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
command -v gnome-shell >/dev/null || { echo "GNOME Shell is required." >&2; exit 1; }
command -v gnome-extensions >/dev/null || { echo "gnome-extensions is required." >&2; exit 1; }
command -v python3 >/dev/null || exit 1
command -v codex >/dev/null || { echo "Codex is required." >&2; exit 1; }
uuid=cherkani-quota@local
source="$root/extensions/$uuid"
target="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
# Preserve an existing extension before replacing it.
if [ -d "$target" ]; then
  backup_root="${XDG_STATE_HOME:-$HOME/.local/state}/cherkani-stack/extension-backups"
  mkdir -p "$backup_root"
  backup="$(mktemp -d "$backup_root/quota.XXXXXXXX")"
  cp -a "$target" "$backup/"
  echo "Preserved previous extension at $backup"
fi
mkdir -p "$HOME/.local/bin"
if [ -e "$HOME/.local/bin/cq" ] && ! cmp -s "$root/bin/cq" "$HOME/.local/bin/cq"; then
  backup="$(mktemp "$HOME/.local/bin/cq.cherkani-backup.XXXXXXXX")"
  cp -p "$HOME/.local/bin/cq" "$backup"
  echo "Preserved previous cq at $backup"
fi
install -m 755 "$root/bin/cq" "$HOME/.local/bin/cq"
archive="$(mktemp --suffix=.zip)"
trap 'rm -f "$archive"' EXIT
python3 - "$source" "$archive" <<'PY'
import sys, zipfile
from pathlib import Path
source = Path(sys.argv[1])
with zipfile.ZipFile(sys.argv[2], 'w', zipfile.ZIP_DEFLATED) as out:
    for name in ('metadata.json', 'extension.js', 'quota-format.js'):
        out.write(source / name, name)
PY
gnome-extensions install --force "$archive"
if gnome-extensions enable "$uuid" 2>/dev/null; then
  echo "Requested top-bar indicator activation."
else
  # New extensions may not be discovered until the next GNOME login.
  command -v gjs >/dev/null || { echo "Log out and back in, then enable $uuid." >&2; exit 1; }
  gjs -c '
    const {Gio} = imports.gi;
    const settings = new Gio.Settings({schema_id: "org.gnome.shell"});
    const uuid = ARGV[0];
    const enabled = settings.get_strv("enabled-extensions");
    if (!enabled.includes(uuid) && !settings.set_strv("enabled-extensions", [...enabled, uuid]))
      throw new Error("Could not enable extension");
  ' "$uuid"
  echo "Extension enabled for the next GNOME login. Log out and back in to display it."
fi
echo "Next: cherkani-stack topbar status"
