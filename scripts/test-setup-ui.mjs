import { strict as assert } from 'node:assert';
import { mkdtemp, readdir, readFile, rm, stat, appendFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const temp = await mkdtemp(join(tmpdir(), 'cherkani-ui-'));
const env = { ...process.env, HOME: temp, USERPROFILE: temp, CODEX_HOME: join(temp, '.codex'),
  CHERKANI_SHARED_HOME: join(temp, 'shared'), XDG_DATA_HOME: join(temp, 'data'), APPDATA: join(temp, 'appdata') };
const cli = resolve('bin/cherkani-stack.mjs');
const run = args => spawnSync(process.execPath, [cli, ...args], { env, encoding: 'utf8' });
try {
  const setup = run(['setup', '--count', '1']);
  assert.equal(setup.status, 0, setup.stderr);
  assert.ok(!setup.stdout.includes('\x1b['));
  const dir = join(temp, 'shared', 'cherkani-stack', 'logs');
  const files = await readdir(dir);
  assert.equal(files.length, 1);
  const file = join(dir, files[0]);
  assert.match(await readFile(file, 'utf8'), /Setup completed/);
  if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o777, 0o600);
  assert.match(run(['setup-log']).stdout, /Setup completed/);
  const failure = run(['setup', '--count', '-1']);
  assert.notEqual(failure.status, 0);
  assert.match(failure.stderr, /positive integer/);
  assert.match(run(['setup-log']).stdout, /ERROR/);
  if (process.platform !== 'win32') {
    const logs = (await readdir(dir)).sort();
    const latest = join(dir, logs.at(-1));
    const child = spawn(process.execPath, [cli, 'setup-log', '--follow'], { env });
    let output = '';
    const done = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('Follow timed out')); }, 5000);
      child.stdout.on('data', chunk => { output += chunk; });
      child.on('error', reject);
      child.on('exit', code => { clearTimeout(timeout); resolve(code); });
    });
    await new Promise(resolve => setTimeout(resolve, 500));
    await appendFile(latest, 'follow-test-marker\n');
    await new Promise(resolve => setTimeout(resolve, 700));
    child.kill('SIGINT');
    assert.equal(await done, 0);
    assert.match(output, /follow-test-marker/);
  }
  console.log('setup interface and log checks passed');
} finally { await rm(temp, { recursive: true, force: true }); }
