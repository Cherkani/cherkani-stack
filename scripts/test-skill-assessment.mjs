import { strict as assert } from 'node:assert';
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { rankSkills } from '../bin/skill-assessment.mjs';

const catalog = JSON.parse(await readFile(new URL('../docs/skill-sources.json', import.meta.url)));
assert.equal(rankSkills(catalog, 'architecture diagram')[0].name, 'archify');
assert.equal(rankSkills(catalog, 'pull request diagram')[0].name, 'archify-pr');
assert.equal(rankSkills(catalog, 'security audit authentication')[0].name, 'security-audit');
assert.equal(rankSkills(catalog, 'unrelated astronomy').length, 0);
const temp = await mkdtemp(join(tmpdir(), 'cherkani-assess-'));
const folder = join(temp, 'skills', 'security-audit');
const env = { ...process.env, CHERKANI_SHARED_HOME: join(temp,'shared'), CHERKANI_SKILLS_DIR: join(temp,'skills') };
function run(...args) {
  return spawnSync(process.execPath, [resolve('bin/cherkani-stack.mjs'), 'skills', ...args], { env, encoding: 'utf8' });
}
try {
  assert.match(run('assess','security audit').stdout, /missing/);
  await mkdir(folder, { recursive: true });
  const content = '# Test skill';
  await writeFile(join(folder,'SKILL.md'), content);
  const marker = { version: 1, name: 'security-audit', repo: catalog.cloudflare.repo,
    commit: catalog.cloudflare.commit, files: { 'SKILL.md': createHash('sha256').update(content).digest('hex') } };
  await writeFile(join(folder,'.cherkani-source.json'), JSON.stringify(marker));
  assert.match(run('assess','security audit').stdout, /intact, matches catalog pin/);
  assert.equal(run('record-use','security-audit','--result','verified').status, 0);
  assert.match(run('assess','security audit').stdout, /verified, self-reported/);
  assert.notEqual(run('record-use','unknown','--result','verified').status, 0);
  await writeFile(join(folder,'SKILL.md'), 'local edit');
  assert.match(run('assess','security audit').stdout, /modified/);
  assert.notEqual(run('record-use','security-audit','--result','verified').status, 0);
  await writeFile(join(folder,'SKILL.md'), content);
  await writeFile(join(folder,'.cherkani-source.json'), JSON.stringify({ ...marker, commit: 'a'.repeat(40) }));
  assert.match(run('assess','security audit').stdout, /differs from catalog pin/);
  console.log('skill assessment checks passed');
} finally { await rm(temp, { recursive: true, force: true }); }
