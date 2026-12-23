import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile, appendFile, readdir, lstat, mkdtemp, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { rankSkills } from './skill-assessment.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const home = process.env.CHERKANI_SHARED_HOME || join(homedir(), '.codex_shared');
const state = join(home, 'cherkani-stack', 'skill-sources');
const agents = process.env.CHERKANI_SKILLS_DIR || join(homedir(), '.agents', 'skills');
const catalog = JSON.parse(await readFile(join(root, 'docs', 'skill-sources.json'), 'utf8'));
const shaPattern = /^[a-f0-9]{40}$/i;
const repoPattern = /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const namePattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
const hash = data => createHash('sha256').update(data).digest('hex');
function git(args, cwd, binary = false) {
  try {
    return execFileSync('git', ['-c', 'core.hooksPath=' + (process.platform === 'win32' ? 'NUL' : '/dev/null'),
      '-c', 'protocol.file.allow=never', ...args], { cwd, encoding: binary ? undefined : 'utf8',
      maxBuffer: binary ? 32 * 1024 * 1024 : 8 * 1024 * 1024, timeout: 120000, stdio: ['ignore','pipe','pipe'],
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1' } });
  } catch { throw new Error('Git command failed. Check network access, Git installation and the requested revision.'); }
}
function sourceFor(id) {
  if (Object.hasOwn(catalog, id)) return { ...catalog[id], id };
  if (repoPattern.test(id || '')) return { id, repo: id, skills: {} };
  throw new Error('Unknown source. Run cherkani-stack skills list.');
}
function latest(repo) {
  const ref = git(['ls-remote', 'https://github.com/' + repo + '.git', 'HEAD']).trim().split(/\s+/)[0];
  if (!shaPattern.test(ref)) throw new Error('Could not resolve the source HEAD.');
  return ref.toLowerCase();
}
async function fetchRevision(repo, revision) {
  if (!repoPattern.test(repo) || !shaPattern.test(revision)) throw new Error('Invalid repository or revision.');
  const cache = join(state, 'git', hash(repo.toLowerCase()) + '.git');
  await mkdir(dirname(cache), { recursive: true, mode: 0o700 });
  if (!existsSync(cache)) git(['init', '--bare', '--template=', cache]);
  git(['fetch', '--depth=1', '--no-tags', '--filter=blob:none', 'https://github.com/' + repo + '.git', revision], cache);
  const actual = git(['rev-parse', 'FETCH_HEAD^{commit}'], cache).trim();
  if (actual !== revision.toLowerCase()) throw new Error('Fetched revision does not match the requested commit.');
  return cache;
}
function tree(cache, revision, path = '') {
  const args = ['ls-tree', '-rz', '--full-tree', revision];
  if (path) args.push('--', path);
  return git(args, cache).split('\0').filter(Boolean).map(line => {
    const m = /^(\d+) (\w+) ([a-f0-9]+)\t([\s\S]+)$/.exec(line);
    if (!m) throw new Error('Invalid Git tree entry.');
    return { mode: m[1], type: m[2], oid: m[3], path: m[4] };
  });
}
function manifests(cache, rev) {
  // Recursive tree traversal avoids executing any upstream code.
  return tree(cache, rev).filter(x => x.type === 'blob' && (x.path === 'SKILL.md' || x.path.endsWith('/SKILL.md')));
}
async function lockFile(source) {
  return join(state, 'revisions', hash(source.repo.toLowerCase()) + '.json');
}
async function selectedRevision(source) {
  try { return JSON.parse(await readFile(await lockFile(source), 'utf8')).commit; }
  catch { return source.commit; }
}
async function managed() {
  let dirs; try { dirs = await readdir(agents, { withFileTypes: true }); } catch { return []; }
  const result = [];
  for (const dir of dirs) {
    if (!dir.isDirectory()) continue;
    const folder = join(agents, dir.name);
    try {
      const marker = JSON.parse(await readFile(join(folder, '.cherkani-source.json'), 'utf8'));
      if (marker.version === 1 && repoPattern.test(marker.repo) && namePattern.test(marker.name) && marker.name === dir.name && shaPattern.test(marker.commit))
        result.push({ ...marker, folder });
    } catch {}
  }
  return result;
}
async function unchanged(entry) {
  const seen = {};
  async function visit(dir, prefix = '') {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const rel = prefix ? prefix + '/' + item.name : item.name;
      if (rel === '.cherkani-source.json') continue;
      const path = join(dir, item.name);
      if (item.isDirectory()) await visit(path, rel);
      else if (item.isFile()) seen[rel] = hash(await readFile(path));
      else throw new Error('Managed skill contains a link or special file: ' + rel);
    }
  }
  await visit(entry.folder);
  return JSON.stringify(Object.entries(seen).sort()) === JSON.stringify(Object.entries(entry.files || {}).sort());
}
function validRelative(path) {
  return path && !path.includes('\\') && !path.startsWith('/') &&
    path.split('/').every(p => p && p !== '.' && p !== '..' && p !== '.git');
}
// Archify 3.4 includes its renderer modules and assets. Keep the larger
// allowance bound to the reviewed upstream revision and core skill only.
export function skillInstallLimits(source, name, revision) {
  const archify = source.repo.toLowerCase() === 'tt-a1i/archify' &&
    name === 'archify' && revision === 'bca5338f3ebe355b2c99fa9d6012dd661fe83450';
  return archify ? { files: 800, bytes: 32 * 1024 * 1024 }
    : { files: 150, bytes: 16 * 1024 * 1024 };
}
async function install(source, name, revision, apply, existing) {
  if (!namePattern.test(name)) throw new Error('Invalid skill name.');
  const cache = await fetchRevision(source.repo, revision);
  let path = source.skills?.[name] || existing?.path;
  if (!path || !source.commit || revision !== source.commit) {
    const matches = manifests(cache, revision).filter(x =>
      x.path === name + '/SKILL.md' || x.path.endsWith('/' + name + '/SKILL.md'));
    if (path && tree(cache, revision, path).some(x => x.path === path)) {}
    else if (matches.length === 1) path = matches[0].path;
    else throw new Error('Skill path is missing or ambiguous at this revision. Inspect the source first.');
  }
  if (!validRelative(path) || !path.endsWith('/SKILL.md')) throw new Error('Invalid skill path.');
  const folder = path.slice(0, -'/SKILL.md'.length);
  const entries = tree(cache, revision, folder);
  const limits = skillInstallLimits(source, name, revision);
  if (!entries.some(x => x.path === path) || entries.length > limits.files) throw new Error('Skill missing or exceeds the file limit.');
  const destination = join(agents, name);
  let current;
  try { current = await lstat(destination); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (current) {
    if (!current.isDirectory() || current.isSymbolicLink()) throw new Error('Destination is not a managed directory.');
    const found = (await managed()).find(x => x.folder === destination);
    if (!found || found.repo.toLowerCase() !== source.repo.toLowerCase() || !await unchanged(found))
      throw new Error('Destination has unmanaged or modified files. Preserve or move them before updating.');
    existing = found;
  }
  console.log((apply ? 'Install ' : 'Preview ') + source.repo + ' / ' + name + ' @ ' + revision);
  console.log('  ' + path + ' → ' + destination + ' (' + entries.length + ' files)');
  if (!apply || existing?.commit === revision) return;
  await mkdir(agents, { recursive: true, mode: 0o700 });
  const temp = await mkdtemp(join(agents, '.cherkani-stage-'));
  const backup = temp + '-previous';
  let moved = false;
  try {
    const licenses = ['LICENSE','LICENSE.md','LICENSE.txt'].flatMap(name => tree(cache, revision, name))
      .filter(x => x.type === 'blob');
    const objects = [...new Set([...entries, ...licenses].map(x => x.oid))];
    // Fetch blobs together. Partial clones otherwise fetch each file separately.
    if (objects.length) git(['fetch','--no-write-fetch-head','--no-tags',
      'https://github.com/' + source.repo + '.git', ...objects], cache);
    const files = {};
    let bytes = 0;
    for (const item of entries) {
      if (item.type !== 'blob' || !['100644','100755'].includes(item.mode) || !item.path.startsWith(folder + '/'))
        throw new Error('Skill contains a link or unsupported entry.');
      const rel = item.path.slice(folder.length + 1);
      if (!validRelative(rel) || rel === '.cherkani-source.json') throw new Error('Unsafe skill file path.');
      const data = git(['cat-file', 'blob', item.oid], cache, true);
      bytes += data.length;
      if (bytes > limits.bytes) throw new Error('Skill exceeds the allowed size limit.');
      await mkdir(dirname(join(temp, rel)), { recursive: true });
      await writeFile(join(temp, rel), data, { mode: 0o600 });
      files[rel] = hash(data);
    }
    // Preserve upstream attribution when a root license is available.
    if (licenses.length && !files['LICENSE.upstream']) {
      const data = git(['cat-file', 'blob', licenses[0].oid], cache, true);
      await writeFile(join(temp, 'LICENSE.upstream'), data, { mode: 0o600 });
      files['LICENSE.upstream'] = hash(data);
    }
    await writeFile(join(temp, '.cherkani-source.json'), JSON.stringify({
      version: 1, repo: source.repo, name, commit: revision, path, files
    }, null, 2), { mode: 0o600 });
    if (current) { await rename(destination, backup); moved = true; }
    await rename(temp, destination);
    if (moved) await rm(backup, { recursive: true, force: true });
    console.log('  Installed. Start a new Codex session to discover the skill.');
  } catch (error) {
    if (moved && !existsSync(destination)) await rename(backup, destination);
    throw error;
  } finally { await rm(temp, { recursive: true, force: true }); }
}

const usageFile = join(state, 'usage.jsonl');
async function recordedUses() {
  try {
    return (await readFile(usageFile, 'utf8')).split('\n').filter(Boolean).flatMap(line => {
      try { return [JSON.parse(line)]; } catch { return []; }
    });
  } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
async function localStatus(name, source, installed) {
  const entry = installed.find(x => x.name === name);
  if (!entry) {
    try { await lstat(join(agents, name)); return 'unmanaged'; }
    catch (e) { if (e.code === 'ENOENT') return 'missing'; throw e; }
  }
  try {
    if (!await unchanged(entry)) return 'modified';
  } catch { return 'unreadable or unsafe'; }
  if (entry.repo.toLowerCase() !== source.repo.toLowerCase() || entry.commit !== source.commit)
    return 'intact, differs from catalog pin';
  return 'intact, matches catalog pin';
}
async function assessSkills(query) {
  if (!query) throw new Error('Provide a task to assess.');
  const ranked = rankSkills(catalog, query).slice(0, 5);
  const installed = await managed();
  const uses = await recordedUses();
  if (!ranked.length) {
    console.log('No curated match. Try skills search --community with a generic query.');
    return;
  }
  for (const item of ranked) {
    const status = await localStatus(item.name, item.source, installed);
    const history = uses.filter(x => x.name === item.name);
    const last = history.at(-1);
    console.log(item.name, '—', status, '|', item.source.repo);
    console.log('  Matches:', item.matches.join(', ') || 'skill name');
    console.log('  Recorded use:', last ? last.at + ' (' + last.result + ', self-reported, ' + String(last.commit).slice(0, 12) + ')' : 'none');
    if (status === 'missing')
      console.log('  Optional install: cherkani-stack skills install ' + item.id + ' ' + item.name + ' --apply');
    if (status === 'modified' || status === 'unreadable or unsafe' || status === 'unmanaged')
      console.log('  Preserve and inspect local files before replacing anything.');
  }
  console.log('Integrity compares local files with the install manifest. It does not establish upstream safety or task success.');
  console.log('Next: inspect the highest relevant intact skill; install only if a capability is missing.');
}
export async function runSkills(args) {
  const [action = 'list', ...rest] = args;
  const apply = rest.includes('--apply');
  const refIndex = rest.indexOf('--ref');
  const explicitRef = refIndex >= 0 ? rest[refIndex + 1] : undefined;
  const positional = rest.filter((x,i) => !['--apply','--community','--ref','--result'].includes(x) && (rest.indexOf('--result') < 0 || i !== rest.indexOf('--result') + 1) && (refIndex < 0 || i !== refIndex + 1));
  if (action === 'setup') {
    if (!process.stdin.isTTY) throw new Error('Skill setup needs a terminal. Use skills install <source> <skill> --apply instead.');
    const choices = [
      ['ponytail','ponytail','Simplification'], ['matt','code-review','Engineering review'],
      ['superpowers','test-driven-development','Test-driven development'],
      ['cloudflare','security-audit','Security audit guidance'], ['gstack','build-check','Build review'],
      ['impeccable','impeccable','Design critique'], ['archify','archify','Architecture diagrams']
    ];
    console.log('\nCherkani Stack / Optional specialist skills');
    choices.forEach((c,i) => console.log(String(i+1).padStart(3), c[2], '(' + c[0] + '/' + c[1] + ')'));
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    let selected;
    try {
      const answer = (await rl.question('Choose numbers separated by commas, or Enter to skip › ')).trim();
      if (!answer) return;
      const numbers = [...new Set(answer.split(',').map(x => Number(x.trim())))];
      if (numbers.some(n => !Number.isInteger(n) || n < 1 || n > choices.length)) throw new Error('Invalid skill selection.');
      selected = numbers.map(n => choices[n-1]);
      if (!/^y(es)?$/i.test((await rl.question('Install selected pinned skills locally? [y/N] › ')).trim())) return;
    } finally { rl.close(); }
    for (const [id,name] of selected) {
      const source = sourceFor(id);
      await install(source, name, await selectedRevision(source), true);
    }
    return;
  }
  if (action === 'list') {
    for (const [id,s] of Object.entries(catalog)) console.log(id.padEnd(13), s.repo, '—', s.description);
    return;
  }
  if (action === 'installed') {
    for (const s of await managed()) console.log(s.name, s.repo, s.commit);
    return;
  }
  if (action === 'assess' || action === 'recommend' || action === 'search') {
    const query = positional.join(' ');
    await assessSkills(query);
    if (rest.includes('--community')) {
      const url = new URL('https://api.github.com/search/repositories');
      url.searchParams.set('q', query + ' topic:agent-skills');
      url.searchParams.set('per_page', '5');
      const response = await fetch(url, { headers: { 'User-Agent': 'cherkani-stack', Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('GitHub search failed (' + response.status + ').');
      const data = await response.json();
      console.log('Community results require review.');
      for (const item of data.items || []) console.log(item.full_name, item.html_url);
    }
    return;
  }
  if (action === 'record-use') {
    const name = positional[0];
    const resultIndex = rest.indexOf('--result');
    const result = resultIndex >= 0 ? rest[resultIndex + 1] : undefined;
    if (!namePattern.test(name || '') || !['verified','unverified'].includes(result))
      throw new Error('Use skills record-use <managed-skill> --result verified|unverified.');
    const entry = (await managed()).find(x => x.name === name);
    if (!entry || !await unchanged(entry)) throw new Error('Skill is not managed or has changed.');
    await mkdir(state, { recursive: true, mode: 0o700 });
    await appendFile(usageFile, JSON.stringify({ name, commit: entry.commit, result, at: new Date().toISOString() }) + '\n', { mode: 0o600 });
    console.log('Recorded self-reported use of', name, '(' + result + ').');
    return;
  }
  if (action === 'inspect') {
    const source = sourceFor(positional[0]);
    const revision = explicitRef || latest(source.repo);
    const cache = await fetchRevision(source.repo, revision);
    console.log(source.repo, revision);
    for (const item of manifests(cache, revision).slice(0, 150)) console.log(' ', item.path);
    return;
  }
  if (action === 'diff') {
    const source = sourceFor(positional[0]);
    const current = await selectedRevision(source);
    const revision = explicitRef || latest(source.repo);
    if (!current || !shaPattern.test(current) || !shaPattern.test(revision))
      throw new Error('A current and proposed full commit SHA are required.');
    const cache = await fetchRevision(source.repo, current);
    await fetchRevision(source.repo, revision);
    console.log(source.repo, current, '→', revision);
    console.log('https://github.com/' + source.repo + '/compare/' + current + '...' + revision);
    const entries = (await managed()).filter(x => x.repo.toLowerCase() === source.repo.toLowerCase());
    for (const entry of entries) {
      const folder = entry.path.slice(0, -'/SKILL.md'.length);
      const changes = git(['diff','--name-status','--no-renames',entry.commit,revision,'--',folder], cache);
      console.log(entry.name + ':', changes.trim() || 'no changes in installed folder');
    }
    return;
  }
  if (action === 'sync' || action === 'update') {
    const source = sourceFor(positional[0]);
    const revision = explicitRef || latest(source.repo);
    if (!shaPattern.test(revision)) throw new Error('Use a full 40-character commit SHA.');
    const current = await selectedRevision(source);
    console.log(source.repo, current || '(unlocked)', '→', revision);
    if (current && shaPattern.test(current))
      console.log('https://github.com/' + source.repo + '/compare/' + current + '...' + revision);
    const entries = (await managed()).filter(x => x.repo.toLowerCase() === source.repo.toLowerCase());
    if (!apply) { console.log('Preview only. Review the revision and use --apply to fetch and update managed skills.'); return; }
    await fetchRevision(source.repo, revision);
    if (action === 'update') for (const entry of entries)
      await install(source, entry.name, revision, true, entry);
    await mkdir(dirname(await lockFile(source)), { recursive: true, mode: 0o700 });
    await writeFile(await lockFile(source), JSON.stringify({ repo: source.repo, commit: revision }, null, 2) + '\n', { mode: 0o600 });
    console.log('Source revision recorded locally.');
    return;
  }
  if (action === 'install') {
    const source = sourceFor(positional[0]);
    const name = positional[1];
    if (source.id === 'claude-mem') throw new Error('Claude-Mem is an external service. Review its privacy and runtime requirements separately.');
    const revision = explicitRef || await selectedRevision(source);
    if (!revision || !shaPattern.test(revision)) throw new Error('Community installs require --ref <full commit SHA>. Inspect the source first.');
    await install(source, name, revision, apply);
    return;
  }
  throw new Error('Usage: skills setup|list|installed|assess <task>|record-use <skill> --result verified|unverified|recommend <task>|search [--community] <query>|inspect <source>|diff <source>|sync <source> [--apply]|update <source> [--apply]|install <source> <skill> [--ref SHA] [--apply]');
}
