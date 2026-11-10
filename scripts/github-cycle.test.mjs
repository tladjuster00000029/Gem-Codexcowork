import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyCheckpoint } from './github-cycle.mjs';

const approval = { remote: 'https://github.com/example/project.git', branch: 'codex/change',
  tree: 'tested-tree', paths: ['scripts/change.mjs'] };
const events = [
  { stage: 'design', id: 'd' },
  { stage: 'review', id: 'r', designEventId: 'd', identityStatus: 'evidence-recorded' },
  { stage: 'application', id: 'a', reviewEventId: 'r' },
  { stage: 'test', id: 't', applicationEventId: 'a', result: 'pass', tree: approval.tree },
];
const git = ({ tree = approval.tree, paths = approval.paths, push = approval.remote } = {}) =>
  (...args) => ({
    branch: approval.branch,
    remote: args.includes('--push') ? push : approval.remote,
    diff: paths.join('\0'),
    'write-tree': tree,
  })[args[0]];

test('accepts the latest reviewed, tested and approved staged changes', () => {
  assert.equal(verifyCheckpoint(events, approval, git()).testEventId, 't');
});

test('requires fresh review and test evidence after a new design', () => {
  assert.throws(() => verifyCheckpoint([...events, { stage: 'design', id: 'new' }], approval, git()), /latest design/);
  assert.throws(() => verifyCheckpoint(events.slice(0, -1), approval, git()), /passing tests/);
});

test('rejects an unreviewed tree, unexpected destination or unrelated staged file', () => {
  assert.throws(() => verifyCheckpoint(events, approval, git({ tree: 'changed' })), /staged tree/);
  assert.throws(() => verifyCheckpoint(events, approval, git({ push: 'changed' })), /origin URLs/);
  assert.throws(() => verifyCheckpoint(events, approval, git({ paths: ['other.mjs'] })), /staged paths/);
});

test('blocks private files even when included in the path approval', () => {
  const paths = ['nested/.runtime/request.json'];
  assert.throws(() => verifyCheckpoint(events, { ...approval, paths }, git({ paths })), /private state/);
});
