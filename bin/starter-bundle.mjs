import { runSkills } from './skill-manager.mjs';
import { readFile } from 'node:fs/promises';

// Reviewed starter set. Installation copies pinned instructions; it never runs
// upstream scripts. Other catalog entries remain opt-in.
export const starterSkills = [
  ['vercel','find-skills'], ['ponytail','ponytail'], ['ponytail','ponytail-review'],
  ['superpowers','systematic-debugging'], ['superpowers','test-driven-development'],
  ['superpowers','verification-before-completion'], ['matt','code-review'],
  ['matt','diagnosing-bugs'], ['matt','domain-modeling'], ['matt','tdd'],
  ['cloudflare','security-audit'], ['ui-pro-max','design'], ['ui-pro-max','design-system'],
  ['ui-pro-max','ui-styling'], ['unslop','unslop'], ['impeccable','impeccable'],
  ['morning-brief','morning-brief'], ['archify','archify'], ['archify','archify-pr'],
];

export async function installStarterBundle(install = runSkills) {
  const catalog = JSON.parse(await readFile(new URL('../docs/skill-sources.json', import.meta.url), 'utf8'));
  for (const [source, name] of starterSkills) {
    const entry = catalog[source];
    if (!entry?.skills?.[name] || !/^[a-f0-9]{40}$/.test(entry.commit))
      throw new Error('Invalid starter skill pin: ' + source + '/' + name);
    await install(['install', source, name, '--ref', entry.commit, '--apply']);
  }
}
