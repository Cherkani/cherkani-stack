import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {percentLabel, remainingTime, windowLabel, shortName, fiveHour} from '../extensions/cherkani-quota@local/quota-format.js';

assert.equal(percentLabel(92.6), '93%');
assert.equal(percentLabel(-4), '0%');
assert.equal(percentLabel(null), '—');
assert.equal(remainingTime(4600, 1000), '1h 0m');
assert.equal(remainingTime(1000, 1000), 'reset due');
assert.equal(remainingTime(null, 1000), 'reset unknown');
assert.equal(remainingTime(1000 + 86400 + 60, 1000), '1d 1m');
assert.equal(windowLabel(10080), '7d');
assert.equal(shortName('codex12'), 'C12');
assert.equal(fiveHour({windows: [{minutes: 10080}, {minutes: 300}]}).minutes, 300);
const metadata = JSON.parse(await readFile(new URL('../extensions/cherkani-quota@local/metadata.json', import.meta.url)));
assert.equal(metadata.uuid, 'cherkani-quota@local');
console.log('quota top-bar checks passed');
