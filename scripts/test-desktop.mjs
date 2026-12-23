import { strict as assert } from 'node:assert';
import { mkdtemp, readFile, rm, writeFile, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

if (process.platform !== 'win32') {
  const temp = await mkdtemp(join(tmpdir(), 'cherkani-desktop-test-'));
  try {
    const fake = join(temp, 'manager');
    const log = join(temp, 'args');
    await writeFile(fake, '#!/bin/sh\nprintf "%s\\n" "$@" > "$TEST_DESKTOP_LOG"\n');
    await chmod(fake, 0o755);
    const env = { ...process.env, CHERKANI_MULTI_CODEX_ROOT: join(temp, 'state'),
      CHERKANI_MULTI_CODEX_BIN: fake, TEST_DESKTOP_LOG: log };
    const cli = resolve('bin/cherkani-stack.mjs');
    const result = spawnSync(process.execPath, [cli, 'desktop', 'icon', '2', '#F17720'], { env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(await readFile(log, 'utf8'), ['--root', join(temp, 'state'), 'icon', '2', '#F17720', ''].join('\n'));
    for (const action of ['setup', 'wizard']) {
      const setup = spawnSync(process.execPath, [cli, 'desktop', action], { env, encoding: 'utf8' });
      assert.equal(setup.status, 0, setup.stderr);
      assert.equal(await readFile(log, 'utf8'), ['--root', join(temp, 'state'), 'wizard', ''].join('\n'));
    }
    const missing = spawnSync(process.execPath, [cli, 'desktop', 'list'], {
      env: { ...env, CHERKANI_MULTI_CODEX_BIN: join(temp, 'missing') }, encoding: 'utf8' });
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /not installed/);
  } finally { await rm(temp, { recursive: true, force: true }); }
}
console.log('desktop manager integration checks passed');
