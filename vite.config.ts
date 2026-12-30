import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import places from './src/data/birthplaces.json';
import destinations from './src/data/relocationCities.json';

// Use the canonical tuples (including identically named towns in other
// countries). Only the first 100 entries and atlas destinations go in the app.
const priorityNames = new Set([
  ...places.slice(0, 100).map(([name]) => name),
  ...destinations.map(({ name }) => name),
]);
const priorityPlaces = places.filter(([name]) => priorityNames.has(name));

export default defineConfig(({ isSsrBuild, isPreview }) => ({
  // The built site consists of real directories; in preview exercise them without masking unknown URLs.
  appType: isPreview ? 'mpa' : 'spa',
  plugins: [react()],
  define: { __PRIORITY_PLACES__: JSON.stringify(priorityPlaces) },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
    rollupOptions: {
      output: {
        // Only group the named modules. Shared engine code must stay available
        // to the form without pulling the lazy studio into the landing page.
        onlyExplicitManualChunks: true,
        // Replace URLs which may have a cached HTML fallback, including nested imports.
        ...(!isSsrBuild && {
          entryFileNames: 'assets/[name]-[hash:12].js',
          chunkFileNames: 'assets/[name]-[hash:12].js',
          assetFileNames: 'assets/[name]-[hash:12][extname]',
        }),
        manualChunks(id) {
          const normalizedId = id.replace(/\\/g, '/');
          // Keep the tree-shaken icons with React. Otherwise each shared icon
          // can become its own tiny blocking request on the first chart.
          if (
            normalizedId.includes('node_modules/lucide-react/') ||
            normalizedId.includes('node_modules/react-dom') ||
            normalizedId.includes('node_modules/react/') ||
            normalizedId.includes('node_modules/scheduler')
          ) {
            return 'react-vendor';
          }
          // These two panels mount together under one Suspense boundary.
          if (
            normalizedId.endsWith('/src/components/StudioHUD.tsx') ||
            normalizedId.endsWith('/src/components/PlaceDossier.tsx')
          ) {
            return 'studio';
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
