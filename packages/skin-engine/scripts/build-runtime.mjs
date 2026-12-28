// Gói src/runtime thành một file chạy trong trình duyệt: dist/runtime/cms4vr.{js,css}
import { build } from 'esbuild'

await build({
  entryPoints: { cms4vr: 'src/runtime/index.ts' },
  outdir: 'dist/runtime',
  bundle: true,
  format: 'iife',
  target: ['es2020', 'safari15'],
  charset: 'utf8',
  legalComments: 'none',
  logLevel: 'warning',
})
