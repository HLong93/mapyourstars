import {
  ANGLES,
  ANGLE_MULTIPLIERS,
  BASELINE_SCORE,
  DIMENSIONS,
  EARTH_RADIUS_KM,
  ORB_MAX_KM,
  PLANETS,
  PLANET_BASE_AFFINITY,
  UNKNOWN_SAMPLE_HOURS,
  orbWeight,
} from '../engine/astrocartography';
import rawCities from '../data/relocationCities.json';
import { BIRTHPLACE_COUNT } from '../data/birthplaceCount';
import { EDITORIAL_THEME_CSS, handleEditorialRoute, type SeoPageProps } from './HowToReadPage';

const METHOD_CSS = `
  .mys-method .mys-mono-main { overflow-wrap: anywhere; }
  .mys-method .mys-mono-prose a, .mys-method details a {
    color: var(--ed-accent); text-decoration: underline; text-underline-offset: .2em;
  }
  .mys-method :focus-visible { outline: 2px solid var(--ed-accent); outline-offset: 3px; }
  .mys-method header { padding-bottom: 12px; }
  .mys-method-note {
    margin: 0 0 22px;
    padding: 12px 16px;
    background: var(--ed-plate);
    border-left: 2px solid var(--ed-accent);
    font-size: 0.94rem;
    color: var(--ed-muted);
    max-width: 64ch;
  }
  .mys-method .mys-mono-section { padding: 42px 0; }
  .mys-method .mys-mono-prose > :last-child { margin-bottom: 0; }
  .mys-method .mys-mono-prose h3 { margin-top: 28px; }
  .mys-method-example {
    display: grid; grid-template-columns: 44% 1fr; align-items: center; gap: 30px;
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    border-top: 2px solid var(--ed-accent);
    padding: 26px 28px;
    margin: 34px 0 38px;
  }
  .mys-method-example svg { width: 100%; max-width: 340px; margin: auto; color: var(--ed-accent); display: block; }
  .mys-method-example figcaption { max-width: 44ch; }
  .mys-method-example p:last-child { margin-bottom: 0; }
  .mys-method details {
    margin-top: 26px;
    border-top: 1px solid var(--ed-rule);
    border-bottom: 1px solid var(--ed-rule);
  }
  .mys-method summary {
    color: var(--ed-accent);
    cursor: pointer;
    padding: 16px 0;
    font-weight: 500;
    list-style: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .mys-method summary::-webkit-details-marker { display: none; }
  .mys-method summary::after {
    content: '+';
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 1.15rem;
    color: var(--ed-accent);
    flex-shrink: 0;
  }
  .mys-method details[open] > summary::after { content: '−'; }
  .mys-method pre {
    white-space: pre-wrap;
    line-height: 1.75;
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: .86rem;
    background: var(--ed-plate);
    padding: 18px 20px;
    border: 1px solid var(--ed-rule-faint);
    border-left: 2px solid var(--ed-accent);
    margin: 16px 0 22px;
  }
  .mys-method .mys-mono-table th[scope=row] { color: var(--ed-ink); font-weight: 500; }
  .mys-method .mys-mono-table tbody tr:hover { background: var(--ed-surface-subtle); }
  .mys-method .mys-mono-table caption {
    text-align: left;
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.18rem;
    font-weight: 500;
    color: var(--ed-ink);
    padding-bottom: 10px;
  }
  .mys-orb-scale {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10px;
    padding: 18px;
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    list-style: none;
    font-variant-numeric: tabular-nums;
    margin: 24px 0 26px;
  }
  .mys-orb-scale li {
    display: grid;
    gap: 6px;
    padding: 4px 6px;
  }
  .mys-orb-scale span {
    color: var(--ed-muted);
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: .8rem;
  }
  .mys-orb-scale strong {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: .95rem;
    font-weight: 500;
    color: var(--ed-ink);
  }
  .mys-orb-scale i { display: block; height: 5px; background: var(--ed-rule-faint); border-radius: 1px; overflow: hidden; }
  .mys-orb-scale b { display: block; height: 100%; background: var(--ed-accent); }
  .mys-method-cta-copy { max-width: 44ch; }
  .mys-method-cta-copy h2 { font-size: 1.55rem; margin-bottom: 6px; }
  .mys-method-cta-copy p { margin: 0; font-size: 0.94rem; color: var(--ed-muted); }
  .mys-method-cta-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
  @media (max-width: 640px) {
    .mys-method-example { grid-template-columns: 1fr; padding: 18px; gap: 18px; }
    .mys-method .mys-mono-main { padding: 28px 18px 52px; }
    .mys-method .mys-mono-table th:first-child {
      position: sticky; left: 0; background: var(--ed-bg); padding-right: 6px;
    }
    .mys-method .mys-mono-table .num { padding-inline: 4px; font: .82rem/1.6 system-ui, sans-serif; }
    .mys-orb-scale { gap: 6px; padding: 12px 10px; }
    .mys-orb-scale li { padding: 2px; }
    .mys-orb-scale span { font-size: .72rem; }
    .mys-orb-scale strong { font-size: .84rem; }
  }
`;

function MeridianExample() {
  return (
    <figure className="mys-method-example">
      <svg viewBox="0 0 320 246" role="img" aria-labelledby="meridian-title">
        <title id="meridian-title">Earth from the North Pole: MC at 30° east, IC at 150° west, rising at 60° west and setting at 120° east.</title>
        <g stroke="currentColor" fill="none">
          <circle cx="160" cy="122" r="87" strokeDasharray="1 5.8" strokeWidth="3" opacity=".45" />
          <circle cx="160" cy="122" r="79" strokeWidth="1.2" />
          <circle cx="160" cy="122" r="52" opacity=".32" />
          <circle cx="160" cy="122" r="26" opacity=".28" />
          <path d="M160 43V201M81 122H239" opacity=".78" />
          <path d="M199.5 53.6L120.5 190.4" strokeDasharray="3 4" opacity=".55" />
          <path d="M194 63A68 68 0 0 0 166 54l6-3m-6 3 5 5" strokeWidth="1.2" />
        </g>
        <g fill="currentColor">
          <circle cx="160" cy="43" r="5.2" /><circle cx="160" cy="201" r="4" />
          <circle cx="81" cy="122" r="4" /><circle cx="239" cy="122" r="4" />
        </g>
        <g textAnchor="middle" fill="var(--ed-ink)" fontSize="13.5" fontWeight="500">
          <text x="160" y="21" fill="var(--ed-accent)">MC · 30° E</text>
          <text x="160" y="232">IC · 150° W</text>
          <text x="34" y="118">DSC</text><text x="34" y="136" fill="var(--ed-muted)" fontSize="12">120° E</text>
          <text x="286" y="118">ASC</text><text x="286" y="136" fill="var(--ed-muted)" fontSize="12">60° W</text>
          <text x="215" y="45" fill="var(--ed-muted)" fontSize="12">0°</text>
        </g>
      </svg>
      <figcaption>
        <h2>One sky, four lines</h2>
        <p>
          Looking down on the North Pole, imagine a body above the equator at 30° east. It is
          crossing the upper meridian there, rising at 60° west and setting at 120° east.
          The lower crossing is on the far side of Earth, at 150° west.
        </p>
        <p className="mys-mono-muted">Illustration only. The dashed line marks Greenwich’s meridian and its opposite.</p>
      </figcaption>
    </figure>
  );
}

function ScoringTables() {
  return (
    <details>
      <summary>Inspect the equations, planet weights and angle multipliers</summary>
      <p>RA and GAST are in hours. Longitudes are east-positive and wrapped to ±180°.</p>
      <pre>{`MC = wrap((RA − GAST) × 15°)
IC = wrap(MC + 180°)
H = acos(−tan(latitude) × tan(declination))
ASC = wrap(MC − H)   DSC = wrap(MC + H)

For 0 ≤ d < ${ORB_MAX_KM} km:
w(d) = 0.5 × (1 + cos(π × d / ${ORB_MAX_KM}))
Otherwise, for d ≥ ${ORB_MAX_KM} km: w(d) = 0`}</pre>
      <p>
        The hour angle H applies only where the body meets the horizon. The engine traces the
        equivalent semicircles in three dimensions. For each theme, multiply the planet weight
        by the angle multiplier and the proximity weight, then sum the contributions.
        The scorer skips negligible weights and rounds contributions to two decimals.
      </p>
      <div className="mys-mono-table-wrap" tabIndex={0} role="region" aria-label="Planet weights by theme">
        <table className="mys-mono-table">
          <caption>Planet base affinities at zero distance</caption>
          <thead><tr>
            <th scope="col">Body</th>
            {DIMENSIONS.map(dim => <th key={dim} scope="col" className="num">{dim}</th>)}
          </tr></thead>
          <tbody>
            {PLANETS.map(planet => (
              <tr key={planet}>
                <th scope="row">{planet === 'NorthNode' ? 'North Node' : planet}</th>
                {DIMENSIONS.map(dim => {
                  const value = PLANET_BASE_AFFINITY[planet][dim] ?? 0;
                  return <td className="num" key={dim}>{value > 0 ? '+' : ''}{value}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mys-mono-table-wrap" tabIndex={0} role="region" aria-label="Angle multipliers by theme">
        <table className="mys-mono-table">
          <caption>Angle multipliers</caption>
          <thead><tr>
            <th scope="col">Angle</th>
            {DIMENSIONS.map(dim => <th key={dim} scope="col" className="num">{dim}</th>)}
          </tr></thead>
          <tbody>
            {ANGLES.map(angle => (
              <tr key={angle}>
                <th scope="row">{angle}</th>
                {DIMENSIONS.map(dim => (
                  <td key={dim} className="num">×{ANGLE_MULTIPLIERS[angle][dim].toFixed(2)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>With Δ as the sum for a theme, the score starts at {BASELINE_SCORE} and flattens toward either end:</p>
      <pre>{`Δ ≥ 0: ${BASELINE_SCORE} + (100 − ${BASELINE_SCORE}) × (1 − exp(−Δ / 38))
Δ < 0: ${BASELINE_SCORE} − (${BASELINE_SCORE} − 5) × (1 − exp(Δ / 38))`}</pre>
      <p>
        The overall score starts with the rounded average of the five theme scores. Saturn,
        Pluto or Mars within 120 km can subtract up to 28 points unless a Sun, Jupiter or Venus
        line in that range carries at least as much weight as the strongest of the three.
        An unopposed dominant Saturn, Pluto or Mars line under 90 km caps the result at 66.
      </p>
      <p>
        For two people the blend is 70% of the mean plus 30% of the lower score, with up to
        six extra points for a shared intersection. A city’s score spread across sampled times
        is labeled high stability at 0–5 points, medium at 6–14 and time-sensitive at 15 or more.
        Testing just one time cannot reveal uncertainty.
      </p>
    </details>
  );
}

export function MethodologyPage(props: SeoPageProps = {}) {
  return (
    <div className="mys-mono-page mys-method" data-theme={props.theme}>
      <style>{EDITORIAL_THEME_CSS + METHOD_CSS}</style>
      <main className="mys-mono-main">
        <article>
          <header>
            <h1>From a birth time to a line on the globe</h1>
            <p className="mys-mono-lead">
              At the moment you were born, where on Earth was Venus rising? MapYourStars draws
              the places that share that view. Geometry puts the line on the map. The meaning
              you give it is a separate question.
            </p>
            <p className="mys-method-note">
              The readings are for entertainment and self-reflection. Neither a line nor a city
              score predicts how a move, relationship or career will turn out.
            </p>
            <nav className="mys-mono-toc" aria-label="Methodology sections">
              <a href="#clock-heading">Clock &amp; UTC</a>
              <a href="#sky-heading">VSOP87 ephemeris</a>
              <a href="#geometry-heading">Four angular lines</a>
              <a href="#orb-heading">Distance &amp; orb</a>
              <a href="#sources-heading">Sources &amp; privacy</a>
            </nav>
          </header>
          <MeridianExample />

          <section className="mys-mono-section" aria-labelledby="clock-heading">
            <div className="mys-mono-prose">
              <h2 id="clock-heading">Start with the clock, not the map</h2>
              <p>
                A birth record usually shows local time. The birthplace identifies a time zone,
                and the browser uses its historical rules to convert the reading to Coordinated
                Universal Time (UTC). Today’s offset might be wrong for that date. When daylight
                saving time ends, the same hour can occur twice. The calculator flags repeated
                and skipped times. Records before 1970 can be less reliable in some time zones.
              </p>
              <p>
                Earth turns about 15° relative to the stars in an hour. Four minutes of uncertainty
                can shift a meridian by roughly one degree. The body moves too, and a degree of
                longitude covers less ground near the poles. If the record says “around noon,”
                compare times on either side of noon with the date and birthplace held fixed.
              </p>
              <h3>What if the birth time is unknown?</h3>
              <p>
                A date alone cannot locate a personal line. Noon is an example, not a recovered
                birth time. The engine’s unknown-time sensitivity check samples six local times
                ({UNKNOWN_SAMPLE_HOURS.map(hour => `${String(hour).padStart(2, '0')}:00`).join(', ')}).
                It can show how city scores vary, but it misses the hours between samples and
                cannot identify the correct chart. Avoid interpreting a close crossing as exact.
              </p>
            </div>
          </section>

          <section className="mys-mono-section" id="stack-heading" aria-labelledby="sky-heading">
            <div className="mys-mono-prose">
              <h2 id="sky-heading">What VSOP87 contributes</h2>
              <p>
                <a href="https://github.com/cosinekitty/astronomy">Astronomy Engine</a> uses
                selected terms from VSOP87, a mathematical model of planetary motion. Adding
                periodic terms for a given time gives positions relative to the Sun. To find a
                direction in our sky, the calculation also needs Earth’s position. A planet’s
                longitude around the Sun is not a longitude on a world map.
              </p>
              <p>
                The Moon has a separate lunar model, and Pluto uses a numerical model.
                MapYourStars estimates Chiron’s orbit from Keplerian elements and calculates
                the True North Node using lunar terms from Jean Meeus’s <em>Astronomical Algorithms</em>.
                That node is where the Moon’s orbit crosses the ecliptic heading north, not
                a visible body.
              </p>
              <p>
                For each direction we need two coordinates for the date: right ascension (RA),
                measured in hours around the celestial equator, and declination, measured in
                degrees north or south of it. For the ten standard bodies the atlas uses one
                reference observer at 0° latitude, 0° longitude and sea level rather than a
                different observer in each city. This choice matters most for the nearby Moon.
              </p>
            </div>
          </section>

          <section className="mys-mono-section" id="formula-heading" aria-labelledby="geometry-heading">
            <div className="mys-mono-prose">
              <h2 id="geometry-heading">How a direction becomes four lines</h2>
              <h3>Midheaven (MC) and Imum Coeli (IC)</h3>
              <p>
                Greenwich apparent sidereal time (GAST) tells us which right ascension crosses
                the Greenwich meridian. Subtract GAST from the body’s RA and multiply by 15° per
                hour. In the illustration, an RA of 10 hours and a GAST of 8 hours give an upper
                crossing at 30° east. The opposite meridian, 180° away, is the IC at 150° west.
              </p>
              <p>
                The MC does not mean the body is directly overhead everywhere along the line.
                It reaches the zenith only where the observer’s latitude also matches the
                body’s declination.
              </p>
              <h3>Ascendant (ASC or AC) and Descendant (DSC or DC)</h3>
              <p>
                Imagine an arrow pointing toward the body and another pointing straight up from
                where you stand. When the arrows form a right angle, the body is on the ideal
                horizon. On a spherical Earth these locations form a great circle. Its rising
                half is ASC and its setting half is DSC. At some high latitudes a body may never
                rise or set that day.
              </p>
              <p>
                The flat atlas splits curves at ±180° longitude. A line can leave one edge and
                continue on the other. The geometric horizon ignores hills, buildings and
                atmospheric refraction. Do not use it for navigation or timing an observation.
              </p>
            </div>
          </section>

          <section className="mys-mono-section" aria-labelledby="orb-heading">
            <div className="mys-mono-prose">
              <h2 id="orb-heading">How close is close? Distance and orb</h2>
              <p>
                We measure the shortest angular distance to the correct half of the line, not
                pixels on a screenshot. If the nearest point on the full circle belongs to the
                other half, an endpoint is closer on the intended arc. Multiplying the angle in
                radians by Earth’s mean radius ({EARTH_RADIUS_KM.toLocaleString('en-US', { maximumFractionDigits: 4 })} km)
                gives the distance on the surface.
              </p>
              <p>
                The <strong>orb</strong> is the distance range chosen for scoring, not an error
                margin in the planet’s orbit. A raised cosine gives full weight on the line,
                half at {ORB_MAX_KM / 2} km and zero at or beyond {ORB_MAX_KM} km.
              </p>
              <ul className="mys-orb-scale" aria-label="Distance and proximity weight">
                {[0, 75, ORB_MAX_KM / 2, 275, ORB_MAX_KM].map(distance => {
                  const weight = `${Math.round(orbWeight(distance, ORB_MAX_KM) * 100)}%`;
                  return (
                    <li key={distance}>
                      <span>{distance} km</span>
                      <i aria-hidden="true"><b style={{ width: weight }} /></i>
                      <strong>{weight}</strong>
                    </li>
                  );
                })}
              </ul>
              <p>
                Planet weights, angle multipliers and themes are editorial choices. A 50% weight
                does not mean a 50% chance of finding work or meeting someone. Compare the{' '}
                <a href="/embed/line-glossary/">planet line glossary</a> with the{' '}
                <a href="/lines/">full index of 48 lines</a> to see how the same planet can
                suggest different questions.
              </p>
            </div>
            <ScoringTables />
          </section>

          <section className="mys-mono-section" aria-labelledby="sources-heading">
            <div className="mys-mono-prose">
              <h2 id="sources-heading">Sources, privacy and practical limits</h2>
              <p>
                The birthplace index adapts {BIRTHPLACE_COUNT.toLocaleString('en-US')} entries from{' '}
                <a href="https://www.geonames.org/">GeoNames cities15000</a>. The relocation catalog
                covers {rawCities.length} destinations. Both datasets use the{' '}
                <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0 license</a>.
                Astronomy Engine and Three.js are MIT-licensed. NASA Blue Marble and Black Marble
                imagery and Natural Earth geography provide the visual context. Switching between
                globe and flat map does not change the spherical distances.
              </p>
              <p id="v2-modules-heading">
                The same sky coordinates support the solar day–night boundary, line crossings
                and relocated Whole-Sign charts. Local Space draws bearings from an origin,
                while transit maps use a different instant. Check the layer, time zone and UTC
                time first if two maps disagree.
              </p>
              <p id="privacy-heading">
                Chart calculations run in your browser. Saved places can remain on your device,
                and a shared link may reveal chart information to its recipients. See the{' '}
                <a href="/privacy/">privacy policy</a> for storage, analytics and checkout.
                To report a discrepancy, email <a href="mailto:hello@mapyourstars.com">hello@mapyourstars.com</a>
                {' '}with a fictional UTC example, body, angle and approximate location, not a birth certificate.
              </p>
              <p id="compliance-heading">
                MapYourStars is an independent publication. Its developer sets the scoring weights;
                no third-party astrology service endorses the atlas. Readings are not scientifically
                validated predictions or legal, immigration, medical, psychological, career or
                financial advice. For a move, check visas, housing, health care and your own
                experience of the place rather than relying on a score.
              </p>
            </div>
          </section>
          <div className="mys-mono-cta">
            <div className="mys-method-cta-copy">
              <h2>Inspect these equations on your own chart</h2>
              <p>Compute all 48 planetary lines locally in your browser or preview a finished relocation monograph.</p>
            </div>
            <div className="mys-method-cta-actions">
              <a href="/sample-report/" className="mys-mono-btn-ghost"
                onClick={e => handleEditorialRoute('/sample-report', props, e)}>View sample report</a>
              <a href="/" className="mys-mono-btn-primary"
                onClick={e => handleEditorialRoute('/', props, e)}>Open the interactive atlas</a>
            </div>
          </div>
        </article>
      </main>
      <footer className="mys-mono-footer">
        <span>© {new Date().getFullYear()} MapYourStars</span>
        <a href="/how-to-read-astrocartography-map/"
          onClick={e => handleEditorialRoute('/how-to-read-astrocartography-map', props, e)}>Reading guide</a>
        <a href="/vs-astro-com/"
          onClick={e => handleEditorialRoute('/vs-astro-com', props, e)}>MapYourStars vs Astro.com</a>
        <a href="/vs-astro-seek/"
          onClick={e => handleEditorialRoute('/vs-astro-seek', props, e)}>MapYourStars vs Astro-Seek</a>
        <a href="/terms/">Terms &amp; refunds</a>
        <a href="/privacy/">Privacy</a>
        <a href="mailto:hello@mapyourstars.com">Support</a>
      </footer>
    </div>
  );
}

export default MethodologyPage;
