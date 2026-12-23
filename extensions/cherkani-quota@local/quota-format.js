export function percentLabel(value) {
  return Number.isFinite(value) ? `${Math.round(Math.max(0, Math.min(100, value)))}%` : '—';
}

export function remainingTime(reset, now = Date.now() / 1000) {
  if (!Number.isFinite(reset)) return 'reset unknown';
  const seconds = reset - now;
  if (seconds <= 0) return 'reset due';
  const minutes = Math.ceil(seconds / 60);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  return `${days ? days + 'd ' : ''}${hours ? hours + 'h ' : ''}${mins}m`;
}

export function windowLabel(minutes) {
  if (minutes === 300) return '5h';
  if (minutes === 10080) return '7d';
  return Number.isFinite(minutes) ? `${minutes}m` : 'Window';
}

export function shortName(name) {
  const match = /^codex(\d+)$/i.exec(name);
  return match ? `C${match[1]}` : name.slice(0, 12);
}

export function fiveHour(profile) {
  return profile.windows?.find(w => w.minutes === 300);
}
