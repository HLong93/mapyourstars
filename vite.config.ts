import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { parseRoute } from './src/lib/appRoutes';
import { isLocalizedDocument } from './src/seo/homeLocales';
import { injectSiteVersionAttr, resolveSiteVersionId } from './scripts/siteVersion.mjs';
import places from './src/data/birthplaces.json';
import destinations from './src/data/relocationCities.json';

const siteVersionId = resolveSiteVersionId();

// Use the canonical tuples (including identically named towns in other
// countries). Only the first 100 entries and atlas destinations go in the app.
const priorityNames = new Set([
  ...places.slice(0, 100).map(([name]) => name),
  ...destinations.map(({ name }) => name),
]);
const priorityPlaces = places.filter(([name]) => priorityNames.has(name));

export default defineConfig(({ isSsrBuild }) => ({
  // Preview must serve only the generated documents, just like Pages with
  // a top-level 404.html. In dev, use the template for known React pages only.
  appType: 'mpa',
  plugins: [react(), {
    name: 'mapyourstars-dev-pages',
    transformIndexHtml(html) {
      return injectSiteVersionAttr(html, siteVersionId);
    },
    configurePreviewServer(server) {
      // Match Pages' directory redirects for existing slashless atlas links.
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? '';
        const path = url.split('?')[0];
        if (!path.endsWith('/') && (parseRoute(path) || isLocalizedDocument(path) || path === '/privacy' || path === '/terms' || path === '/embed/line-glossary' || path === '/widgets/line-glossary')) {
          res.writeHead(308, { Location: `${path}/${url.slice(path.length)}` });
          res.end();
          return;
        }
        next();
      });
    },
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const path = req.url?.split('?')[0];
        if (path && (parseRoute(path) || isLocalizedDocument(path))) req.url = '/index.html';
        if (path === '/privacy/' || path === '/terms/' || path === '/embed/line-glossary/' || path === '/widgets/line-glossary/') req.url = path + 'index.html';
        next();
      });
    },
  }],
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
          if (normalizedId.includes('src/data/relocationCities.json')) {
            return 'relocation-cities';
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
