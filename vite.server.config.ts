import { defineConfig } from 'vite';

/** Bundel server room jadi satu berkas tanpa node_modules, agar pemasangan di VPS cukup menyalin satu berkas. */
export default defineConfig({
  build: {
    ssr: 'server/index.ts',
    outDir: 'dist-server',
    target: 'node20',
    rollupOptions: { output: { entryFileNames: 'server.mjs' } },
  },
  ssr: { noExternal: true, external: ['bufferutil', 'utf-8-validate'] },
  publicDir: false,
});
