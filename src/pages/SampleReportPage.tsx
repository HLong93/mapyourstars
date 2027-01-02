import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CalendarClock, ShieldCheck, Sparkles } from 'lucide-react';
import {
  DIMENSIONS,
  ORB_MAX_KM,
  computeCautionCities,
  computeChartFromBirthInput,
  computeChartSignature,
  computeParanCrossings,
  computePersonalTransits,
  computeRelocatedDiff,
  computeTimeSensitivity,
  findParansForLatitude,
  formatUtcOffset,
  scoreCities,
} from '../engine';
import type { CityLocation, CityScoreResult } from '../engine';
import {
  PARCHMENT_PLANET_COLORS,
  PLANET_COLORS,
  PLANET_GLYPHS,
  ZODIAC_GLYPHS,
  getCityAnswerSummary,
  getLineInterpretation,
  getParanNarrative,
  getRelocatedRisingShiftNarrative,
  getRelocatedSignNarrative,
} from '../data/interpretations';
import { PRESET_DISCLAIMER } from '../data/celebrityPresets';
import rawCities from '../data/relocationCities.json';
import {
  SAMPLE_CHAPTER_BADGE,
  computeSampleChapterComparisons,
  describeDeltaLeader,
  formatSignedDelta,
  getSampleArchivePresets,
  presetToSampleBirthInput,
} from '../lib/sampleChapter';
import { extractAuditRow } from '../lib/sampleChapterAudit';
import { usePersonalOffer, type PersonalOfferView } from '../lib/personalOffer';
import { RelocatedWheel } from '../components/RelocatedWheel';
import {
  MonographAstrolabeCrest,
  MonographPrinterIcon,
  RegionalStarMapPlate,
  formatLifestyleTags,
} from '../components/MonographReader';
import { AiRelocationDossierPanel } from '../components/AiRelocationDossier';
import { buildSafeDossierPayload } from '../lib/aiDossier';
import { handleEditorialRoute, type SeoPageProps } from './HowToReadPage';
import '../styles/monograph.css';

const ALL_CITIES = rawCities as CityLocation[];

export const SAMPLE_HASH_TARGETS = new Set([
  '#personal',
  '#lisbon-vs-tokyo',
  '#tokyo-vs-new-york',
  '#sample-ai-dossier-title',
]);

function formatCoord(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
}

function formatPlanetName(planet: keyof typeof PLANET_COLORS): string {
  return PLANET_COLORS[planet]?.label ?? planet;
}

export interface SampleReportPageProps extends SeoPageProps {
  ownsReport?: boolean;
  offerOverride?: PersonalOfferView;
}

export function SampleReportPage(props: SampleReportPageProps) {
  const { theme, ownsReport = false, offerOverride } = props;
  const liveOffer = usePersonalOffer(ownsReport);
  const offer = offerOverride ?? liveOffer;

  // The lazy client page replaces the pre-rendered fragment target; restore deep-link position.
  useEffect(() => {
    let frame = 0;
    function scrollToFragment() {
      cancelAnimationFrame(frame);
      if (!SAMPLE_HASH_TARGETS.has(window.location.hash)) return;
      const targetId = window.location.hash.slice(1);
      frame = requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView({ block: 'start' });
      });
    }
    scrollToFragment();
    window.addEventListener('hashchange', scrollToFragment);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', scrollToFragment);
    };
  }, []);

  const archiveSamples = useMemo(() => getSampleArchivePresets(), []);

  const [selectedId, setSelectedId] = useState<string>(archiveSamples[0].id);

  const preset = useMemo(
    () => archiveSamples.find((p) => p.id === selectedId) ?? archiveSamples[0],
    [archiveSamples, selectedId],
  );

  const report = useMemo(() => {
    const birthInput = presetToSampleBirthInput(preset);

    const { timezone, lines } = computeChartFromBirthInput(birthInput);
    const ranked = scoreCities(lines, ALL_CITIES);
    const curatedPool = ranked.filter((r) => r.city.tier !== 'unfiltered');
    const displayPool = curatedPool.length >= 6 ? curatedPool : ranked;
    const top3: CityScoreResult[] = displayPool.slice(0, 3);
    const leadCity = top3[0];

    const parans = computeParanCrossings(lines);
    const signature = computeChartSignature(lines, displayPool, parans);
    const leadDiff = computeRelocatedDiff(birthInput, leadCity.city.lat, leadCity.city.lon);
    const leadShift = getRelocatedRisingShiftNarrative(
      leadDiff.natalChart.ascSign,
      leadDiff.relocatedChart.ascSign,
      leadCity.city.name,
    );
    const leadParans = findParansForLatitude(leadCity.city.lat, parans, 1.25).slice(0, 2);

    const topIds = new Set(top3.map((r) => r.city.id));
    const cautionPreview = computeCautionCities(lines, ALL_CITIES, 3, topIds);
    const personalTransits = computePersonalTransits(birthInput, displayPool.slice(0, 10), 2026, 2027).slice(0, 4);

    const chapterComparisons = computeSampleChapterComparisons(preset, lines);

    const sensitivity15 = computeTimeSensitivity(birthInput, ALL_CITIES, 15);
    const sensById = new Map(sensitivity15.cities.map((c) => [c.city.id, c]));

    const relocatedDiffsByCityId = new Map<string, ReturnType<typeof computeRelocatedDiff>>();
    const paranCountsByCityId = new Map<string, number>();
    for (const entry of top3) {
      relocatedDiffsByCityId.set(
        entry.city.id,
        entry.city.id === leadCity.city.id
          ? leadDiff
          : computeRelocatedDiff(birthInput, entry.city.lat, entry.city.lon),
      );
      paranCountsByCityId.set(
        entry.city.id,
        findParansForLatitude(entry.city.lat, parans, 1.25).length,
      );
    }

    const aiDossierPayload = buildSafeDossierPayload({
      focus: 'Overall',
      subjectStyle: 'sample',
      chartSignature: signature,
      topCities: top3,
      cautionCities: cautionPreview.slice(0, 2),
      personalTransits,
      relocatedDiffsByCityId,
      paranCountsByCityId,
      sensitivityResult: sensitivity15,
    });

    const pairCityIds = chapterComparisons.flatMap((item) => [item.cityA.id, item.cityB.id]);
    const verificationIds = Array.from(
      new Set([
        ...top3.map((r) => r.city.id),
        ...pairCityIds,
        ...displayPool.slice(3, 6).map((r) => r.city.id),
      ]),
    );
    const verificationRows = verificationIds
      .map((id) => sensById.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .map(extractAuditRow);

    return {
      birthInput,
      timezone,
      lines,
      parans,
      signature,
      leadCity,
      leadDiff,
      leadShift,
      leadParans,
      rankedCount: ranked.length,
      top3,
      cautionPreview,
      personalTransits,
      chapterComparisons,
      sensitivitySummary: sensitivity15.summary,
      verificationRows,
      aiDossierPayload,
    };
  }, [preset]);

  const cleanUtc = report.timezone.utcIso.replace('.000Z', 'Z');
  const leadSummary = getCityAnswerSummary(report.leadCity);
  const leadTags = formatLifestyleTags(report.leadCity.city);

  return (
    <div className="monograph-standalone" data-theme={theme}>
      <div className="monograph-scroll" style={{ overflow: 'visible' }}>
        {/* Sleek Archive Switcher & Print Pill Bar */}
        <div className="monograph-sample-bar no-print" role="region" aria-label="Sample archive controls">
          <div className="monograph-sample-tabs" role="tablist" aria-label="Choose archive monograph sample">
            {archiveSamples.map((item) => {
              const active = item.id === preset.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`monograph-sample-tab ${active ? 'monograph-sample-tab--active' : ''}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  {item.name} ({item.roddenRating ?? 'AA'})
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="monograph-btn monograph-btn--ghost"
              onClick={() => window.print()}
            >
              <MonographPrinterIcon size={15} />
              Print / Save as PDF
            </button>
            <button
              type="button"
              className="monograph-btn monograph-btn--gold"
              onClick={() => handleEditorialRoute('/', props)}
            >
              <Sparkles size={14} aria-hidden="true" />
              Chart My Sky — Chapter I Free
            </button>
          </div>
        </div>

        <article className="monograph-book">
          {/* ==============================================================
              PLATE 0 — ARCHIVAL MONOGRAPH COVER
              ============================================================== */}
          <section className="monograph-cover-plate" aria-label="Sample monograph cover">
            <div className="monograph-cover-frame">
              <div className="monograph-cover-frame-inner">
                <div className="monograph-cover-kicker">
                  SPECIMEN ARCHIVE MONOGRAPH · RODDEN RATING {preset.roddenRating ?? 'AA'}
                </div>

                <MonographAstrolabeCrest size={88} />

                <p className="monograph-cover-inscription">
                  A Celestial Monograph Prepared for
                </p>
                <h1 className="monograph-cover-title">{preset.name}</h1>
                <p className="monograph-cover-subtitle">
                  Live browser-computed specimen across {report.lines.length} planetary trajectories
                  (including Chiron &amp; North Node) and {report.rankedCount} curated global
                  destinations. {PRESET_DISCLAIMER}
                </p>

                <div className="monograph-cover-rule" aria-hidden="true" />

                <div className="monograph-cover-meta">
                  <div>
                    <div className="monograph-cover-meta-label">Local Birth Record</div>
                    <div className="monograph-cover-meta-val">
                      {preset.birthDate} · {preset.birthTime}
                    </div>
                  </div>
                  <div>
                    <div className="monograph-cover-meta-label">Birthplace</div>
                    <div className="monograph-cover-meta-val">
                      {preset.city}, {preset.country}
                    </div>
                  </div>
                  <div>
                    <div className="monograph-cover-meta-label">Resolved UTC Instant</div>
                    <div className="monograph-cover-meta-val">{cleanUtc}</div>
                  </div>
                  <div>
                    <div className="monograph-cover-meta-label">Timezone Rule</div>
                    <div className="monograph-cover-meta-val">
                      {preset.tz} ({formatUtcOffset(report.timezone.offsetMinutes)})
                    </div>
                  </div>
                </div>

                <div className="monograph-cover-serial">
                  <span>VSOP87</span>
                  <span>·</span>
                  <span>48 PLANETARY LINES</span>
                  <span>·</span>
                  <span>TROPICAL</span>
                  <span>·</span>
                  <span>WHOLE SIGN</span>
                </div>
              </div>
            </div>
          </section>

          {/* ==============================================================
              CHAPTER I — COSMIC SIGNATURE & #01 LEAD SANCTUARY DEEP PLATE
              ============================================================== */}
          <section className="monograph-chapter" aria-labelledby="sample-ch1-title">
            <header className="monograph-chapter__head">
              <div className="monograph-chapter__numeral">I</div>
              <div>
                <div className="monograph-chapter__eyebrow">
                  Cosmic Mirror &amp; #01 Lead Sanctuary Plate
                </div>
                <h2 id="sample-ch1-title" className="monograph-chapter__title">
                  {report.leadCity.city.name}, {report.leadCity.city.country}
                </h2>
                <p className="monograph-chapter__intro">
                  Every visitor to MapYourStars receives their own complete Chapter I plate free—
                  including this engraved vector star map, relocated alter-ego wheel, and active orb
                  ledger—before ever deciding to commission the full 30-page edition.
                </p>
              </div>
            </header>

            {report.timezone.notes.length > 0 && (
              <p className="monograph-prose" style={{ fontSize: '0.94rem', color: 'var(--mg-muted)' }}>
                <strong>Timezone verification:</strong> {report.timezone.notes.join(' ')}
              </p>
            )}

            <div className="monograph-mirror-box">
              <div className="monograph-mirror-box__kicker">
                {PLANET_GLYPHS[report.signature.dominantPlanet]}{' '}
                {formatPlanetName(report.signature.dominantPlanet)}{' '}
                {report.signature.dominantAngle} Signature · {report.signature.primaryCorridor}
              </div>
              <h3 className="monograph-mirror-box__headline">
                &ldquo;{report.signature.headline}&rdquo;
              </h3>
              <p className="monograph-prose" style={{ marginBottom: 0 }}>
                {report.signature.subline}
              </p>
            </div>

            {/* Lead Sanctuary Header — Strict CSS Grid prevents orphan score wrap! */}
            <div className="monograph-city-header">
              <div>
                <div className="monograph-city-rank">
                  First Match (#01) · {leadSummary.vibeTag}
                </div>
                <h3 className="monograph-city-name">
                  {report.leadCity.city.name}, <span>{report.leadCity.city.country}</span>
                </h3>
                <div className="monograph-city-coords">
                  {formatCoord(report.leadCity.city.lat, report.leadCity.city.lon)}
                  {report.leadCity.city.climate ? ` · ${report.leadCity.city.climate}` : ''}
                  {report.leadCity.city.tagline ? ` — ${report.leadCity.city.tagline}` : ''}
                </div>
              </div>
              <div className="monograph-score-badge">
                <span className="monograph-score-badge__num">{report.leadCity.overallScore}</span>
                <span className="monograph-score-badge__label">Resonance</span>
              </div>
            </div>

            {leadTags.length > 0 && (
              <div className="monograph-tag-row">
                {leadTags.map((tag) => (
                  <span
                    key={tag.label}
                    className={`monograph-tag ${
                      tag.tone === 'stable'
                        ? 'monograph-tag--stable'
                        : tag.tone === 'bronze'
                          ? 'monograph-tag--bronze'
                          : ''
                    }`}
                  >
                    {tag.label}
                  </span>
                ))}
              </div>
            )}

            {/* Inline Engraved Vector Regional Star-Map Plate */}
            <RegionalStarMapPlate
              city={report.leadCity.city}
              lines={report.lines}
              parans={report.parans}
              plateNumber="PLATE I"
            />

            <p className="monograph-prose">{leadSummary.verdict}</p>
            <div className="monograph-hold-gently">
              <strong>Hold gently:</strong>
              {leadSummary.watchOut}
            </div>

            {/* Relocated Wheel + Alter-Ego Narrative */}
            <div className="monograph-wheel-spread">
              <div>
                <RelocatedWheel
                  chart={report.leadDiff.relocatedChart}
                  cityName={report.leadCity.city.name}
                  theme="parchment"
                  diff={report.leadDiff}
                  compact
                />
              </div>
              <div>
                <div className="monograph-city-rank">
                  Relocated Alter-Ego · {report.leadDiff.risingShiftLabel}
                </div>
                <h4 className="monograph-subhead" style={{ marginTop: 2, marginBottom: 8 }}>
                  {report.leadShift.headline}
                </h4>
                <p className="monograph-prose" style={{ fontSize: '1rem' }}>
                  {report.leadShift.body}
                </p>
                <p
                  className="monograph-prose"
                  style={{ fontSize: '0.94rem', color: 'var(--mg-muted)', marginBottom: 0 }}
                >
                  <strong>Relocated Midheaven ({report.leadDiff.relocatedChart.mcSign}):</strong>{' '}
                  {getRelocatedSignNarrative(report.leadDiff.relocatedChart.mcSign, 'MC')}
                </p>
              </div>
            </div>

            {report.leadParans.length > 0 && (
              <div className="monograph-paran-grid">
                {report.leadParans.map((p) => {
                  const narr = getParanNarrative(p.planetA, p.angleA, p.planetB, p.angleB);
                  return (
                    <div key={p.id} className="monograph-paran-card">
                      <div className="monograph-paran-card__title">
                        {PLANET_GLYPHS[p.planetA]} {narr.headline} ·{' '}
                        {Math.abs(p.lat).toFixed(1)}°{p.lat >= 0 ? 'N' : 'S'}
                      </div>
                      <p className="monograph-paran-card__body">{narr.body}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* ==============================================================
              CHAPTER II — TOP THREE CURATED POWER SANCTUARIES
              ============================================================== */}
          <section className="monograph-chapter" aria-labelledby="sample-ch2-title">
            <header className="monograph-chapter__head">
              <div className="monograph-chapter__numeral">II</div>
              <div>
                <div className="monograph-chapter__eyebrow">
                  Compendium Specimen (#01–#03 of 20)
                </div>
                <h2 id="sample-ch2-title" className="monograph-chapter__title">
                  Top Three Curated Destination Matches
                </h2>
                <p className="monograph-chapter__intro">
                  Composite resonance across Career, Love, Wealth, Peace, and Nomad dimensions using
                  raised-cosine orb attenuation inside {ORB_MAX_KM} km. Complete editions expand
                  this ledger through rank #20.
                </p>
              </div>
            </header>

            {report.top3.map((entry, idx) => {
              const summary = getCityAnswerSummary(entry);
              const tags = formatLifestyleTags(entry.city);
              return (
                <div key={entry.city.id} className="monograph-city-card">
                  <div className="monograph-city-header">
                    <div>
                      <div className="monograph-city-rank">
                        {idx === 0 ? 'First Match (#01)' : idx === 1 ? 'Second Match (#02)' : 'Third Match (#03)'}{' '}
                        · {summary.vibeTag}
                      </div>
                      <h3 className="monograph-city-name">
                        {entry.city.name}, <span>{entry.city.country}</span>
                      </h3>
                      <div className="monograph-city-coords">
                        {formatCoord(entry.city.lat, entry.city.lon)}
                        {entry.city.tagline ? ` — ${entry.city.tagline}` : ''}
                      </div>
                    </div>
                    <div className="monograph-score-badge">
                      <span className="monograph-score-badge__num">{entry.overallScore}</span>
                      <span className="monograph-score-badge__label">Overall</span>
                    </div>
                  </div>

                  {tags.length > 0 && (
                    <div className="monograph-tag-row">
                      {tags.map((tag) => (
                        <span
                          key={tag.label}
                          className={`monograph-tag ${tag.tone === 'stable' ? 'monograph-tag--stable' : ''}`}
                        >
                          {tag.label}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="monograph-axes">
                    {DIMENSIONS.map((dim) => (
                      <div key={dim}>
                        <div className="monograph-axis-head">
                          <span className="monograph-axis-name">{dim}</span>
                          <span className="monograph-axis-val">{entry.scores[dim]}</span>
                        </div>
                        <div className="monograph-axis-track">
                          <div
                            className="monograph-axis-fill"
                            style={{ width: `${Math.max(4, Math.min(100, entry.scores[dim]))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="monograph-prose" style={{ marginBottom: 12 }}>
                    {summary.verdict}
                  </p>

                  {entry.influences.length > 0 ? (
                    <div className="monograph-table-wrap">
                      <table className="monograph-table">
                        <thead>
                          <tr>
                            <th>Active Line</th>
                            <th className="num">Distance</th>
                            <th className="num">Orb</th>
                            <th>Editorial Theme</th>
                          </tr>
                        </thead>
                        <tbody>
                          {entry.influences.slice(0, 4).map((inf) => {
                            const interp = getLineInterpretation(inf.planet, inf.angle);
                            const color = PARCHMENT_PLANET_COLORS[inf.planet] ?? '#7d5824';
                            return (
                              <tr key={inf.lineId}>
                                <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                                  <span
                                    className="monograph-dot"
                                    style={{ backgroundColor: color, marginRight: 7 }}
                                  />
                                  {PLANET_GLYPHS[inf.planet]} {formatPlanetName(inf.planet)}{' '}
                                  {inf.angle}
                                </td>
                                <td className="num">{inf.distanceKm.toFixed(1)} km</td>
                                <td className="num">{Math.round(inf.orbWeight * 100)}%</td>
                                <td>{interp.theme}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="monograph-prose" style={{ fontSize: '0.94rem', color: 'var(--mg-muted)' }}>
                      No planetary lines fall inside {ORB_MAX_KM} km. Nearest line:{' '}
                      {entry.closestLine
                        ? `${formatPlanetName(entry.closestLine.planet)} ${entry.closestLine.angle} (${entry.closestLine.distanceKm.toFixed(1)} km).`
                        : 'none.'}
                    </p>
                  )}
                </div>
              );
            })}
          </section>

          {/* ==============================================================
              INTERACTIVE AI 3-CITY RELOCATION DOSSIER PREVIEW
              ============================================================== */}
          <AiRelocationDossierPanel
            payload={report.aiDossierPayload}
            contextLabel={`Specimen Archive · ${preset.name} (Rodden ${preset.roddenRating ?? 'AA'})`}
            headingId="sample-ai-dossier-title"
            pricingMode="price-neutral"
            onFreeExit={() => handleEditorialRoute('/', props)}
            freeExitLabel="Keep comparing cities on the free 3D globe"
            onSecondaryAction={() => handleEditorialRoute('/', props)}
            secondaryActionLabel="Compose My Own Personal Monograph"
          />
          <p className="no-print" style={{ margin: '12px 0 24px', fontSize: '0.92rem', opacity: 0.88 }}>
            New to AC, DC, MC, and IC labels in the comparison?{' '}
            <a href="/astrocartography-angles-explained/" style={{ color: 'inherit', textDecoration: 'underline' }}>
              Read Astrocartography Angles Explained
            </a>{' '}
            for kilometer examples and horizon vs. meridian geometry.
          </p>

          {/* ==============================================================
              CHAPTER III — CRUCIBLE ZONES & PERSONAL 2026–2027 TRANSIT EXCERPT
              ============================================================== */}
          <section className="monograph-chapter" aria-labelledby="sample-ch3-title">
            <header className="monograph-chapter__head">
              <div className="monograph-chapter__numeral">III</div>
              <div>
                <div className="monograph-chapter__eyebrow">
                  Crucible Avoidance &amp; Personal Timing Excerpt
                </div>
                <h2 id="sample-ch3-title" className="monograph-chapter__title">
                  High-Tension Zones &amp; 2026–2027 Personal Windows
                </h2>
                <p className="monograph-chapter__intro">
                  A preview of the Shadow &amp; Crucible Avoidance Map alongside true natal-keyed
                  2026–2027 outer-planet windows—switch between Taylor Swift and Albert Einstein
                  above to verify how every transit window changes strictly with the birth sky.
                </p>
              </div>
            </header>

            {report.cautionPreview.length > 0 && (
              <>
                <h3 className="monograph-subhead" style={{ marginTop: 0 }}>
                  <AlertTriangle
                    size={15}
                    style={{ verticalAlign: '-2px', marginRight: 7, color: 'var(--mg-caution)' }}
                    aria-hidden="true"
                  />
                  Crucible Avoidance Preview (Top 3 of 10)
                </h3>
                {report.cautionPreview.map((item, idx) => (
                  <div key={item.city.id} className="monograph-caution-card">
                    <div className="monograph-city-header" style={{ marginBottom: 6 }}>
                      <div>
                        <div className="monograph-city-rank" style={{ color: 'var(--mg-caution)' }}>
                          Crucible C-0{idx + 1} · {PLANET_GLYPHS[item.dominantLine.planet]}{' '}
                          {formatPlanetName(item.dominantLine.planet)} {item.dominantLine.angle} ·{' '}
                          {item.dominantLine.distanceKm.toFixed(1)} km
                        </div>
                        <h4 className="monograph-city-name" style={{ fontSize: '1.35rem' }}>
                          {item.city.name}, <span>{item.city.country}</span>
                        </h4>
                      </div>
                      <div className="monograph-score-badge monograph-score-badge--caution">
                        <span className="monograph-score-badge__num">{item.frictionScore}</span>
                        <span className="monograph-score-badge__label">Tension</span>
                      </div>
                    </div>
                    <div className="monograph-caution-card__headline">&ldquo;{item.headline}&rdquo;</div>
                    <p className="monograph-prose" style={{ marginBottom: 0 }}>
                      {item.cautionNote}
                    </p>
                  </div>
                ))}
              </>
            )}

            {report.personalTransits.length > 0 && (
              <>
                <h3 className="monograph-subhead">
                  <CalendarClock
                    size={15}
                    style={{ verticalAlign: '-2px', marginRight: 7, color: 'var(--mg-bronze)' }}
                    aria-hidden="true"
                  />
                  Personal 2026–2027 Transit Windows ({preset.name})
                </h3>
                <div className="monograph-transit-list">
                  {report.personalTransits.map((win) => (
                    <div key={win.id} className="monograph-transit-card">
                      <div className="monograph-transit-date">
                        <div className="monograph-transit-month">{win.monthLabel}</div>
                        <div className="monograph-transit-orb">
                          Orb {win.orbDeg.toFixed(1)}° · {win.aspect}
                        </div>
                      </div>
                      <div>
                        <h4 className="monograph-transit-headline">{win.headline}</h4>
                        <p className="monograph-prose" style={{ marginBottom: 0, fontSize: '0.98rem' }}>
                          {win.note}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* ==============================================================
              CHAPTER IV — COMPARISONS, ±15m STABILITY AUDIT & SCOPE
              ============================================================== */}
          <section className="monograph-chapter" aria-labelledby="sample-ch4-title">
            <header className="monograph-chapter__head">
              <div className="monograph-chapter__numeral">IV</div>
              <div>
                <div className="monograph-chapter__eyebrow">
                  Verification Ledgers &amp; Full Monograph Scope
                </div>
                <h2 id="sample-ch4-title" className="monograph-chapter__title">
                  Head-to-Head Comparisons &amp;{' '}
                  <span style={{ fontFamily: "var(--font-serif, 'EB Garamond', Georgia, serif)" }}>
                    ±
                  </span>
                  15m Birth-Time Audit
                </h2>
                <p className="monograph-chapter__intro">
                  Side-by-side comparison across Lisbon, Tokyo, and New York followed by a live
                  ±15-minute sensitivity check testing score stability across {report.rankedCount}{' '}
                  destinations.
                </p>
              </div>
            </header>

            {report.chapterComparisons.map((item) => {
              const cmp = item.comparison;
              return (
                <section
                  key={item.pair.slug}
                  id={item.pair.sampleAnchor}
                  aria-labelledby={`sample-cmp-${item.pair.slug}`}
                  style={{ marginBottom: 32, breakInside: 'avoid', scrollMarginTop: '90px' }}
                >
                  <h3
                    id={`sample-cmp-${item.pair.slug}`}
                    className="monograph-subhead"
                    style={{ marginTop: 0, marginBottom: 4 }}
                  >
                    {cmp.cityA.city.name} vs {cmp.cityB.city.name}
                  </h3>
                  <p
                    style={{
                      margin: '0 0 10px',
                      fontFamily: 'var(--font-sans, sans-serif)',
                      fontSize: '0.82rem',
                      color: 'var(--mg-muted)',
                    }}
                  >
                    <strong style={{ color: 'var(--mg-bronze)' }}>{SAMPLE_CHAPTER_BADGE}</strong> ·
                    Archive chart: {preset.name} (Rodden {preset.roddenRating ?? 'AA'})
                  </p>
                  <p className="monograph-prose" style={{ fontSize: '0.98rem', marginBottom: 10 }}>
                    {item.formattedSummary}
                  </p>

                  <div className="monograph-table-wrap monograph-table-wrap--compare">
                    <table
                      className="monograph-table monograph-table--compare"
                      aria-label={`${cmp.cityA.city.name} (A) vs ${cmp.cityB.city.name} (B) dimension comparison`}
                    >
                      <thead>
                        <tr>
                          <th scope="col">Dimension</th>
                          <th scope="col" className="num">
                            {cmp.cityA.city.name} (A)
                          </th>
                          <th scope="col" className="num">
                            {cmp.cityB.city.name} (B)
                          </th>
                          <th scope="col" className="num">
                            Delta (A − B)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {cmp.dimensionDiffs.map((row) => (
                          <tr key={row.dimension}>
                            <th scope="row" className="monograph-compare-dim">
                              {row.dimension}
                            </th>
                            <td className="num" data-label={`${cmp.cityA.city.name} (A)`}>
                              {row.scoreA} / 100
                            </td>
                            <td className="num" data-label={`${cmp.cityB.city.name} (B)`}>
                              {row.scoreB} / 100
                            </td>
                            <td
                              className="num monograph-compare-delta"
                              data-label="Delta (A − B)"
                              style={{
                                color:
                                  row.delta > 0
                                    ? 'var(--mg-positive)'
                                    : row.delta < 0
                                      ? 'var(--mg-caution)'
                                      : 'var(--mg-muted)',
                              }}
                            >
                              <span className="monograph-delta-stack">
                                <span className="monograph-delta-val">
                                  {formatSignedDelta(row.delta)}{' '}
                                  {Math.abs(row.delta) === 1 ? 'pt' : 'pts'}
                                </span>
                                <span className="monograph-delta-dir">
                                  {describeDeltaLeader(
                                    row.delta,
                                    cmp.cityA.city.name,
                                    cmp.cityB.city.name,
                                  )}
                                </span>
                              </span>
                            </td>
                          </tr>
                        ))}
                        <tr className="monograph-compare-overall">
                          <th scope="row" className="monograph-compare-dim">
                            Composite overall
                          </th>
                          <td
                            className="num"
                            data-label={`${cmp.cityA.city.name} (A)`}
                            style={{ fontWeight: 600 }}
                          >
                            {cmp.cityA.overallScore} / 100
                          </td>
                          <td
                            className="num"
                            data-label={`${cmp.cityB.city.name} (B)`}
                            style={{ fontWeight: 600 }}
                          >
                            {cmp.cityB.overallScore} / 100
                          </td>
                          <td
                            className="num monograph-compare-delta"
                            data-label="Delta (A − B)"
                            style={{ fontWeight: 600, color: 'var(--mg-bronze)' }}
                          >
                            <span className="monograph-delta-stack">
                              <span className="monograph-delta-val">
                                {formatSignedDelta(cmp.overallDelta)}{' '}
                                {Math.abs(cmp.overallDelta) === 1 ? 'pt' : 'pts'}
                              </span>
                              <span className="monograph-delta-dir">
                                {describeDeltaLeader(
                                  cmp.overallDelta,
                                  cmp.cityA.city.name,
                                  cmp.cityB.city.name,
                                )}
                              </span>
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div
                    className="no-print"
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '4px 18px',
                      marginTop: 8,
                      fontFamily: 'var(--font-sans, sans-serif)',
                      fontSize: '0.86rem',
                    }}
                  >
                    <a
                      href={`${item.pair.path}/`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        minHeight: '40px',
                        color: 'var(--mg-bronze)',
                        fontWeight: 600,
                        textUnderlineOffset: '3px',
                      }}
                    >
                      Read {cmp.cityA.city.name} vs {cmp.cityB.city.name} comparison guide
                    </a>
                    <a
                      href={`/compare-cities/?pair=${item.pair.slug}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        minHeight: '40px',
                        color: 'var(--mg-ink-soft)',
                        textUnderlineOffset: '3px',
                      }}
                    >
                      Compare {cmp.cityA.city.name} and {cmp.cityB.city.name} free
                    </a>
                  </div>
                </section>
              );
            })}

            {/* ±15m Birth-Time Stability Verification Table */}
            <h3 className="monograph-subhead">
              Birth-Time Stability Verification (
              <span style={{ fontFamily: "var(--font-serif, 'EB Garamond', Georgia, serif)" }}>
                ±
              </span>
              15 minutes)
            </h3>
            <p className="monograph-prose" style={{ fontSize: '0.98rem' }}>
              Across all {report.rankedCount} global cities,{' '}
              <strong>{report.sensitivitySummary.highCount}</strong> hold steady (spread ≤ 5),{' '}
              <strong>{report.sensitivitySummary.mediumCount}</strong> shift moderately (6–14), and{' '}
              <strong>{report.sensitivitySummary.sensitiveCount}</strong> are time-sensitive (≥ 15),
              with an average spread of{' '}
              <strong>{report.sensitivitySummary.averageSpread.toFixed(1)}</strong> points.
            </p>

            <div className="monograph-table-wrap monograph-table-wrap--audit">
              <table
                className="monograph-table monograph-table--audit"
                aria-label="±15 minute birth-time stability verification"
              >
                <thead>
                  <tr>
                    <th scope="col">City</th>
                    <th scope="col" className="num">Nominal Rank</th>
                    <th scope="col" className="num">−15m</th>
                    <th scope="col" className="num">Nominal</th>
                    <th scope="col" className="num">+15m</th>
                    <th scope="col" className="num">Spread</th>
                    <th scope="col">Stability</th>
                  </tr>
                </thead>
                <tbody>
                  {report.verificationRows.map((row) => (
                    <tr key={row.cityId}>
                      <th scope="row" className="monograph-audit-city">
                        <strong>{row.cityName}</strong>,{' '}
                        <span style={{ color: 'var(--mg-muted)', fontWeight: 400 }}>
                          {row.country}
                        </span>
                      </th>
                      <td className="num" data-label="Nominal rank">
                        #{row.primaryRank}
                      </td>
                      <td className="num" data-label="−15m">
                        {row.minus15 ?? '—'}
                      </td>
                      <td className="num" data-label="Nominal" style={{ fontWeight: 600 }}>
                        {row.nominal}
                      </td>
                      <td className="num" data-label="+15m">
                        {row.plus15 ?? '—'}
                      </td>
                      <td className="num" data-label="Spread">
                        {row.scoreSpread} {row.scoreSpread === 1 ? 'pt' : 'pts'}
                      </td>
                      <td data-label="Stability">
                        <span className={`monograph-pill monograph-pill--${row.stability}`}>
                          {row.stability}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Complete Edition Scope & Archival Colophon */}
            <aside id="personal" style={{ scrollMarginTop: '90px' }} className="monograph-colophon" aria-label="Full monograph scope and disclaimer">
              <h3>Complete 30-Page Monograph Scope &amp; Cultural Self-Reflection Notice</h3>
              <p style={{ margin: '0 0 8px', fontWeight: 600, color: 'var(--mg-bronze)' }}>
                {offer.badgeLabel}
              </p>
              <p style={{ margin: '0 0 10px' }}>
                Every personal sky includes a complimentary full-fidelity <strong>Chapter I</strong>{' '}
                monograph preview and free two-city comparisons across all 48 planetary lines.{' '}
                {(offer.status === 'standard' || offer.status === 'non-standard') &&
                offer.priceDisplay ? (
                  <>
                    Commissioning the complete one-time Personal digital edition (
                    <strong>{offer.priceDisplay} one-time</strong>, no subscription,{' '}
                    <a href="/terms/">refund terms</a>)
                  </>
                ) : offer.status === 'owned' ? (
                  <>
                    Your unlocked Personal digital edition (<a href="/terms/">terms</a>)
                  </>
                ) : (
                  <>
                    The optional one-time Personal digital edition (<a href="/terms/">refund terms</a>)
                  </>
                )}{' '}
                includes all 20 Power Cities, 10 Crucible Avoidance Zones, your personal 2026–2027
                Transit Calendar, ±15m Stability Audit Table and browser Print / Save as PDF layout.
                Calculations run in your browser across 48 planetary lines (
                {ZODIAC_GLYPHS[report.leadDiff.relocatedChart.ascSign]} Tropical · Whole Sign).
              </p>
              <p style={{ margin: '0 0 12px' }}>
                MapYourStars pairs deterministic VSOP87, Keplerian Chiron, and Meeus lunar-node
                projections with original editorial commentary strictly for cultural
                self-reflection, creative exploration, and travel inspiration. It does not
                constitute immigration, legal, medical, psychological, career, or financial advice.
              </p>
              <p style={{ margin: '0 0 12px', fontSize: '0.9rem' }}>
                {offer.reenterNote}
              </p>
              <div
                className="no-print"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '10px 16px',
                  fontFamily: 'var(--font-sans, sans-serif)',
                  fontSize: '0.86rem',
                }}
              >
                <a className="monograph-btn monograph-btn--bronze" href={offer.ctaHref}>
                  {offer.ctaLabel}
                </a>
                <a
                  href="/compare-cities/"
                  style={{ color: 'var(--mg-bronze)', fontWeight: 600, textUnderlineOffset: '3px' }}
                >
                  Keep comparing for free
                </a>
              </div>
            </aside>
          </section>

          {/* Bottom Luxury CTA Straight into Chapter I Free Monograph */}
          <section className="monograph-sample-cta no-print" aria-label="Create your personal monograph">
            <div>
              <h2>Read Your Own Chapter I Free</h2>
              <p>
                Enter your birth details privately in your browser to inspect your #01 Lead
                Sanctuary plate, engraved star map, and relocated alter-ego—no account required.
              </p>
              <div
                style={{
                  marginTop: 10,
                  fontFamily: 'var(--font-sans, sans-serif)',
                  fontSize: '0.78rem',
                  color: '#9ba8be',
                  display: 'flex',
                  gap: 14,
                  flexWrap: 'wrap',
                }}
              >
                <span>
                  <ShieldCheck size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />
                  100% browser-local VSOP87 astronomy
                </span>
                <span>One-time editions · Never a subscription</span>
              </div>
            </div>
            <button
              type="button"
              className="monograph-btn monograph-btn--gold monograph-btn--lg"
              onClick={() => handleEditorialRoute('/', props)}
            >
              Generate My Chapter I Free
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </section>
        </article>

        <footer className="monograph-sample-footer no-print">
          <span>
            © {new Date().getFullYear()} MapYourStars · Archival specimen monograph (A4 print-ready).
          </span>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            <a
              href="/how-to-read-astrocartography-map/"
              onClick={(e) => handleEditorialRoute('/how-to-read-astrocartography-map', props, e)}
            >
              Reading Guide
            </a>
            <a href="/astrocartography-angles-explained/">Angles Explained</a>
            <a href="/honeymoon-astrocartography/">Honeymoon Guide</a>
            <a href="/group-astrocartography-trip-planner/">Group Trip Planner</a>
            <a href="/methodology/" onClick={(e) => handleEditorialRoute('/methodology', props, e)}>
              Methodology
            </a>
            <a href="/" onClick={(e) => handleEditorialRoute('/', props, e)}>
              Interactive Atlas
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default SampleReportPage;
