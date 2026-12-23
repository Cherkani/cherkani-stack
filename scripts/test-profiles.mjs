import { strict as assert } from 'node:assert';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir, platform } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const temp=await mkdtemp(join(tmpdir(),'cherkani-profiles-'));
const cli=resolve('bin/cherkani-stack.mjs');
const env={...process.env, HOME:temp, USERPROFILE:temp, CODEX_HOME:join(temp,'.codex'), CHERKANI_SHARED_HOME:join(temp,'shared'), XDG_DATA_HOME:join(temp,'data'), APPDATA:join(temp,'appdata')};
function run(args) { const r=spawnSync(process.execPath,[cli,...args],{env,encoding:'utf8'}); assert.equal(r.status,0,r.stderr || r.error?.message); return r.stdout; }
try {
 run(['setup','--count','2','--color','#123456','--color','purple']);
 const file=join(temp,'shared','cherkani-stack','install.json');
 const first=JSON.parse(await readFile(file,'utf8'));
 assert.match(await readFile(join(first.profiles[0].home,'skills','cherkani-visual-work','SKILL.md'),'utf8'),/Cherkani visual work/);
 assert.equal(first.profiles.length,2); assert.equal(first.profiles[0].color,'#123456');
 run(['setup','--add','1']);
 const next=JSON.parse(await readFile(file,'utf8')); assert.equal(next.profiles.length,3); assert.equal(next.profiles[0].home,first.profiles[0].home);
 run(['profile','color','2','#AABBCC']);
 assert.equal(JSON.parse(await readFile(file,'utf8')).profiles[1].color,'#AABBCC');
 assert.match(await readFile(join(next.profiles[1].codeData,'User','settings.json'),'utf8'),/#AABBCC/);
 if (platform() === 'linux') {
  const icon=join(temp,'data','cherkani-stack','icons','profile2-aabbcc.svg');
  assert.match(await readFile(icon,'utf8'),/#AABBCC/);
  assert.ok((await readFile(join(temp,'data','applications','cherkani-codex-desktop2.desktop'),'utf8')).includes('Icon='+icon));
 }

 assert.match(run(['profile','list']),/codex3/);
 console.log('profile setup checks passed');
} finally { await rm(temp,{recursive:true,force:true}); }
