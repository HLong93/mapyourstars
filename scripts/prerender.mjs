import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { VERSION_ID_RE, injectSiteVersionAttr, resolveSiteVersionId } from './siteVersion.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const SSR_DIR = path.join(ROOT_DIR, 'dist-ssr');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const BANNED_COMPLIANCE_TERMS = [
  'Paddle',
  'Lemon Squeezy',
  'AstroClick',
  'ASTRO*CARTO*GRAPHY',
  'Swiss Ephemeris',
  'psychic',
  'fortune-telling',
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/<\/script/gi, '<\\/script');
}

function socialTags(tags) {
  return Object.entries(tags).map(([key, value]) => {
    const attr = key.startsWith('og:') ? 'property' : 'name';
    return `    <meta ${attr}="${key}" content="${escapeAttr(value)}" />`;
  }).join('\n');
}
function stripExternalGoogleFonts(html) {
  return html
    .replace(/\s*<link[^>]+href="https:\/\/fonts\.googleapis\.com[^"]*"[^>]*>\s*/gi, '\n')
    .replace(/\s*<link[^>]+href="https:\/\/fonts\.gstatic\.com[^"]*"[^>]*>\s*/gi, '\n')
    .replace(/\s*<noscript>\s*<\/noscript>\s*/gi, '\n');
}

function injectHeadMeta(templateHtml, meta, canonicalHref, tags, versionId) {
  let out = templateHtml.replace(/<html lang="[^"]+"/, `<html lang="${escapeAttr(meta.htmlLang ?? meta.lang ?? 'en')}"`);
  out = injectSiteVersionAttr(out, versionId);

  // HLO-548: Zero external Google Fonts on /de/ (strict German ePrivacy / LG Muenchen compliance)
  if (meta.lang === 'de') {
    out = stripExternalGoogleFonts(out);
  }

  // Replace <title>
  out = out.replace(
    /<title>[\s\S]*?<\/title>/i,
    () => `<title>${escapeHtml(meta.title)}</title>`,
  );

  // Replace <meta name="description" ...>
  out = out.replace(
    /<meta\s+name="description"[\s\S]*?\/?>/i,
    () => `<meta name="description" content="${escapeAttr(meta.description)}" />`,
  );

  const links = [
    `<link rel="canonical" href="${escapeAttr(canonicalHref)}" />`,
    ...(meta.alternates ?? []).map(({ hreflang, href }) =>
      `<link rel="alternate" hreflang="${escapeAttr(hreflang)}" href="${escapeAttr(href)}" />`),
  ];
  out = out.replace(/<link\s+rel="canonical"[\s\S]*?\/?>/i, () => links.join('\n    '));

  // Replace development defaults with the same tags used on client navigation.
  out = out.replace(/\s*<meta\s+(?:property="og:|name="twitter:)[^>]*>/gi, '');
  out = out.replace('</head>', () => `${socialTags(tags)}\n  </head>`);

  // Strip existing JSON-LD scripts and inject route-specific JSON-LD scripts before </head>
  out = out.replace(
    /\s*<!--\s*Structured Data:[\s\S]*?-->\s*/gi,
    '\n',
  );
  out = out.replace(
    /\s*<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>\s*/gi,
    '\n',
  );

  const jsonLdScripts = (meta.jsonLd ?? [])
    .map((schema) => `    <script type="application/ld+json">${safeJsonLd(schema)}</script>`)
    .join('\n');

  out = out.replace(
    /<\/head>/i,
    () => `${jsonLdScripts}\n  </head>`,
  );

  return out;
}

function injectRootHtml(templateHtml, appHtml) {
  const rootRe = /<div\s+id="root"\s*>[\s\S]*?<\/div>/i;
  if (!rootRe.test(templateHtml)) {
    throw new Error('Template HTML is missing <div id="root"></div>');
  }
  return templateHtml.replace(rootRe, () => `<div id="root">${appHtml}</div>`);
}

// Defer globe chunks off the initial mobile critical path; only keep the
// high-priority stylesheet preload and main module script priority hint.
function preloadGlobe(html) {
  // The static home page has its own inline styles. Fetch the interactive
  // stylesheet immediately, without making first paint wait for it.
  const sheet = html.match(/<link rel="stylesheet" crossorigin href="(\/assets\/index-[^"]+\.css)">/);
  if (!sheet) throw new Error('Missing home page stylesheet');
  const styleHint = '<link rel="preload" as="style" crossorigin fetchpriority="high" data-app-styles href="' + sheet[1] + '">';
  return html
    .replace(sheet[0], '')
    .replace(/<meta charset=[^>]*>/i, (charset) => charset + '\n    ' + styleHint)
    .replace('<script type="module" crossorigin', '<script type="module" fetchpriority="high" crossorigin');
}

function buildSitemapXml(routes) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];
  for (const route of routes) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeHtml(route.canonical)}</loc>`);
    for (const { hreflang, href } of route.alternates ?? []) {
      lines.push(`    <xhtml:link rel="alternate" hreflang="${escapeAttr(hreflang)}" href="${escapeAttr(href)}" />`);
    }
    lines.push(`    <lastmod>${escapeHtml(route.lastmod)}</lastmod>`);
    lines.push(`    <changefreq>${escapeHtml(route.changefreq)}</changefreq>`);
    lines.push(`    <priority>${escapeHtml(route.priority)}</priority>`);
    lines.push('  </url>');
  }
  lines.push('</urlset>');
  lines.push('');
  return lines.join('\n');
}

// Keep clipboard access on the publisher page and framing on the card only.
// Hash the built documents after HTML newline normalization; replace the atlas CSP.
function writeGlossaryHeaders() {
  writeDocumentHeaders('/embed/line-glossary/', {
    frames: "frame-ancestors *; sandbox allow-scripts; frame-src 'none'",
    clipboard: '()', robots: 'noindex, nofollow',
  });
  writeDocumentHeaders('/widgets/line-glossary/', {
    frames: "frame-ancestors 'none'; frame-src 'self'",
    clipboard: '(self)', robots: 'noindex, follow',
  });
}

function writeDocumentHeaders(route, { frames, clipboard, robots }) {
  const html = fs.readFileSync(path.join(DIST_DIR, route, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
  const hash = (tag) => {
    const matches = [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))];
    if (matches.length !== 1) throw new Error(`Expected one inline ${tag} in ${route}`);
    return `'sha256-${createHash('sha256').update(matches[0][1]).digest('base64')}'`;
  };
  fs.appendFileSync(path.join(DIST_DIR, '_headers'), `
${route}
  ! Content-Security-Policy
  Content-Security-Policy: default-src 'none'; ${frames}; script-src ${hash('script')}; style-src ${hash('style')}; connect-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), clipboard-read=(), clipboard-write=${clipboard}
  X-Robots-Tag: ${robots}
  Cache-Control: public, max-age=300
`);
}

function scanDistForForbiddenFiles(dir) {
  const forbidden = [];
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isSymbolicLink()) {
        forbidden.push(`symlink: ${fullPath}`);
        continue;
      }
      if (entry.isDirectory()) {
        stack.push(fullPath);
        continue;
      }
      if (
        entry.name.endsWith('.map') ||
        entry.name === '_worker.js' ||
        entry.name.startsWith('.env') ||
        entry.name.endsWith('.pem') ||
        entry.name.endsWith('.key')
      ) {
        forbidden.push(`forbidden file: ${fullPath}`);
      }
    }
  }
  return forbidden;
}

async function main() {
  const templatePath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Missing client build template at ${templatePath}`);
  }

  const ssrEntryPath = path.join(SSR_DIR, 'entry-server.js');
  if (!fs.existsSync(ssrEntryPath)) {
    throw new Error(`Missing SSR bundle at ${ssrEntryPath}`);
  }

  const templateHtml = fs.readFileSync(templatePath, 'utf8');
  const mainAssetMatch = templateHtml.match(/\/assets\/index-[^"]+\.js/);
  if (!mainAssetMatch) {
    throw new Error('Client dist/index.html is missing /assets/index-*.js script tag');
  }

  const ssrModule = await import(pathToFileURL(ssrEntryPath).href);
  const { renderRoute, ROUTES_MANIFEST, socialMeta, SITE_ORIGIN } = ssrModule;
  if (typeof renderRoute !== 'function' || !Array.isArray(ROUTES_MANIFEST)) {
    throw new Error('dist-ssr/entry-server.js must export renderRoute and ROUTES_MANIFEST');
  }

  const siteVersionId = resolveSiteVersionId();
  const rows = [];
  const errors = [];

  for (const route of ROUTES_MANIFEST) {
    const { html, meta } = renderRoute(route.path);
    const canonicalHref = meta.canonical;
    const servedPath = route.path === '/' ? '/' : route.path + '/';
    if (new URL(canonicalHref).pathname !== servedPath) {
      errors.push(`${route.path}: canonical must match the public directory`);
    }
    // Only normalize links to published pages. Keep file paths, fragments
    // and atlas query parameters intact.
    const linkedHtml = html.replace(/href="(\/[a-z0-9\/-]+)([?#][^"]*)?"/g, (attr, path, tail) => {
      const target = ROUTES_MANIFEST.find(entry => entry.path === path);
      return target ? `href="${new URL(target.canonical).pathname}${tail ?? ''}"` : attr;
    });
    const withHead = injectHeadMeta(templateHtml, meta, canonicalHref, socialMeta(meta), siteVersionId);
    const finalHtml = injectRootHtml(route.path === '/' ? preloadGlobe(withHead) : withHead, linkedHtml);

    const outPath =
      route.path === '/'
        ? path.join(DIST_DIR, 'index.html')
        : path.join(DIST_DIR, route.path.replace(/^\/+/, ''), 'index.html');

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, finalHtml, 'utf8');

    // Per-route strict checks
    const hasH1 = (finalHtml.match(/<h1[\s>]/gi) ?? []).length === 1;
    const hasTitle = finalHtml.includes(`<title>${escapeHtml(meta.title)}</title>`);
    const hasCanonical = finalHtml.includes(`rel="canonical" href="${escapeAttr(canonicalHref)}"`);
    const schemaCount = (finalHtml.match(/type="application\/ld\+json"/gi) ?? []).length;
    const hasBrand = finalHtml.includes('MapYourStars');
    const hasViteMainJs = /\/assets\/index-[^"]+\.js/.test(finalHtml);
    const pullsThreeVendor = /three-vendor/i.test(finalHtml);

    if (meta.kind === 'angle-guide' || meta.kind === 'scenario-guide') {
      const { planet, angle } = meta.scenarioGuide ?? meta.angleGuide;
      if (!linkedHtml.includes(`href="/?planet=${planet}&amp;angle=${angle}"`)) {
        errors.push(`${route.path}: missing single-angle globe link in static HTML`);
      }
    }
    if (route.path === '/' && !finalHtml.includes('data-app-styles')) {
      errors.push('Home page is missing its stylesheet hint');
    }
    if (!hasH1) errors.push(`${route.path}: expected exactly one <h1>`);
    if (!hasTitle) errors.push(`${route.path}: missing expected <title>`);
    if (!hasCanonical) errors.push(`${route.path}: missing canonical ${canonicalHref}`);
    if (schemaCount < 1) errors.push(`${route.path}: missing application/ld+json`);
    if (!hasBrand) errors.push(`${route.path}: missing MapYourStars brand string`);
    if (!hasViteMainJs) errors.push(`${route.path}: missing /assets/index-*.js tag`);
    if (route.path !== '/' && pullsThreeVendor) {
      errors.push(`${route.path}: SEO page HTML references three-vendor`);
    }
    if (meta.lang === 'de' && /fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(finalHtml)) {
      errors.push(`${route.path}: /de/ must not reference external Google Fonts (HLO-548)`);
    }
    const versionMatch = finalHtml.match(/<html\b[^>]*\bdata-shipsite-version-id="([^"]+)"/i);
    if (!versionMatch || !VERSION_ID_RE.test(versionMatch[1])) {
      errors.push(`${route.path}: missing valid data-shipsite-version-id attribute`);
    }

    // Allow only the full product name, in the sourced, independent comparison.
    const nominativeUse = route.path === '/vs-astro-com' &&
      finalHtml.includes('href="https://www.astro.com/cgi/aclch.cgi?btyp=acm"') &&
      finalHtml.includes('not affiliated with, sponsored by or endorsed by Astrodienst');
    const lowerHtml = (nominativeUse
      ? finalHtml.replace(/\bAstroClick Travel\b/g, '')
      : finalHtml).toLowerCase();
    for (const term of BANNED_COMPLIANCE_TERMS) {
      if (lowerHtml.includes(term.toLowerCase())) {
        errors.push(`${route.path}: banned compliance term detected (${term})`);
      }
    }

    const bytes = Buffer.byteLength(finalHtml, 'utf8');
    rows.push({
      route: route.path,
      file: path.relative(ROOT_DIR, outPath).replace(/\\/g, '/'),
      sizeKb: (bytes / 1024).toFixed(1),
      h1: hasH1 ? 'OK' : 'FAIL',
      schemas: schemaCount,
    });
  }

  // Legal documents ship separately from the atlas and stay out of its sitemap.
  const legal = {
    '/privacy/': 'How MapYourStars handles chart data, browser storage, checkout and optional analytics.',
    '/terms/': 'Read the MapYourStars terms for using the atlas, buying digital reports and requesting refunds.',
  };
  for (const [pathname, description] of Object.entries(legal)) {
    const file = path.join(DIST_DIR, pathname, 'index.html');
    const html = fs.readFileSync(file, 'utf8');
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    if (!title) throw new Error(`Missing title for ${pathname}`);
    const canonical = SITE_ORIGIN + pathname;
    const tags = socialMeta({ title, description, canonical, ogType: 'website' });
    fs.writeFileSync(file, html.replace('</title>', () => `</title>\n    <link rel="canonical" href="${canonical}" />\n    <meta name="description" content="${escapeAttr(description)}" />\n${socialTags(tags)}\n`));
  }

  // Generate identical sitemap.xml in both dist/ and public/
  const sitemapXml = buildSitemapXml(ROUTES_MANIFEST);
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

  // Remove dist-ssr cleanly
  fs.rmSync(SSR_DIR, { recursive: true, force: true });
  if (fs.existsSync(SSR_DIR)) {
    errors.push('Failed to delete dist-ssr/');
  }

  // Only fingerprinted bundles are immutable. Never cache a missing asset as JS.
  // The root 404 disables the Pages SPA fallback. Missing assets have a smaller error page.
  const assetDir = path.join(DIST_DIR, 'assets');
  const bundles = fs.readdirSync(assetDir).filter((file) => /\.(js|css)$/.test(file)).sort();
  fs.writeFileSync(path.join(assetDir, '404.html'), '<!doctype html><title>Asset not found</title>Asset not found\n');
  const cacheRules = bundles.map((file) =>
    '/assets/' + file + '\n  Cache-Control: public, max-age=31536000, immutable\n'
  );
  for (const file of fs.readdirSync(path.join(DIST_DIR, 'textures')).filter(f => f.endsWith('.webp'))) {
    cacheRules.push(`/textures/${file}\n  Cache-Control: public, max-age=86400\n`);
  }
  // Mark exact static paths for the Pages middleware; path patterns alone
  // cannot distinguish anonymous requests from query or session traffic.
  const documents = ROUTES_MANIFEST.map(route => new URL(route.canonical).pathname).concat(Object.keys(legal));
  // Pages permits 100 rules. Echo single-segment document, line, city, celebrity
  // or city-pair slugs; middleware still requires an exact pathname match,
  // a successful HTML response and no private inputs.
  cacheRules.push('/\n  X-Static-Document: /\n');
  cacheRules.push('/:slug/\n  X-Static-Document: /:slug/\n');
  cacheRules.push('/es/:slug/\n  X-Static-Document: /es/:slug/\n');
  cacheRules.push('/pt/:slug/\n  X-Static-Document: /pt/:slug/\n');
  cacheRules.push('/lines/:slug/\n  X-Static-Document: /lines/:slug/\n');
  cacheRules.push('/cities/:slug/\n  X-Static-Document: /cities/:slug/\n');
  cacheRules.push('/celebrities/:slug/\n  X-Static-Document: /celebrities/:slug/\n');
  cacheRules.push('/compare-cities/:slug/\n  X-Static-Document: /compare-cities/:slug/\n');
  for (const pathname of documents) {
    if (pathname === '/' || /^\/(?:(?:lines|cities|celebrities|compare-cities|es|pt)\/)?[^/]+\/$/.test(pathname)) continue;
    cacheRules.push(`${pathname}\n  X-Static-Document: ${pathname}\n`);
  }
  const headersPath = path.join(DIST_DIR, '_headers');
  fs.appendFileSync(headersPath, '\n' + cacheRules.join(''));

  for (const pathname of documents) {
    const html = fs.readFileSync(path.join(DIST_DIR, pathname, 'index.html'), 'utf8');
    const head = html.split('</head>')[0];
    const card = Object.fromEntries([...head.matchAll(/<meta (?:property|name)="((?:og|twitter):[^"]+)" content="([^"]*)"/g)]
      .map(([, key, value]) => [key, value]));
    const routeMeta = ROUTES_MANIFEST.find(r => new URL(r.canonical).pathname === pathname);
    const expectedOgLocale = routeMeta ? socialMeta(routeMeta)['og:locale'] : 'en_US';
    const expectedHtmlLang = routeMeta ? (routeMeta.htmlLang ?? routeMeta.lang ?? 'en') : 'en';
    const htmlLangAttr = html.match(/<html\b[^>]*\blang="([^"]+)"/i)?.[1];
    if (htmlLangAttr !== expectedHtmlLang) {
      errors.push(`${pathname}: expected <html lang="${expectedHtmlLang}">, got "${htmlLangAttr}"`);
    }
    if (card['og:locale'] !== expectedOgLocale) {
      errors.push(`${pathname}: expected og:locale="${expectedOgLocale}", got "${card['og:locale']}"`);
    }
    if (card['og:url'] !== SITE_ORIGIN + pathname || !card['og:title'] || !card['og:description'] ||
        card['twitter:card'] !== 'summary_large_image' || !card['og:image:alt'] ||
        !['title', 'description', 'image', 'image:alt'].every(key => card[`og:${key}`] === card[`twitter:${key}`])) {
      errors.push(`${pathname}: missing or inconsistent social metadata`);
    }
    const image = new URL(card['og:image']);
    const png = fs.readFileSync(path.join(DIST_DIR, image.pathname));
    if (image.origin !== SITE_ORIGIN || png.toString('ascii', 1, 4) !== 'PNG' ||
        png.readUInt32BE(16) !== 1200 || png.readUInt32BE(20) !== 630) {
      errors.push(`${pathname}: expected a local 1200x630 PNG`);
    }
  }

  writeGlossaryHeaders();
  const ruleCount = fs.readFileSync(headersPath, 'utf8').split(/\r?\n/).filter(line => /^(?:\/|https?:)/.test(line)).length;
  if (ruleCount > 100) errors.push(`Pages _headers exceeds 100 rules: ${ruleCount}`);

  // Verify required Cloudflare Pages public artifacts remain intact
  if (fs.existsSync(path.join(DIST_DIR, '_redirects'))) errors.push('Unexpected dist/_redirects');
  for (const requiredFile of ['index.html', '404.html', 'assets/404.html', '_routes.json', '_headers',
    'robots.txt', 'llms.txt', 'sitemap.xml', '2f6c8a0e4b9d1735a8e2c4f0b6d9317a.txt', 'mapyourstars-home-og-v1.png', 'mapyourstars-tool-og-v1.png']) {
    const full = path.join(DIST_DIR, requiredFile);
    if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
      errors.push(`Missing or empty required dist file: dist/${requiredFile}`);
    }
  }

  // Verify sitemap contains root and every route
  for (const route of ROUTES_MANIFEST) {
    if (!sitemapXml.includes(`<loc>${route.canonical}</loc>`)) {
      errors.push(`sitemap.xml missing route ${route.canonical}`);
    }
  }

  // Verify zero forbidden files or symlinks inside dist/
  const forbidden = scanDistForForbiddenFiles(DIST_DIR);
  for (const item of forbidden) {
    errors.push(item);
  }

  // Print concise verification table
  console.log(`\nMapYourStars Static Prerender Complete (${rows.length} routes)\n`);
  const colRoute = Math.max(...rows.map((r) => r.route.length), 10);
  const colFile = Math.max(...rows.map((r) => r.file.length), 10);
  console.log(
    `${'ROUTE'.padEnd(colRoute)}  ${'OUTPUT FILE'.padEnd(colFile)}  ${'SIZE'.padStart(8)}  H1  JSON-LD`,
  );
  console.log('-'.repeat(colRoute + colFile + 26));
  for (const row of rows) {
    console.log(
      `${row.route.padEnd(colRoute)}  ${row.file.padEnd(colFile)}  ${(row.sizeKb + ' KB').padStart(8)}  ${row.h1}  ${String(row.schemas).padStart(7)}`,
    );
  }
  console.log(`\nVite entry script preserved: ${mainAssetMatch[0]}`);
  console.log(`Version marker stamped: ${siteVersionId}`);
  console.log(`Updated: dist/sitemap.xml & public/sitemap.xml (${ROUTES_MANIFEST.length} URLs)`);
  console.log(`Cleaned up: dist-ssr/\n`);

  if (errors.length > 0) {
    console.error('Prerender verification FAILED:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Prerender error:', err);
  process.exit(1);
});
