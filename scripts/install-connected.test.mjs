import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { installConnected, mergeConnection } from './install-connected.mjs';

const example =
  'VITE_APP_MODE=database\nVITE_SUPABASE_URL=https://example.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test\n';
test('replaces stale connection settings, removes duplicates and preserves unrelated private settings', () => {
  const old =
    'PRIVATE_SETTING=keep-private\nVITE_APP_MODE=demo\nVITE_SUPABASE_URL=https://old.supabase.co\nVITE_APP_MODE=demo\n';
  const merged = mergeConnection(old, example);
  assert.equal(merged.match(/VITE_APP_MODE=/g).length, 1);
  assert.ok(merged.includes('PRIVATE_SETTING=keep-private'));
  assert.ok(merged.includes('VITE_APP_MODE=database'));
  assert.ok(!merged.includes('old.supabase.co'));
});
test('rejects secret keys before altering a project', () => {
  assert.throws(
    () => mergeConnection('', example.replace('sb_publishable_test', 'sb_secret_private')),
    /public database settings/,
  );
});
function scenario(run) {
  const root = mkdtempSync(join(tmpdir(), 'heraccess-installer-'));
  const source = join(root, 'update');
  const target = join(root, 'project');
  for (const path of [source, target]) mkdirSync(join(path, 'src', 'staff'), { recursive: true });
  mkdirSync(join(source, 'src', 'student'));
  for (const path of ['src/staff/WrcStaffAccess.tsx', 'src/student/ConnectedStudentPage.tsx'])
    writeFileSync(join(source, path), 'new source');
  writeFileSync(join(source, '.env.example'), example);
  writeFileSync(join(source, 'package.json'), '{"name":"ctc-stock-reporting"}');
  writeFileSync(join(source, 'package-lock.json'), '{}');
  writeFileSync(join(target, 'package.json'), '{"name":"ctc-stock-reporting","version":"old"}');
  writeFileSync(join(target, '.env.local'), 'PRIVATE_SETTING=keep-private\nVITE_APP_MODE=demo\n');
  writeFileSync(join(target, 'src', 'staff', 'WrcStaffAccess.tsx'), 'previous source');
  assert.equal(spawnSync('git', ['init', '-b', 'main'], { cwd: target }).status, 0);
  try {
    run({ root, source, target, backupRoot: join(root, 'backups'), checks: false });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
test('backs up the source and environment, preserves Git, and configures a real connection', () => {
  scenario((options) => {
    const result = installConnected(options);
    assert.equal(
      readFileSync(join(result.backup, 'src/staff/WrcStaffAccess.tsx'), 'utf8'),
      'previous source',
    );
    assert.ok(
      readFileSync(join(result.backup, '.env.local'), 'utf8').includes(
        'PRIVATE_SETTING=keep-private',
      ),
    );
    assert.equal(
      readFileSync(join(options.target, 'src/staff/WrcStaffAccess.tsx'), 'utf8'),
      'new source',
    );
    assert.ok(
      readFileSync(join(options.target, '.env.local'), 'utf8').includes('VITE_APP_MODE=database'),
    );
    assert.ok(existsSync(join(options.target, '.git')));
    assert.equal(result.branch, 'feature/database-connected');
  });
});
test('an incomplete download leaves existing source and environment intact', () => {
  scenario((options) => {
    rmSync(join(options.source, 'package-lock.json'));
    assert.throws(() => installConnected(options), /incomplete/);
    assert.equal(
      readFileSync(join(options.target, 'src/staff/WrcStaffAccess.tsx'), 'utf8'),
      'previous source',
    );
    assert.ok(
      readFileSync(join(options.target, '.env.local'), 'utf8').includes('VITE_APP_MODE=demo'),
    );
  });
});
test('refuses an unrelated project without modifying it', () => {
  scenario((options) => {
    writeFileSync(join(options.target, 'package.json'), '{"name":"other-project"}');
    assert.throws(() => installConnected(options), /not the HerAccess/);
    assert.equal(
      readFileSync(join(options.target, 'src/staff/WrcStaffAccess.tsx'), 'utf8'),
      'previous source',
    );
  });
});
