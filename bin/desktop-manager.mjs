import { existsSync } from 'node:fs';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'vendor', 'multi-codex-app');

export function desktopStateRoot() {
  if (process.env.CHERKANI_MULTI_CODEX_ROOT || process.env.MULTI_CODEX_ROOT)
    return resolve(process.env.CHERKANI_MULTI_CODEX_ROOT || process.env.MULTI_CODEX_ROOT);
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support', 'Multi Codex');
  if (process.platform === 'win32') {
    if (!process.env.LOCALAPPDATA) throw new Error('LOCALAPPDATA is unavailable.');
    return join(process.env.LOCALAPPDATA, 'MultiCodex');
  }
  return join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'multi-codex-app');
}

function execute(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.error) throw new Error(`Could not start ${command}: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status ?? 'unknown'}.`);
}

export async function runDesktop(args = ['setup']) {
  const state = desktopStateRoot();
  const executable = process.env.CHERKANI_MULTI_CODEX_BIN ||
    join(state, 'bin', process.platform === 'win32' ? 'multi-codex-app.exe' : 'multi-codex-app');
  const action = args[0] || 'setup';
  const build = action === 'build';
  // The bundled manager calls its interactive setup 'wizard'. Keep both public names.
  const forwarded = build ? ['wizard', ...args.slice(1)] :
    (action === 'setup' || action === 'wizard') ? ['wizard', ...args.slice(1)] : args;
  if (!build && existsSync(executable)) {
    execute(executable, ['--root', state, ...forwarded]);
    return;
  }
  if (!build && !['wizard', 'setup'].includes(action))
    throw new Error('Desktop manager is not installed. Run cherkani-stack desktop setup first.');
  const go = spawnSync('go', ['version'], { encoding: 'utf8' });
  const version = go.stdout?.match(/go(\d+)\.(\d+)/);
  if (go.status !== 0 || !version || Number(version[1]) < 1 || (Number(version[1]) === 1 && Number(version[2]) < 24))
    throw new Error('Building the bundled desktop manager requires Go 1.24 or newer on PATH. Existing installations can run without Go.');
  const temp = await mkdtemp(join(tmpdir(), 'cherkani-desktop-'));
  try {
    let binary;
    if (process.platform === 'darwin') {
      // Build the native helper in a temporary copy so the checkout stays clean.
      const copy = join(temp, 'source');
      await cp(source, copy, { recursive: true });
      execute('sh', [join(copy, 'scripts', 'build.sh')], { cwd: copy });
      binary = join(copy, 'dist', 'multi-codex-app');
    } else {
      binary = join(temp, process.platform === 'win32' ? 'multi-codex-app.exe' : 'multi-codex-app');
      execute('go', ['build', '-trimpath', '-o', binary, './cmd/multi-codex-app'], { cwd: source });
    }
    // The manager persists its executable in its state directory when setup is applied.
    execute(binary, ['--root', state, ...forwarded]);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
