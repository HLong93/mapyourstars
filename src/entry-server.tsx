import { renderToString } from 'react-dom/server';
import { AngleGuideLinks } from './components/AngleGuideLinks';
import { HomeLanguages } from './components/HomeLanguages';
import { LocalizedHome } from './pages/LocalizedHome';
import { LocalizedSubpage } from './pages/LocalizedSubpage';
import {
  PLANET_COLORS,
  PLANET_ORDER,
} from './data/interpretations';
import { CELEBRITY_PRESETS } from './data/celebrityPresets';
import {
  ROUTES_MANIFEST,
  getRouteMeta,
  normalizePathname,
  planetToRoute,
  type RouteMeta,
} from './seo/routesManifest';
import { EDITORIAL_THEME_CSS, HowToReadPage } from './pages/HowToReadPage';
import { AnglesExplainedPage } from './pages/AnglesExplainedPage';
import { HoneymoonAstrocartographyPage } from './pages/HoneymoonAstrocartographyPage';
import { GroupTripPlannerPage } from './pages/GroupTripPlannerPage';
import { SampleReportPage } from './pages/SampleReportPage';
import { DigitalNomadsPage, HelpPage } from './pages/ReadingPages';
import { MethodologyPage } from './pages/MethodologyPage';
import AstroComparisonPage from './pages/AstroComparisonPage';
import AstroSeekComparisonPage from './pages/AstroSeekComparisonPage';
import { LinesHubPage } from './pages/LinesHubPage';
import { PlanetLineGuidePage } from './pages/PlanetLineGuidePage';
import CityGuidePage from './pages/CityGuidePage';
import ScenarioGuidePage from './pages/ScenarioGuidePage';
import AngleGuidePage from './pages/AngleGuidePage';
import { ToolLandingPage } from './pages/ToolLandingPage';
import CompareCitiesPage from './pages/CompareCitiesPage';
import { CityPairPage } from './pages/CityPairPage';
import { CelebritiesHubPage } from './pages/CelebritiesHubPage';
import { CelebrityStoryPage } from './pages/CelebrityStoryPage';

export { ROUTES_MANIFEST, getRouteMeta };
export { socialMeta, SITE_ORIGIN } from './seo/routesManifest';
export type { RouteMeta };

const SSR_NAV_LINKS: readonly { href: string; label: string }[] = [
  { href: '/lines', label: 'Lines' },
  { href: '/how-to-read-astrocartography-map', label: 'Guide' },
  { href: '/celebrities', label: 'Celebrities' },
  { href: '/sample-report', label: 'Sample' },
  { href: '/methodology', label: 'Method' },
  { href: '/help', label: 'Help' },
] as const;

function SsrTopNav({ activePath }: { activePath: string }) {
  return (
    <header
      className="topbar"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 40,
        height: 'auto',
        minHeight: 'var(--topbar-height, 56px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px 16px',
        padding: '12px 20px',
        backgroundColor: 'rgba(7, 12, 23, 0.94)',
        borderBottom: '1px solid rgba(212, 174, 106, 0.24)',
        flexWrap: 'wrap',
      }}
    >
      <a
        href="/"
        style={{
          fontFamily: "'Bodoni Moda', Georgia, serif",
          fontSize: '1.3rem',
          fontWeight: 600,
          letterSpacing: '-0.02em',
          color: '#F3EDE1',
          textDecoration: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span>MapYourStars</span>
      </a>
      <nav
        aria-label="Primary navigation"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '20px',
          flexWrap: 'wrap',
          fontSize: '0.88rem',
        }}
      >
        {SSR_NAV_LINKS.map((item) => {
          const isActive =
            activePath === item.href ||
            (item.href === '/lines' && activePath.startsWith('/lines/')) ||
            (item.href === '/celebrities' && activePath.startsWith('/celebrities/'));
          return (
            <a
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              style={{
                color: isActive ? '#D4AE6A' : '#9BA9C2',
                textDecoration: 'none',
                borderBottom: isActive ? '1px solid #D4AE6A' : '1px solid transparent',
                paddingBottom: '2px',
              }}
            >
              {item.label}
            </a>
          );
        })}
        <a
          href="/?intent=fresh-start"
          style={{
            backgroundColor: '#D4AE6A',
            color: '#070C17',
            padding: '7px 14px',
            fontWeight: 600,
            fontSize: '0.82rem',
            textDecoration: 'none',
          }}
        >
          Open 3D Atlas
        </a>
      </nav>
    </header>
  );
}

/**
 * Clean SSR-safe semantic Arrival shell for `/` (zero WebGL / Three.js)
 * so crawlers and non-JS agents immediately receive the full Arrival headline,
 * 48-line overview, documented archive links, and internal site graph before
 * the interactive 3D planetarium hydrates on the client.
 */
function SsrHomeArrival() {
  return (
    <div className="mys-mono-page" data-theme="nocturne">
      <style>{`html{font-size:14.5px;background:#050914}body{margin:0}
        .home-languages{display:flex;flex-wrap:wrap;gap:1rem}
        .home-languages a[aria-current]{color:var(--ed-accent);text-decoration:underline}
        ${EDITORIAL_THEME_CSS}
        .arrival-angle-guides{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;font-size:14px}
        .arrival-angle-guides a{display:inline-flex;align-items:center;min-height:44px;white-space:nowrap}
        .arrival-angle-guides a:focus-visible{outline:2px solid currentColor;outline-offset:2px}
        @media(max-width:640px){.arrival-angle-guides strong{flex-basis:100%}}`}</style>
      <SsrTopNav activePath="/" />

      <main className="mys-mono-main" style={{ maxWidth: '980px' }}>
        <article>
          <header style={{ paddingBottom: '38px' }}>
            <div
              className="mys-mono-code"
              style={{
                display: 'inline-block',
                color: 'var(--ed-accent)',
                marginBottom: '12px',
                border: '1px solid var(--ed-rule)',
                padding: '4px 10px',
              }}
            >
              PHOTOREALISTIC 3D EARTH · 48 PLANETARY LINES · DETERMINISTIC VSOP87
            </div>
            <h1>Some cities drain you. Others feel like remembering yourself.</h1>
            <p className="mys-mono-lead">
              Map the exact places where love softens, your work catches fire, and your nervous
              system finally exhales—computed privately in your browser from the sky at the minute
              you were born across all 12 celestial bodies (including Chiron &amp; True North Node)
              and 291 curated global destinations.
            </p>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '20px' }}>
              <a href="/?intent=fresh-start" className="mys-mono-btn-primary">
                Reveal My World on 3D Earth →
              </a>
              <a href="/sample-report" className="mys-mono-btn-ghost">
                Inspect Sample Monograph
              </a>
              <a href="/how-to-read-astrocartography-map" className="mys-mono-btn-ghost">
                How to Read Your Map
              </a>
            </div>
          </header>

          <section className="mys-mono-section" aria-labelledby="home-48-heading">
            <h2 id="home-48-heading">48 planetary lines: 12 bodies × 4 horizon &amp; meridian angles</h2>
            <p className="mys-mono-muted" style={{ maxWidth: '66ch' }}>
              Explore Midheaven (MC), Imum Coeli (IC), Ascendant (ASC), and Descendant (DSC)
              trajectories computed with deterministic VSOP87 astronomy, J2000 Keplerian Chiron
              orbits, and Meeus True North Node perturbations—plus paran crossings, relocated
              Whole-Sign wheels, Local Space azimuths, and 2027 transits.
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                gap: '10px',
                marginTop: '18px',
              }}
            >
              {PLANET_ORDER.map((planet) => {
                const pal = PLANET_COLORS[planet];
                return (
                  <a
                    key={planet}
                    href={planetToRoute(planet)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 12px',
                      backgroundColor: 'var(--ed-plate)',
                      border: '1px solid var(--ed-rule)',
                      color: 'var(--ed-ink)',
                      textDecoration: 'none',
                      fontSize: '0.88rem',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: pal.color,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ color: pal.color }}>{pal.glyph}</span>
                    <span>{pal.label} Line</span>
                  </a>
                );
              })}
            </div>
            <p style={{ marginTop: '14px', fontSize: '0.9rem' }}>
              <a href="/lines" style={{ color: 'var(--ed-accent)' }}>
                Browse the complete interactive 48-line index →
              </a>
            </p>
          </section>

          <section className="mys-mono-section" aria-labelledby="home-tools-heading">
            <h2 id="home-tools-heading">Specialized celestial calculators &amp; atlases</h2>
            <div className="mys-mono-grid-2">
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/relocation-chart-calculator"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Relocation Chart Calculator →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Compare natal vs. relocated Whole-Sign Rising signs, Midheaven shifts, and
                  angular house placements.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/birthday-solar-return-map"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Birthday Solar Return Map →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Solve your exact UTC Solar Return instant and discover your highest-resonance
                  2026–2027 birthday travel cities.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/astrocartography-for-love"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Astrocartography for Love →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Isolate Venus, Moon, Sun, and Descendant corridors to find cities where warmth
                  and reciprocity arrive unforced.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/couples-astrocartography"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Couples &amp; Group Astrocartography →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Overlay 2–6 birth charts on one shared 3D Earth to uncover balanced sanctuaries
                  and Echo Planets.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/honeymoon-astrocartography/"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Honeymoon Astrocartography Guide →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Compare Venus, Jupiter, and Sun corridors for two partners and shortlist romantic
                  honeymoon destinations.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/group-astrocartography-trip-planner/"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Group Astrocartography Trip Planner →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Score 24 group-ready cities for 2 to 6 friends, remote teams, or nomad cohorts
                  with floor-protected overlap math and private #trip invites.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3><a href="/compare-cities/">Compare Two Cities →</a></h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Compare planetary line distances and four scores side by side on one birth chart.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/best-places-to-live-astrology"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Best Places to Live by Astrology →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Score 291 destinations across Career, Love, Wealth, Peace, and Nomad dimensions
                  with ±15m birth-time stability audits.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/celebrities"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Rodden-Rated Celebrity Archive →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Inspect real 48-line sanctuaries for{' '}
                  {CELEBRITY_PRESETS.map((c, idx) => (
                    <span key={c.id}>
                      {idx > 0 && ', '}
                      <a href={`/celebrities/${c.id}`} style={{ color: 'var(--ed-accent)' }}>
                        {c.name}
                      </a>
                    </span>
                  ))}
                  .
                </p>
              </div>
            </div>
          </section>
        </article>
      </main>

      <footer className="mys-mono-footer">
        <AngleGuideLinks home />
        <HomeLanguages current="en" />
<div style={{display:"flex",gap:"1rem",flexWrap:"wrap"}}><a href="/terms/">Terms &amp; refunds</a> <a href="/privacy/">Privacy</a> <a href="mailto:hello@mapyourstars.com">Support</a></div>
        <span>
          © {new Date().getFullYear()} MapYourStars · Private local-first VSOP87 astronomy.
        </span>
        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
          <a href="/lines">Lines</a>
          <a href="/how-to-read-astrocartography-map">Guide</a>
          <a href="/astrocartography-angles-explained/">Angles Explained</a>
          <a href="/honeymoon-astrocartography/">Honeymoon Guide</a>
          <a href="/group-astrocartography-trip-planner/">Group Trip Planner</a>
          <a href="/celebrities">Celebrities</a>
          <a href="/sample-report">Sample Report</a>
          <a href="/methodology">Methodology</a>
          <a href="/help/">Help Center</a>
          <a href="/for-digital-nomads/">For digital nomads</a>
        </div>
      </footer>
    </div>
  );
}

function renderRouteComponent(meta: RouteMeta) {
  switch (meta.kind) {
    case 'home':
      return meta.lang && meta.lang !== 'en' ? <LocalizedHome lang={meta.lang} /> : <SsrHomeArrival />;
    case 'localized-subpage':
      return <LocalizedSubpage subpage={meta.localizedSubpage!} />;
    case 'lines-hub':
      return <LinesHubPage theme="nocturne" />;
    case 'city-guide':
      return <CityGuidePage guide={meta.cityGuide!} theme="nocturne" />;
    case 'scenario-guide':
      return <ScenarioGuidePage guide={meta.scenarioGuide!} theme="nocturne" />;
    case 'angle-guide':
      return <AngleGuidePage guide={meta.angleGuide!} theme="nocturne" />;
    case 'planet-line':
      return <PlanetLineGuidePage planet={meta.planet} slug={meta.planetSlug} theme="nocturne" />;
    case 'tool-landing':
      if (meta.toolSlug === 'compare-cities') return <CompareCitiesPage />;
      return <ToolLandingPage toolSlug={meta.toolSlug} theme="nocturne" />;
    case 'city-pair':
      return <CityPairPage slug={meta.cityPairSlug!} theme="nocturne" />;
    case 'celebrities-hub':
      return <CelebritiesHubPage theme="nocturne" />;
    case 'celebrity-story':
      return <CelebrityStoryPage celebrityId={meta.celebrityId} theme="nocturne" />;
    case 'how-to-read':
      return <HowToReadPage theme="nocturne" />;
    case 'angles-explained':
      return <AnglesExplainedPage theme="nocturne" />;
    case 'honeymoon-guide':
      return <HoneymoonAstrocartographyPage theme="nocturne" />;
    case 'group-trip-planner':
      return <GroupTripPlannerPage theme="nocturne" />;
    case 'sample-report':
      return <SampleReportPage theme="nocturne" />;
    case 'help':
      return <HelpPage theme="nocturne" />;
    case 'for-digital-nomads':
      return <DigitalNomadsPage theme="nocturne" />;
    case 'methodology':
      return <MethodologyPage theme="nocturne" />;
    case 'comparison':
      return <main><AstroComparisonPage theme="nocturne" /></main>;
    case 'astro-seek-comparison':
      return <main><AstroSeekComparisonPage theme="nocturne" /></main>;
  }
}

export function renderRoute(urlPath: string): { html: string; meta: RouteMeta } {
  const normalized = normalizePathname(urlPath);
  const meta = getRouteMeta(normalized);
  if (!meta) {
    throw new Error(`Unknown prerender route: ${urlPath}`);
  }

  const element =
    meta.kind === 'home' || meta.kind === 'localized-subpage' ? (
      renderRouteComponent(meta)
    ) : (
      <div className="app-shell">
        <SsrTopNav activePath={meta.path} />
        <div className="editorial-page-wrap">{renderRouteComponent(meta)}</div>
      </div>
    );

  const html = renderToString(element);
  return { html, meta };
}
