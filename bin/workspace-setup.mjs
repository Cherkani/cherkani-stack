import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile, readFile, lstat, realpath, stat } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { homedir } from 'node:os';
import { join, resolve, dirname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const home = process.env.CHERKANI_SHARED_HOME || join(homedir(), '.codex_shared');
const config = join(home, 'cherkani-stack', 'workspace.json');
const defaultVault = join(homedir(), 'Documents', 'Obsidian', 'Codex Vault');
function available(command, args = ['--version']) {
  const r = spawnSync(command, args, { stdio: 'ignore', timeout: 5000 });
  return !r.error && r.status === 0;
}
function installedApp() {
  if (process.platform === 'darwin') return existsSync('/Applications/Obsidian.app') || existsSync(join(homedir(),'Applications','Obsidian.app'));
  if (process.platform === 'win32') return existsSync(join(process.env.LOCALAPPDATA || homedir(),'Obsidian','Obsidian.exe')) || available('obsidian');
  return ['/usr/bin/obsidian','/snap/bin/obsidian','/opt/Obsidian/obsidian'].some(existsSync) ||
    available('obsidian') || available('flatpak', ['info','md.obsidian.Obsidian']);
}
function installCommand() {
  if (process.platform === 'darwin') return ['brew','install','--cask','obsidian'];
  if (process.platform === 'win32') return ['winget','install','--id','Obsidian.Obsidian','--exact'];
  return ['flatpak','install','flathub','md.obsidian.Obsidian'];
}
function installApp() {
  if (installedApp()) { console.log('Obsidian is already installed.'); return; }
  const [cmd,...args] = installCommand();
  const result = spawnSync(cmd, args, { stdio: 'inherit' });
  if (result.error || result.status !== 0) throw new Error('Obsidian installation failed. Install from https://obsidian.md/download or configure ' + cmd + ' and retry.');
}
function within(parent, child) {
  const r = relative(parent, child);
  return !r || (!r.startsWith('..' + (process.platform === 'win32' ? '\\' : '/')) && r !== '..' && !isAbsolute(r));
}
async function safeDirectory(path) {
  try {
    const st = await lstat(path);
    if (!st.isDirectory() || st.isSymbolicLink()) throw new Error('Refusing to write through a link or file: ' + path);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    await mkdir(path, { recursive: true });
  }
}
async function createOnly(path, body) {
  try { await writeFile(path, body, { flag: 'wx', mode: 0o600 }); }
  catch (e) { if (e.code !== 'EEXIST') throw e; }
}
export async function initializeVault(path) {
  const vault = resolve(path);
  if (within(root, vault)) throw new Error('Keep the personal vault outside the Stack repository.');
  await mkdir(vault, { recursive: true });
  const real = await realpath(vault);
  if (within(await realpath(root), real)) throw new Error('Keep the personal vault outside the Stack repository.');
  const folders = ['00 Inbox','01 Projects','02 Decisions','03 Reviews','04 Releases','05 Skills','Templates','Attachments','.obsidian'];
  for (const folder of folders) await safeDirectory(join(real, folder));
  const template = join(root, 'templates', 'obsidian-vault');
  const notes = ['Home.md','00 Inbox/Inbox.md','01 Projects/Projects.md',
    '02 Decisions/Decisions.md','03 Reviews/Reviews.md','04 Releases/Releases.md',
    '05 Skills/Skills.md','Templates/Project.md','Templates/Decision.md',
    'Templates/Review.md','Templates/Release.md','.obsidian/app.json'];
  for (const name of notes) await createOnly(join(real, name), await readFile(join(template, name), 'utf8'));
  await mkdir(dirname(config), { recursive: true, mode: 0o700 });
  await writeFile(config, JSON.stringify({ vault: real }, null, 2) + '\n', { mode: 0o600 });
  return real;
}
// Register an existing vault without writing anything inside it.
export async function linkVault(path) {
  const vault = await realpath(resolve(path));
  if (within(await realpath(root), vault)) throw new Error('Keep the personal vault outside the Stack repository.');
  if (!(await stat(vault)).isDirectory() || !(await stat(join(vault, '.obsidian'))).isDirectory())
    throw new Error('Choose an existing Obsidian vault containing .obsidian.');
  await mkdir(dirname(config), { recursive: true, mode: 0o700 });
  await writeFile(config, JSON.stringify({ vault, mode: 'linked' }, null, 2) + '\n', { mode: 0o600 });
  return vault;
}
export async function runWorkspace(args) {
  const action = args[0] || 'doctor';
  const pathIndex = args.indexOf('--vault');
  const supplied = pathIndex >= 0 ? args[pathIndex + 1] : undefined;
  if (pathIndex >= 0 && !supplied) throw new Error('--vault needs a folder path.');
  let state; try { state = JSON.parse(await readFile(config, 'utf8')); } catch {}
  const saved = state?.vault;
  if (action === 'doctor') {
    console.log('Obsidian app:', installedApp() ? 'found' : 'not detected');
    console.log('Vault:', supplied || saved || 'not configured by Stack');
    if (!supplied && state?.mode === 'linked') console.log('Mode: linked, read-only setup');
    if (supplied || saved) console.log('Vault folder:', existsSync(supplied || saved) ? 'found' : 'missing');
    return;
  }
  if (action === 'install-app') { installApp(); return; }
  if (action === 'use') {
    if (!supplied) throw new Error('Usage: workspace use --vault PATH');
    console.log('Existing vault linked without modifying its files: ' + await linkVault(supplied));
    return;
  }
  if (action !== 'setup') throw new Error('Usage: workspace setup [--vault PATH] [--yes] [--install-app] | use --vault PATH | doctor | install-app');
  if (state?.mode === 'linked') {
    if (supplied && await realpath(resolve(supplied)) !== saved)
      throw new Error('A vault is linked. Use workspace use --vault PATH to switch to another existing vault.');
    // Revalidate the link and never initialize or alter a linked vault.
    const vault = await realpath(saved);
    if (!(await stat(join(vault, '.obsidian'))).isDirectory()) throw new Error('Linked vault is unavailable.');
    if (args.includes('--install-app')) installApp();
    console.log('Using existing vault without modifying its files: ' + vault);
    return;
  }
  const yes = args.includes('--yes');
  const wantApp = args.includes('--install-app');
  if (!yes && !stdin.isTTY) throw new Error('Use --yes --vault PATH for non-interactive setup.');
  let vault = supplied || saved || defaultVault;
  let install = wantApp;
  if (!yes) {
    const rl = createInterface({ input: stdin, output: stdout });
    try {
      console.log('\nCHERKANI STACK / Obsidian workspace');
      vault = (await rl.question('Vault folder [' + vault + '] › ')).trim() || vault;
      console.log(installedApp() ? 'Obsidian is installed.' : 'Obsidian was not detected.');
      if (!installedApp() && !wantApp)
        install = /^y(es)?$/i.test((await rl.question('Install Obsidian using the platform package manager? [y/N] › ')).trim());
      console.log('Create missing workspace notes in: ' + resolve(vault));
      if (!/^y(es)?$/i.test((await rl.question('Apply workspace setup? [y/N] › ')).trim())) {
        console.log('Workspace setup cancelled.'); return;
      }
    } finally { rl.close(); }
  }
  if (install) installApp();
  // Link existing vaults without adding template files.
  const result = existsSync(join(resolve(vault), '.obsidian'))
    ? await linkVault(vault) : await initializeVault(vault);
  console.log('Workspace ready: ' + result);
  console.log('In Obsidian, choose Manage vaults → Open folder as vault and select this folder.');
}
