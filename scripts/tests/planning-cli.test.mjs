import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, linkSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, symlinkSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const scripts = join(repo, 'skills/planning-with-files-zh/scripts');

function fixture(t, content = '# 认证回归计划\n') {
  mkdirSync(join(repo, 'scripts/.skill-sync'), { recursive: true });
  const root = mkdtempSync(join(repo, 'scripts/.skill-sync/cli-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const plan = join(root, 'docs/.planning/regression');
  mkdirSync(plan, { recursive: true });
  writeFileSync(join(plan, 'task_plan.md'), content);
  return { root, plan };
}

function cli(root, name, args = [], planId = 'regression') {
  const powershell = name.endsWith('.ps1');
  return spawnSync(powershell ? 'pwsh' : 'sh', [
    ...(powershell ? ['-NoProfile', '-NonInteractive', '-File'] : []), join(scripts, name), ...args,
  ], {
    cwd: root, encoding: 'utf8', timeout: 10000,
    env: { ...process.env, PLAN_ID: planId, PLANNING_DISABLED: '' },
  });
}

function listedPhases(root, extension = 'sh') {
  const result = cli(root, 'set-active-plan.' + extension,
    extension === 'sh' ? ['--list', '--json'] : ['-List', '-Json']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return JSON.parse(result.stdout).candidates.find((p) => p.plan_id === 'regression').phases;
}

test('认证命令拒绝符号链接目标，且不改动链接指向的文件', (t) => {
  const { root, plan } = fixture(t);
  const sentinel = join(root, 'sentinel');
  writeFileSync(sentinel, 'keep me\n');
  symlinkSync(sentinel, join(plan, '.attestation'));
  const result = cli(root, 'attest-plan.sh');
  assert.equal(readFileSync(sentinel, 'utf8'), 'keep me\n');
  assert.notEqual(result.status, 0, result.stdout + result.stderr);
});

const hasPowerShell = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', 'exit 0'], { timeout: 10000 }).error?.code !== 'ENOENT';
const cases = [
  ['标题分隔符', '###\t 阶段 1：测试\n**状态：** complete\n', true],
  ['中文清单未勾选', '### 阶段 1：实现\n- [ ] 未验证\n**状态：** complete\n', false],
  ['英文标题与 CRLF/BOM', '\uFEFF### Phase 1: Verify\r\n- [ ] unverified\r\n**Status:** complete\r\n', false],
  ['真实嵌套待办', '### 阶段 1：验证\n- 验证事项\n  - [ ] 未完成\n**状态：** complete\n', false],
  ['HTML 注释隐藏的任务和阶段', '### 阶段 1：验证\n<!--\n### 阶段 99：隐藏\n- [ ] 隐藏任务\n**状态：** pending\n-->\n**状态：** complete <!-- **状态：** pending -->\n', true],
  ['引用与缩进代码中的示例', '### Phase 1: Verify\n**Status:** complete\n\n> - [ ] quoted example\n\n    - [ ] indented code\n', true],
  ['列表内围栏代码中的示例', '### 阶段 1：验证\n- [x] 已完成\n- 示例：\n  ```md\n  ### 阶段 99：示例\n  - [ ] 示例任务\n  **状态：** pending\n  ```\n**状态：** complete\n', true],
  ['大小写勾选均已完成', '### Phase 1: Verify\n- [x] first verified\n- [X] second verified\n**Status:** complete\n', true],
];

for (const extension of ['sh', 'ps1']) {
  for (const [name, content, complete] of cases) {
    test(extension + '：' + name, { skip: extension === 'ps1' && !hasPowerShell ? '本机未安装 pwsh' : false }, (t) => {
      const { root, plan } = fixture(t, content);
      const path = join(plan, 'task_plan.md');
      const report = cli(root, 'check-complete.' + extension, extension === 'sh' ? [path] : ['-PlanFile', path]);
      assert.equal(report.status, 0, report.stdout + report.stderr);
      assert.match(report.stdout, complete ? /ALL PHASES COMPLETE \(1\/1\)/ : /Task in progress \(0\/1 phases complete\)/);
      const validation = cli(root, 'check-complete.' + extension,
        extension === 'sh' ? ['--validate', path] : ['-Validate', '-PlanFile', path]);
      assert.equal(validation.status, 0, validation.stdout + validation.stderr);
      assert.deepEqual(listedPhases(root, extension), {
        status: 'parsed', total: 1, complete: complete ? 1 : 0, in_progress: complete ? 0 : 1, pending: 0,
      });
    });
  }
}

test('预先布置的旧临时路径不会被写入，正常认证仍可验证', (t) => {
  const { root, plan } = fixture(t);
  const sentinel = join(root, 'sentinel');
  writeFileSync(sentinel, 'keep me\n');
  const result = spawnSync('sh', ['-c',
    'ln -s "$2" "$1/.attestation.tmp.$$"; exec sh "$3"',
    'attestation-regression', plan, sentinel, join(scripts, 'attest-plan.sh')], {
    cwd: root, encoding: 'utf8', timeout: 10000,
    env: { ...process.env, PLAN_ID: 'regression', PLANNING_DISABLED: '' },
  });
  assert.equal(readFileSync(sentinel, 'utf8'), 'keep me\n');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const verification = cli(root, 'verify-plan.sh');
  assert.equal(verification.status, 0, verification.stdout + verification.stderr);
});

test('阶段标为 complete 但仍有未勾选任务时，完成报告与清单均视为进行中', (t) => {
  const { root, plan } = fixture(t, '### 阶段 1：实现\n- [ ] 尚未验证\n- **状态：** complete\n');
  const report = cli(root, 'check-complete.sh', [join(plan, 'task_plan.md')]);
  assert.equal(report.status, 0, report.stderr);
  assert.match(report.stdout, /Task in progress \(0\/1 phases complete\)/);
  assert.deepEqual(listedPhases(root), { status: 'parsed', total: 1, complete: 0, in_progress: 1, pending: 0 });
});

for (const ext of ['sh', 'ps1']) {
  test(ext + '：清单跳过链接到其他计划的文件', { skip: ext === 'ps1' && !hasPowerShell }, (t) => {
    const { root, plan } = fixture(t, '### Phase 1: Verify\n**Status:** complete\n');
    const alias = join(dirname(plan), 'linked-plan');
    mkdirSync(alias);
    symlinkSync(join(plan, 'task_plan.md'), join(alias, 'task_plan.md'));
    const result = cli(root, 'set-active-plan.' + ext, [ext === 'sh' ? '--list' : '-List']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /- regression/);
    assert.doesNotMatch(result.stdout, /linked-plan/);
  });
}

test('清除认证拒绝共享硬链接', (t) => {
  const { root, plan } = fixture(t);
  const file = join(plan, '.attestation');
  linkSync(join(plan, 'task_plan.md'), file);
  assert.equal(cli(root, 'attest-plan.sh', ['--clear']).status, 1);
  assert.ok(existsSync(file));
});

test('指针锁被占用时不覆盖其他选择或删除锁', (t) => {
  const { root, plan } = fixture(t);
  const pointer = join(dirname(plan), '.active_plan');
  writeFileSync(pointer, 'previous');
  writeFileSync(pointer + '.lock', 'another writer');
  const result = cli(root, 'set-active-plan.sh', ['regression']);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /active_plan.lock/);
  assert.equal(readFileSync(pointer, 'utf8'), 'previous');
  assert.equal(readFileSync(pointer + '.lock', 'utf8'), 'another writer');
});

test('切换、归档、恢复正确清理锁和旧指针', (t) => {
  const { root, plan } = fixture(t);
  const pointer = join(dirname(plan), '.active_plan');
  for (const args of [['regression'], ['--archive', 'regression', '--yes'], ['--restore', 'regression', '--yes']]) {
    const r = cli(root, 'set-active-plan.sh', args, '');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(existsSync(pointer + '.lock'), false);
    assert.equal(existsSync(pointer), args.length === 1);
    assert.equal(existsSync(plan), args[0] !== '--archive');
  }
});

test('初始化通过选择器写入指针并释放锁', (t) => {
  const { root, plan } = fixture(t);
  const result = cli(root, 'init-session.sh', ['sample'], '');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const pointer = join(dirname(plan), '.active_plan');
  assert.equal(existsSync(pointer + '.lock'), false);
  const id = readFileSync(pointer, 'utf8').trim();
  assert.match(id, /sample/);
  assert.ok(existsSync(join(dirname(plan), id, 'task_plan.md')));
});

test('PowerShell 解析器拒绝链接计划目录', { skip: !hasPowerShell }, (t) => {
  const { root, plan } = fixture(t);
  symlinkSync(plan, join(dirname(plan), 'alias'), 'dir');
  const result = cli(root, 'resolve-plan-dir.ps1', ['-PlanRoot', 'docs/.planning'], 'alias');
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /alias/);
  assert.match(result.stdout, /regression/);
});
