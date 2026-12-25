#!/usr/bin/env node
import { existsSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: cherkani-stack video live ENTRY [--project DIR] [--no-open] [--port NUMBER]');
  console.log('Starts Remotion Studio for an existing composition. Keep this process running.');
  process.exit(0);
}
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index < 0) return fallback;
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(name + ' requires a value');
  args.splice(index, 2);
  return value;
}
try {
  const project = resolve(option('--project', process.cwd()));
  const port = option('--port', '');
  if (port && (!/^\d+$/.test(port) || +port < 1 || +port > 65535)) throw new Error('Invalid port');
  const noOpen = args.includes('--no-open');
  if (noOpen) args.splice(args.indexOf('--no-open'), 1);
  if (args.length !== 1 || args[0].startsWith('-')) throw new Error('Provide one Remotion entry file. Use --help for usage.');
  if (!existsSync(project) || !statSync(project).isDirectory()) throw new Error('Project directory not found');
  const entry = resolve(project, args[0]);
  if (!existsSync(entry) || !statSync(entry).isFile()) throw new Error('Entry file not found: ' + entry);
  const local = join(project, 'node_modules', '.bin', process.platform === 'win32' ? 'remotion.cmd' : 'remotion');
  const executable = existsSync(local) ? local : 'remotion';
  const flags = ['studio', entry];
  if (noOpen) flags.push('--no-open');
  if (port) flags.push('--port=' + port);
  console.log('Starting Remotion Studio. Keep this process running while editing.');
  const child = spawn(executable, flags, { cwd: project, stdio: 'inherit', shell: process.platform === 'win32' });
  child.on('error', error => {
    console.error('Could not start Remotion Studio. Install Remotion in the project or add it to PATH. ' + error.message);
    process.exitCode = 1;
  });
  child.on('exit', (code, signal) => { process.exitCode = code ?? (signal ? 1 : 0); });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
