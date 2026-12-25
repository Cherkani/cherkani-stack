import { strict as assert } from 'node:assert';
import { realpath, mkdtemp, mkdir, writeFile, readFile, rm, symlink, chmod, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const temp = await mkdtemp(join(tmpdir(),'cherkani-workspace-test-'));
const cli = resolve('bin/cherkani-stack.mjs');
const env = { ...process.env, HOME: temp, USERPROFILE: temp, CHERKANI_SHARED_HOME: join(temp,'shared'),
  CHERKANI_SKILLS_DIR: join(temp,'skills') };
function run(args, cwd = process.cwd(), custom = env) {
  return spawnSync(process.execPath, [cli,...args], { cwd, env: custom, encoding:'utf8', timeout:20000 });
}
try {
  let r = run(['skills','recommend','security audit authentication']);
  assert.equal(r.status,0,r.stderr);
  assert.match(r.stdout,/security-audit/);
  assert.match(run(['skills','list']).stdout,/gstack/);
  assert.notEqual(run(['skills','install','claude-mem','memory','--apply']).status,0);
  const defaultVault = join(temp,'Documents','Obsidian','Codex Vault');
  r = run(['workspace','setup','--yes']);
  assert.equal(r.status,0,r.stderr);
  assert.match(await readFile(join(defaultVault,'Templates','Project.md'),'utf8'),/Acceptance checks/);
  const fresh = { ...env, CHERKANI_SHARED_HOME: join(temp,'fresh') };
  r = run(['workspace','setup','--yes'], process.cwd(), fresh);
  assert.equal(r.status,0,r.stderr);
  const linked = JSON.parse(await readFile(join(fresh.CHERKANI_SHARED_HOME,'cherkani-stack','workspace.json'),'utf8'));
  assert.equal(linked.mode,'linked');
  assert.equal(linked.vault,await realpath(defaultVault));
  const vault = join(temp,'vault');
  await mkdir(vault);
  await writeFile(join(vault,'Home.md'),'Keep this note');
  r = run(['workspace','setup','--vault',vault,'--yes']);
  assert.equal(r.status,0,r.stderr);
  assert.equal(await readFile(join(vault,'Home.md'),'utf8'),'Keep this note');
  assert.match(await readFile(join(vault,'Templates','Project.md'),'utf8'),/Acceptance checks/);
  assert.match(run(['workspace','doctor']).stdout,/Vault folder: found/);
  const existing = join(temp,'existing');
  await mkdir(join(existing,'.obsidian'), { recursive:true });
  await writeFile(join(existing,'Private.md'),'untouched');
  r = run(['workspace','use','--vault',existing]);
  assert.equal(r.status,0,r.stderr);
  assert.match(run(['workspace','doctor']).stdout,/linked, read-only setup/);
  r = run(['workspace','setup','--yes']);
  assert.equal(r.status,0,r.stderr);
  assert.equal(await readFile(join(existing,'Private.md'),'utf8'),'untouched');
  assert.deepEqual((await readdir(existing)).sort(), ['.obsidian','Private.md']);
  assert.notEqual(run(['workspace','setup','--vault',vault,'--yes']).status,0);
  assert.notEqual(run(['workspace','use','--vault',vault + '/missing']).status,0);

  assert.notEqual(run(['workspace','setup','--vault',resolve('.','private-vault'),'--yes']).status,0);
  if (process.platform !== 'win32') {
    const unsafe = join(temp,'unsafe');
    await mkdir(unsafe);
    await symlink(temp,join(unsafe,'Templates'));
    assert.notEqual(run(['workspace','setup','--vault',unsafe,'--yes']).status,0);
    const project = join(temp,'project'), tools = join(temp,'bin');
    await mkdir(project); await mkdir(tools);
    const git = (...args) => spawnSync('git',args,{cwd:project,encoding:'utf8'});
    assert.equal(git('init').status,0);
    assert.equal(git('config','user.email','test@example.com').status,0);
    assert.equal(git('config','user.name','Test').status,0);
    await writeFile(join(project,'README.md'),'Test project');
    assert.equal(git('add','.').status,0);
    assert.equal(git('commit','-m','fixture').status,0);
    const gh = join(tools,'gh');
    await writeFile(gh,`#!/bin/sh
case "$1" in
 repo) echo '{"nameWithOwner":"example/project"}' ;;
 run) echo '[{"databaseId":12,"workflowName":"CI","status":"completed","conclusion":"success","url":"https://github.com/example/project/actions/runs/12"}]' ;;
 api) case "$2" in
  *statuses*) echo '[{"state":"success"}]' ;;
  *) echo '[{"id":1,"environment":"development"}]' ;;
 esac ;;
 *) exit 1 ;;
esac
`);
    await chmod(gh,0o755);
    const custom = { ...env, PATH: tools + ':' + process.env.PATH };
    r = run(['pipeline','report'],project,custom);
    assert.equal(r.status,0,r.stderr);
    assert.match(r.stdout,/development: success/);
    assert.match(r.stdout,/Report:/);
    r = run(['quality','report'],project,custom);
    assert.equal(r.status,0,r.stderr);
    assert.match(r.stdout,/No matching patterns/);
  }
  console.log('workspace, skill routing and report checks passed');
} finally { await rm(temp,{recursive:true,force:true}); }
