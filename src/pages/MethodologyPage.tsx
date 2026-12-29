import { useMemo } from 'react';
import {
  ANGLES,
  BASELINE_SCORE,
  DIMENSIONS,
  ORB_MAX_KM,
  PLANETS,
  orbWeight,
} from '../engine';
import type { Angle, Dimension, Planet } from '../engine';
import rawCities from '../data/relocationCities.json';
import { BIRTHPLACE_COUNT } from '../data/birthplaceCount';
import {
  EDITORIAL_THEME_CSS,
  handleEditorialRoute,
  type SeoPageProps,
} from './HowToReadPage';

const CITY_COUNT = (rawCities as unknown[]).length;

type DocumentedPlanet = Planet | 'Chiron' | 'NorthNode';

const PLANET_DISPLAY_NAMES: Partial<Record<DocumentedPlanet, string>> = {
  NorthNode: 'North Node',
};

const DOCUMENTED_PLANET_WEIGHTS: Record<DocumentedPlanet, Record<Dimension, number>> = {
  Sun: { Career: 18, Love: 10, Wealth: 12, Peace: 6, Nomad: 14 },
  Moon: { Career: 2, Love: 16, Wealth: 6, Peace: 24, Nomad: 6 },
  Mercury: { Career: 14, Love: 6, Wealth: 10, Peace: 4, Nomad: 20 },
  Venus: { Career: 10, Love: 26, Wealth: 18, Peace: 20, Nomad: 10 },
  Mars: { Career: 14, Love: 4, Wealth: 6, Peace: -10, Nomad: 12 },
  Jupiter: { Career: 22, Love: 14, Wealth: 26, Peace: 14, Nomad: 24 },
  Saturn: { Career: 16, Love: -6, Wealth: 8, Peace: -8, Nomad: -6 },
  Uranus: { Career: 8, Love: -4, Wealth: 4, Peace: -10, Nomad: 24 },
  Neptune: { Career: -4, Love: 10, Wealth: -4, Peace: 12, Nomad: 12 },
  Pluto: { Career: 12, Love: -6, Wealth: 8, Peace: -14, Nomad: 4 },
  Chiron: { Career: 6, Love: 12, Wealth: 2, Peace: 14, Nomad: 8 },
  NorthNode: { Career: 16, Love: 14, Wealth: 10, Peace: 8, Nomad: 14 },
};

const DOCUMENTED_ANGLE_MULTIPLIERS: Record<Angle, Record<Dimension, number>> = {
  MC: { Career: 1.55, Love: 0.75, Wealth: 1.25, Peace: 0.65, Nomad: 0.95 },
  IC: { Career: 0.65, Love: 1.15, Wealth: 0.95, Peace: 1.55, Nomad: 0.7 },
  ASC: { Career: 1.2, Love: 1.25, Wealth: 1.05, Peace: 0.95, Nomad: 1.45 },
  DSC: { Career: 0.95, Love: 1.55, Wealth: 1.05, Peace: 1.0, Nomad: 1.0 },
};

const METH_EXTRA_CSS = `
  .mys-meth-formula {
    margin: 22px 0;
    padding: 18px 22px;
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.82rem;
    color: var(--ed-ink);
    overflow-x: auto;
    line-height: 1.78;
    white-space: pre;
  }
`;

export function MethodologyPage(props: SeoPageProps = {}) {
  const { theme } = props;
  const sampleWeights = useMemo(
    () => [0, 75, 175, 275, 350].map((d) => ({ d, w: orbWeight(d, ORB_MAX_KM) })),
    [],
  );

  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + METH_EXTRA_CSS}</style>

      <main className="mys-mono-main">
        <article>
          <header style={{ paddingBottom: '34px' }}>
            <h1>Methodology, astronomy, and privacy</h1>
            <p className="mys-mono-lead">
              Every globe projection, line crossing, relocated house wheel, distance measurement,
              and city score on MapYourStars is computed deterministically inside your browser from
              published astronomical algorithms and open geographic datasets.
            </p>
          </header>

          {/* Section 1: Open Stack */}
          <section className="mys-mono-section" aria-labelledby="stack-heading">
            <div className="mys-mono-prose">
              <h2 id="stack-heading">Open astronomical and geographic stack</h2>
              <p>
                MapYourStars separates geometric ephemeris calculations from editorial prose. Every
                core calculation runs offline in JavaScript using permissively licensed libraries
                and public cartographic datasets:
              </p>
            </div>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th>Layer</th>
                    <th>Source / library</th>
                    <th>License</th>
                    <th>Role in MapYourStars</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Planetary Ephemeris</td>
                    <td>
                      <code className="mys-mono-code">astronomy-engine</code> (VSOP87) + local
                      Keplerian &amp; Meeus solvers
                    </td>
                    <td>MIT</td>
                    <td>
                      Apparent geocentric equatorial (RA, Dec) and tropical ecliptic coordinates,
                      true obliquity, and Greenwich Apparent Sidereal Time (GAST) for all twelve
                      bodies (48 planetary lines): ten classical and outer bodies via VSOP87,
                      Chiron via J2000 Keplerian elements, and the True North Node via Meeus
                      lunar-node perturbations.
                    </td>
                  </tr>
                  <tr>
                    <td>Birthplace Index</td>
                    <td>
                      GeoNames <code className="mys-mono-code">cities15000</code>
                    </td>
                    <td>CC BY 4.0</td>
                    <td>
                      {BIRTHPLACE_COUNT.toLocaleString()} verified global settlements with IANA
                      timezones and WGS84 coordinates, plus quantized offline night-light clusters.
                    </td>
                  </tr>
                  <tr>
                    <td>Relocation Catalog</td>
                    <td>Curated global destination atlas</td>
                    <td>CC BY 4.0</td>
                    <td>
                      {CITY_COUNT.toLocaleString()} world cities tagged across six continents with
                      curated iconic, creative, sanctuary, and hidden-gem tiers.
                    </td>
                  </tr>
                  <tr>
                    <td>Cartographic &amp; Planetarium Engine</td>
                    <td>
                      <code className="mys-mono-code">Three.js</code>, NASA Blue/Black Marble &amp;
                      Natural Earth 110m
                    </td>
                    <td>MIT / Public Domain</td>
                    <td>
                      Bundled local planetary imagery and antimeridian-clean geometry rendered as a
                      photorealistic 3D Earth and flat 2D Vellum Atlas with zero external tile or
                      CDN calls.
                    </td>
                  </tr>
                  <tr>
                    <td>Historical Timezones</td>
                    <td>
                      Native <code className="mys-mono-code">Intl.DateTimeFormat</code>
                    </td>
                    <td>Runtime standard</td>
                    <td>
                      Iterative wall-clock-to-UTC inversion using your system IANA timezone
                      database, explicitly flagging ambiguous and skipped DST hours.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mys-mono-prose" style={{ marginTop: '26px' }}>
              <h3>Timezone resolution and pre-1970 limits</h3>
              <p>
                Local birth times pass through an explicit Daylight Saving Time verification step.
                Fall-back clock transitions that occur twice set{' '}
                <code className="mys-mono-code">isDstAmbiguous</code> and present both UTC offsets;
                spring-forward skipped hours set{' '}
                <code className="mys-mono-code">isDstNonExistent</code> and advance cleanly to the
                post-transition offset.
              </p>
              <p>
                For birth years prior to <strong>1970</strong>, historical municipal offsets in
                system IANA databases can be approximate. Whenever a chart predates 1970, the engine
                flags <code className="mys-mono-code">isPre1970</code> and recommends checking the{' '}
                <code className="mys-mono-code">±30m</code> sensitivity envelope.
              </p>

              <h3>Deterministic Chiron and True North Node calculation</h3>
              <p>
                To extend the classical ten-body VSOP87 atlas to <strong>48 planetary lines</strong>{' '}
                (12 bodies × 4 angles) without any external server calls, MapYourStars runs two
                transparent analytical solvers locally in JavaScript:
              </p>
              <ul className="mys-mono-list">
                <li>
                  <strong>Chiron (J2000 Keplerian solver):</strong> integrates published JPL/MPC
                  J2000 orbital elements (<code className="mys-mono-code">a = 13.698 AU</code>,{' '}
                  <code className="mys-mono-code">e = 0.3792</code>,{' '}
                  <code className="mys-mono-code">i = 6.931°</code>) by solving Kepler&rsquo;s
                  equation <code className="mys-mono-code">M = E - e sin E</code>, subtracting
                  Earth&rsquo;s heliocentric vector, and rotating geocentric ecliptic coordinates
                  into apparent equatorial <code className="mys-mono-code">(RA, Dec)</code> via
                  true obliquity.
                </li>
                <li>
                  <strong>True North Node (Meeus Ch. 47):</strong> evaluates Jean Meeus&rsquo;s{' '}
                  <em>Astronomical Algorithms</em> mean ascending lunar node longitude combined with
                  periodic solar and lunar perturbation terms on the ecliptic plane (
                  <code className="mys-mono-code">β = 0°</code>), then projects directly to apparent
                  equatorial coordinates for unbroken meridian and horizon curves.
                </li>
              </ul>
            </div>
          </section>

          {/* Section 2: V2 Astronomical Modules */}
          <section className="mys-mono-section" aria-labelledby="v2-modules-heading">
            <div className="mys-mono-prose">
              <h2 id="v2-modules-heading">Extended astronomical layers</h2>
              <p>
                Beyond primary angular meridians and horizon curves, MapYourStars computes five
                additional deterministic overlays locally in the browser:
              </p>
            </div>

            <div className="mys-mono-grid-2">
              <div className="mys-mono-rule-item">
                <h3>Birth-moment Solar Terminator</h3>
                <p style={{ margin: 0, fontSize: '0.94rem' }}>
                  Computes the Sun&rsquo;s subsolar latitude (declination) and longitude at birth
                  UTC, tracing the exact great-circle twilight boundary and night hemisphere polygon
                  split cleanly across the ±180° antimeridian.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>Paran crossings</h3>
                <p style={{ margin: 0, fontSize: '0.94rem' }}>
                  Detects pairwise intersections across all computed planetary polylines on Earth,
                  deduplicates near-coincident nodes, and exposes east–west latitude band matching
                  within a selectable degree orb.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>Relocated birth charts (Whole-Sign)</h3>
                <p style={{ margin: 0, fontSize: '0.94rem' }}>
                  Computes true tropical ecliptic longitudes alongside local Ascendant and
                  Midheaven from local sidereal time and true obliquity, assigning all twelve bodies
                  (including Chiron and the True North Node) to Whole-Sign houses and flagging
                  angular 1st/4th/7th/10th placements.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>Local Space &amp; 2027 transits</h3>
                <p style={{ margin: 0, fontSize: '0.94rem' }}>
                  Projects horizontal planetary azimuth bearings from your origin city as spherical
                  geodesic rays, and separately computes slow-moving 2027 outer-planet angular lines
                  for seasonal timing context.
                </p>
              </div>
            </div>
          </section>

          {/* Section 3: Geometric Projection & Scoring Formulas */}
          <section className="mys-mono-section" aria-labelledby="formula-heading">
            <div className="mys-mono-prose">
              <h2 id="formula-heading">Line geometry, orb attenuation, and five-dimension scoring</h2>
              <p>
                Every celestial body generates four polylines sampled across Earth&rsquo;s surface
                and split cleanly at the ±180° antimeridian so no line wraps across the map canvas:
              </p>
            </div>

            <div className="mys-meth-formula">
{`Sub-planetary longitude (MC):  lon_MC = normalize((RA - GAST) × 15°)
Opposite meridian (IC):        lon_IC = normalize(lon_MC + 180°)
Rising horizon curve (ASC):    lon_ASC(lat) = normalize(lon_MC - acos(-tan(lat) × tan(dec)))
Setting horizon curve (DSC):   lon_DSC(lat) = normalize(lon_MC + acos(-tan(lat) × tan(dec)))

Raised-cosine orb weight:      w(d) = 0.5 × (1 + cos(π × d / ${ORB_MAX_KM}))   for 0 ≤ d < ${ORB_MAX_KM} km
                               w(d) = 0                                   for d ≥ ${ORB_MAX_KM} km`}
            </div>

            <p className="mys-mono-muted" style={{ fontSize: '0.88rem' }}>
              Live verification via <code className="mys-mono-code">orbWeight()</code>:{' '}
              {sampleWeights.map((p) => `${p.d} km → ${p.w.toFixed(2)}`).join(' · ')}. Spherical
              distances use Earth mean radius <code className="mys-mono-code">6,371.0088 km</code>.
            </p>

            <div className="mys-mono-prose" style={{ marginTop: '28px' }}>
              <h3>Planet base affinities (at exact 0 km orb)</h3>
            </div>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th>Body</th>
                    {DIMENSIONS.map((dim) => (
                      <th key={dim} className="num">
                        {dim}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PLANETS.map((planet) => (
                    <tr key={planet}>
                      <td style={{ fontWeight: 500 }}>
                        {PLANET_DISPLAY_NAMES[planet] ?? planet}
                      </td>
                      {DIMENSIONS.map((dim) => {
                        const val = DOCUMENTED_PLANET_WEIGHTS[planet][dim];
                        return (
                          <td
                            key={dim}
                            className="num"
                            style={{
                              color:
                                val < 0
                                  ? 'var(--ed-negative)'
                                  : val >= 20
                                    ? 'var(--ed-accent)'
                                    : 'var(--ed-ink)',
                            }}
                          >
                            {val > 0 ? `+${val}` : val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mys-mono-prose" style={{ marginTop: '28px' }}>
              <h3>Angle multipliers</h3>
            </div>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th>Angle</th>
                    {DIMENSIONS.map((dim) => (
                      <th key={dim} className="num">
                        {dim}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ANGLES.map((angle) => (
                    <tr key={angle}>
                      <td style={{ fontWeight: 500 }}>{angle}</td>
                      {DIMENSIONS.map((dim) => (
                        <td key={dim} className="num">
                          ×{DOCUMENTED_ANGLE_MULTIPLIERS[angle][dim].toFixed(2)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mys-meth-formula">
{`Positive delta (Δ ≥ 0):  score = ${BASELINE_SCORE} + (100 - ${BASELINE_SCORE}) × (1 - e^(-Δ / 38))
Negative delta (Δ < 0):  score = ${BASELINE_SCORE} - (${BASELINE_SCORE} - 5)   × (1 - e^( Δ / 38))
Overall composite:       round((Career + Love + Wealth + Peace + Nomad) / 5)
Couples blend:           0.70 × mean(A, B) + 0.30 × min(A, B) + mutual intersection bonus (≤ +6)`}
            </div>

            <ul className="mys-mono-list">
              <li>
                <strong>High stability:</strong> score spread across the tested window is{' '}
                <code className="mys-mono-code">≤ 5</code> points.
              </li>
              <li>
                <strong>Medium stability:</strong> score spread falls between{' '}
                <code className="mys-mono-code">6</code> and{' '}
                <code className="mys-mono-code">14</code> points.
              </li>
              <li>
                <strong>Time-sensitive:</strong> score spread is{' '}
                <code className="mys-mono-code">≥ 15</code> points—confirm birth time before
                relying on tight crossings.
              </li>
            </ul>
            <p className="mys-mono-muted" style={{ fontSize: '0.88rem' }}>
              Modeling scope note: lines are computed on a spherical Earth without topographic
              elevation or atmospheric refraction so every coordinate and score remains fully
              auditable and reproducible.
            </p>
          </section>

          {/* Section 4: Privacy */}
          <section className="mys-mono-section" aria-labelledby="privacy-heading">
            <div className="mys-mono-prose">
              <h2 id="privacy-heading">Privacy and local-first architecture</h2>
              <p>
                All ephemeris computation, timezone resolution, birthplace search, relocated house
                wheels, city scoring, and collectible 1080×1920 PNG poster rendering execute purely
                inside your browser:
              </p>
              <ul className="mys-mono-list">
                <li>
                  Your birth date, time, and coordinates are <strong>never sent to or saved in a
                  server database</strong>.
                </li>
                <li>
                  Poster exports include a privacy toggle (<strong>enabled by default</strong>) to
                  omit your birth date and exact birth time from shareable artwork.
                </li>
                <li>
                  Personal Life Map entries persist strictly in your browser&rsquo;s{' '}
                  <code className="mys-mono-code">localStorage</code> and can be cleared anytime.
                </li>
                <li>
                  Partner comparison invite links carry parameters strictly inside the client-side
                  URL hash fragment (<code className="mys-mono-code">#sync=…</code>), never sent to
                  application servers.
                </li>
              </ul>
            </div>
          </section>

          {/* Section 5: IP & Compliance */}
          <section className="mys-mono-section" aria-labelledby="compliance-heading">
            <div className="mys-mono-prose">
              <h2 id="compliance-heading">Intellectual property and compliance notice</h2>
              <p>
                MapYourStars is an independent software publication and is not affiliated with or
                endorsed by any third-party commercial astrology service or legacy cartography
                brand. All visual editions, cartographic diagrams, relocated wheel illustrations,
                editorial essays, and destination notes are original works created for this site.
              </p>
              <p>
                All outputs are offered strictly for{' '}
                <strong>cultural self-reflection, historical astronomy appreciation, and creative
                exploration</strong>. They do not constitute legal, immigration, medical,
                psychological, career, or financial advice, and carry no guarantee of personal
                outcomes.
              </p>
            </div>
          </section>

          <div className="mys-mono-cta">
            <div style={{ maxWidth: '48ch' }}>
              <h2 style={{ fontSize: '1.65rem', marginBottom: '6px' }}>
                Inspect the live engine yourself
              </h2>
              <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
                Open the printable sample dossier or launch the interactive 3D globe directly in
                your browser.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <a
                href="/sample-report"
                className="mys-mono-btn-ghost"
                style={{ padding: '11px 20px' }}
                onClick={(e) => handleEditorialRoute('/sample-report', props, e)}
              >
                View Sample Report
              </a>
              <button
                type="button"
                className="mys-mono-btn-primary"
                onClick={() => handleEditorialRoute('/', props)}
              >
                Open the interactive atlas
              </button>
            </div>
          </div>
        </article>
      </main>

      <footer className="mys-mono-footer">
<div style={{display:"flex",gap:"1rem",flexWrap:"wrap"}}><a href="/terms/">Terms &amp; refunds</a> <a href="/privacy/">Privacy</a> <a href="mailto:hello@mapyourstars.com">Support</a></div>
        <span>
          © {new Date().getFullYear()} MapYourStars · Built on open astronomy and open geo data.
        </span>
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
          <a
            href="/how-to-read-astrocartography-map"
            onClick={(e) => handleEditorialRoute('/how-to-read-astrocartography-map', props, e)}
          >
            Reading Guide
          </a>
          <a
            href="/sample-report"
            onClick={(e) => handleEditorialRoute('/sample-report', props, e)}
          >
            Sample Report
          </a>
          <a href="/vs-astro-com/">MapYourStars vs Astro.com</a>
          <a href="/" onClick={(e) => handleEditorialRoute('/', props, e)}>
            Interactive Atlas
          </a>
        </div>
      </footer>
    </div>
  );
}

export default MethodologyPage;
