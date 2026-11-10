import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

export function verifyCheckpoint(events, approval, git) {
  const latest = stage => events.findLast(event => event.stage === stage);
  const design = latest('design');
  const review = latest('review');
  const application = latest('application');
  const test = latest('test');
  requireCondition(design && review?.designEventId === design.id &&
    review.identityStatus === 'evidence-recorded' &&
    application?.reviewEventId === review.id && test?.applicationEventId === application.id &&
    test.result === 'pass', 'The latest design requires an account-verified review and passing tests.');

  const { remote, branch, tree, paths } = approval;
  requireCondition(/^codex\/[\w/-]+$/.test(branch) &&
    git('branch', '--show-current').trim() === branch &&
    git('remote', 'get-url', 'origin').trim() === remote &&
    git('remote', 'get-url', '--push', '--all', 'origin').trim() === remote,
  'The branch and both origin URLs must match the approval.');

  const staged = git('diff', '--cached', '--no-renames', '--name-only', '-z').split('\0').filter(Boolean).sort();
  requireCondition(Array.isArray(paths) && staged.length > 0 &&
    JSON.stringify(staged) === JSON.stringify([...paths].sort()) &&
    staged.every(path => !/(^|\/)(\.runtime|\.approval-local|\.env(?:\.[^/]*)?)(\/|$)/i.test(path)),
  'The staged paths must match the approved source files and exclude private state.');
  requireCondition(tree && test.tree === tree && git('write-tree').trim() === tree,
    'The staged tree must match the tested and approved tree.');
  return { designEventId: design.id, testEventId: test.id, branch, remote, tree, paths: staged };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [repository, ledgerFile, approvalFile] = process.argv.slice(2);
    const git = (...args) => execFileSync('git', args, { cwd: repository, encoding: 'utf8' });
    requireCondition(realpathSync(repository) === realpathSync(git('rev-parse', '--show-toplevel').trim()),
      'Use the repository root.');
    const read = path => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
    console.log(JSON.stringify(verifyCheckpoint(read(ledgerFile).events, read(approvalFile), git)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
