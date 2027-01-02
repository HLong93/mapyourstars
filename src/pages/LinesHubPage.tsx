import { useMemo, useState } from 'react';
import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import type { Angle, Dimension, Planet } from '../engine/types';
import {
  ANGLE_ORDER,
  ANGLE_STYLES,
  LINE_INTERPRETATIONS,
  PLANET_COLORS,
  PLANET_ORDER,
} from '../data/interpretations';
import { planetToRoute } from '../seo/routesManifest';
import { CITY_GUIDES } from '../data/cityGuides';
import { SCENARIO_ROUTES } from '../data/scenarioRoutes';
import { SCENARIO_GUIDES } from '../data/scenarioGuides';
import { AngleGuideLinks } from '../components/AngleGuideLinks';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

type BodyGroup = 'all' | 'personal' | 'outer' | 'modern';

const DIMENSIONS_FILTER: readonly ('All' | Dimension)[] = [
  'All',
  'Career',
  'Love',
  'Wealth',
  'Peace',
  'Nomad',
] as const;

const PERSONAL_PLANETS = new Set<Planet>(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars']);
const OUTER_PLANETS = new Set<Planet>(['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
const MODERN_BODIES = new Set<Planet>(['Chiron', 'NorthNode']);

const LINES_HUB_CSS = `
  .mys-hub-wide {
    max-width: 1040px;
    margin: 0 auto;
    padding: 44px 28px 92px;
  }

  .mys-breadcrumb {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.82rem;
    color: var(--ed-muted);
    margin-bottom: 18px;
    flex-wrap: wrap;
  }

  .mys-breadcrumb a {
    color: var(--ed-muted);
    text-decoration: none;
  }

  .mys-breadcrumb a:hover {
    color: var(--ed-accent);
  }

  .mys-filter-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 18px 20px;
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    margin: 28px 0 32px;
  }

  .mys-pill-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .mys-pill-btn {
    background: transparent;
    color: var(--ed-muted);
    border: 1px solid var(--ed-rule);
    padding: 6px 13px;
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.82rem;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.16s ease, color 0.16s ease, background-color 0.16s ease;
  }

  .mys-pill-btn:hover {
    border-color: var(--ed-accent);
    color: var(--ed-ink);
  }

  .mys-pill-btn--active {
    background-color: var(--ed-accent);
    border-color: var(--ed-accent);
    color: var(--ed-accent-ink);
    font-weight: 600;
  }

  .mys-planet-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px;
  }

  .mys-planet-card {
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    padding: 24px 24px 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    transition: border-color 0.18s ease;
  }

  .mys-planet-card:hover {
    border-color: var(--ed-rule-strong);
  }

  .mys-planet-card__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    border-bottom: 1px solid var(--ed-rule-faint);
    padding-bottom: 12px;
  }

  .mys-planet-glyph {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    font-size: 1.25rem;
    flex-shrink: 0;
  }

  .mys-planet-angles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 14px;
    font-size: 0.86rem;
  }

  .mys-planet-angle-cell {
    border-top: 1px solid var(--ed-rule-faint);
    padding-top: 8px;
  }

  .mys-planet-angle-code {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.75rem;
    color: var(--ed-accent);
    letter-spacing: 0.04em;
    display: block;
    margin-bottom: 2px;
  }

  .mys-planet-card__foot {
    margin-top: auto;
    padding-top: 12px;
    border-top: 1px solid var(--ed-rule-faint);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    font-size: 0.86rem;
  }

  .mys-angle-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
    margin: 24px 0 36px;
  }

  .mys-angle-strip__card {
    background-color: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    padding: 16px;
  }

  @media (max-width: 820px) {
    .mys-planet-grid {
      grid-template-columns: 1fr;
    }
    .mys-angle-strip {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .mys-hub-wide {
      padding: 32px 18px 68px;
    }
  }

  @media (max-width: 520px) {
    .mys-angle-strip,
    .mys-planet-angles {
      grid-template-columns: 1fr;
    }
  }
`;

function angleDashSvg(angle: Angle): string | undefined {
  const dash = ANGLE_STYLES[angle].dashArray;
  if (!dash) return undefined;
  return dash.map((v) => v * 2.4).join(' ');
}

export function LinesHubPage(props: SeoPageProps = {}) {
  const { theme } = props;
  const [focusDim, setFocusDim] = useState<'All' | Dimension>('All');
  const [bodyGroup, setBodyGroup] = useState<BodyGroup>('all');

  const planetEntries = useMemo(() => {
    return PLANET_ORDER.map((planet) => {
      const palette = PLANET_COLORS[planet];
      const angles = ANGLE_ORDER.map((angle) => ({
        angle,
        interp: LINE_INTERPRETATIONS[`${planet}-${angle}`],
      }));
      const dims = Array.from(
        new Set(angles.flatMap((a) => a.interp.bestFor)),
      );
      return {
        planet,
        palette,
        angles,
        dims,
        route: planetToRoute(planet),
      };
    });
  }, []);

  const filteredPlanets = useMemo(() => {
    return planetEntries.filter((entry) => {
      if (focusDim !== 'All' && !entry.dims.includes(focusDim)) {
        return false;
      }
      if (bodyGroup === 'personal' && !PERSONAL_PLANETS.has(entry.planet)) {
        return false;
      }
      if (bodyGroup === 'outer' && !OUTER_PLANETS.has(entry.planet)) {
        return false;
      }
      if (bodyGroup === 'modern' && !MODERN_BODIES.has(entry.planet)) {
        return false;
      }
      return true;
    });
  }, [planetEntries, focusDim, bodyGroup]);

  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + LINES_HUB_CSS}</style>

      <main className="mys-hub-wide">
        <article>
          <nav className="mys-breadcrumb" aria-label="Breadcrumb">
            <a href="/">MapYourStars</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page" style={{ color: 'var(--ed-ink)' }}>
              Planetary Lines Index
            </span>
          </nav>

          <header style={{ paddingBottom: '12px' }}>
            <h1>All 48 astrocartography lines: 12 bodies × 4 angles</h1>
            <p className="mys-mono-lead">
              For one birth instant, the atlas maps the Sun, the Moon, the seven planets besides
              Earth, Pluto, Chiron and the True North Node across four angles: Midheaven (MC),
              Imum Coeli (IC), Ascendant
              (ASC), and Descendant (DSC). Filter by life focus below or open any complete planet
              monograph.
            </p>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '18px' }}>
              <a href="/?intent=fresh-start" className="mys-mono-btn-primary">
                <Sparkles size={15} aria-hidden="true" />
                Plot My 48 Lines on 3D Earth
              </a>
              <a href="/how-to-read-astrocartography-map/" className="mys-mono-btn-ghost">
                <Compass size={15} aria-hidden="true" />
                How to Read Angles &amp; Orbs
              </a>
              <a href="/widgets/line-glossary/" className="mys-mono-btn-ghost">
                Embed the planet line glossary
              </a>
            </div>
          </header>

          {/* 4-Angle Stroke Key */}
          <section aria-labelledby="angle-key-heading" style={{ marginTop: '28px' }}>
            <h2 id="angle-key-heading" style={{ fontSize: '1.35rem', marginBottom: '10px' }}>
              Four angular line geometries
            </h2>
            <div className="mys-angle-strip">
              {ANGLE_ORDER.map((angle) => {
                const style = ANGLE_STYLES[angle];
                return (
                  <div key={angle} className="mys-angle-strip__card">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        marginBottom: '8px',
                      }}
                    >
                      <strong style={{ fontSize: '0.94rem', color: 'var(--ed-ink)' }}>
                        {style.label}
                      </strong>
                      <svg width="46" height="10" aria-hidden="true">
                        <line
                          x1="2"
                          y1="5"
                          x2="44"
                          y2="5"
                          stroke="var(--ed-accent)"
                          strokeWidth="2.2"
                          strokeDasharray={angleDashSvg(angle)}
                        />
                      </svg>
                    </div>
                    <p
                      className="mys-mono-muted"
                      style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.5 }}
                    >
                      {style.arena}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Interactive Life-Focus & Body-Group Filter */}
          <section className="mys-mono-section">
            <p style={{ marginTop: 0 }}>
              <a
                href="/astrocartography-angles-explained/"
                style={{ color: 'var(--ed-accent)' }}
              >
                Decode AC, DC, MC, and IC abbreviations with real kilometer examples →
              </a>
            </p>
            <h2>Explore one angle at a time</h2>
            <AngleGuideLinks />
            <h2>City relocation guides</h2>
            <nav className="mys-mono-nav" aria-label="City relocation guides">
              {CITY_GUIDES.map(({ city, path }) => <a key={path} href={`${path}/`} style={{ paddingBlock: 12 }}>{city.name}</a>)}
            </nav>
            <h2>Use a line to compare places</h2>
            <nav aria-label="Planning guides">
              {SCENARIO_ROUTES.map(({ path }) => (
                <a key={path} href={`${path}/`} style={{ display: 'flex', alignItems: 'center', minHeight: 44 }}>
                  {SCENARIO_GUIDES[path].headline}
                </a>
              ))}
              <a
                href="/honeymoon-astrocartography/"
                style={{ display: 'flex', alignItems: 'center', minHeight: 44 }}
              >
                Honeymoon Astrocartography: Venus, Jupiter &amp; Sun City Guide
              </a>
            </nav>
          </section>

          <div className="mys-filter-bar" role="region" aria-label="Filter planetary lines">
            <div>
              <div
                style={{
                  fontSize: '0.75rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--ed-muted)',
                  marginBottom: '8px',
                }}
              >
                Filter by Life Focus
              </div>
              <div className="mys-pill-row" role="group" aria-label="Life focus filter">
                {DIMENSIONS_FILTER.map((dim) => (
                  <button
                    key={dim}
                    type="button"
                    className={`mys-pill-btn ${focusDim === dim ? 'mys-pill-btn--active' : ''}`}
                    aria-pressed={focusDim === dim}
                    onClick={() => setFocusDim(dim)}
                  >
                    {dim}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: '0.75rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--ed-muted)',
                  marginBottom: '8px',
                }}
              >
                Celestial Group
              </div>
              <div className="mys-pill-row" role="group" aria-label="Celestial body group filter">
                {(
                  [
                    { id: 'all', label: 'All 12' },
                    { id: 'personal', label: 'Luminaries & Personal' },
                    { id: 'outer', label: 'Social & Outer' },
                    { id: 'modern', label: 'Chiron & North Node' },
                  ] as const
                ).map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    className={`mys-pill-btn ${bodyGroup === grp.id ? 'mys-pill-btn--active' : ''}`}
                    aria-pressed={bodyGroup === grp.id}
                    onClick={() => setBodyGroup(grp.id)}
                  >
                    {grp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="mys-mono-muted" style={{ fontSize: '0.88rem', marginBottom: '18px' }}>
            Showing <strong>{filteredPlanets.length}</strong> of 12 celestial bodies (
            <strong>{filteredPlanets.length * 4}</strong> angular lines).
          </p>

          {/* 12-Body Index Grid */}
          <section aria-label="Planetary line guides">
            <div className="mys-planet-grid">
              {filteredPlanets.map(({ planet, palette, angles, dims, route }) => (
                <div key={planet} className="mys-planet-card">
                  <div className="mys-planet-card__head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span
                        className="mys-planet-glyph"
                        style={{
                          backgroundColor: palette.tint,
                          border: `1px solid ${palette.color}`,
                          color: palette.color,
                        }}
                        aria-hidden="true"
                      >
                        {palette.glyph}
                      </span>
                      <div>
                        <h2 style={{ fontSize: '1.38rem', margin: 0 }}>
                          <a
                            href={route}
                            style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                          >
                            {palette.label} Line
                          </a>
                        </h2>
                        <div
                          className="mys-mono-muted"
                          style={{ fontSize: '0.83rem', marginTop: '2px' }}
                        >
                          {palette.archetype}
                        </div>
                      </div>
                    </div>

                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '0.75rem',
                        color: 'var(--ed-muted)',
                        whiteSpace: 'nowrap',
                      }}
                      title={`Mineral pigment: ${palette.pigment}`}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '9px',
                          height: '9px',
                          borderRadius: '50%',
                          backgroundColor: palette.color,
                          display: 'inline-block',
                        }}
                      />
                      {palette.pigment}
                    </span>
                  </div>

                  <div className="mys-planet-angles">
                    {angles.map(({ angle, interp }) => (
                      <div key={angle} className="mys-planet-angle-cell">
                        <span className="mys-planet-angle-code">
                          {palette.label} {angle}
                        </span>
                        <span style={{ color: 'var(--ed-ink-soft)' }}>{interp.theme}</span>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {dims.map((dim) => (
                      <span
                        key={dim}
                        className="mys-mono-code"
                        style={{ fontSize: '0.74rem', padding: '2px 7px' }}
                      >
                        {dim}
                      </span>
                    ))}
                  </div>

                  <div className="mys-planet-card__foot">
                    <a
                      href={route}
                      style={{
                        color: 'var(--ed-accent)',
                        textDecoration: 'none',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      Read {palette.label} Line Guide
                      <ArrowRight size={14} aria-hidden="true" />
                    </a>
                    <a
                      href={`/?planet=${planet}`}
                      className="mys-mono-muted"
                      style={{ textDecoration: 'none', fontSize: '0.82rem' }}
                    >
                      Open on 3D Earth →
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Companion Tools & Archives */}
          <section className="mys-mono-section" aria-labelledby="hub-tools-heading" style={{ marginTop: '48px' }}>
            <h2 id="hub-tools-heading">Put your planetary lines to work</h2>
            <p className="mys-mono-muted" style={{ maxWidth: '64ch' }}>
              Individual planetary lines gain full clarity when paired with relocated house shifts,
              shared partner horizons, and documented historical birth charts.
            </p>
            <div className="mys-mono-grid-2">
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/relocation-chart-calculator/"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Relocation Chart Calculator →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Compare natal vs. relocated Whole-Sign Ascendant, Midheaven, and house shifts for
                  any city on Earth.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/birthday-solar-return-map/"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Birthday Solar Return Map →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Solve your exact UTC Solar Return instant and rank 2026–2027 birthday travel
                  cities by Love, Career, Abundance, or Peace.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/astrocartography-for-love/"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Astrocartography for Love →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Explore Venus, Moon, Sun, and Descendant corridors alongside shared couples
                  horizons.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/celebrities/"
                    style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                  >
                    Rodden-Rated Celebrity Archive →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Inspect real 48-line calculations for Taylor Swift, Albert Einstein, Princess
                  Diana, and Frida Kahlo.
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
                  Score 24 destinations across 2 to 6 travelers for friend reunions, remote team
                  offsites, and nomad coliving cohorts.
                </p>
              </div>
            </div>
          </section>

          <div className="mys-mono-cta">
            <div style={{ maxWidth: '48ch' }}>
              <h2 style={{ fontSize: '1.65rem', marginBottom: '6px' }}>
                See all 48 lines wrap around your 3D Earth
              </h2>
              <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
                Computed 100% locally in your browser with VSOP87 astronomy—no account required,
                including a complimentary Chapter I Celestial Monograph preview.
              </p>
            </div>
            <a href="/" className="mys-mono-btn-primary">
              Launch Interactive 3D Atlas
              <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
        </article>
      </main>

      <footer className="mys-mono-footer">
<div style={{display:"flex",gap:"1rem",flexWrap:"wrap"}}><a href="/terms/">Terms &amp; refunds</a> <a href="/privacy/">Privacy</a> <a href="mailto:hello@mapyourstars.com">Support</a></div>
        <span>
          © {new Date().getFullYear()} MapYourStars · Cultural self-reflection and locational
          astronomy.
        </span>
        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
          <a href="/how-to-read-astrocartography-map/">Reading Guide</a>
          <a href="/astrocartography-angles-explained/">Angles Explained</a>
          <a href="/honeymoon-astrocartography/">Honeymoon Guide</a>
          <a href="/group-astrocartography-trip-planner/">Group Trip Planner</a>
          <a href="/celebrities/">Celebrities</a>
          <a href="/best-places-to-live-astrology/">Best Places</a>
          <a href="/sample-report/">Sample Report</a>
          <a href="/methodology/">Methodology</a>
        </div>
      </footer>
    </div>
  );
}

export default LinesHubPage;
