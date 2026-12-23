#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
command -v systemctl >/dev/null
command -v notify-send >/dev/null
command -v codex >/dev/null
systemctl --user show-environment >/dev/null
mkdir -p "$HOME/.local/bin" "$HOME/.config/systemd/user"
if [ -e "$HOME/.local/bin/cq" ] && ! cmp -s "$root/bin/cq" "$HOME/.local/bin/cq"; then
  backup="$(mktemp "$HOME/.local/bin/cq.cherkani-backup.XXXXXXXX")"
  cp -p "$HOME/.local/bin/cq" "$backup"
  echo "Preserved previous cq at $backup"
fi
install -m 755 "$root/bin/cq" "$HOME/.local/bin/cq"
for unit in cherkani-quota-notifier.service cherkani-quota-notifier.timer; do
  target="$HOME/.config/systemd/user/$unit"
  if [ -e "$target" ] && ! cmp -s "$root/systemd/$unit" "$target"; then
    backup="$(mktemp "$target.cherkani-backup.XXXXXXXX")"
    cp -p "$target" "$backup"
    echo "Preserved previous unit at $backup"
  fi
  install -m 644 "$root/systemd/$unit" "$target"
done
systemctl --user daemon-reload
systemctl --user enable --now cherkani-quota-notifier.timer
echo "Quota notifier enabled. Next: systemctl --user status cherkani-quota-notifier.timer"
