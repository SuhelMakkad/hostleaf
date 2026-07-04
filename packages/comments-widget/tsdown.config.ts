import { defineConfig } from 'tsdown';

// Production bundle: a single self-contained IIFE the site-server Worker will
// import as a Text module and serve at /__hostleaf/comments.js. Preact is
// bundled in (devDependency), so the output has zero runtime imports.
export default defineConfig({
  entry: { comments: 'src/index.ts' },
  format: ['iife'],
  platform: 'browser',
  target: 'es2020',
  minify: true,
  dts: false,
  clean: true,
  inputOptions: {
    transform: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  },
});
