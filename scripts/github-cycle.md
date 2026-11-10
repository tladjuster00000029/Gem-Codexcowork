# Reviewed GitHub changes

Write the design and record its Gemini2 review before editing code. Use the existing worker's Gemini1 fallback only when Gemini2 returns a verified quota error. Account, permission, and connection errors stop the review. A later change starts with a new design event and review. This command performs one check and never retries or invokes a model.

Use a dedicated `codex/` branch from the approved repository. Review the full staged diff and stage only the approved source and test files. Test the staged content in a clean checkout or verify the working tree matches the index before running tests. Record the resulting `git write-tree` hash as `tree` in the passing test event.

Keep the ledger and approval JSON private. The approval JSON contains `remote` (exact origin URL), `branch`, `tree` (tested tree hash), and `paths` (approved repository-relative paths). A change to any of these requires a fresh approval for the changed scope.

```
node scripts/github-cycle.mjs <repo-root> <private-ledger-json> <private-approval-json>
```

After the check passes, commit the staged changes. Verify the commit tree against the approved tree, then push that exact commit to the approved branch. Read the branch back with `git ls-remote` and record the request ID, branch, commit SHA and matching remote SHA in the private ledger. Publication and deployment follow their own approval flow.
