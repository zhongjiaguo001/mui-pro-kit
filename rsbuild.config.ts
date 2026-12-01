import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const disableHmr = process.env.DISABLE_HMR === 'true';
const srcAssetsDir = path.resolve(rootDir, 'src/assets');

export default defineConfig({
  plugins: [pluginReact()],
  source: {
    entry: {
      index: './src/main.tsx',
    },
  },
  html: {
    template: './index.html',
  },
  resolve: {
    dedupe: ['react', 'react-dom', '@emotion/react', '@emotion/styled'],
    alias: {
      '@': rootDir,
    },
  },
  output: {
    distPath: {
      root: 'dist-demo',
    },
    cleanDistPath: 'auto',
    ...(fs.existsSync(srcAssetsDir)
      ? {
          copy: [{ from: srcAssetsDir, to: 'src/assets' }],
        }
      : {}),
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  dev: {
    hmr: !disableHmr,
    liveReload: !disableHmr,
  },
});
