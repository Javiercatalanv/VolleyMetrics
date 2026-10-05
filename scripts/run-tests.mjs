// Bundles each tests/*.test.ts through esbuild (so the @/ alias resolves) and
// runs it in Node. Pure-logic tests only: no React, no native modules.
import { build } from 'esbuild';
import { readdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = mkdtempSync(join(tmpdir(), 'letuny-tests-'));
const files = readdirSync('tests').filter((f) => f.endsWith('.test.ts')).sort();

let failed = 0;
for (const file of files) {
  const bundle = join(out, file.replace(/\.ts$/, '.mjs'));
  await build({
    entryPoints: [join('tests', file)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: bundle,
    alias: { '@': './src' },
    logLevel: 'error',
  });
  try {
    await import(pathToFileURL(bundle).href);
  } catch (error) {
    failed += 1;
    console.error(`\n✖ ${file}\n`, error instanceof Error ? error.message : error);
  }
}

console.log(failed === 0 ? `\n${files.length} test files passed.` : `\n${failed} test file(s) FAILED.`);
process.exit(failed === 0 ? 0 : 1);
