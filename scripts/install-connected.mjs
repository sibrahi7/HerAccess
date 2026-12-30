import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const MANAGED = [
  'src',
  'docs',
  'supabase',
  'scripts',
  'public',
  'package.json',
  'package-lock.json',
  '.env.example',
  'README.md',
  '.gitignore',
  'index.html',
  'vite.config.ts',
  'vitest.config.ts',
  'eslint.config.js',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  '.prettierignore',
  '.prettierrc.json',
];
const REQUIRED = [
  'src/staff/WrcStaffAccess.tsx',
  'src/student/ConnectedStudentPage.tsx',
  'package.json',
  'package-lock.json',
  '.env.example',
];
const DEFAULT_BACKUPS = join(homedir(), 'Library', 'Application Support', 'HerAccess', 'backups');

function run(command, args, cwd, inherit = false) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    stdio: inherit ? 'inherit' : 'pipe',
  });
  if (result.error || result.status !== 0)
    throw new Error(
      `${command} ${args.join(' ')} failed. ${inherit ? 'Check the output above.' : (result.stderr || result.error?.message || '').trim()}`,
    );
  return (result.stdout || '').trim();
}

export function mergeConnection(existing, example) {
  const values = Object.fromEntries(
    example
      .split(/\r?\n/)
      .filter((line) => line.startsWith('VITE_'))
      .map((line) => {
        const at = line.indexOf('=');
        return [line.slice(0, at), line.slice(at + 1)];
      }),
  );
  if (
    !values.VITE_SUPABASE_URL?.startsWith('https://') ||
    !values.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')
  )
    throw new Error(
      'The update is missing its public database settings. No project files were changed.',
    );
  values.VITE_APP_MODE = 'database';
  const lines = existing
    .split(/\r?\n/)
    .filter(
      (line) =>
        !/^\s*(?:export\s+)?VITE_(APP_MODE|SUPABASE_URL|SUPABASE_PUBLISHABLE_KEY)\s*=/.test(line),
    );
  return `${lines.join('\n').trimEnd()}\n${Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')}\n`;
}

export function installConnected({ source, target, backupRoot = DEFAULT_BACKUPS, checks = true }) {
  source = realpathSync(source);
  target = realpathSync(target);
  if (source === target)
    throw new Error(
      'Choose your existing HerAccess project as the destination, not the downloaded update folder.',
    );
  for (const path of REQUIRED)
    if (!existsSync(join(source, path)))
      throw new Error(`The extracted update is incomplete: ${path}. No files were changed.`);
  const metadata = JSON.parse(readFileSync(join(target, 'package.json'), 'utf8'));
  if (metadata.name !== 'ctc-stock-reporting')
    throw new Error('This is not the HerAccess project folder. No files were changed.');
  run('git', ['rev-parse', '--show-toplevel'], target);
  for (const marker of ['MERGE_HEAD', 'rebase-merge', 'rebase-apply']) {
    const markerPath = run('git', ['rev-parse', '--git-path', marker], target);
    if (existsSync(resolve(target, markerPath)))
      throw new Error(
        'Finish the current Git merge or rebase before installing. No files were changed.',
      );
  }
  const example = readFileSync(join(source, '.env.example'), 'utf8');
  const envPath = join(target, '.env.local');
  const config = mergeConnection(existsSync(envPath) ? readFileSync(envPath, 'utf8') : '', example);
  const managed = MANAGED.filter((path) => existsSync(join(source, path)));
  mkdirSync(backupRoot, { recursive: true, mode: 0o700 });
  const backup = mkdtempSync(join(backupRoot, 'connected-'));
  for (const path of [...managed, '.env.local']) {
    if (existsSync(join(target, path)))
      cpSync(join(target, path), join(backup, path), { recursive: true });
  }
  const previousBranch = run('git', ['branch', '--show-current'], target);
  let branch = previousBranch;
  if (!previousBranch.startsWith('feature/database-connected')) {
    const branches = new Set(
      run('git', ['branch', '--format=%(refname:short)'], target).split('\n'),
    );
    branch = 'feature/database-connected';
    for (let n = 2; branches.has(branch); n += 1) branch = `feature/database-connected-${n}`;
    run('git', ['switch', '-c', branch], target);
  }
  console.log(`Previous files backed up to: ${backup}`);
  console.log(`Working branch: ${branch}`);
  for (const path of managed) cpSync(join(source, path), join(target, path), { recursive: true });
  writeFileSync(envPath, config, { mode: 0o600 });
  if (checks) {
    for (const args of [
      ['ci'],
      ['test'],
      ['run', 'test:installer'],
      ['run', 'typecheck'],
      ['run', 'build'],
      ['run', 'check:connection'],
    ])
      run('npm', args, target, true);
  }
  return { backup, branch };
}

export function main(source = resolve(dirname(fileURLToPath(import.meta.url)), '..')) {
  const target = process.argv[2];
  if (!target) {
    console.error('Provide the path to your existing HerAccess project folder.');
    process.exitCode = 1;
    return;
  }
  try {
    installConnected({ source, target });
    console.log('\nDatabase connection installed and checks passed.');
    console.log(`In your project terminal, run: npm run dev`);
    console.log('Open the Local URL printed by Vite. Add /staff for staff sign-in.');
    console.log(
      'Use your approved EMU email to request a sign-in code. WRC report emails remain off.',
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'The update could not be installed.');
    console.error('Stop here and share the error text. Existing backups have been kept.');
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
