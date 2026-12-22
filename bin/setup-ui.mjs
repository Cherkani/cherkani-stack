import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';

export function createSetupUI(sharedHome) {
  const color = Boolean(process.stdout.isTTY && !('NO_COLOR' in process.env) && process.env.TERM !== 'dumb');
  const paint = (code, text) => color ? `\x1b[${code}m${text}\x1b[0m` : text;
  const accent = text => paint('1;36', text);
  const dim = text => paint('2', text);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = join(sharedHome, 'cherkani-stack', 'logs');
  let file = join(dir, `setup-${stamp}-${randomBytes(3).toString('hex')}.log`);
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(file, '', { flag: 'wx', mode: 0o600 });
  } catch (error) {
    console.error(`Setup log unavailable: ${error.message}`);
    file = null;
  }
  const log = (level, message) => {
    if (!file) return;
    // Record installer events only. Never capture interactive input or login output.
    const safe = String(message).replace(/[\r\n]/g, ' ');
    try { appendFileSync(file, `${new Date().toISOString()} ${level.padEnd(5)} ${safe}\n`); }
    catch { file = null; console.error('Setup log could not be written.'); }
  };
  return {
    file: () => file,
    log,
    banner() {
      console.log(`\n${accent('  CHERKANI STACK')}  ${dim(' /  Setup assistant')}`);
      console.log(dim('  ────────────────────────────────────────────'));
    },
    section(number, title) {
      console.log(`\n  ${accent(String(number).padStart(2, '0'))}  ${paint('1', title)}`);
    },
    menu(items) {
      for (const [key, title, detail] of items)
        console.log(`      ${accent(key)}  ${title}${detail ? `  ${dim(detail)}` : ''}`);
    },
    prompt(question) { return `      ${question} ${accent('›')} `; },
    step(message) { console.log(`  ${accent('•')} ${message}`); log('INFO', message); },
    ok(message) { console.log(`  ${paint('32', '✓')} ${message}`); log('OK', message); },
    error(message) { console.error(`  ${paint('31', '✗')} ${message}`); log('ERROR', message); },
    note(message) { console.log(`  ${dim(message)}`); }
  };
}
