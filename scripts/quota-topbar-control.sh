#!/usr/bin/env bash
set -euo pipefail
uuid=cherkani-quota@local
target="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
case "${1:-}" in
  status)
    if info="$(gnome-extensions info "$uuid" 2>/dev/null)"; then
      printf '%s\n' "$info"
    elif [ -f "$target/metadata.json" ]; then
      echo "Installed. GNOME has not discovered the extension in this session."
      gsettings get org.gnome.shell enabled-extensions | grep -q "$uuid" &&
        echo "Enabled for the next login." || echo "Not enabled."
    else
      echo "Not installed."
      exit 1
    fi ;;
  disable)
    if gnome-extensions disable "$uuid" 2>/dev/null; then
      echo "Indicator disabled."
    else
      gjs -c '
        const {Gio} = imports.gi;
        const settings = new Gio.Settings({schema_id: "org.gnome.shell"});
        const enabled = settings.get_strv("enabled-extensions");
        if (!settings.set_strv("enabled-extensions", enabled.filter(id => id !== ARGV[0])))
          throw new Error("Could not disable extension");
      ' "$uuid"
      echo "Indicator disabled for the next login."
    fi ;;
  *) echo "Usage: quota-topbar-control.sh status|disable" >&2; exit 2 ;;
esac
