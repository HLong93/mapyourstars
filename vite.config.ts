import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
    rollupOptions: {
      output: {
        // Replace URLs which may have a cached HTML fallback, including nested imports.
        ...(!isSsrBuild && {
          entryFileNames: 'assets/[name]-[hash:12].js',
          chunkFileNames: 'assets/[name]-[hash:12].js',
          assetFileNames: 'assets/[name]-[hash:12][extname]',
        }),
        manualChunks(id) {
          const normalizedId = id.replace(/\\/g, '/');
          if (
            normalizedId.includes('node_modules/react-dom') ||
            normalizedId.includes('node_modules/react/') ||
            normalizedId.includes('node_modules/scheduler')
          ) {
            return 'react-vendor';
          }
          if (normalizedId.includes('node_modules/three/')) {
            return 'three-vendor';
          }
          // The globe and non-3D charts share these tiny palettes. Deliver them
          // with the shared astronomy bundle, never behind the texture queue.
          if (
            normalizedId.includes('node_modules/astronomy-engine') ||
            normalizedId.endsWith('/src/data/planetPalettes.ts')
          ) {
            return 'astronomy';
          }
          if (normalizedId.includes('src/data/birthplaces.json')) {
            return 'birthplaces';
          }
          if (normalizedId.includes('src/data/worldLand.json')) {
            return 'world-land';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
}));
