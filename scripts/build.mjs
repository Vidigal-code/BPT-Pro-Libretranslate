import { cp, rm } from 'node:fs/promises';
import { build } from 'esbuild';

const OUT_DIR = 'dist';
const STATIC_DIR = 'public';

await rm(OUT_DIR, { recursive: true, force: true });
await cp(STATIC_DIR, OUT_DIR, { recursive: true });

await build({
  entryPoints: {
    background: 'src/background/index.ts',
    content: 'src/content/index.ts',
    popup: 'src/popup/index.ts',
  },
  outdir: OUT_DIR,
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  minify: process.argv.includes('--minify'),
  logLevel: 'info',
});
