import { useMemo } from 'react';
import {
  DIMENSIONS,
  ORB_MAX_KM,
  compareCities,
  computeChartFromBirthInput,
  computeTimeSensitivity,
  formatUtcOffset,
  scoreCities,
} from '../engine';
import type { CityLocation, CityScoreResult } from '../engine';
import { PLANET_COLORS, getLineInterpretation } from '../data/interpretations';
import { CELEBRITY_PRESETS, PRESET_DISCLAIMER } from '../data/celebrityPresets';
import rawCities from '../data/relocationCities.json';
import {
  BrandAstrolabeMark,
  EDITORIAL_THEME_CSS,
  handleEditorialRoute,
  type SeoPageProps,
} from './HowToReadPage';

const ALL_CITIES = rawCities as CityLocation[];

const REPORT_EXTRA_CSS = `
  .mys-rep-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 24px;
    flex-wrap: wrap;
    padding-bottom: 30px;
    border-bottom: 1px solid var(--ed-rule-strong);
  }
  .mys-rep-meta {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 18px 24px;
    padding: 24px 0;
    border-bottom: 1px solid var(--ed-rule);
    font-variant-numeric: tabular-nums;
  }
  .mys-rep-meta-label {
    font-size: 0.78rem;
    color: var(--ed-muted);
    margin-bottom: 4px;
  }
  .mys-rep-meta-val {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.86rem;
    color: var(--ed-ink);
  }
  .mys-rep-city {
    padding: 26px 0;
    border-top: 1px solid var(--ed-rule-faint);
    break-inside: avoid;
  }
  .mys-rep-city:first-of-type {
    border-top: none;
    padding-top: 10px;
  }
  .mys-rep-city-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    margin-bottom: 10px;
  }
  .mys-rep-score {
    font-family: var(--font-display, 'Bodoni Moda', Georgia, serif);
    font-size: 2.3rem;
    font-weight: 500;
    color: var(--ed-accent);
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }
  .mys-rep-dim-row {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 12px;
    margin: 16px 0 18px;
    padding: 14px 18px;
    background-color: var(--ed-surface-subtle);
    border-top: 1px solid var(--ed-rule);
    border-bottom: 1px solid var(--ed-rule);
    font-variant-numeric: tabular-nums;
  }
  .mys-rep-v2-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px 36px;
    margin-top: 20px;
  }
  .mys-rep-disclaimer {
    margin-top: 34px;
    padding: 22px 24px;
    background-color: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    font-size: 0.9rem;
    color: var(--ed-muted);
    break-inside: avoid;
  }
  @media (max-width: 700px) {
    .mys-rep-meta {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .mys-rep-dim-row {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .mys-rep-v2-list {
      grid-template-columns: 1fr;
    }
  }
  @media print {
    @page {
      margin: 15mm 14mm;
    }
    .mys-mono-page {
      background: #FFFFFF !important;
      color: #18140F !important;
      font-size: 10pt;
      line-height: 1.5;
    }
    .mys-mono-header,
    .mys-mono-footer,
    .mys-mono-cta,
    .no-print {
      display: none !important;
    }
    .mys-mono-main {
      max-width: 100%;
      padding: 0;
    }
    .mys-mono-page h1,
    .mys-mono-page h2,
    .mys-mono-page h3 {
      color: #110E0A !important;
    }
    .mys-mono-page p,
    .mys-mono-table td,
    .mys-rep-meta-val {
      color: #1E1913 !important;
    }
    .mys-mono-muted,
    .mys-rep-meta-label {
      color: #554A3E !important;
    }
    .mys-rep-score,
    .mys-mono-table th {
      color: #6B4D1E !important;
    }
    .mys-mono-section,
    .mys-rep-top,
    .mys-rep-meta,
    .mys-rep-dim-row,
    .mys-rep-disclaimer {
      border-color: #C7B390 !important;
    }
    .mys-mono-table th {
      border-bottom-color: #6B4D1E !important;
    }
    .mys-mono-table td {
      border-bottom-color: #DED6C9 !important;
    }
    .mys-rep-dim-row,
    .mys-rep-disclaimer {
      background: #F6F2EC !important;
    }
    .mys-mono-section {
      padding: 22px 0;
    }
  }
`;

function findCity(id: string, fallback: CityLocation): CityLocation {
  return ALL_CITIES.find((c) => c.id === id) ?? fallback;
}

function stabilityTone(stability: string): string {
  if (stability === 'high') return 'var(--ed-positive)';
  if (stability === 'medium') return 'var(--ed-accent)';
  return 'var(--ed-negative)';
}

export function SampleReportPage(props: SeoPageProps = {}) {
  const { theme } = props;
  const preset = CELEBRITY_PRESETS[0];

  const report = useMemo(() => {
    const birthInput = {
      birthDate: preset.birthDate,
      birthTime: preset.birthTime,
      tz: preset.tz,
      lat: preset.lat,
      lon: preset.lon,
      city: preset.city,
      country: preset.country,
    };

    const { timezone, lines } = computeChartFromBirthInput(birthInput);
    const ranked = scoreCities(lines, ALL_CITIES);
    const curatedPool = ranked.filter((r) => r.city.tier !== 'unfiltered');
    const displayPool = curatedPool.length >= 6 ? curatedPool : ranked;
    const top3: CityScoreResult[] = displayPool.slice(0, 3);

    const lisbon = findCity('lisbon', displayPool[0].city);
    const tokyo = findCity('tokyo', displayPool[1].city);
    const newYork = findCity('new-york', displayPool[2].city);

    const vsLisbonTokyo = compareCities(lines, lisbon, tokyo);
    const vsTokyoNewYork = compareCities(lines, tokyo, newYork);

    const sensitivity15 = computeTimeSensitivity(birthInput, ALL_CITIES, 15);
    const sensById = new Map(sensitivity15.cities.map((c) => [c.city.id, c]));

    const verificationIds = Array.from(
      new Set([
        ...top3.map((r) => r.city.id),
        lisbon.id,
        tokyo.id,
        newYork.id,
        ...displayPool.slice(3, 6).map((r) => r.city.id),
      ]),
    );
    const verificationRows = verificationIds
      .map((id) => sensById.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    return {
      timezone,
      linesCount: lines.length,
      rankedCount: ranked.length,
      top3,
      vsLisbonTokyo,
      vsTokyoNewYork,
      sensitivitySummary: sensitivity15.summary,
      verificationRows,
    };
  }, [preset]);

  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + REPORT_EXTRA_CSS}</style>

      <header className="mys-mono-header no-print">
        <button
          type="button"
          className="mys-mono-brand"
          onClick={() => handleEditorialRoute('/', props)}
        >
          <BrandAstrolabeMark />
          <span>
            MapYour<span style={{ color: 'var(--ed-accent)' }}>Stars</span>
          </span>
        </button>
        <nav className="mys-mono-nav" aria-label="Editorial navigation">
          <a
            href="/how-to-read-astrocartography-map"
            onClick={(e) => handleEditorialRoute('/how-to-read-astrocartography-map', props, e)}
          >
            Reading Guide
          </a>
          <a
            href="/sample-report"
            aria-current="page"
            onClick={(e) => handleEditorialRoute('/sample-report', props, e)}
          >
            Sample Report
          </a>
          <a
            href="/methodology"
            onClick={(e) => handleEditorialRoute('/methodology', props, e)}
          >
            Methodology
          </a>
          <button
            type="button"
            className="mys-mono-btn-ghost"
            onClick={() => handleEditorialRoute('/', props)}
          >
            Open Atlas
          </button>
        </nav>
      </header>

      <main className="mys-mono-main">
        <article>
          {/* Printable Monograph Masthead */}
          <div className="mys-rep-top">
            <div style={{ maxWidth: '58ch' }}>
              <h1 style={{ marginBottom: '12px' }}>{preset.name}</h1>
              <p className="mys-mono-lead" style={{ fontSize: '1.14rem', marginBottom: 0 }}>
                Sample Locational Astronomy Dossier — computed live in this browser across{' '}
                {report.linesCount} planetary trajectories and {report.rankedCount} global cities.{' '}
                {PRESET_DISCLAIMER}
              </p>
            </div>
            <button
              type="button"
              className="mys-mono-btn-primary no-print"
              onClick={() => window.print()}
            >
              Print / Save PDF
            </button>
          </div>

          {/* Archive Parameters */}
          <section className="mys-rep-meta" aria-label="Archive birth parameters">
            <div>
              <div className="mys-rep-meta-label">Local Birth Date &amp; Time</div>
              <div className="mys-rep-meta-val">
                {preset.birthDate} · {preset.birthTime}
              </div>
            </div>
            <div>
              <div className="mys-rep-meta-label">Birthplace</div>
              <div className="mys-rep-meta-val">
                {preset.city}, {preset.country}
              </div>
            </div>
            <div>
              <div className="mys-rep-meta-label">Resolved UTC Instant</div>
              <div className="mys-rep-meta-val">
                {report.timezone.utcIso.replace('.000Z', 'Z')}
              </div>
            </div>
            <div>
              <div className="mys-rep-meta-label">Timezone Rule</div>
              <div className="mys-rep-meta-val">
                {preset.tz}{' '}
                <span style={{ whiteSpace: 'nowrap' }}>
                  ({formatUtcOffset(report.timezone.offsetMinutes)})
                </span>
              </div>
            </div>
          </section>

          {report.timezone.notes.length > 0 && (
            <p
              className="mys-mono-muted"
              style={{ fontSize: '0.88rem', paddingTop: '14px', marginBottom: 0 }}
            >
              <strong>Timezone verification:</strong> {report.timezone.notes.join(' ')}
            </p>
          )}

          {/* Section 1: Top Three Curated Matches */}
          <section className="mys-mono-section" aria-labelledby="top3-heading">
            <h2 id="top3-heading">Top three curated destination matches</h2>
            <p className="mys-mono-muted">
              Highest composite scores across Career, Love, Wealth, Peace, and Nomad dimensions
              using raised-cosine orb attenuation inside {ORB_MAX_KM} km.
            </p>

            {report.top3.map((entry, idx) => (
              <div key={entry.city.id} className="mys-rep-city">
                <div className="mys-rep-city-head">
                  <div>
                    <h3 style={{ marginBottom: '4px' }}>
                      {idx === 0 ? 'First match' : idx === 1 ? 'Second match' : 'Third match'} —{' '}
                      {entry.city.name}, <span className="mys-mono-muted">{entry.city.country}</span>
                    </h3>
                    <p className="mys-mono-muted" style={{ fontSize: '0.88rem', margin: 0 }}>
                      <code className="mys-mono-code">
                        {Math.abs(entry.city.lat).toFixed(2)}°{entry.city.lat >= 0 ? 'N' : 'S'},{' '}
                        {Math.abs(entry.city.lon).toFixed(2)}°{entry.city.lon >= 0 ? 'E' : 'W'}
                      </code>
                      {entry.city.vibe ? ` · ${entry.city.vibe}` : ''}
                      {entry.city.tagline ? ` — ${entry.city.tagline}` : ''}
                    </p>
                  </div>
                  <div className="mys-rep-score">{entry.overallScore}</div>
                </div>

                <div className="mys-rep-dim-row">
                  {DIMENSIONS.map((dim) => (
                    <div key={dim}>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ed-muted)' }}>{dim}</div>
                      <div
                        style={{
                          fontFamily: "var(--font-mono, 'Azeret Mono', ui-monospace, monospace)",
                          fontSize: '0.96rem',
                          fontWeight: 500,
                        }}
                      >
                        {entry.scores[dim]}
                      </div>
                    </div>
                  ))}
                </div>

                {entry.influences.length > 0 ? (
                  <div className="mys-mono-table-wrap">
                    <table className="mys-mono-table">
                      <thead>
                        <tr>
                          <th>Active line</th>
                          <th className="num">Distance</th>
                          <th className="num">Orb weight</th>
                          <th>Editorial theme</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entry.influences.slice(0, 4).map((inf) => {
                          const interp = getLineInterpretation(inf.planet, inf.angle);
                          const color = PLANET_COLORS[inf.planet].color;
                          return (
                            <tr key={inf.lineId}>
                              <td style={{ whiteSpace: 'nowrap' }}>
                                <span
                                  aria-hidden="true"
                                  style={{
                                    display: 'inline-block',
                                    width: '8px',
                                    height: '8px',
                                    borderRadius: '50%',
                                    backgroundColor: color,
                                    marginRight: '8px',
                                  }}
                                />
                                {inf.planet} {inf.angle}
                              </td>
                              <td className="num">{inf.distanceKm.toFixed(1)} km</td>
                              <td className="num">{inf.orbWeight.toFixed(2)}</td>
                              <td className="mys-mono-muted">{interp.theme}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="mys-mono-muted" style={{ fontSize: '0.9rem' }}>
                    No planetary lines fall inside {ORB_MAX_KM} km. Nearest line:{' '}
                    {entry.closestLine
                      ? `${entry.closestLine.planet} ${entry.closestLine.angle} (${entry.closestLine.distanceKm.toFixed(1)} km).`
                      : 'none.'}
                  </p>
                )}
              </div>
            ))}
          </section>

          {/* Section 2: Head-to-Head Comparisons */}
          <section className="mys-mono-section" aria-labelledby="compare-heading">
            <h2 id="compare-heading">Head-to-head city comparisons</h2>
            <p className="mys-mono-muted">
              Side-by-side comparisons across three widely considered international hubs: Lisbon,
              Tokyo, and New York.
            </p>

            {[report.vsLisbonTokyo, report.vsTokyoNewYork].map((cmp) => (
              <div
                key={`${cmp.cityA.city.id}-${cmp.cityB.city.id}`}
                style={{ marginTop: '30px', breakInside: 'avoid' }}
              >
                <h3>
                  {cmp.cityA.city.name} vs {cmp.cityB.city.name}
                </h3>
                <p className="mys-mono-muted" style={{ fontSize: '0.92rem', marginBottom: '10px' }}>
                  {cmp.summary}
                </p>

                <div className="mys-mono-table-wrap">
                  <table className="mys-mono-table">
                    <thead>
                      <tr>
                        <th>Dimension</th>
                        <th className="num">{cmp.cityA.city.name}</th>
                        <th className="num">{cmp.cityB.city.name}</th>
                        <th className="num">Delta (A − B)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cmp.dimensionDiffs.map((row) => (
                        <tr key={row.dimension}>
                          <td>{row.dimension}</td>
                          <td className="num">{row.scoreA}</td>
                          <td className="num">{row.scoreB}</td>
                          <td
                            className="num"
                            style={{
                              color:
                                row.delta > 0
                                  ? 'var(--ed-positive)'
                                  : row.delta < 0
                                    ? 'var(--ed-negative)'
                                    : 'var(--ed-muted)',
                            }}
                          >
                            {row.delta > 0 ? `+${row.delta}` : row.delta}
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td style={{ fontWeight: 600 }}>Composite overall</td>
                        <td className="num" style={{ fontWeight: 600 }}>
                          {cmp.cityA.overallScore}
                        </td>
                        <td className="num" style={{ fontWeight: 600 }}>
                          {cmp.cityB.overallScore}
                        </td>
                        <td className="num" style={{ fontWeight: 600, color: 'var(--ed-accent)' }}>
                          {cmp.overallDelta > 0 ? `+${cmp.overallDelta}` : cmp.overallDelta}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="mys-mono-muted" style={{ fontSize: '0.84rem', marginTop: '6px' }}>
                  Nearest to {cmp.cityA.city.name}:{' '}
                  {cmp.cityA.closestLine
                    ? `${cmp.cityA.closestLine.planet} ${cmp.cityA.closestLine.angle} (${cmp.cityA.closestLine.distanceKm.toFixed(1)} km)`
                    : '—'}
                  {' · '}Nearest to {cmp.cityB.city.name}:{' '}
                  {cmp.cityB.closestLine
                    ? `${cmp.cityB.closestLine.planet} ${cmp.cityB.closestLine.angle} (${cmp.cityB.closestLine.distanceKm.toFixed(1)} km)`
                    : '—'}
                </p>
              </div>
            ))}
          </section>

          {/* Section 3: ±15m Birth-Time Stability Verification */}
          <section className="mys-mono-section" aria-labelledby="stability-heading">
            <h2 id="stability-heading">Birth-time stability verification (±15 minutes)</h2>
            <p className="mys-mono-muted">
              Every dossier tests how city rankings respond to a 15-minute offset before or after
              the recorded birth time. Across all {report.rankedCount} cities,{' '}
              <strong>{report.sensitivitySummary.highCount}</strong> hold steady (spread ≤ 5),{' '}
              <strong>{report.sensitivitySummary.mediumCount}</strong> shift moderately (6–14), and{' '}
              <strong>{report.sensitivitySummary.sensitiveCount}</strong> are time-sensitive (≥ 15),
              with an average spread of{' '}
              <strong>{report.sensitivitySummary.averageSpread.toFixed(1)}</strong> points.
            </p>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th>City</th>
                    <th className="num">Nominal rank</th>
                    <th className="num">−15m</th>
                    <th className="num">Nominal</th>
                    <th className="num">+15m</th>
                    <th className="num">Spread</th>
                    <th>Stability</th>
                  </tr>
                </thead>
                <tbody>
                  {report.verificationRows.map((row) => {
                    const minus = row.sampleScores.find((s) => s.label === '-15m')?.overallScore;
                    const nom = row.sampleScores.find((s) => s.label === 'Nominal')?.overallScore;
                    const plus = row.sampleScores.find((s) => s.label === '+15m')?.overallScore;
                    return (
                      <tr key={row.city.id}>
                        <td>
                          {row.city.name}, <span className="mys-mono-muted">{row.city.country}</span>
                        </td>
                        <td className="num">#{row.primaryRank}</td>
                        <td className="num">{minus ?? '—'}</td>
                        <td className="num" style={{ fontWeight: 500 }}>
                          {nom ?? row.primaryScore}
                        </td>
                        <td className="num">{plus ?? '—'}</td>
                        <td className="num">{row.scoreSpread} pts</td>
                        <td
                          style={{
                            color: stabilityTone(row.stability),
                            textTransform: 'capitalize',
                            fontWeight: 500,
                          }}
                        >
                          {row.stability}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 4: Additional Layers Included in the Interactive Dossier */}
          <section className="mys-mono-section" aria-labelledby="dossier-scope-heading">
            <h2 id="dossier-scope-heading">Full dossier chapters &amp; deliverable scope</h2>
            <p className="mys-mono-muted">
              A purchased digital dossier ($14.90 Personal / $24.90 Couples &amp; Group via Waffo,
              PayPal, or Creem) unlocks ranked cities #4–#20 alongside every live astronomical
              overlay computed deterministically in your browser:
            </p>
            <div className="mys-rep-v2-list">
              <div className="mys-mono-rule-item">
                <h3>Paran crossings &amp; latitude bands</h3>
                <p style={{ margin: 0, fontSize: '0.93rem' }}>
                  Exact intersections where two planets hold simultaneous angles, surfacing shared
                  east–west latitude resonances for each destination.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>Relocated birth charts (Whole-Sign)</h3>
                <p style={{ margin: 0, fontSize: '0.93rem' }}>
                  Recalculated local Ascendant, Midheaven, and 12-house placements showing which
                  planets step into angular 1st, 4th, 7th, and 10th houses.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>Local Space azimuth compass</h3>
                <p style={{ margin: 0, fontSize: '0.93rem' }}>
                  Ten spherical geodesic compass rays radiating outward from your birthplace toward
                  each planet&rsquo;s exact horizon bearing.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>Solar Terminator &amp; 2027 transits</h3>
                <p style={{ margin: 0, fontSize: '0.93rem' }}>
                  Your birth-moment day–night curve plus slow-moving 2027 Jupiter, Saturn, Uranus,
                  Neptune, and Pluto angular longitudes overlaid on the globe.
                </p>
              </div>
            </div>
          </section>

          {/* Mandatory Honest Disclaimer */}
          <aside
            className="mys-rep-disclaimer"
            aria-label="Locational Astronomy and Cultural Self-Reflection Disclaimer"
          >
            <h3 style={{ fontSize: '1.18rem', marginBottom: '8px' }}>
              Locational Astronomy &amp; Cultural Self-Reflection Disclaimer
            </h3>
            <p style={{ margin: '0 0 8px' }}>
              MapYourStars is a digital software publication delivering deterministic astronomical
              line projections paired with original editorial commentary strictly for cultural
              self-reflection, creative exploration, and personal entertainment.
            </p>
            <p style={{ margin: 0 }}>
              This sample report does not constitute immigration, legal, medical, psychological,
              career, or financial advice, and makes no promise regarding outcomes in any city.
              Real-world relocation decisions should always rely on practical research, visas, local
              economics, community ties, and qualified professional counsel.
            </p>
          </aside>

          {/* CTA */}
          <div className="mys-mono-cta no-print">
            <div>
              <h3 style={{ marginBottom: '4px' }}>Generate your own globe locally</h3>
              <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                Your birth details remain inside your browser session—never uploaded to a server
                database.
              </p>
            </div>
            <button
              type="button"
              className="mys-mono-btn-primary"
              onClick={() => handleEditorialRoute('/', props)}
            >
              Open the interactive atlas
            </button>
          </div>
        </article>
      </main>

      <footer className="mys-mono-footer no-print">
        <span>
          © {new Date().getFullYear()} MapYourStars · Sample digital dossier (printable to PDF).
        </span>
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
          <a
            href="/how-to-read-astrocartography-map"
            onClick={(e) => handleEditorialRoute('/how-to-read-astrocartography-map', props, e)}
          >
            Reading Guide
          </a>
          <a href="/methodology" onClick={(e) => handleEditorialRoute('/methodology', props, e)}>
            Methodology
          </a>
          <a href="/" onClick={(e) => handleEditorialRoute('/', props, e)}>
            Interactive Atlas
          </a>
        </div>
      </footer>
    </div>
  );
}

export default SampleReportPage;
