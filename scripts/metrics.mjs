import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { parsers } from 'prettier/plugins/typescript';
import { format } from 'prettier';

const [before = 'final', after = 'WORKTREE'] = process.argv.slice(2);
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const files = (ref) =>
  (ref === 'WORKTREE'
    ? git('ls-files', '--cached', '--others', '--exclude-standard')
    : git('ls-tree', '-r', '--name-only', ref)
  )
    .split('\n')
    .filter((path) => /^(src|plugins)\/.*\.ts$/.test(path));
const classify = (path) => {
  if (
    /^plugins\//.test(path) ||
    /\/(BuiltinCommands|CommandDefinition|BuiltinShapes|BuiltinShapeProvider)\.ts$/.test(path)
  )
    return 'plugin';
  if (/^src\/(Plugin\/|assemble\.ts$|main\.ts$)/.test(path)) return 'assembly';
  return 'core';
};
async function measure(ref) {
  const totals = Object.fromEntries(
    ['core', 'assembly', 'plugin'].map((category) => [
      category,
      { files: 0, lines: 0, complexity: 0 },
    ]),
  );
  const inventory = await Promise.all(
    [...new Set(files(ref))].sort().map(async (path) => {
      const source =
        ref === 'WORKTREE'
          ? readFileSync(path, 'utf8')
          : execFileSync('git', ['show', `${ref}:${path}`], { encoding: 'utf8' });
      const ast = await parsers.typescript.parse(source, { filepath: path });
      let complexity = 0;
      const classes = [];
      const visit = (node) => {
        if (node.type === 'ClassDeclaration' && node.id) classes.push(node.id.name);
        if (
          ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(
            node.type,
          ) &&
          node.body
        )
          complexity++;
        if (
          [
            'IfStatement',
            'ConditionalExpression',
            'ForStatement',
            'ForOfStatement',
            'ForInStatement',
            'WhileStatement',
            'DoWhileStatement',
            'CatchClause',
            'LogicalExpression',
          ].includes(node.type)
        )
          complexity++;
        if (node.type === 'SwitchCase' && node.test) complexity++;
        for (const [key, value] of Object.entries(node)) {
          if (['comments', 'tokens', 'loc', 'range'].includes(key)) continue;
          if (Array.isArray(value))
            value.forEach((child) => {
              if (child && typeof child.type === 'string') visit(child);
            });
          else if (value && typeof value.type === 'string') visit(value);
        }
      };
      visit(ast);
      const category = classify(path);
      const lines = source.trimEnd().split(/\r?\n/).length;
      totals[category].files++;
      totals[category].lines += lines;
      totals[category].complexity += complexity;
      return {
        path,
        category,
        lines,
        complexity,
        responsibility:
          classes.join(', ') || `${path.split('/').slice(0, -1).join('/')} functions / contracts`,
      };
    }),
  );
  return {
    ref,
    commit:
      ref === 'WORKTREE' ? git('rev-parse', 'HEAD') + ' + working changes' : git('rev-parse', ref),
    totals,
    inventory,
  };
}
const [baseline, current] = await Promise.all([measure(before), measure(after)]);
const report = {
  method:
    'Physical source lines, excluding trailing blank lines. Complexity: one per implemented function plus branch/loop/catch/conditional/logical operator; TypeScript ESTree parser bundled with Prettier, same policy for both revisions. CLI src and plugin packages only; excludes tests, VSCode, dependencies and generated output.',
  baseline,
  current,
};
mkdirSync('docs/metrics', { recursive: true });
writeFileSync('docs/metrics/cli.json', JSON.stringify(report, null, 2) + '\n');
const rows = Object.keys(current.totals).map((category) => {
  const a = baseline.totals[category],
    b = current.totals[category];
  return `| ${category} | ${a.lines} | ${b.lines} | ${b.lines - a.lines} | ${a.complexity} | ${b.complexity} | ${b.complexity - a.complexity} |`;
});
writeFileSync(
  'docs/metrics/README.md',
  `# Generated CLI metrics\n\nComparison: ${before} → ${after}.\n\n${report.method}\n\nThe WORKTREE report is provisional; after the final submission commit/tag exists, run \`npm run metrics -- final p2\` for the required historical comparison. This script never creates or moves tags.\n\nClassification: src/main.ts, src/assemble.ts and src/Plugin are assembly; independent plugins and built-in provider/command-registration implementations are plugin code; other src files are core. Per-file responsibilities and metrics are in [cli.json](cli.json).\n\n| Category | Before LOC | After LOC | LOC delta | Before complexity | After complexity | Complexity delta |\n| --- | ---: | ---: | ---: | ---: | ---: | ---: |\n${rows.join('\n')}\n\nVSCode source is listed separately under extensions/svg-tools and excluded from every CLI total.\n`,
);
console.log(`Generated docs/metrics for ${before} -> ${after}`);

writeFileSync(
  'docs/metrics/README.md',
  await format(readFileSync('docs/metrics/README.md', 'utf8'), {
    parser: 'markdown',
    printWidth: 100,
  }),
);
