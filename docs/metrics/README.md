# Generated CLI metrics

Comparison: final → WORKTREE.

Physical source lines, excluding trailing blank lines. Complexity: one per implemented function plus branch/loop/catch/conditional/logical operator; TypeScript ESTree parser bundled with Prettier, same policy for both revisions. CLI src and plugin packages only; excludes tests, VSCode, dependencies and generated output.

The WORKTREE report is provisional; after the final submission commit/tag exists, run `npm run metrics -- final p2` for the required historical comparison. This script never creates or moves tags.

Classification: src/main.ts, src/assemble.ts and src/Plugin are assembly; independent plugins and built-in provider/command-registration implementations are plugin code; other src files are core. Per-file responsibilities and metrics are in [cli.json](cli.json).

| Category | Before LOC | After LOC | LOC delta | Before complexity | After complexity | Complexity delta |
| -------- | ---------: | --------: | --------: | ----------------: | ---------------: | ---------------: |
| core     |       2046 |      2448 |       402 |               536 |              624 |               88 |
| assembly |         38 |       316 |       278 |                 7 |               91 |               84 |
| plugin   |          0 |       631 |       631 |                 0 |              140 |              140 |

VSCode source is listed separately under extensions/svg-tools and excluded from every CLI total.
