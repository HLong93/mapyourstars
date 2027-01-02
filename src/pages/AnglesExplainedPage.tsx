import { useMemo, useState } from 'react';
import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import type { Angle, CityLocation, Planet } from '../engine/types';
import {
  ORB_MAX_KM,
  computePlanetaryLines,
  distanceToLineKm,
  orbWeight,
} from '../engine';
import {
  ANGLE_REFERENCE_ROWS,
  ANGLES_EXPLAINED_DESCRIPTION,
  ANGLES_EXPLAINED_FAQS,
  ANGLES_EXPLAINED_HEADLINE,
  ANGLES_EXPLAINED_INSTANTS,
  BENCHMARK_PLANET_CASES,
  INSPECTOR_PLANETS,
  SUN_ANGLE_ASTRONOMY,
} from '../data/anglesExplained';
import { PLANET_COLORS, getLineInterpretation } from '../data/interpretations';
import rawCities from '../data/relocationCities.json';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

const CITIES = rawCities as CityLocation[];
const SAMPLE_CHARTS = ANGLES_EXPLAINED_INSTANTS.map((iso) =>
  computePlanetaryLines(new Date(iso)),
);

const SHORT_LABEL: Record<Angle, string> = {
  ASC: 'AC (ASC)',
  DSC: 'DC (DSC)',
  MC: 'MC',
  IC: 'IC',
};

function findClosestCity(planet: Planet, angle: Angle) {
  const line0 = SAMPLE_CHARTS[0].find((l) => l.planet === planet && l.angle === angle);
  const line1 = SAMPLE_CHARTS[1].find((l) => l.planet === planet && l.angle === angle);
  if (!line0 || !line1) {
    throw new Error(`Missing fixture line for ${planet} ${angle}`);
  }
  let bestCity = CITIES[0];
  let bestKm = Number.POSITIVE_INFINITY;
  for (const city of CITIES) {
    const km = distanceToLineKm(city.lat, city.lon, line0);
    if (km < bestKm) {
      bestKm = km;
      bestCity = city;
    }
  }
  const kmAfter15 = distanceToLineKm(bestCity.lat, bestCity.lon, line1);
  return {
    city: bestCity,
    km0: bestKm,
    km15: kmAfter15,
    orbPct: Math.round(orbWeight(bestKm) * 100),
  };
}

function getCityDistancePair(planet: Planet, angle: Angle, cityId: string) {
  const city = CITIES.find((item) => item.id === cityId);
  const line0 = SAMPLE_CHARTS[0].find((l) => l.planet === planet && l.angle === angle);
  const line1 = SAMPLE_CHARTS[1].find((l) => l.planet === planet && l.angle === angle);
  if (!city || !line0 || !line1) {
    throw new Error(`Missing benchmark fixture: ${planet} ${angle} ${cityId}`);
  }
  return {
    city,
    km0: distanceToLineKm(city.lat, city.lon, line0),
    km15: distanceToLineKm(city.lat, city.lon, line1),
  };
}

const ANGLES_PAGE_CSS = `
  .angles-guide .mys-mono-main {
    max-width: 920px;
  }

  .angles-guide .angles-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    margin: 22px 0 12px;
  }

  .angles-guide .angles-actions a,
  .angles-guide .angles-chip,
  .angles-guide .angles-inline-nav a,
  .angles-guide .angles-faq summary {
    min-height: 44px;
  }

  .angles-guide .angles-inline-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 20px;
    margin-bottom: 22px;
    font-size: 0.88rem;
  }

  .angles-guide .angles-inline-nav a {
    display: inline-flex;
    align-items: center;
    color: var(--ed-muted);
    text-decoration: none;
    border-bottom: 1px solid transparent;
  }

  .angles-guide .angles-inline-nav a:hover {
    color: var(--ed-accent);
    border-bottom-color: var(--ed-accent);
  }

  .angles-guide .angles-diagram-wrap {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    padding: 20px 18px 16px;
    margin: 24px 0 28px;
  }

  .angles-guide .angles-table-note {
    font-size: 0.88rem;
    color: var(--ed-muted);
    margin: 0 0 12px;
  }

  .angles-guide .mys-mono-table td,
  .angles-guide .mys-mono-table th {
    vertical-align: top;
  }

  .angles-guide .angles-code {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.84rem;
    color: var(--ed-accent);
    white-space: nowrap;
  }

  .angles-guide .angles-km {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.88rem;
    white-space: nowrap;
  }

  .angles-guide .angles-inspector {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-strong);
    padding: 24px 22px;
    margin: 20px 0 0;
  }

  .angles-guide .angles-selector-group {
    margin-bottom: 16px;
  }

  .angles-guide .angles-selector-label {
    display: block;
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.72rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--ed-muted);
    margin-bottom: 8px;
  }

  .angles-guide .angles-chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .angles-guide .angles-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 0 14px;
    background: transparent;
    color: var(--ed-ink-soft);
    border: 1px solid var(--ed-rule);
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.9rem;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.16s ease, background-color 0.16s ease, color 0.16s ease;
  }

  .angles-guide .angles-chip:hover {
    border-color: var(--ed-accent);
    color: var(--ed-ink);
  }

  .angles-guide .angles-chip[aria-pressed="true"] {
    background: var(--ed-accent);
    border-color: var(--ed-accent);
    color: var(--ed-accent-ink);
    font-weight: 600;
  }

  .angles-guide .angles-chip:focus-visible {
    outline: 2px solid var(--ed-accent);
    outline-offset: 2px;
  }

  .angles-guide .angles-readout-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin: 18px 0;
  }

  .angles-guide .angles-stat {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule-faint);
    padding: 14px;
  }

  .angles-guide .angles-stat__label {
    display: block;
    font-size: 0.78rem;
    color: var(--ed-muted);
    margin-bottom: 4px;
  }

  .angles-guide .angles-stat__value {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 1.05rem;
    color: var(--ed-ink);
    font-weight: 600;
  }

  .angles-guide .angles-dual-callout {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    margin: 16px 0 20px;
  }

  .angles-guide .angles-callout {
    padding: 16px;
    background: var(--ed-surface-subtle);
    border-left: 3px solid var(--ed-accent);
  }

  .angles-guide .angles-callout--astro {
    border-left-color: var(--ed-sky);
  }

  .angles-guide .angles-callout__tag {
    display: block;
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.7rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--ed-muted);
    margin-bottom: 6px;
  }

  .angles-guide .angles-callout p {
    margin: 0;
    font-size: 0.94rem;
  }

  .angles-guide .angles-bridge {
    border: 1px solid var(--ed-rule-strong);
    background: var(--ed-surface);
    padding: 26px 24px;
    margin-top: 8px;
  }

  .angles-guide .angles-faq details {
    border-bottom: 1px solid var(--ed-rule-faint);
  }

  .angles-guide .angles-faq summary {
    display: flex;
    align-items: center;
    cursor: pointer;
    padding: 14px 0;
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.18rem;
    font-weight: 500;
    color: var(--ed-ink);
    list-style: none;
  }

  .angles-guide .angles-faq summary::-webkit-details-marker {
    display: none;
  }

  .angles-guide .angles-faq summary::before {
    content: '+';
    display: inline-block;
    width: 22px;
    color: var(--ed-accent);
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 1rem;
    flex-shrink: 0;
  }

  .angles-guide .angles-faq details[open] summary::before {
    content: '−';
  }

  .angles-guide .angles-faq details p {
    margin: 0 0 18px 22px;
    color: var(--ed-ink-soft);
    font-size: 0.96rem;
    max-width: 66ch;
  }

  @media (max-width: 720px) {
    .angles-guide .angles-readout-grid,
    .angles-guide .angles-dual-callout {
      grid-template-columns: 1fr;
    }

    .angles-guide .mys-mono-main {
      padding: 36px 18px 72px;
    }

    .angles-guide .angles-inspector,
    .angles-guide .angles-bridge {
      padding: 20px 16px;
    }
  }

  @media (max-width: 560px) {
    .angles-guide .mys-mono-table th,
    .angles-guide .mys-mono-table td {
      padding: 10px 8px;
      font-size: 0.82rem;
    }
  }
`;

export function AnglesExplainedPage({ theme = 'nocturne' }: SeoPageProps) {
  const [selectedPlanet, setSelectedPlanet] = useState<Planet>('Sun');
  const [selectedAngle, setSelectedAngle] = useState<Angle>('MC');

  const sunExamples = useMemo(
    () =>
      ANGLE_REFERENCE_ROWS.map((row) => ({
        row,
        match: findClosestCity('Sun', row.angle),
      })),
    [],
  );

  const benchmarkRows = useMemo(
    () =>
      BENCHMARK_PLANET_CASES.map((item) => ({
        item,
        stats: getCityDistancePair(item.planet, item.angle, item.cityId),
      })),
    [],
  );

  const activeInspection = useMemo(() => {
    const match = findClosestCity(selectedPlanet, selectedAngle);
    const interpretation = getLineInterpretation(selectedPlanet, selectedAngle);
    const palette = PLANET_COLORS[selectedPlanet];
    const angleRow = ANGLE_REFERENCE_ROWS.find((r) => r.angle === selectedAngle)!;
    const deltaKm = Math.round(match.km15 - match.km0);
    return { match, interpretation, palette, angleRow, deltaKm };
  }, [selectedPlanet, selectedAngle]);

  const activeQuery = `/?planet=${selectedPlanet}&angle=${selectedAngle}`;
  const activeDeltaLabel =
    activeInspection.deltaKm > 0
      ? `+${activeInspection.deltaKm} km`
      : `${activeInspection.deltaKm} km`;

  return (
    <div className="mys-mono-page angles-guide" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + ANGLES_PAGE_CSS}</style>

      <main className="mys-mono-main">
        <article>
          <nav className="angles-inline-nav" aria-label="Breadcrumb">
            <a href="/">MapYourStars</a>
            <span aria-hidden="true">/</span>
            <a href="/lines/">Planetary lines</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page" style={{ color: 'var(--ed-ink)' }}>
              Angles explained
            </span>
          </nav>

          <header className="mys-mono-section">
            <h1>{ANGLES_EXPLAINED_HEADLINE}</h1>
            <p className="mys-mono-lead">{ANGLES_EXPLAINED_DESCRIPTION}</p>
            <p className="mys-mono-prose" style={{ marginBottom: 0 }}>
              Every astrocartography chart prints four abbreviations beside each planet:{' '}
              <strong>AC</strong> (also written <strong>ASC</strong>), <strong>DC</strong> (also
              written <strong>DSC</strong> or <strong>DS</strong>), <strong>MC</strong>, and{' '}
              <strong>IC</strong>. Learn to read them backwards from real map coordinates—first as
              horizon and meridian geometry measured in kilometers, then as symbolic prompts you
              can test against everyday life.
            </p>

            <div className="angles-actions">
              <a className="mys-mono-btn-primary" href="/?planet=Sun&angle=MC">
                <Compass size={15} aria-hidden="true" />
                Inspect Sun MC on 3D Globe →
              </a>
              <a className="mys-mono-btn-ghost" href="/?mode=ai-dossier">
                <Sparkles size={15} aria-hidden="true" />
                Open AI 3-City Relocation Dossier →
              </a>
            </div>
            <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.88rem' }}>
              Want to see a completed comparison before entering a birth chart?{' '}
              <a
                href="/sample-report/#sample-ai-dossier-title"
                style={{ color: 'var(--ed-accent)' }}
              >
                Preview sample 3-city AI dossier
              </a>
              .
            </p>
          </header>

          {/* 1. Quick-Reference Comparison Table + SVG Diagram */}
          <section className="mys-mono-section" aria-labelledby="abbreviations-table-heading">
            <h2 id="abbreviations-table-heading">AC, DC, MC, and IC at a glance</h2>
            <p className="angles-table-note">
              Two angles trace vertical meridians (MC and IC); two trace curved horizons (AC and
              DC). Use the rightmost link to isolate any single Sun angle on the 3D globe.
            </p>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th scope="col">Abbrev.</th>
                    <th scope="col">Full name</th>
                    <th scope="col">Map geometry</th>
                    <th scope="col">Astronomical event</th>
                    <th scope="col">Symbolic arena</th>
                    <th scope="col">3D check</th>
                  </tr>
                </thead>
                <tbody>
                  {ANGLE_REFERENCE_ROWS.map((row) => (
                    <tr key={row.angle}>
                      <th scope="row" className="angles-code">
                        {row.abbreviations}
                      </th>
                      <td>{row.fullName}</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <span>{row.mapShape}</span>
                          <svg width="56" height="8" aria-hidden="true">
                            <line
                              x1="1"
                              y1="4"
                              x2="55"
                              y2="4"
                              stroke="var(--ed-accent)"
                              strokeWidth="2"
                              strokeDasharray={row.dashArray}
                            />
                          </svg>
                        </div>
                      </td>
                      <td>{row.astronomy}</td>
                      <td>{row.symbolism}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <a
                          href={`/?planet=Sun&angle=${row.angle}`}
                          style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                        >
                          Sun {row.angle} →
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <figure className="angles-diagram-wrap">
              <svg
                viewBox="0 0 680 260"
                width="100%"
                role="img"
                aria-label="Schematic showing MC upper meridian, IC lower meridian, AC eastern rising horizon, and DC western setting horizon relative to Earth"
                style={{ display: 'block', height: 'auto' }}
              >
                <rect
                  x="44"
                  y="30"
                  width="592"
                  height="182"
                  fill="none"
                  stroke="var(--ed-rule)"
                  strokeWidth="1"
                />
                <line
                  x1="44"
                  y1="121"
                  x2="636"
                  y2="121"
                  stroke="var(--ed-rule-faint)"
                  strokeWidth="1"
                />
                <text
                  x="56"
                  y="113"
                  fontSize="10.5"
                  fill="var(--ed-muted)"
                  fontFamily="var(--font-mono, monospace)"
                >
                  Equator (0° lat)
                </text>

                {/* IC lower meridian */}
                <line
                  x1="146"
                  y1="30"
                  x2="146"
                  y2="212"
                  stroke="var(--ed-muted)"
                  strokeWidth="2.2"
                  strokeDasharray="10 4 2 4"
                />
                <circle cx="146" cy="121" r="4" fill="var(--ed-muted)" />

                {/* AC / ASC curved eastern horizon */}
                <path
                  d="M 278 30 C 266 68, 250 96, 240 121 C 230 146, 214 174, 202 212"
                  fill="none"
                  stroke="var(--ed-sky)"
                  strokeWidth="2.3"
                  strokeDasharray="8 5"
                />
                <circle cx="240" cy="121" r="4.5" fill="var(--ed-sky)" />

                {/* MC upper meridian */}
                <line
                  x1="388"
                  y1="30"
                  x2="388"
                  y2="212"
                  stroke="var(--ed-accent)"
                  strokeWidth="2.6"
                />
                <circle cx="388" cy="121" r="5" fill="var(--ed-accent)" />

                {/* DC / DSC curved western horizon */}
                <path
                  d="M 498 30 C 510 68, 526 96, 536 121 C 546 146, 562 174, 574 212"
                  fill="none"
                  stroke="var(--ed-rose)"
                  strokeWidth="2.3"
                  strokeDasharray="2 5"
                />
                <circle cx="536" cy="121" r="4.5" fill="var(--ed-rose)" />

                <text x="146" y="19" textAnchor="middle" fontSize="11.5" fill="var(--ed-ink)">
                  IC (Lower Meridian)
                </text>
                <text x="278" y="19" textAnchor="middle" fontSize="11.5" fill="var(--ed-sky)">
                  AC / ASC (Rising)
                </text>
                <text
                  x="388"
                  y="19"
                  textAnchor="middle"
                  fontSize="11.5"
                  fill="var(--ed-accent)"
                  fontWeight="600"
                >
                  MC (Upper Meridian)
                </text>
                <text x="498" y="19" textAnchor="middle" fontSize="11.5" fill="var(--ed-rose)">
                  DC / DSC (Setting)
                </text>

                <text x="340" y="236" textAnchor="middle" fontSize="11.5" fill="var(--ed-muted)">
                  Straight meridians (MC &amp; IC) sit 180° apart in longitude at every latitude.
                </text>
                <text x="340" y="252" textAnchor="middle" fontSize="11.5" fill="var(--ed-muted)">
                  Horizon curves (AC &amp; DC) bend with declination and latitude: cos(H) = −tan(φ) × tan(δ).
                </text>
              </svg>
              <figcaption className="mys-mono-figcaption">
                Figure 1. Projection of all four angular lines for a single body with positive
                declination. Only MC and IC stay vertical from pole to pole.
              </figcaption>
            </figure>
          </section>

          {/* 2. Interactive Reverse-Read Map Label Inspector */}
          <section className="mys-mono-section" aria-labelledby="inspector-heading">
            <h2 id="inspector-heading">Interactive map-label decoder</h2>
            <p className="mys-mono-prose">
              Select a planet and an angle abbreviation to reverse-read a live sample calculation
              for{' '}
              <time dateTime={ANGLES_EXPLAINED_INSTANTS[0]}>1 January 2000 at 12:00 UTC</time>{' '}
              across all {CITIES.length} atlas cities—then see how far the line drifts 15 minutes
              later.
            </p>

            <div className="angles-inspector">
              <div className="angles-selector-group">
                <span className="angles-selector-label" id="inspector-planet-label">
                  1. Choose a body
                </span>
                <div
                  className="angles-chip-row"
                  role="group"
                  aria-labelledby="inspector-planet-label"
                >
                  {INSPECTOR_PLANETS.map((planet) => {
                    const pal = PLANET_COLORS[planet];
                    return (
                      <button
                        key={planet}
                        type="button"
                        className="angles-chip"
                        aria-pressed={selectedPlanet === planet}
                        onClick={() => setSelectedPlanet(planet)}
                      >
                        <span aria-hidden="true">{pal.glyph}</span>
                        <span>{pal.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="angles-selector-group">
                <span className="angles-selector-label" id="inspector-angle-label">
                  2. Choose an angle abbreviation
                </span>
                <div
                  className="angles-chip-row"
                  role="group"
                  aria-labelledby="inspector-angle-label"
                >
                  {ANGLE_REFERENCE_ROWS.map((row) => (
                    <button
                      key={row.angle}
                      type="button"
                      className="angles-chip"
                      aria-pressed={selectedAngle === row.angle}
                      onClick={() => setSelectedAngle(row.angle)}
                    >
                      {SHORT_LABEL[row.angle]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="angles-readout-grid" aria-live="polite">
                <div className="angles-stat">
                  <span className="angles-stat__label">Nearest city (12:00 UTC)</span>
                  <span className="angles-stat__value">
                    {activeInspection.match.city.name}, {activeInspection.match.city.country}
                  </span>
                </div>
                <div className="angles-stat">
                  <span className="angles-stat__label">Distance (12:00 → 12:15 UTC)</span>
                  <span className="angles-stat__value">
                    {Math.round(activeInspection.match.km0)} km →{' '}
                    {Math.round(activeInspection.match.km15)} km ({activeDeltaLabel})
                  </span>
                </div>
                <div className="angles-stat">
                  <span className="angles-stat__label">
                    Raised-cosine orb (0–{ORB_MAX_KM} km)
                  </span>
                  <span className="angles-stat__value">{activeInspection.match.orbPct}% weight</span>
                </div>
              </div>

              <div className="angles-dual-callout">
                <div className="angles-callout angles-callout--astro">
                  <span className="angles-callout__tag">Astronomical geometry (measured)</span>
                  <p>
                    <strong>
                      {activeInspection.palette.label} {SHORT_LABEL[selectedAngle]}:
                    </strong>{' '}
                    {activeInspection.angleRow.astronomy}
                  </p>
                </div>
                <div className="angles-callout">
                  <span className="angles-callout__tag">Symbolic interpretation (reflective)</span>
                  <p>
                    <strong>{activeInspection.interpretation.title}:</strong>{' '}
                    {activeInspection.interpretation.theme}. Reflection prompt:{' '}
                    <em>{activeInspection.angleRow.question}</em>
                  </p>
                </div>
              </div>

              <div className="angles-actions" style={{ marginBottom: 0 }}>
                <a className="mys-mono-btn-primary" href={activeQuery}>
                  Open {activeInspection.palette.label} {selectedAngle} in 3D →
                </a>
                <a className="mys-mono-btn-ghost" href="/?mode=ai-dossier">
                  Compare 3 cities with AI Dossier
                </a>
              </div>
            </div>
          </section>

          {/* 3. Reverse-Read All Four Sun Lines (SSR Table) */}
          <section className="mys-mono-section" aria-labelledby="sun-case-heading">
            <h2 id="sun-case-heading">Reverse-reading one real Sun chart across all four angles</h2>
            <p className="mys-mono-prose">
              The fastest way to trust angle abbreviations is to test them on the Sun, because you
              can picture sunrise, sunset, noon, and midnight immediately. For the public fixture on{' '}
              <time dateTime={ANGLES_EXPLAINED_INSTANTS[0]}>1 January 2000 at 12:00 UTC</time>, the
              atlas measures shortest spherical distance from each city center to the exact solar
              curve, then re-measures 15 minutes later at 12:15 UTC.
            </p>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th scope="col">Label</th>
                    <th scope="col">Nearest atlas city</th>
                    <th scope="col">12:00 UTC</th>
                    <th scope="col">12:15 UTC</th>
                    <th scope="col">What the Sun is literally doing</th>
                    <th scope="col">3D view</th>
                  </tr>
                </thead>
                <tbody>
                  {sunExamples.map(({ row, match }) => (
                    <tr key={row.angle}>
                      <th scope="row" className="angles-code">
                        Sun {SHORT_LABEL[row.angle]}
                      </th>
                      <td>
                        {match.city.name}, {match.city.country}
                      </td>
                      <td className="angles-km">{Math.round(match.km0)} km</td>
                      <td className="angles-km">{Math.round(match.km15)} km</td>
                      <td>{SUN_ANGLE_ASTRONOMY[row.angle]}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <a
                          href={`/?planet=Sun&angle=${row.angle}`}
                          style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                        >
                          Open →
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Five Benchmark Planetary Angle Cases */}
          <section className="mys-mono-section" aria-labelledby="benchmark-heading">
            <h2 id="benchmark-heading">Five planetary line benchmarks in kilometers</h2>
            <p className="angles-table-note">
              Same public instant (1 Jan 2000, 12:00 UTC vs. 12:15 UTC). Each link opens the
              matching single-angle monograph or filters the 3D globe directly.
            </p>
            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th scope="col">Line</th>
                    <th scope="col">Benchmark city</th>
                    <th scope="col">12:00 UTC</th>
                    <th scope="col">12:15 UTC</th>
                    <th scope="col">Reading note</th>
                    <th scope="col">Links</th>
                  </tr>
                </thead>
                <tbody>
                  {benchmarkRows.map(({ item, stats }) => (
                    <tr key={item.guideHref}>
                      <th scope="row" className="angles-code">
                        {item.label}
                      </th>
                      <td>
                        {stats.city.name}, {stats.city.country}
                      </td>
                      <td className="angles-km">{Math.round(stats.km0)} km</td>
                      <td className="angles-km">{Math.round(stats.km15)} km</td>
                      <td>{item.note}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <a
                          href={item.guideHref}
                          style={{ color: 'var(--ed-accent)', display: 'block' }}
                        >
                          Read {item.planet} {item.angle} guide
                        </a>
                        <a
                          href={`/?planet=${item.planet}&angle=${item.angle}`}
                          style={{ color: 'var(--ed-muted)', display: 'block', fontSize: '0.84rem' }}
                        >
                          3D filter →
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 5. Astronomy vs Symbolism */}
          <section className="mys-mono-section mys-mono-prose" aria-labelledby="geometry-heading">
            <h2 id="geometry-heading">Separating astronomical geometry from symbolic reading</h2>
            <p>
              Confusing calculated sky geometry with life predictions is the single biggest trap in
              astrocartography. Keep the two layers distinct every time you inspect a city:
            </p>
            <ul>
              <li>
                <strong>Calculated astronomy (deterministic):</strong> Every MC longitude equals{' '}
                <code>(RA − GAST) × 15°</code>, where RA is the body’s right ascension and GAST is
                Greenwich apparent sidereal time. The IC lies exactly 180° away. AC and DC solve for
                zero altitude on an ideal horizon using declination and observer latitude. Surface
                distances are great-circle separations measured in kilometers.
              </li>
              <li>
                <strong>Clock sensitivity (measurable):</strong> Because Earth turns 15° per hour,
                four minutes of birth-time uncertainty shifts meridians by 1° of longitude—about
                111 km at the equator, 85 km at 40° latitude, and 69 km at London’s latitude
                (51.5°N).
              </li>
              <li>
                <strong>Orb weighting (standardized model):</strong> Within{' '}
                <strong>{ORB_MAX_KM} km</strong>, MapYourStars applies a raised-cosine weight:{' '}
                <code>(1 + cos(π × d / 350)) / 2</code>. That yields 100% directly on the curve, 50%
                at 175 km, and 0% at 350 km or farther.
              </li>
              <li>
                <strong>Symbolic reading (interpretive):</strong> Associating MC with public roles,
                IC with home, AC with arrival, or DC with partnership offers vocabulary for
                journaling and neighborhood comparisons. It is not a forecast, clinical advice, or a
                substitute for checking visas, budgets, and daily commutes.
              </li>
            </ul>
            <p>
              <a href="/methodology/" style={{ color: 'var(--ed-accent)' }}>
                Read the full VSOP87 calculation &amp; scoring methodology →
              </a>
            </p>
          </section>

          {/* 6. Bridge to 3D Atlas & AI 3-City Relocation Dossier */}
          <section className="mys-mono-section" aria-labelledby="ai-dossier-bridge-heading">
            <div className="angles-bridge">
              <h2 id="ai-dossier-bridge-heading" style={{ marginTop: 0 }}>
                From one angle label to a real 3-city relocation brief
              </h2>
              <p className="mys-mono-prose" style={{ marginBottom: '18px' }}>
                Most real moves do not sit cleanly on one textbook line—you might be comparing an MC
                line in one city against a DC crossing and a quieter IC option elsewhere. Once you
                isolate your strongest angles on the 3D globe, open the zero-PII{' '}
                <strong>AI 3-City Relocation Dossier</strong> to weigh kilometer distances,
                relocated house shifts, and everyday trade-offs side by side without transmitting
                birth dates, birth times, or personal identifiers.
              </p>
              <div className="angles-actions" style={{ margin: 0 }}>
                <a className="mys-mono-btn-primary" href="/?mode=ai-dossier">
                  Compose My 3-City AI Dossier →
                </a>
                <a className="mys-mono-btn-ghost" href="/sample-report/#sample-ai-dossier-title">
                  Preview Sample Dossier
                </a>
                <a className="mys-mono-btn-ghost" href="/compare-cities/">
                  Compare Two Cities
                </a>
              </div>
            </div>
          </section>

          {/* 7. FAQ Section matching FAQPage JSON-LD verbatim */}
          <section className="mys-mono-section angles-faq" aria-labelledby="angles-faq-heading">
            <h2 id="angles-faq-heading">Frequently asked questions</h2>
            {ANGLES_EXPLAINED_FAQS.map((faq) => (
              <details key={faq.question}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </section>

          {/* 8. Related Guides */}
          <section className="mys-mono-section" aria-labelledby="related-angles-heading">
            <h2 id="related-angles-heading">Continue exploring</h2>
            <div className="mys-mono-grid-2">
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/how-to-read-astrocartography-map/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    How to Read an Astrocartography Map →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Full field guide covering paran crossings, Local Space azimuths, relocated charts,
                  and birth-time stability audits.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a href="/lines/" style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}>
                    All 48 Planetary Lines Index →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Filter all 12 celestial bodies across MC, IC, ASC, and DSC by Career, Love,
                  Wealth, Peace, or Nomad focus.
                </p>
              </div>
            </div>
            <div className="angles-actions" style={{ marginTop: '24px' }}>
              <a className="mys-mono-btn-primary" href="/">
                Launch Interactive 3D Atlas
                <ArrowRight size={15} aria-hidden="true" />
              </a>
            </div>
          </section>
        </article>
      </main>

      <footer className="mys-mono-footer">
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <a href="/terms/">Terms &amp; refunds</a>
          <a href="/privacy/">Privacy</a>
          <a href="mailto:hello@mapyourstars.com">Support</a>
        </div>
        <span>
          © {new Date().getFullYear()} MapYourStars · Deterministic VSOP87 astronomy &amp; symbolic
          relocation prompts.
        </span>
        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
          <a href="/lines/">Lines</a>
          <a href="/how-to-read-astrocartography-map/">Reading Guide</a>
          <a href="/methodology/">Methodology</a>
          <a href="/sample-report/">Sample Report</a>
          <a href="/compare-cities/">Compare Cities</a>
        </div>
      </footer>
    </div>
  );
}

export default AnglesExplainedPage;
