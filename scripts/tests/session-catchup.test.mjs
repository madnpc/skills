import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, symlinkSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const script = join(repo, 'skills/planning-with-files-zh/scripts/session-catchup.py');
const marker = 'SYNTHETIC_REPLAY_MARKER_not_real_user_history';
// Isolate the fallback home through the filesystem boundary, without changing HOME.
const runner = `
import runpy, sys
from pathlib import Path
from unittest.mock import patch
fallback_home, script, *args = sys.argv[1:]
sys.argv = [script, *args]
with patch.object(Path, 'home', return_value=Path(fallback_home)):
    runpy.run_path(script, run_name='__main__')
`;

function fixture(t, configValue, foreign = false, setup = () => {}) {
  const temp = join(repo, 'scripts/.skill-sync');
  mkdirSync(temp, { recursive: true });
  const root = mkdtempSync(join(temp, 'catchup-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = join(root, 'project');
  mkdirSync(project);
  writeFileSync(join(project, 'task_plan.md'), '# Synthetic plan\n');
  const fallback = join(root, 'fallback');
  const config = configValue === 'custom' ? join(root, 'custom-config') : configValue;
  const base = config || join(fallback, '.claude');
  const store = join(base, 'projects', project.replace(/[^A-Za-z0-9_-]/g, '-'));
  mkdirSync(store, { recursive: true });
  const cwd = foreign ? join(root, 'other-project') : project;
  const records = [
    { type: 'assistant', cwd, padding: 'x'.repeat(6000), message: { content: [
      { type: 'tool_use', name: 'Write', input: { file_path: join(project, 'task_plan.md') } },
    ] } },
    { type: 'user', cwd, message: { content: marker } },
  ];
  setup(project, records);
  writeFileSync(join(store, 'synthetic-session.jsonl'), records.map(JSON.stringify).join('\n') + '\n');
  const env = { ...process.env, CODEX_SESSIONS_DIR: join(root, 'empty'), XDG_DATA_HOME: join(root, 'xdg') };
  if (config === undefined) delete env.CLAUDE_CONFIG_DIR;
  else env.CLAUDE_CONFIG_DIR = config;
  return (args = [], expected = 0, runtime = 'claude') => {
    if (args.length && runtime) args = [...args, '--runtime', runtime];
    const result = spawnSync('python3', ['-B', '-c', runner, fallback, script, ...args, project], {
      cwd: project, env, encoding: 'utf8', timeout: 10000,
    });
    assert.equal(result.status, expected, result.stdout + result.stderr);
    return result.stdout + result.stderr;
  };
}

test('自定义配置目录支持显式元数据读取，且不泄露摘录和路径', (t) => {
  const output = fixture(t, 'custom')(['--metadata']);
  assert.match(output, /未同步条目数：1/);
  assert.ok(!output.includes(marker));
  assert.ok(!output.includes('synthetic-session'));
  assert.ok(!output.includes('catchup-test-'));
});

for (const config of ['', undefined]) {
  test(config === '' ? '空配置变量回退到默认目录' : '未设置配置变量回退到默认目录', (t) => {
    assert.match(fixture(t, config)(['--metadata']), /未同步条目数：1/);
  });
}

test('默认模式保持静默，只有显式重放才显示合成摘录', (t) => {
  const run = fixture(t, 'custom');
  assert.equal(run(), '');
  assert.match(run(['--replay']), new RegExp(marker));
});

test('自定义目录中的跨项目记录仍被隔离', (t) => {
  const run = fixture(t, 'custom', true);
  assert.equal(run(['--metadata']), '');
  const output = run(['--replay']);
  assert.match(output, /已跳过会话恢复/);
  assert.ok(!output.includes(marker));
  assert.ok(!output.includes('catchup-test-'));
});

test('冲突的历史模式按任意顺序均拒绝', (t) => {
  const run = fixture(t, 'custom');
  for (const args of [['--metadata', '--replay'], ['--replay', '--no-history']]) {
    assert.match(run(args, 1), /只能选择一种会话历史模式/);
  }
});

for (const cwd of ['.', '', null, 'bad\0path']) {
  test('拒绝无效首个 cwd ' + JSON.stringify(cwd), (t) => {
    const run = fixture(t, 'custom', false, (_, records) => { records[0].cwd = cwd; });
    assert.equal(run(['--metadata']), '');
    assert.ok(!run(['--replay']).includes(marker));
  });
}

test('仅真实计划允许恢复，重放不附带执行建议', (t) => {
  let file;
  const run = fixture(t, 'custom', false, (project) => {
    file = join(project, 'docs/.planning/demo/task_plan.md');
    mkdirSync(dirname(file), { recursive: true });
    renameSync(join(project, 'task_plan.md'), file);
  });
  const replay = run(['--replay']);
  assert.match(replay, new RegExp(marker));
  assert.doesNotMatch(replay, /--- 建议 ---/);
  renameSync(file, file + '.bak');
  symlinkSync(file + '.bak', file);
  assert.equal(run(['--metadata']), '');
});

test('来源不明确时拒绝猜测，空来源不回退', (t) => {
  const run = fixture(t, 'custom');
  assert.match(run(['--metadata'], 1, null), /请选择 --runtime/);
  assert.match(run(['--runtime', 'claude'], 1, null), /必须与/);
  assert.equal(run(['--replay'], 0, 'codex'), '');
  assert.equal(run(['--metadata'], 0, 'opencode'), '');
});

test('重放脱敏且总量受限，保留完整边界', (t) => {
  const run = fixture(t, 'custom', false, (_, records) => {
    for (let i = 0; i < 110; i++) records.push({ ...records[1], message: { content: '测'.repeat(300) } });
    records.push({ ...records[1], message: { content: 'token=synthetic_private_value' } });
  });
  const output = run(['--replay']);
  assert.match(output, /\[redacted\]/);
  assert.doesNotMatch(output, /synthetic_private_value/);
  assert.ok(Buffer.byteLength(output) <= 32768);
  assert.equal(output.match(/BEGIN-PWF-DATA/g).length, output.match(/END-PWF-DATA/g).length);
});

test('超出头部读取限制的身份信息无效', (t) => {
  const run = fixture(t, 'custom', false, (_, records) => {
    records.unshift({ padding: 'x'.repeat(262144) });
  });
  assert.equal(run(['--metadata']), '');
});
