import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const name of ['grill-me', 'grill-with-docs', 'handoff']) {
  test(`${name} 在两个客户端均仅允许显式调用`, () => {
    const dir = new URL(`../../skills/${name}/`, import.meta.url);
    const read = file => readFileSync(new URL(file, dir), 'utf8').replaceAll('\r\n', '\n');
    const header = read('SKILL.md').match(/^---\n([\s\S]*?)\n---$/m)?.[1];
    assert.match(header, /^disable-model-invocation:[ \t]+true[ \t]*$/m);
    const policy = read('agents/openai.yaml').match(/^policy:\n((?:[ \t]+.*(?:\n|$))+)/m)?.[1];
    assert.match(policy, /^[ \t]+allow_implicit_invocation:[ \t]+false[ \t]*$/m);
  });
}
