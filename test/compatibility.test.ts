import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Readable, Writable } from 'node:stream';
import { main } from '../src/main.js';
import { encodeSvg } from '../src/Document/SvgCodec.js';
import { decodeSvg } from './builtins.js';
import { createBuiltinRegistry } from '../src/Command/createBuiltinRegistry.js';
import { PluginHost } from '../src/Plugin/PluginHost.js';
import { BoxPlugin } from '../plugins/shape-box/BoxPlugin.js';
import type { DocumentStore } from '../src/Document/DocumentStore.js';

const fixture = readFileSync('doc/transcript/other.svg', 'utf8');
async function replay(
  run: typeof main,
  input: string,
  storage: DocumentStore,
  options: Parameters<typeof main>[3],
): Promise<string> {
  let output = '';
  const sink = new Writable({
    write(chunk, _encoding, callback) {
      output += chunk.toString();
      callback();
    },
  });
  await run(Readable.from([input]), sink, storage, options);
  return output;
}

test('disabled-extension basic/flowchart transcripts match the final tag byte-for-byte', async () => {
  // Materialize only baseline source in an ignored temporary directory; never alter Git refs.
  const directory = resolve(`.baseline-${randomUUID()}.tmp`);
  try {
    const files = execFileSync('git', ['ls-tree', '-r', '--name-only', 'final', 'src'], {
      encoding: 'utf8',
    })
      .trim()
      .split('\n');
    for (const file of files) {
      const target = join(directory, file);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, execFileSync('git', ['show', `final:${file}`]));
    }
    const baseline = (await import(pathToFileURL(join(directory, 'src/main.ts')).href)) as {
      main: typeof main;
    };
    const oldCodec = (await import(
      pathToFileURL(join(directory, 'src/Document/SvgCodec.ts')).href
    )) as typeof import('../src/Document/SvgCodec.js');
    const input =
      readFileSync('doc/transcript/cli-1.txt', 'utf8') +
      '\n' +
      readFileSync('examples/flowchart.txt', 'utf8');
    const old = await replay(
      baseline.main,
      input,
      { read: () => oldCodec.decodeSvg(fixture, createBuiltinRegistry()), save() {} },
      { builtinsOnly: true },
    );
    const current = await replay(
      main,
      input,
      { read: () => decodeSvg(fixture), save() {} },
      { builtinsOnly: true },
    );
    assert.equal(current, old);
  } finally {
    // Exact UUID path created above is inside the workspace; no user content is traversed.
    rmSync(directory, { recursive: true, force: true });
  }
});

test('basic and full box save/read sessions match across both assembly modes', async () => {
  for (const file of ['doc/transcript/cli-1.txt', 'doc/transcript/box.txt']) {
    const outputs: string[] = [];
    for (const options of [{}, { config: resolve('plugins.config.json') }]) {
      const registry = createBuiltinRegistry();
      const host = new PluginHost(registry, { read: () => [] }, '/fixture', assert.fail);
      await host.load(
        new BoxPlugin(),
        JSON.parse(readFileSync('plugins/shape-box/package.json', 'utf8')),
      );
      let saved = '';
      const storage: DocumentStore = {
        save(graph) {
          saved = encodeSvg(graph);
        },
        read(path) {
          return decodeSvg(path === 'other.svg' ? fixture : saved, registry);
        },
      };
      outputs.push(await replay(main, readFileSync(file, 'utf8'), storage, options));
      host.dispose();
    }
    assert.equal(outputs[0], outputs[1]);
  }
});
