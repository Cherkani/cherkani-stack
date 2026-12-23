import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {percentLabel, remainingTime, windowLabel, shortName, fiveHour} from './quota-format.js';

const Indicator = GObject.registerClass(
class Indicator extends PanelMenu.Button {
  _init() {
    super._init(0.0, 'Cherkani Codex Quota');
    this.label = new St.Label({text: 'Codex …', y_align: Clutter.ActorAlign.CENTER});
    this.add_child(this.label);
  }

  render(profiles, error, updated) {
    const parts = profiles.map(p => {
      const w = fiveHour(p);
      return `${shortName(p.name)} ${percentLabel(w?.remainingPercent)}`;
    });
    this.label.text = error ? 'Codex unavailable' : parts.join(' · ') || 'Codex —';
    this.menu.removeAll();
    const heading = new PopupMenu.PopupMenuItem('Codex quota · remaining', {reactive: false});
    this.menu.addMenuItem(heading);
    this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
    if (error) this.menu.addMenuItem(new PopupMenu.PopupMenuItem(error, {reactive: false}));
    for (const p of profiles) {
      const title = new PopupMenu.PopupMenuItem(p.name, {reactive: false});
      this.menu.addMenuItem(title);
      if (p.error || !p.windows?.length) {
        this.menu.addMenuItem(new PopupMenu.PopupMenuItem('  Quota unavailable', {reactive: false}));
      } else {
        for (const w of [...p.windows].sort((a, b) => (a.minutes !== 300) - (b.minutes !== 300))) {
          const reset = Number.isFinite(w.resetsAt)
            ? new Date(w.resetsAt * 1000).toLocaleString(undefined, {weekday: 'short', hour: '2-digit', minute: '2-digit'})
            : 'unknown';
          this.menu.addMenuItem(new PopupMenu.PopupMenuItem(
            `  ${windowLabel(w.minutes)}  ·  ${percentLabel(w.remainingPercent)} left  ·  ${remainingTime(w.resetsAt)}  (${reset})`,
            {reactive: false}));
        }
      }
      this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
    }
    if (updated) this.menu.addMenuItem(new PopupMenu.PopupMenuItem(
      `Checked ${new Date(updated).toLocaleTimeString()}`, {reactive: false}));
    const refresh = new PopupMenu.PopupMenuItem('Refresh quota');
    refresh.connect('activate', () => this.refresh?.());
    this.menu.addMenuItem(refresh);
  }
});

export default class CherkaniQuota extends Extension {
  enable() {
    this._indicator = new Indicator();
    Main.panel.addToStatusArea(this.uuid, this._indicator);
    this._indicator.refresh = () => this._refresh();
    this._indicator.menu.connect('open-state-changed', (_menu, open) => {
      if (open) this._indicator?.render(this._profiles, this._error, this._updated);
    });
    this._profiles = [];
    this._error = null;
    this._updated = null;
    this._refresh();
    this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 300, () => {
      this._refresh();
      return GLib.SOURCE_CONTINUE;
    });
  }

  _refresh() {
    if (this._process || !this._indicator) return;
    try {
      const path = GLib.build_filenamev([GLib.get_home_dir(), '.local', 'bin', 'cq']);
      const process = Gio.Subprocess.new([path, '--json'],
        Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
      this._process = process;
      this._cancel = new Gio.Cancellable();
      process.communicate_utf8_async(null, this._cancel, (proc, result) => {
        if (this._process !== proc || !this._indicator) return;
        try {
          const [ok, stdout] = proc.communicate_utf8_finish(result);
          if (!ok || !proc.get_successful()) throw new Error('Quota check failed');
          const data = JSON.parse(stdout);
          if (!Array.isArray(data.profiles)) throw new Error('Invalid quota data');
          this._profiles = data.profiles;
          this._updated = data.checkedAt * 1000;
          this._error = null;
        } catch {
          this._error = 'Quota check failed. Check Codex login and cq.';
        } finally {
          this._process = null;
          this._cancel = null;
          this._indicator?.render(this._profiles, this._error, this._updated);
        }
      });
    } catch {
      this._error = 'Install cq with cherkani-stack topbar setup.';
      this._indicator.render(this._profiles, this._error, this._updated);
    }
  }

  disable() {
    if (this._timer) GLib.source_remove(this._timer);
    this._timer = null;
    this._cancel?.cancel();
    try { this._process?.force_exit(); } catch {}
    this._process = this._cancel = null;
    this._indicator?.destroy();
    this._indicator = null;
  }
}
