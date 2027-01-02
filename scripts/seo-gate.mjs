// After `npm run build`, serve dist with `npx wrangler pages dev dist --port 8788`.
// Only use loopback: never follow redirects, crawl a third party or call a live checkout.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parse } from 'parse5';
import robotsParser from 'robots-parser';
import { SaxesParser } from 'saxes';

const site = 'https://mapyourstars.com';
const port = process.env.SEO_PORT || '8788';
assert.match(port, /^\d{1,5}$/);
const preview = `http://127.0.0.1:${port}`;
const comparison = '/vs-astro-com/';
const astroSeekComparison = '/vs-astro-seek/';
const anglesExplained = '/astrocartography-angles-explained/';
const honeymoonGuide = '/honeymoon-astrocartography/';
const groupTripPlanner = '/group-astrocartography-trip-planner/';
const cityGuides = new Map(['new-york', 'london', 'tokyo', 'los-angeles', 'paris', 'miami', 'singapore', 'sydney', 'barcelona', 'dubai'].map(id => [`/cities/${id}/`, id]));
const scenarios = new Map([
  ['/astrocartography-for-career/', 'Sun&angle=MC'],
  ['/astrocartography-vs-relocation-chart/', 'Moon&angle=IC'],
  ['/astrocartography-for-travel/', 'Venus&angle=ASC'],
  ['/best-cities-for-jupiter-line/', 'Jupiter&angle=ASC'],
  ['/astrocartography-for-education/', 'Mercury&angle=MC'],
]);
const angleGuides = new Map([
  ['/lines/venus-dsc/', 'Venus&angle=DSC'], ['/lines/jupiter-asc/', 'Jupiter&angle=ASC'],
  ['/lines/sun-mc/', 'Sun&angle=MC'], ['/lines/saturn-ic/', 'Saturn&angle=IC'],
  ['/lines/pluto-mc/', 'Pluto&angle=MC'],
]);
const localizedSubpages = new Set([
  '/es/donde-vivir-astrologia/',
  '/pt/melhores-cidades-astrologia/',
  '/es/astrocartografia-amor/',
  '/pt/astrocartografia-amor/',
  '/es/comparar-ciudades/',
  '/pt/comparar-cidades/',
]);
const homeClusterAlternates = {
  en: `${site}/`,
  es: `${site}/es/`,
  de: `${site}/de/`,
  fr: `${site}/fr/`,
  ja: `${site}/ja/`,
  'pt-BR': `${site}/pt/`,
  pt: `${site}/pt/`,
  'x-default': `${site}/`,
};
const subpageClusters = [
  {
    en: `${site}/best-places-to-live-astrology/`,
    es: `${site}/es/donde-vivir-astrologia/`,
    'pt-BR': `${site}/pt/melhores-cidades-astrologia/`,
    pt: `${site}/pt/melhores-cidades-astrologia/`,
    'x-default': `${site}/best-places-to-live-astrology/`,
  },
  {
    en: `${site}/astrocartography-for-love/`,
    es: `${site}/es/astrocartografia-amor/`,
    'pt-BR': `${site}/pt/astrocartografia-amor/`,
    pt: `${site}/pt/astrocartografia-amor/`,
    'x-default': `${site}/astrocartography-for-love/`,
  },
  {
    en: `${site}/compare-cities/`,
    es: `${site}/es/comparar-ciudades/`,
    'pt-BR': `${site}/pt/comparar-cidades/`,
    pt: `${site}/pt/comparar-cidades/`,
    'x-default': `${site}/compare-cities/`,
  },
];
const expectedAlternatesByPath = new Map([
  ...['/', '/es/', '/de/', '/fr/', '/ja/', '/pt/'].map(p => [p, homeClusterAlternates]),
  ...subpageClusters.flatMap(cluster =>
    [...new Set(Object.values(cluster))].map(url => [new URL(url).pathname, cluster]),
  ),
]);
function expectedLangAndOgLocale(pathname) {
  if (pathname === '/es/' || pathname.startsWith('/es/')) return { htmlLang: 'es', ogLocale: 'es_419' };
  if (pathname === '/pt/' || pathname.startsWith('/pt/')) return { htmlLang: 'pt-BR', ogLocale: 'pt_BR' };
  if (pathname === '/de/') return { htmlLang: 'de', ogLocale: 'de_DE' };
  if (pathname === '/fr/') return { htmlLang: 'fr', ogLocale: 'fr_FR' };
  if (pathname === '/ja/') return { htmlLang: 'ja', ogLocale: 'ja_JP' };
  return { htmlLang: 'en', ogLocale: 'en_US' };
}
// Independent of the generator: deleting a route and its sitemap entry together must fail.
const required = [
  '/', '/es/', '/de/', '/fr/', '/ja/', '/pt/',
  ...localizedSubpages,
  '/lines/', '/celebrities/', '/how-to-read-astrocartography-map/', '/sample-report/',
  '/methodology/', '/help/', '/for-digital-nomads/', '/compare-cities/',
  '/compare-cities/lisbon-vs-tokyo/', '/compare-cities/tokyo-vs-new-york/',
  '/relocation-chart-calculator/', '/birthday-solar-return-map/',
  '/astrocartography-for-love/', '/couples-astrocartography/', '/best-places-to-live-astrology/',
  ...['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune',
    'pluto', 'chiron', 'north-node'].map(name => `/lines/${name}-line/`),
  ...['taylor-swift', 'albert-einstein', 'princess-diana', 'frida-kahlo'].map(name => `/celebrities/${name}/`),
  comparison, astroSeekComparison, anglesExplained, honeymoonGuide, groupTripPlanner, ...cityGuides.keys(), ...angleGuides.keys(), ...scenarios.keys(),
];

async function get(path, status, type) {
  const response = await fetch(preview + path, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, status, `${path}: expected ${status}, got ${response.status}`);
  assert.equal(response.headers.get('content-type')?.split(';')[0], type, `${path}: expected ${type}`);
  return response;
}

function readSitemap(xml) {
  const parser = new SaxesParser({ xmlns: true });
  const paths = new Set();
  const stack = [];
  let loc;
  parser.on('opentag', tag => {
    const isXhtmlLink = stack.join('/') === 'urlset/url' &&
      tag.uri === 'http://www.w3.org/1999/xhtml' && tag.local === 'link';
    if (!isXhtmlLink) {
      assert.equal(tag.uri, 'http://www.sitemaps.org/schemas/sitemap/0.9', 'sitemap namespace');
    }
    if (!stack.length) assert.equal(tag.local, 'urlset');
    if (stack.length === 1) {
      assert.equal(tag.local, 'url');
      loc = undefined;
    }
    if (tag.local === 'loc') {
      assert.equal(stack.join('/'), 'urlset/url');
      assert.equal(loc, undefined, 'duplicate loc in url');
      loc = '';
    }
    stack.push(tag.local);
  });
  parser.on('text', text => { if (stack.at(-1) === 'loc') loc += text; });
  parser.on('closetag', () => {
    if (stack.pop() !== 'url') return;
    assert.ok(loc, 'missing sitemap loc');
    const { pathname } = new URL(loc);
    assert.match(pathname, /^\/(?:[a-z0-9-]+\/)*$/);
    assert.equal(loc, site + pathname, `non-canonical sitemap URL: ${loc}`);
    assert.ok(!paths.has(pathname), `duplicate sitemap URL: ${loc}`);
    paths.add(pathname);
  });
  parser.write(xml).close();
  for (const path of required) assert.ok(paths.has(path), `sitemap missing ${path}`);
  return paths;
}

const attr = (node, key) => node.attrs?.find(a => a.name === key)?.value;
const hidden = node => attr(node, 'hidden') !== undefined || attr(node, 'aria-hidden') === 'true' ||
  /display\s*:\s*none|visibility\s*:\s*hidden/i.test(attr(node, 'style'));
function text(node) {
  if (node.nodeName === '#text') return node.value;
  if (hidden(node) || ['style', 'script', 'template', 'noscript'].includes(node.tagName)) return '';
  return (node.childNodes || []).map(text).join('');
}
function find(node, tag, key, value) {
  const results = [];
  function visit(n) {
    if (n.tagName === tag && (!key || attr(n, key) === value)) results.push(n);
    for (const child of n.childNodes || []) visit(child);
  }
  visit(node);
  return results;
}
function one(node, tag, key, value) {
  const matches = find(node, tag, key, value);
  assert.equal(matches.length, 1, `expected one ${tag} ${value || ''}, found ${matches.length}`);
  return matches[0];
}

function schemaFields(value) {
  assert.ok(value != null && (typeof value !== 'string' || value.trim()), 'empty JSON-LD field');
  if (typeof value !== 'object') return;
  assert.ok(Object.keys(value).length, 'empty JSON-LD object or array');
  assert.ok(!('aggregateRating' in value || 'reviewRating' in value ||
    ['Rating', 'AggregateRating'].includes(value['@type'])), 'unreviewed rating markup');
  Object.values(value).forEach(schemaFields);
}

const seen = { title: new Set(), description: new Set(), h1: new Set() };
const localizedHomes = new Set(['/es/', '/de/', '/fr/', '/ja/', '/pt/']);
const cityPairPaths = new Set(['/compare-cities/lisbon-vs-tokyo/', '/compare-cities/tokyo-vs-new-york/']);
function checkPage(html, path, paths) {
  const doc = parse(html);
  const htmlEl = one(doc, 'html');
  assert.match(attr(htmlEl, 'data-shipsite-version-id') || '', /^ver_[a-zA-Z0-9_.-]{1,76}$/, 'missing valid data-shipsite-version-id');
  const { htmlLang, ogLocale } = expectedLangAndOgLocale(path);
  assert.equal(attr(htmlEl, 'lang'), htmlLang, `expected <html lang="${htmlLang}">`);
  if (path === '/de/') {
    assert.doesNotMatch(html, /fonts\.(?:googleapis|gstatic)\.com/i, 'external Google Fonts leaked on /de/');
  }
  const head = one(doc, 'head');
  const body = one(doc, 'body');
  const heading = one(body, 'h1');
  for (let node = heading; node; node = node.parentNode) assert.ok(!hidden(node), 'hidden H1');
  const h1 = text(heading).trim();
  assert.ok(/[\p{L}\p{N}]/u.test(h1) && !/^(404|not found|page not found|placeholder|untitled|todo|game name)\b/i.test(h1), 'invalid H1');
  const main = find(body, 'main').length ? one(body, 'main') : one(body, 'article');
  assert.ok(text(main).replace(/\s/g, '').length >= 180, 'empty or short page body');
  const meta = name => attr(one(head, 'meta', name.startsWith('og:') ? 'property' : 'name', name), 'content');
  const title = text(one(head, 'title')).trim();
  const description = meta('description')?.trim();
  assert.ok(title.length >= 15 && title.length <= 80, `title length: ${title.length}`);
  assert.ok(description?.length >= 50 && description.length <= 165, `description length: ${description?.length}`);
  for (const [key, value] of Object.entries({ title, description, h1 })) {
    const normalized = value.replace(/\s+/g, ' ').toLowerCase();
    assert.ok(!seen[key].has(normalized), `duplicate ${key}`);
    seen[key].add(normalized);
  }
  assert.equal(attr(one(head, 'link', 'rel', 'canonical'), 'href'), site + path, 'canonical mismatch');
  assert.match(meta('robots'), /\bindex\b/i);
  for (const tag of find(head, 'meta')) {
    if (/^(robots|googlebot|bingbot)$/i.test(attr(tag, 'name'))) {
      assert.doesNotMatch(attr(tag, 'content'), /\b(noindex|none)\b/i);
    }
  }
  assert.equal(meta('og:url'), site + path);
  assert.equal(meta('og:locale'), ogLocale, `expected og:locale=${ogLocale}`);
  assert.equal(meta('og:title'), title);
  assert.equal(meta('og:description'), description);

  const expectedAlts = expectedAlternatesByPath.get(path) ?? {};
  const altLinks = find(head, 'link', 'rel', 'alternate').filter(n => attr(n, 'hreflang'));
  assert.equal(altLinks.length, Object.keys(expectedAlts).length, `hreflang count mismatch on ${path}`);
  const actualAlts = Object.fromEntries(altLinks.map(n => [attr(n, 'hreflang'), attr(n, 'href')]));
  assert.deepEqual(actualAlts, expectedAlts, `hreflang mismatch on ${path}`);

  if (path === '/es/' || path.startsWith('/es/')) {
    const bodyText = text(main);
    assert.doesNotMatch(bodyText, /están en inglés/i, 'English dissuasion copy must not appear on /es/');
    assert.doesNotMatch(bodyText, /\b(?:vosotros|comparad|hablad|recorred|elegid|conectad|vais)\b/i, 'Spain-only vosotros on /es/');
    assert.match(bodyText, /reflexión simbólica/i, 'missing Spanish reflection disclaimer');
  }
  if (path === '/pt/' || path.startsWith('/pt/')) {
    const bodyText = text(main);
    assert.doesNotMatch(bodyText, /estão em inglês/i, 'English dissuasion copy must not appear on /pt/');
    assert.doesNotMatch(bodyText, /\bo seu mapa\b/i, 'European Portuguese "o seu mapa" on /pt/');
    assert.match(bodyText, /reflexão simbólica/i, 'missing pt-BR reflection disclaimer');
  }

  if (path === '/') {
    // The home stylesheet is preload-only until JS runs. Check the actual SSR response.
    const guides = one(doc, 'nav', 'class', 'arrival-angle-guides');
    assert.equal(find(guides, 'a').length, 5);
    const css = find(doc, 'style').flatMap(s => s.childNodes.map(n => n.value)).join('\n');
    const layout = css.match(/\.arrival-angle-guides\s*\{([^}]*)\}/)?.[1] ?? '';
    const link = css.match(/\.arrival-angle-guides a\s*\{([^}]*)\}/)?.[1] ?? '';
    assert.match(layout, /display:\s*flex/, 'missing inline guide layout without JS');
    assert.match(layout, /flex-wrap:\s*wrap/);
    assert.match(layout, /gap:\s*[1-9]/);
    assert.match(link, /min-height:\s*44px/);
    assert.match(link, /white-space:\s*nowrap/);
    assert.match(css, /\.arrival-angle-guides a:focus-visible\s*\{[^}]*outline:\s*[1-9]/);
  }

  const schemas = new Map();
  for (const script of find(doc, 'script', 'type', 'application/ld+json')) {
    const schema = JSON.parse(script.childNodes.map(n => n.value).join(''));
    schemaFields(schema);
    assert.equal(schema['@context'], 'https://schema.org');
    const type = schema['@type'];
    assert.ok(typeof type === 'string' && !schemas.has(type), 'missing or duplicate JSON-LD type');
    if (type === 'Article') assert.equal(schema.mainEntityOfPage, site + path);
    if (type === 'FAQPage') {
      assert.ok(Array.isArray(schema.mainEntity));
      for (const q of schema.mainEntity) {
        assert.equal(q['@type'], 'Question');
        assert.equal(q.acceptedAnswer?.['@type'], 'Answer');
        assert.ok(q.name && q.acceptedAnswer.text, 'incomplete FAQ');
      }
    }
    schemas.set(type, schema);
  }
  const expected = path === '/'
    ? ['WebSite', 'WebApplication']
    : localizedHomes.has(path)
      ? ['SoftwareApplication', 'FAQPage']
      : ['BreadcrumbList'];
  if (path === '/lines/' || path === '/celebrities/') expected.push('CollectionPage');
  else if (path === '/methodology/') expected.push('AboutPage');
  else if (path === '/help/' || path === '/for-digital-nomads/') expected.push('FAQPage');
  else if (cityPairPaths.has(path)) expected.push('WebPage');
  else if (path !== '/' && !localizedHomes.has(path)) expected.push(meta('og:type') === 'article' ? 'Article' : 'SoftwareApplication');
  if (/^\/lines\/.+-line\/$/.test(path) || (!localizedHomes.has(path) && expected.includes('SoftwareApplication'))) expected.push('FAQPage');
  for (const type of expected) assert.ok(schemas.has(type), `missing ${type}`);
  if (cityPairPaths.has(path)) {
    assert.deepEqual([...schemas.keys()].sort(), ['BreadcrumbList', 'WebPage'], 'unexpected city-pair schema types');
    const serialized = JSON.stringify([...schemas.values()]);
    assert.doesNotMatch(serialized, /"Offer"|"offers"|"Product"|"AggregateRating"|"Rating"/i, 'forbidden Offer/Rating schema on city-pair page');
  }
  if (cityGuides.has(path)) {
    assert.equal(schemas.get('Article')?.headline, h1);
    assert.equal(schemas.get('Article')?.about?.geo?.['@type'], 'GeoCoordinates');
    one(main, 'a', 'href', `/?city=${cityGuides.get(path)}`);
    one(main, 'time', 'datetime', '2000-01-01T12:00:00Z');
    assert.equal(find(main, 'td').filter(cell => /^\d+ km$/.test(text(cell))).length, 3);
  }
  if (scenarios.has(path)) {
    assert.equal(schemas.get('Article')?.headline, h1);
    assert.equal(schemas.get('BreadcrumbList')?.itemListElement.at(-1).item, site + path);
    one(main, 'a', 'href', `/?planet=${scenarios.get(path)}`);
    one(main, 'time', 'datetime', '2000-01-01T12:00:00Z');
    assert.ok(find(main, 'table').length === 1);
  }
  if (angleGuides.has(path)) {
    assert.equal(schemas.get('Article')?.headline, h1);
    assert.equal(schemas.get('BreadcrumbList')?.itemListElement.at(-1).item, site + path);
    one(main, 'a', 'href', `/?planet=${angleGuides.get(path)}`);
    one(main, 'time', 'datetime', '2000-01-01T12:00:00Z');
    assert.equal(find(main, 'td').filter(cell => /^\d+ km$/.test(text(cell))).length, 4);
    for (const other of angleGuides.keys()) if (other !== path) one(main, 'a', 'href', other);
  }
  if (path === anglesExplained) {
    assert.equal(schemas.get('Article')?.headline, h1);
    assert.equal(schemas.get('BreadcrumbList')?.itemListElement.at(-1).item, site + path);
    const faqs = schemas.get('FAQPage')?.mainEntity;
    assert.equal(faqs?.length, 6, 'expected six FAQs on angles explained guide');
    const copy = text(main);
    assert.ok(faqs.every(q => copy.includes(q.name) && copy.includes(q.acceptedAnswer.text)), 'hidden FAQ on angles explained');
    assert.ok(find(main, 'a', 'href', '/?planet=Sun&angle=MC').length >= 1, 'missing Sun MC 3D link');
    assert.ok(find(main, 'a', 'href', '/?mode=ai-dossier').length >= 1, 'missing AI dossier link');
  }
  if (path === honeymoonGuide) {
    assert.equal(schemas.get('Article')?.headline, h1);
    assert.equal(schemas.get('BreadcrumbList')?.itemListElement.at(-1).item, site + path);
    const faqs = schemas.get('FAQPage')?.mainEntity;
    assert.equal(faqs?.length, 6, 'expected six FAQs on honeymoon guide');
    const copy = text(main);
    assert.ok(faqs.every(q => copy.includes(q.name) && copy.includes(q.acceptedAnswer.text)), 'hidden FAQ on honeymoon guide');
    assert.ok(find(main, 'a', 'href', '/?tab=together').length >= 1, 'missing couples 3D globe link');
    assert.ok(find(main, 'a', 'href', '/?planet=Venus&angle=DSC').length >= 1, 'missing Venus DSC 3D link');
    assert.ok(find(main, 'a', 'href', '/?mode=ai-dossier').length >= 1, 'missing AI dossier link');
    assert.ok(find(main, 'a', 'href', '/sample-report/#personal').length >= 1, 'missing $19 sample monograph link');
    assert.ok(find(main, 'form').length >= 1, 'missing first-party email capture form');
    assert.match(copy, /\$19\s+one-time/i, 'missing real $19 one-time pricing anchor');
  }
  if (path === groupTripPlanner) {
    assert.equal(schemas.get('Article')?.headline, h1);
    assert.equal(schemas.get('BreadcrumbList')?.itemListElement.at(-1).item, site + path);
    const faqs = schemas.get('FAQPage')?.mainEntity;
    assert.equal(faqs?.length, 6, 'expected six FAQs on group trip planner');
    const copy = text(main);
    assert.ok(faqs.every(q => copy.includes(q.name) && copy.includes(q.acceptedAnswer.text)), 'hidden FAQ on group trip planner');
    assert.ok(find(main, 'a', 'href', '/?tab=together').length >= 1, 'missing together 3D globe link');
    assert.ok(find(main, 'a', 'href', '/compare-cities/').length >= 1, 'missing compare cities link');
    assert.ok(find(main, 'a', 'href', '/?mode=ai-dossier').length >= 1, 'missing AI dossier link');
    assert.ok(find(main, 'a', 'href', '/sample-report/#personal').length >= 1, 'missing $19 sample monograph link');
    assert.ok(find(main, 'form').length >= 1, 'missing first-party email capture form');
    assert.match(copy, /\$19\s+one-time/i, 'missing real $19 one-time pricing anchor');
  }
  if (path === comparison) {
    assert.equal(schemas.get('Article')?.headline, h1);
    const faqs = schemas.get('FAQPage')?.mainEntity;
    assert.equal(faqs?.length, 6, 'expected six FAQs');
    const section = one(main, 'section', 'aria-labelledby', 'comparison-faq');
    assert.deepEqual(find(section, 'h3').map(text), faqs.map(q => q.name));
    assert.deepEqual(find(section, 'p').map(text), faqs.map(q => q.acceptedAnswer.text));
    const copy = text(main);
    assert.ok(faqs.every(q => copy.includes(q.name) && copy.includes(q.acceptedAnswer.text)), 'hidden FAQ');
    one(main, 'a', 'href', 'https://www.astro.com/cgi/aclch.cgi?btyp=acm');
    assert.match(copy, /solely to identify the service/);
    assert.match(copy, /not affiliated with, sponsored by or endorsed by Astrodienst/);
    one(main, 'a', 'href', '/?planet=Venus');
    assert.ok(find(main, 'a', 'href', '/sample-report/').some(a => text(a).includes('$19')), 'missing report preview');
  }
  if (path === astroSeekComparison) {
    assert.equal(schemas.get('Article')?.headline, h1);
    const faqs = schemas.get('FAQPage')?.mainEntity;
    assert.equal(faqs?.length, 5, 'expected five FAQs on /vs-astro-seek/');
    const section = one(main, 'section', 'aria-labelledby', 'comparison-faq');
    assert.deepEqual(find(section, 'h3').map(text), faqs.map(q => q.name));
    assert.deepEqual(find(section, 'p').map(text), faqs.map(q => q.acceptedAnswer.text));
    const copy = text(main);
    assert.match(copy, /for reflection only/i);
    assert.match(copy, /not affiliated with, sponsored by, or endorsed by Astro-Seek/);
    assert.ok(find(main, 'a', 'href', '/compare-cities/').length >= 1, 'missing compare-cities link on /vs-astro-seek/');
  }
  for (const a of find(body, 'a')) {
    const href = attr(a, 'href');
    if (!href) continue;
    const url = new URL(href, site + path);
    if (url.origin === site) assert.ok(paths.has(url.pathname) || ['/terms/', '/privacy/', '/embed/line-glossary/', '/widgets/line-glossary/'].includes(url.pathname), `unknown internal link ${url.pathname}`);
  }
}

async function run() {
  const paths = readSitemap(await (await get('/sitemap.xml', 200, 'application/xml')).text());
  const robots = robotsParser(site + '/robots.txt', await (await get('/robots.txt', 200, 'text/plain')).text());
  assert.deepEqual(robots.getSitemaps(), [site + '/sitemap.xml']);
  const llms = await (await get('/llms.txt', 200, 'text/plain')).text();
  assert.match(llms, /^# MapYourStars\s/);
  const links = [...llms.matchAll(/\]\(([^)]+)\)/g)].map(m => m[1]);
  const policies = ['/terms/', '/privacy/'];
  const allowed = new Set([...paths, ...policies].map(path => site + path));
  for (const path of ['/', comparison, astroSeekComparison, anglesExplained, honeymoonGuide, groupTripPlanner, '/methodology/', '/sample-report/', ...policies, ...cityGuides.keys(), ...angleGuides.keys(), ...scenarios.keys()]) {
    assert.ok(links.includes(site + path), `llms.txt missing ${path}`);
  }
  for (const link of links) assert.ok(allowed.has(link), 'non-canonical llms.txt link');
  for (const bot of ['OAI-SearchBot', 'PerplexityBot', 'GPTBot', 'ClaudeBot', 'Applebot-Extended', 'CCBot', 'Google-Extended']) {
    for (const path of [...paths, '/llms.txt', '/sitemap.xml']) assert.ok(robots.isAllowed(site + path, bot), `${bot} blocked on ${path}`);
    for (const path of ['/api/pay/plan', '/metrics/healthy', '/my-map/', '/private-report/',
      '/?birthdate=test', '/?x=1&birthtime=test', '/?birthplace=test']) {
      assert.equal(robots.isAllowed(site + path, bot), false, `${bot} allowed on ${path}`);
    }
  }
  const graph = new Map();
  for (const path of paths) {
    const response = await get(path, 200, 'text/html');
    assert.doesNotMatch(response.headers.get('x-robots-tag') || '', /\b(noindex|none)\b/i, `${path}: noindex header`);
    const html = await response.text();
    graph.set(path, find(parse(html), 'a').map(a => attr(a, 'href')).filter(href => paths.has(href)));
    try { checkPage(html, path, paths); }
    catch (error) { throw new Error(`${path}: ${error.message}`, { cause: error }); }
  }
  const reachable = new Set(['/']);
  for (const path of reachable) for (const href of graph.get(path)) reachable.add(href);
  assert.deepEqual([...paths].filter(path => !reachable.has(path)), [], 'unreachable canonical pages');
  for (const path of policies) {
    assert.ok(!paths.has(path), `policy in sitemap: ${path}`);
    const doc = parse(await (await get(path, 200, 'text/html')).text());
    assert.equal(attr(one(doc, 'link', 'rel', 'canonical'), 'href'), site + path, 'policy canonical mismatch');
  }
  const probe = `seo-gate-${randomUUID()}`;
  const notFoundPaths = [
    `/${probe}`, `/${probe}/`, `/lines/${probe}/`, `/cities/${probe}/`, `/${probe}.html`, `/assets/${probe}.js`,
    '/compare-cities/tokyo-vs-lisbon/', '/compare-cities/new-york-vs-tokyo/',
    '/compare-cities/lisbon-vs-lisbon/', '/compare-cities/london-vs-paris/',
  ];
  for (const path of notFoundPaths) {
    const html = await (await get(path, 404, 'text/html')).text();
    assert.doesNotMatch(html, /id="root"|\/assets\/index-.*\.js/i, `${path}: SPA fallback`);
    if (!path.startsWith('/assets/')) assert.match(attr(one(parse(html), 'meta', 'name', 'robots'), 'content'), /\bnoindex\b/i);
  }
  const key = await (await get('/2f6c8a0e4b9d1735a8e2c4f0b6d9317a.txt', 200, 'text/plain')).text();
  assert.ok(/^[a-zA-Z0-9-]{8,128}$/.test(key.trim()), 'IndexNow key format');
  for (const [route, status] of Object.entries({ plan: 200, status: 200, checkout: 405, webhook: 405, use: 405 })) {
    const response = await get(`/api/pay/${route}`, status, 'application/json');
    const cache = response.headers.get('cache-control') || '';
    assert.match(response.headers.get('x-robots-tag') || '', /\bnoindex\b/i, `indexable API: ${route}`);
    assert.match(cache, /\bno-store\b/i);
    assert.doesNotMatch(cache, /\bpublic\b|(?:s-)?max-age\s*=\s*[1-9]/i);
    await response.body.cancel();
  }
  console.log(`SEO gate passed: ${paths.size} canonical pages, six comparison FAQs, AI navigation, ${notFoundPaths.length} real 404s and private API checks.`);
}

await run();
