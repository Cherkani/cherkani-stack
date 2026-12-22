import { spawnSync } from 'node:child_process';
import { readFile, mkdir, writeFile, lstat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { projectRoot } from './command-guidance.mjs';

const home = process.env.CHERKANI_SHARED_HOME || join(homedir(), '.codex_shared');
function run(command, args, cwd, inherit = false) {
  if (process.platform === 'win32' && command === 'npm.cmd') {
    command = 'cmd.exe';
    args = ['/d', '/s', '/c', 'npm.cmd', ...args];
  }
  return spawnSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    timeout: inherit ? undefined : 60000, stdio: inherit ? 'inherit' : 'pipe', shell: false });
}
function required(command, args, cwd) {
  const r = run(command, args, cwd);
  if (r.error || r.status !== 0) throw new Error(command + ' failed. Check installation, authentication and repository access.');
  return r.stdout;
}
const cell = x => String(x ?? '').replace(/[\r\n|]/g, ' ').replace(/</g, '&lt;').slice(0, 300);
async function report(root, kind, lines) {
  const id = createHash('sha256').update(resolve(root)).digest('hex').slice(0, 16);
  const dir = join(home, 'cherkani-stack', 'reports', id);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, kind + '-' + new Date().toISOString().replace(/[:.]/g,'-') + '.md');
  await writeFile(file, lines.join('\n') + '\n', { mode: 0o600, flag: 'wx' });
  console.log('Report:', file);
}
function ghJson(args, root) {
  try { return JSON.parse(required('gh', args, root)); }
  catch (e) { throw new Error('GitHub CLI request failed. Install gh, run gh auth login and verify repository access.'); }
}
export async function runPipeline(args) {
  const action = args[0] || 'status';
  if (!['status','report','watch'].includes(action)) throw new Error('Usage: pipeline status|report|watch');
  const root = projectRoot();
  const sha = required('git', ['rev-parse','HEAD'], root).trim();
  const repo = ghJson(['repo','view','--json','nameWithOwner'], root).nameWithOwner;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) throw new Error('Could not identify the GitHub repository.');
  const list = () => ghJson(['run','list','--repo',repo,'--commit',sha,'--limit','30',
    '--json','databaseId,displayTitle,status,conclusion,url,headSha,workflowName'], root);
  let runs = list();
  const waitIndex = args.indexOf('--wait');
  const wait = waitIndex < 0 ? (action === 'watch' ? 15 : 0) : Number(args[waitIndex + 1]);
  if (!Number.isInteger(wait) || wait < 0 || wait > 600) throw new Error('--wait must be 0–600 seconds.');
  const deadline = Date.now() + wait * 1000;
  while (!runs.length && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, Math.min(5000, deadline - Date.now())));
    runs = list();
  }
  if (action === 'watch') {
    for (const item of runs.filter(r => r.status !== 'completed')) {
      const result = run('gh', ['run','watch',String(item.databaseId),'--repo',repo,'--exit-status'], root, true);
      if (result.error) throw new Error('Could not start gh run watch.');
    }
    runs = list();
  }
  let deployments = [], deploymentError = false;
  try {
    deployments = ghJson(['api','repos/' + repo + '/deployments?sha=' + sha + '&per_page=20'], root);
    deployments = deployments.map(d => ({ ...d, state: ghJson(['api',
      'repos/' + repo + '/deployments/' + d.id + '/statuses?per_page=1'], root)[0]?.state || 'unknown' }));
  } catch { deploymentError = true; }
  const lines = ['# Pipeline report', '', 'Repository: ' + cell(repo), 'Commit: ' + sha,
    'Observed: ' + new Date().toISOString(), '', '## Workflow runs', '',
    '| Workflow | Status | Conclusion | Run |','|---|---|---|---|',
    ...runs.map(r => '| ' + [r.workflowName || r.displayTitle,r.status,r.conclusion || 'pending',r.url].map(cell).join(' | ') + ' |'),
    ...(runs.length ? [] : ['', 'No workflow runs found for this commit.']),
    '', '## GitHub deployments', '',
    ...(deploymentError ? ['Deployment status unavailable. Check GitHub permissions.'] :
      deployments.length ? deployments.map(d => '- ' + cell(d.environment) + ': ' + cell(d.state)) :
        ['No GitHub deployment records found for this commit.']),
    '', 'GitHub records do not prove application health. Verify the deployed service and its smoke checks.'];
  console.log(lines.join('\n'));
  if (action !== 'status') await report(root, 'pipeline', lines);
  if (runs.some(r => r.status === 'completed' && !['success','skipped','neutral'].includes(r.conclusion)) ||
      deployments.some(d => ['failure','error'].includes(d.state))) process.exitCode = 1;
  else if (!runs.length || runs.some(r => r.status !== 'completed') || deploymentError)
    process.exitCode = 2;
}
const secretPatterns = [
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
  ['OpenAI key', /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}/],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/]
];
export async function runQuality(args) {
  if ((args[0] || 'report') !== 'report') throw new Error('Usage: quality report [--run] [--online]');
  const root = projectRoot();
  const tracked = required('git',['ls-files','-z'],root).split('\0').filter(Boolean);
  const findings = [];
  let skipped = 0, scanned = 0;
  for (const path of tracked) {
    try {
      const full = join(root,path), info = await lstat(full);
      if (!info.isFile() || info.size > 1024 * 1024) { skipped++; continue; }
      const data = await readFile(full);
      if (data.includes(0)) { skipped++; continue; }
      scanned++;
      const text = data.toString('utf8');
      for (const [label, pattern] of secretPatterns) if (pattern.test(text)) findings.push([path,label]);
    } catch { skipped++; }
  }
  const lines = ['# Local quality report', '', 'Commit: ' + cell(required('git',['rev-parse','HEAD'],root).trim()),
    'Observed: ' + new Date().toISOString(), '', '## Credential pattern scan', '',
    'Tracked text files scanned: ' + scanned + '; skipped: ' + skipped + '.',
    ...(findings.length ? findings.map(([p,k]) => '- ' + cell(p) + ' — ' + k) : ['No matching patterns found.']),
    '', 'This limited pattern scan cannot prove the absence of secrets.', '', '## Project checks', ''];
  let scripts = {};
  try { scripts = JSON.parse(await readFile(join(root,'package.json'),'utf8')).scripts || {}; } catch {}
  const checks = ['lint','typecheck','test','build'].filter(s => typeof scripts[s] === 'string');
  for (const check of checks) {
    if (!args.includes('--run')) { lines.push('- ' + check + ': not run'); continue; }
    const r = run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['--ignore-scripts','run',check],root,true);
    lines.push('- ' + check + ': ' + (r.status === 0 ? 'passed' : 'failed'));
    if (r.status !== 0) process.exitCode = 1;
  }
  if (!checks.length) lines.push('No standard npm check scripts found.');
  if (args.includes('--online')) {
    const r = run(process.platform === 'win32' ? 'npm.cmd' : 'npm',['audit','--ignore-scripts','--json'],root);
    try {
      const data = JSON.parse(r.stdout);
      if (!data.metadata?.vulnerabilities) throw new Error();
      lines.push('', '## npm audit', '', 'Counts: ' + JSON.stringify(data.metadata.vulnerabilities));
      if (r.status !== 0) process.exitCode = 1;
    } catch { lines.push('', 'npm audit unavailable. Check npm and registry access.'); process.exitCode = 1; }
  }
  if (findings.length) process.exitCode = 1;
  console.log(lines.join('\n'));
  await report(root,'quality',lines);
}
