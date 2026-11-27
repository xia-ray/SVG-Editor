import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Plugin manifests accompany their compiled entry points; preserve source package metadata.
const config = JSON.parse(readFileSync('plugins.config.json', 'utf8'));
for (const entry of config.plugins) {
  if (!entry.module.startsWith('./plugins/')) continue;
  const manifest = JSON.parse(readFileSync(join(entry.module, 'package.json'), 'utf8'));
  const output = join('dist', entry.module);
  mkdirSync(output, { recursive: true });
  writeFileSync(
    join(output, 'package.json'),
    JSON.stringify({ ...manifest, main: 'index.js' }, null, 2) + '\n',
  );
}
writeFileSync('dist/plugins.config.json', JSON.stringify(config, null, 2) + '\n');
// Retain the documented Phase 1 executable path after compiling independent packages.
writeFileSync(
  'dist/main.js',
  "export { main } from './src/main.js';\nimport { runCli } from './src/main.js';\nimport { pathToFileURL } from 'node:url';\nimport { resolve } from 'node:path';\nif (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await runCli();\n",
);
