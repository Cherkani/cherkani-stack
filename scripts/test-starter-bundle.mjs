import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { installStarterBundle, starterSkills } from '../bin/starter-bundle.mjs';
import { skillInstallLimits } from '../bin/skill-manager.mjs';

const archifyPin = 'bca5338f3ebe355b2c99fa9d6012dd661fe83450';
assert.equal(skillInstallLimits({repo:'tt-a1i/archify'}, 'archify', archifyPin).files, 800);
assert.equal(skillInstallLimits({repo:'tt-a1i/archify'}, 'archify', 'other').files, 150);
assert.equal(skillInstallLimits({repo:'other/repo'}, 'archify', archifyPin).files, 150);

const catalog = JSON.parse(await readFile(new URL('../docs/skill-sources.json', import.meta.url), 'utf8'));
const calls = [];
await installStarterBundle(async args => { calls.push(args); });
assert.equal(calls.length, starterSkills.length);
assert.equal(new Set(starterSkills.map(([,name]) => name)).size, starterSkills.length);
for (const [i, [source, name]] of starterSkills.entries()) {
  assert(catalog[source].skills[name]);
  assert.deepEqual(calls[i], ['install', source, name, '--ref', catalog[source].commit, '--apply']);
}
let attempts = 0;
await assert.rejects(installStarterBundle(async () => { attempts++; throw new Error('failed'); }), /failed/);
assert.equal(attempts, 1);
console.log('starter bundle checks passed');
