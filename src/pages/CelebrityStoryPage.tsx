import { useMemo } from 'react';
import { AlertTriangle, ArrowRight, Globe, ShieldCheck, Sparkles } from 'lucide-react';
import {
  DIMENSIONS,
  ORB_MAX_KM,
  computeCautionCities,
  computeChartFromBirthInput,
  computeChartSignature,
  computeParanCrossings,
  computeRelocatedDiff,
  formatUtcOffset,
  scoreCities,
} from '../engine';
import type { BirthInput, CityLocation } from '../engine/types';
import { CELEBRITY_PRESETS, PRESET_DISCLAIMER } from '../data/celebrityPresets';
import {
  PLANET_COLORS,
  PLANET_GLYPHS,
  ZODIAC_GLYPHS,
  getCityAnswerSummary,
  getLineInterpretation,
  getRelocatedRisingShiftNarrative,
} from '../data/interpretations';
import rawCities from '../data/relocationCities.json';
import { planetToRoute, type CelebritySlug } from '../seo/routesManifest';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

export interface CelebrityStoryPageProps extends SeoPageProps {
  celebrityId?: CelebritySlug;
}

const ALL_CITIES = rawCities as CityLocation[];
const CURATED_CITIES = ALL_CITIES.filter((c) => c.tier !== 'unfiltered');

const CELEB_STORY_CSS = `
  .mys-story-meta-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
    padding: 18px 20px;
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    margin: 22px 0 28px;
  }

  .mys-story-meta-label {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--ed-muted);
    margin-bottom: 4px;
  }

  .mys-story-meta-val {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.85rem;
    color: var(--ed-ink);
  }

  .mys-sanctuary-card {
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    padding: 20px 22px;
    margin-bottom: 16px;
  }

  .mys-crucible-card {
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    border-left: 3px solid var(--ed-negative);
    padding: 18px 22px;
    margin-bottom: 14px;
  }

  @media (max-width: 720px) {
    .mys-story-meta-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
`;

export function CelebrityStoryPage(props: CelebrityStoryPageProps = {}) {
  const { theme } = props;
  const preset = useMemo(() => {
    const id = props.celebrityId ?? 'taylor-swift';
    return CELEBRITY_PRESETS.find((p) => p.id === id) ?? CELEBRITY_PRESETS[0];
  }, [props.celebrityId]);

  const analysis = useMemo(() => {
    const birthInput: BirthInput = {
      birthDate: preset.birthDate,
      birthTime: preset.birthTime,
      tz: preset.tz,
      lat: preset.lat,
      lon: preset.lon,
      city: preset.city,
      country: preset.country,
    };
    const chart = computeChartFromBirthInput(birthInput);
    const ranked = scoreCities(chart.lines, CURATED_CITIES);
    const top5 = ranked.slice(0, 5);
    const top5Ids = new Set(top5.map((c) => c.city.id));
    const crucibles = computeCautionCities(chart.lines, ALL_CITIES, 3, top5Ids);
    const parans = computeParanCrossings(chart.lines);
    const signature = computeChartSignature(chart.lines, ranked, parans);

    const leadDiff = computeRelocatedDiff(
      birthInput,
      top5[0].city.lat,
      top5[0].city.lon,
    );
    const leadShift = getRelocatedRisingShiftNarrative(
      leadDiff.natalChart.ascSign,
      leadDiff.relocatedChart.ascSign,
      top5[0].city.name,
    );

    const storyCityObj = preset.storyCity
      ? ALL_CITIES.find(
          (c) => c.name.toLowerCase() === preset.storyCity!.toLowerCase(),
        )
      : undefined;
    const storyCityScore = storyCityObj
      ? ranked.find((r) => r.city.id === storyCityObj.id) ??
        scoreCities(chart.lines, [storyCityObj])[0]
      : null;

    // Collect distinct key active planetary lines across Top 5 & Crucibles
    const activeLinesMap = new Map<
      string,
      {
        planet: (typeof top5)[0]['influences'][0]['planet'];
        angle: (typeof top5)[0]['influences'][0]['angle'];
        cityName: string;
        distanceKm: number;
        polarity: string;
      }
    >();
    for (const entry of top5) {
      for (const inf of entry.influences.slice(0, 2)) {
        if (!activeLinesMap.has(inf.lineId)) {
          activeLinesMap.set(inf.lineId, {
            planet: inf.planet,
            angle: inf.angle,
            cityName: entry.city.name,
            distanceKm: inf.distanceKm,
            polarity: inf.polarity,
          });
        }
      }
    }
    for (const c of crucibles) {
      const inf = c.dominantLine;
      if (!activeLinesMap.has(inf.lineId)) {
        activeLinesMap.set(inf.lineId, {
          planet: inf.planet,
          angle: inf.angle,
          cityName: c.city.name,
          distanceKm: inf.distanceKm,
          polarity: 'dynamic',
        });
      }
    }

    return {
      chart,
      top5,
      crucibles,
      parans,
      signature,
      leadDiff,
      leadShift,
      storyCityScore,
      keyLines: Array.from(activeLinesMap.values()).slice(0, 8),
    };
  }, [preset]);

  const rating = preset.roddenRating ?? 'AA';
  const otherCelebrities = CELEBRITY_PRESETS.filter((p) => p.id !== preset.id);

  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + CELEB_STORY_CSS}</style>

      <main className="mys-mono-main">
        <article>
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.82rem',
              color: 'var(--ed-muted)',
              marginBottom: '18px',
              flexWrap: 'wrap',
            }}
          >
            <a href="/" style={{ color: 'var(--ed-muted)', textDecoration: 'none' }}>
              MapYourStars
            </a>
            <span aria-hidden="true">/</span>
            <a href="/celebrities/" style={{ color: 'var(--ed-muted)', textDecoration: 'none' }}>
              Celebrity Archive
            </a>
            <span aria-hidden="true">/</span>
            <span aria-current="page" style={{ color: 'var(--ed-ink)' }}>
              {preset.name}
            </span>
          </nav>

          {/* Header */}
          <header style={{ paddingBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <span
                className="mys-mono-code"
                style={{
                  border: '1px solid var(--ed-rule-strong)',
                  padding: '4px 10px',
                  color: 'var(--ed-accent)',
                }}
              >
                <ShieldCheck
                  size={12}
                  style={{ verticalAlign: '-2px', marginRight: '5px' }}
                  aria-hidden="true"
                />
                RODDEN RATING {rating} · PUBLIC ARCHIVE SPECIMEN
              </span>
              <span className="mys-mono-muted" style={{ fontSize: '0.84rem' }}>
                {preset.role}
              </span>
            </div>

            <h1>{preset.name} Astrocartography Map: Power Sanctuaries &amp; Active Lines</h1>
            <p className="mys-mono-lead">
              {preset.storyNote} Below is the live deterministic 48-line projection (12 celestial
              bodies × MC/IC/ASC/DSC including Chiron and the True North Node) computed from{' '}
              {preset.name}&rsquo;s documented Rodden {rating} birth record.
            </p>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '18px' }}>
              <a href={`/?preset=${preset.id}`} className="mys-mono-btn-primary">
                <Globe size={15} aria-hidden="true" />
                Explore {preset.name}&rsquo;s Live 3D Sky →
              </a>
              <a href="/celebrities/" className="mys-mono-btn-ghost">
                All Archive Charts
              </a>
            </div>
          </header>

          {/* Archival Birth Record Metadata */}
          <div className="mys-story-meta-grid" role="region" aria-label="Documented birth record">
            <div>
              <div className="mys-story-meta-label">Local Birth Record</div>
              <div className="mys-story-meta-val">
                {preset.birthDate} · {preset.birthTime}
              </div>
            </div>
            <div>
              <div className="mys-story-meta-label">Birthplace</div>
              <div className="mys-story-meta-val">
                {preset.city}, {preset.country}
              </div>
            </div>
            <div>
              <div className="mys-story-meta-label">Resolved UTC Instant</div>
              <div className="mys-story-meta-val">
                {analysis.chart.timezone.utcIso.slice(0, 16).replace('T', ' ')}Z
              </div>
            </div>
            <div>
              <div className="mys-story-meta-label">Timezone / Rating</div>
              <div className="mys-story-meta-val">
                {formatUtcOffset(analysis.chart.timezone.offsetMinutes)} · Rodden {rating}
              </div>
            </div>
          </div>

          <p className="mys-mono-muted" style={{ fontSize: '0.86rem', marginBottom: '28px' }}>
            <strong>Public-archive note:</strong>{' '}
            {preset.note || PRESET_DISCLAIMER}{' '}
            {analysis.chart.timezone.notes.length > 0
              ? analysis.chart.timezone.notes.join(' ')
              : ''}
          </p>

          {/* Chart Signature */}
          <section className="mys-mono-section" aria-labelledby="sig-heading">
            <h2 id="sig-heading">Cosmic signature &amp; relocated anchor</h2>
            <div
              style={{
                padding: '22px 24px',
                backgroundColor: 'var(--ed-plate)',
                border: '1px solid var(--ed-rule-strong)',
                marginBottom: '22px',
              }}
            >
              <div className="mys-mono-code" style={{ color: 'var(--ed-accent)', marginBottom: '6px', display: 'inline-block' }}>
                {PLANET_GLYPHS[analysis.signature.dominantPlanet]}{' '}
                {PLANET_COLORS[analysis.signature.dominantPlanet].label}{' '}
                {analysis.signature.dominantAngle} · {analysis.signature.primaryCorridor}
              </div>
              <h3 style={{ marginTop: '4px' }}>&ldquo;{analysis.signature.headline}&rdquo;</h3>
              <p style={{ marginBottom: 0 }}>{analysis.signature.subline}</p>
            </div>

            <div className="mys-mono-prose">
              <p>
                <strong>Lead sanctuary rising shift ({analysis.top5[0].city.name}):</strong>{' '}
                {ZODIAC_GLYPHS[analysis.leadDiff.natalChart.ascSign]}{' '}
                {analysis.leadDiff.natalChart.ascSign} natal Rising →{' '}
                {ZODIAC_GLYPHS[analysis.leadDiff.relocatedChart.ascSign]}{' '}
                {analysis.leadDiff.relocatedChart.ascSign} relocated Rising.{' '}
                {analysis.leadShift.body}
              </p>
              {analysis.storyCityScore && (
                <p>
                  <strong>Biographical anchor ({analysis.storyCityScore.city.name}):</strong>{' '}
                  Composite resonance{' '}
                  <code className="mys-mono-code">{analysis.storyCityScore.overallScore}/100</code>.{' '}
                  {getCityAnswerSummary(analysis.storyCityScore).verdict}
                </p>
              )}
            </div>
          </section>

          {/* Top 5 Power Sanctuaries */}
          <section className="mys-mono-section" aria-labelledby="top5-heading">
            <div className="mys-mono-prose" style={{ marginBottom: '24px' }}>
              <h2 id="top5-heading">
                Top 5 Power Sanctuaries ({analysis.chart.lines.length} planetary lines)
              </h2>
              <p>
                Ranked deterministically across {CURATED_CITIES.length} curated global cities using
                raised-cosine orb attenuation inside {ORB_MAX_KM} km across Career, Love, Wealth,
                Peace, and Nomad dimensions.
              </p>
            </div>

            {analysis.top5.map((entry, idx) => {
              const summary = getCityAnswerSummary(entry);
              return (
                <div key={entry.city.id} className="mys-sanctuary-card">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      gap: '14px',
                      flexWrap: 'wrap',
                      marginBottom: '8px',
                    }}
                  >
                    <div>
                      <span className="mys-mono-code" style={{ marginRight: '8px' }}>
                        #0{idx + 1}
                      </span>
                      <strong style={{ fontSize: '1.2rem' }}>
                        {entry.city.name},{' '}
                        <span className="mys-mono-muted">{entry.city.country}</span>
                      </strong>
                      <span className="mys-mono-muted" style={{ fontSize: '0.84rem', marginLeft: '10px' }}>
                        · {summary.vibeTag}
                      </span>
                    </div>
                    <span
                      className="mys-mono-code"
                      style={{ color: 'var(--ed-accent)', fontWeight: 600 }}
                    >
                      Resonance {entry.overallScore}/100
                    </span>
                  </div>

                  <p style={{ fontSize: '0.94rem', marginBottom: '12px' }}>{summary.verdict}</p>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '10px 18px',
                      fontSize: '0.82rem',
                      color: 'var(--ed-muted)',
                      paddingTop: '10px',
                      borderTop: '1px solid var(--ed-rule-faint)',
                    }}
                  >
                    {DIMENSIONS.map((dim) => (
                      <span key={dim}>
                        {dim}: <strong style={{ color: 'var(--ed-ink)' }}>{entry.scores[dim]}</strong>
                      </span>
                    ))}
                  </div>

                  {entry.influences.length > 0 && (
                    <div style={{ marginTop: '10px', fontSize: '0.84rem' }}>
                      <span className="mys-mono-muted">Active lines: </span>
                      {entry.influences.slice(0, 3).map((inf, i) => (
                        <span key={inf.lineId}>
                          {i > 0 && ' · '}
                          <a
                            href={planetToRoute(inf.planet)}
                            style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                          >
                            {PLANET_GLYPHS[inf.planet]} {PLANET_COLORS[inf.planet].label}{' '}
                            {inf.angle}
                          </a>{' '}
                          <span className="mys-mono-muted">({inf.distanceKm.toFixed(1)} km)</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {/* Top 3 Crucible Zones */}
          <section className="mys-mono-section" aria-labelledby="crucible-heading">
            <div className="mys-mono-prose" style={{ marginBottom: '22px' }}>
              <h2 id="crucible-heading">
                <AlertTriangle
                  size={18}
                  style={{ verticalAlign: '-2px', marginRight: '8px', color: 'var(--ed-negative)' }}
                  aria-hidden="true"
                />
                Top 3 Crucible Zones (high-tension corridors)
              </h2>
              <p>
                Destinations sitting closely inside {preset.name}&rsquo;s Saturn, Pluto, or Mars
                angular corridors without heavy Venusian or Jovian buffering—proving grounds built
                for focused discipline rather than effortless ease.
              </p>
            </div>

            {analysis.crucibles.map((item, idx) => (
              <div key={item.city.id} className="mys-crucible-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                    marginBottom: '6px',
                  }}
                >
                  <div>
                    <span className="mys-mono-code" style={{ color: 'var(--ed-negative)', marginRight: '8px' }}>
                      C-0{idx + 1}
                    </span>
                    <strong style={{ fontSize: '1.12rem' }}>
                      {item.city.name}, <span className="mys-mono-muted">{item.city.country}</span>
                    </strong>{' '}
                    <span className="mys-mono-muted" style={{ fontSize: '0.84rem' }}>
                      ·{' '}
                      <a
                        href={planetToRoute(item.dominantLine.planet)}
                        style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                      >
                        {PLANET_GLYPHS[item.dominantLine.planet]}{' '}
                        {PLANET_COLORS[item.dominantLine.planet].label} {item.dominantLine.angle}
                      </a>{' '}
                      ({item.dominantLine.distanceKm.toFixed(1)} km)
                    </span>
                  </div>
                  <span className="mys-mono-code" style={{ color: 'var(--ed-negative)' }}>
                    Tension {item.frictionScore}/100
                  </span>
                </div>
                <div style={{ fontWeight: 600, marginBottom: '6px' }}>
                  &ldquo;{item.headline}&rdquo;
                </div>
                <p style={{ margin: 0, fontSize: '0.93rem' }}>{item.cautionNote}</p>
              </div>
            ))}
          </section>

          {/* Key Active Planetary Lines Ledger */}
          <section className="mys-mono-section" aria-labelledby="active-lines-heading">
            <h2 id="active-lines-heading">Key active planetary lines in this chart</h2>
            <p className="mys-mono-muted" style={{ fontSize: '0.92rem' }}>
              Click any celestial body below to read its complete four-angle monograph and orb decay
              guide.
            </p>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th>Planetary Line</th>
                    <th>Sample Activated City</th>
                    <th className="num">Distance</th>
                    <th>Editorial Theme</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.keyLines.map((row) => {
                    const interp = getLineInterpretation(row.planet, row.angle);
                    const pal = PLANET_COLORS[row.planet];
                    return (
                      <tr key={`${row.planet}-${row.angle}`}>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <a
                            href={planetToRoute(row.planet)}
                            style={{ color: 'var(--ed-accent)', textDecoration: 'none', fontWeight: 500 }}
                          >
                            {pal.glyph} {pal.label} {row.angle}
                          </a>
                        </td>
                        <td>{row.cityName}</td>
                        <td className="num">{row.distanceKm.toFixed(1)} km</td>
                        <td className="mys-mono-muted">{interp.theme}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Explore Other Rodden-Rated Archive Skies */}
          <section className="mys-mono-section" aria-labelledby="more-celebs-heading">
            <h2 id="more-celebs-heading" style={{ fontSize: '1.42rem' }}>
              Explore more Rodden-rated archive skies
            </h2>
            <div className="mys-mono-grid-2">
              {otherCelebrities.map((other) => (
                <div key={other.id} className="mys-mono-rule-item">
                  <h3 style={{ fontSize: '1.16rem', marginBottom: '4px' }}>
                    <a
                      href={`/celebrities/${other.id}/`}
                      style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                    >
                      {other.name}{' '}
                      <span className="mys-mono-code">Rodden {other.roddenRating ?? 'AA'}</span>
                    </a>
                  </h3>
                  <p className="mys-mono-muted" style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
                    {other.role} · {other.city}, {other.country}
                  </p>
                  <a
                    href={`/celebrities/${other.id}/`}
                    style={{
                      color: 'var(--ed-accent)',
                      textDecoration: 'none',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    Inspect Breakdown <ArrowRight size={13} aria-hidden="true" />
                  </a>
                </div>
              ))}
            </div>
          </section>

          {/* Final 1-Click 3D Sky CTA */}
          <div className="mys-mono-cta">
            <div style={{ maxWidth: '48ch' }}>
              <h2 style={{ fontSize: '1.65rem', marginBottom: '6px' }}>
                Inspect {preset.name}&rsquo;s 48 lines on the live 3D globe
              </h2>
              <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
                Spin the photorealistic 3D Earth, inspect latitude paran crossings, or switch
                instantly to enter your own birth sky privately in your browser.
              </p>
            </div>
            <a href={`/?preset=${preset.id}`} className="mys-mono-btn-primary">
              <Sparkles size={15} aria-hidden="true" />
              Open {preset.name}&rsquo;s 3D Atlas →
            </a>
          </div>
        </article>
      </main>

      <footer className="mys-mono-footer">
<div style={{display:"flex",gap:"1rem",flexWrap:"wrap"}}><a href="/terms/">Terms &amp; refunds</a> <a href="/privacy/">Privacy</a> <a href="mailto:hello@mapyourstars.com">Support</a></div>
        <span>
          © {new Date().getFullYear()} MapYourStars · {PRESET_DISCLAIMER}
        </span>
        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
          <a href="/celebrities/">All Celebrities</a>
          <a href="/lines/">All 48 Lines</a>
          <a href="/sample-report/">Sample Report</a>
          <a href="/methodology/">Methodology</a>
        </div>
      </footer>
    </div>
  );
}

export default CelebrityStoryPage;
