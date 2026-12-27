copilot-instructions.md
# Engineering Rules for Luxora

## Environment & Commands
- OS is Windows. Use PowerShell syntax only (do NOT use bash commands like `cat`, `head`, `tail`, `grep`, or `find`).
- Frontend lives in `Luxora/`, backend lives in `Luxora-server/`.

## Verification Before Claiming Done
- Never state a task is completed without actually running the relevant verification command and quoting its output summary.
- Frontend changes require `npm run build` in `Luxora/`.
- Backend changes require `npm test` in `Luxora-server/` (or explicitly flagging the exact test suite that failed/blocked).
- Never dismiss a failing test or tool error as "pre-existing" without proving it by running `git stash` or isolating the exact cause.

## API, Schema & Code Integrity
- Do not modify backend API contracts, routes, or Mongoose schemas without updating the corresponding frontend calls in `Luxora/src/api/api.js` and writing/updating integration tests.
- Do not leave dead links, hardcoded fallback data without real IDs, or unused imports.
- Always check `git status` and `git diff --stat` before finishing to ensure no stray files (like `build.log`) are committed.

## Reporting Format
At the end of every task, list strictly:
1. Files modified (with brief reason).
2. Commands run and their exact pass/fail result.
3. Unverified items, gaps, or assumptions.