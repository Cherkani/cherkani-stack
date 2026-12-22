import { existsSync } from 'node:fs';
import { chmod, mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { homedir, platform } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const shared = process.env.CHERKANI_SHARED_HOME || join(homedir(), '.codex_shared');
export const manifestPath = join(shared, 'cherkani-stack', 'install.json');
export const binDir = platform() === 'win32' ? join(homedir(), 'cherkani-stack', 'bin') : join(homedir(), '.local', 'bin');
export const defaultColors = ['#2563EB','#9333EA','#0D9488','#EA580C','#DB2777'];
export function colorValue(value) {
  const names = { blue:'#2563EB', purple:'#9333EA', teal:'#0D9488', orange:'#EA580C', pink:'#DB2777', green:'#16A34A', red:'#DC2626', yellow:'#EAB308' };
  const color = names[String(value).toLowerCase()] || value;
  if (!/^#[0-9a-f]{6}$/i.test(color || '')) throw new Error('Use a color name or a hex color such as #2563EB.');
  return color.toUpperCase();
}
export function profilePaths(index) {
  const home = homedir();
  const config = platform() === 'win32' ? join(process.env.APPDATA || home, 'CherkaniStack') : join(home, '.config');
  return { codeData:join(config, `vscode${index}`), extensions:join(home, `.vscode${index}`, 'extensions'), desktopData:join(home, '.cherkani-stack', 'profiles', String(index), 'desktop') };
}
export async function applyColor(index, value, force = false) {
  const color = colorValue(value);
  const paths = profilePaths(index);
  await mkdir(join(paths.codeData,'User'), {recursive:true});
  const settings = join(paths.codeData,'User','settings.json');
  let config = {};
  if (existsSync(settings)) {
    if (!force) return;
    try { config = JSON.parse(await readFile(settings,'utf8')); }
    catch { throw new Error(`Cannot safely edit JSON with comments in ${settings}. Set the color in VS Code.`); }
  }
  config['workbench.colorCustomizations'] = {...config['workbench.colorCustomizations'], 'titleBar.activeBackground':color,'activityBar.background':color};
  await writeFile(settings, JSON.stringify(config,null,2)+'\n');
}
export function defaultDesktop() {
  const paths = platform() === 'darwin' ? ['/Applications/ChatGPT.app','/Applications/Codex.app'] : platform() === 'linux' ? ['/usr/bin/chatgpt','/usr/bin/codex-desktop'] : [];
  return paths.find(existsSync);
}
export async function installStackLauncher() {
  await mkdir(binDir,{recursive:true});
  const win=platform()==='win32';
  const path=join(binDir,win ? 'cherkani-stack.cmd' : 'cherkani-stack');
  const cli=join(root,'bin','cherkani-stack.mjs');
  const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
  if (existsSync(path) && !(await readFile(path,'utf8')).includes('Cherkani Stack managed') && !existsSync(path+'.cherkani-backup')) await copyFile(path,path+'.cherkani-backup');
  await writeFile(path,win ? `@echo off\r\nrem Cherkani Stack managed\r\n"${process.execPath}" "${cli}" %*\r\n` : `#!/bin/sh\n# Cherkani Stack managed\nexec ${quote(process.execPath)} ${quote(cli)} "$@"\n`);
  if (!win) await chmod(path,0o755);
}
export async function configureLaunchers(profile, index) {
  const color = colorValue(profile.color || defaultColors[(index-1)%defaultColors.length]);
  const paths = profilePaths(index);
  await mkdir(join(paths.codeData,'User'), { recursive:true });
  await mkdir(paths.extensions, {recursive:true});
  await applyColor(index, color);
  await mkdir(binDir,{recursive:true});
  const quote = s => "'" + s.replaceAll("'", "'\\''") + "'";
  for (const [name,kind] of [[`codex${index}`,'codex'],[`code${index}`,'code'],[`codex-desktop${index}`,'desktop']]) {
    const cli = join(root,'bin','profile-launch.mjs');
    if (platform() === 'win32') {
      const path=join(binDir,name+'.cmd');
      if (existsSync(path) && !(await readFile(path,'utf8')).includes('Cherkani Stack managed') && !existsSync(path+'.cherkani-backup')) await copyFile(path,path+'.cherkani-backup');
      await writeFile(path,`@echo off\r\nrem Cherkani Stack managed\r\n"${process.execPath}" "${cli}" ${kind} ${index} %*\r\n`);
    } else {
      const path = join(binDir,name);
      if (existsSync(path) && !(await readFile(path,'utf8')).includes('Cherkani Stack managed') && !existsSync(path+'.cherkani-backup')) await copyFile(path,path+'.cherkani-backup');
      await writeFile(path,`#!/bin/sh\n# Cherkani Stack managed\nexec ${quote(process.execPath)} ${quote(cli)} ${kind} ${index} "$@"\n`);
      await chmod(path,0o755);
    }
  }
  if (platform() === 'linux') {
    const data = process.env.XDG_DATA_HOME || join(homedir(),'.local','share');
    const icons = join(data,'cherkani-stack','icons');
    const apps = join(data,'applications');
    await mkdir(icons,{recursive:true}); await mkdir(apps,{recursive:true});
    // Include the color in the filename so desktop shells invalidate cached icons.
    const icon = join(icons,`profile${index}-${color.slice(1).toLowerCase()}.svg`);
    await writeFile(icon, `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect x="4" y="4" width="120" height="120" rx="24" fill="${color}"/><text x="64" y="78" text-anchor="middle" font-family="sans-serif" font-size="${String(index).length > 2 ? 36 : 56}" fill="white">${index}</text></svg>`);
    for (const name of [`codex${index}`,`code${index}`,`codex-desktop${index}`]) {
      const executable = join(binDir,name).replaceAll('\\','\\\\').replaceAll('"','\\"').replaceAll('%','%%');
      await writeFile(join(apps,`cherkani-${name}.desktop`), `[Desktop Entry]\nType=Application\nName=Cherkani ${name}\nExec="${executable}" %F\nIcon=${icon}\nTerminal=${name === `codex${index}` ? 'true' : 'false'}\nCategories=Development;\n`);
    }
  }
  return {...profile,color,...paths};
}
export async function readProfiles() { return JSON.parse(await readFile(manifestPath,'utf8')); }
export async function launchProfile(kind, index, args) {
  const manifest = await readProfiles();
  const p = manifest.profiles[Number(index)-1];
  if (!p || p.name !== `codex${index}`) throw new Error('Unknown profile. Run cherkani-stack profile list.');
  const paths = profilePaths(Number(index));
  const env = {...process.env, CODEX_HOME:p.home};
  let command, commandArgs;
  if (kind === 'codex') { command='codex'; commandArgs=args; }
  else if (kind === 'code') { command='code'; commandArgs=['--user-data-dir',paths.codeData,'--extensions-dir',paths.extensions,...args]; }
  else if (kind === 'desktop') {
    const app = process.env.CHERKANI_CODEX_DESKTOP || manifest.desktopPath;
    if (!app) throw new Error('Set CHERKANI_CODEX_DESKTOP to the official desktop executable or macOS .app path.');
    await mkdir(paths.desktopData,{recursive:true});
    if (platform() === 'darwin' && app.endsWith('.app')) {
      command='open'; commandArgs=['-n','-a',app,'--env',`CODEX_HOME=${p.home}`,'--args',`--user-data-dir=${paths.desktopData}`,...args];
    } else { command=app; commandArgs=[`--user-data-dir=${paths.desktopData}`,...args]; }
  } else throw new Error('Unknown launch type.');
  if (platform() === 'win32' && (command === 'code' || command === 'codex')) {
    const found = spawnSync('where.exe',[`${command}.exe`],{encoding:'utf8'});
    if (found.status !== 0) throw new Error(`Install ${command}.exe and add it to PATH.`);
    command = found.stdout.split(/\r?\n/).find(Boolean);
  }
  const result=spawnSync(command,commandArgs,{env,stdio:'inherit',shell:false});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${kind} exited with status ${result.status ?? 'unknown'}`);
}
