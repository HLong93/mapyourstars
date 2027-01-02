import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CITY_GUIDES, type CityGuide } from '../data/cityGuides';
import {
  HERO_FIRST_ANSWER,
  REFERENCE_CLOCK_UTC,
  formatCityClockSnapshot,
  getCityPair,
  resolvePairCities,
  type CityPairSlug,
  type CityPairSpec,
} from '../data/cityPairs';
import {
  computeSampleChapterPair,
  describeDeltaLeader,
  formatSignedDelta,
  type SampleChapterPairComparison,
} from '../lib/sampleChapter';
import type { SampleChapterAuditData } from '../lib/sampleChapterAudit';
import { usePersonalOffer, type PersonalOfferView } from '../lib/personalOffer';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';
import cityPairStyles from './cityPair.css?inline';

export type AuditLoader = (slug: CityPairSlug) => Promise<SampleChapterAuditData>;

const defaultAuditLoader: AuditLoader = async (slug) => {
  const mod = await import('../lib/sampleChapterAudit');
  return mod.computeSamplePairAudit(slug);
};

export interface CityPairPageProps extends SeoPageProps {
  slug: CityPairSlug;
  /** Optional injection hooks for deterministic failure & pricing-state testing. */
  loadAudit?: AuditLoader;
  chapterLoader?: (slug: CityPairSlug) => SampleChapterPairComparison | null;
  offerOverride?: PersonalOfferView;
}

class ChapterPreviewBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function deltaToneClass(delta: number): string {
  if (delta > 0) return 'cp-delta-val cp-delta-val--pos';
  if (delta < 0) return 'cp-delta-val cp-delta-val--neg';
  return 'cp-delta-val cp-delta-val--even';
}

function ChapterUnavailableNotice({
  pair,
  cityAName,
  cityBName,
}: {
  pair: CityPairSpec;
  cityAName: string;
  cityBName: string;
}) {
  return (
    <div className="cp-paper-fallback" role="status">
      <p>
        The inline Chapter IV specimen could not be rendered right now. No placeholder scores are
        shown. You can still{' '}
        <a href={`/sample-report/#${pair.sampleAnchor}`}>
          open {cityAName} vs {cityBName} in the full sample report
        </a>{' '}
        or{' '}
        <a href={`/compare-cities/?pair=${pair.slug}`}>compare these cities in the free tool</a>.
      </p>
    </div>
  );
}

type AuditState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; data: SampleChapterAuditData }
  | { status: 'error' };

function SampleChapterSpecimen({
  pair,
  cityAName,
  cityBName,
  chapter,
  loadAudit,
}: {
  pair: CityPairSpec;
  cityAName: string;
  cityBName: string;
  chapter: SampleChapterPairComparison | null;
  loadAudit: AuditLoader;
}) {
  const [auditState, setAuditState] = useState<AuditState>({ status: 'idle' });
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  function handleDetailsToggle(open: boolean) {
    if (!open) return;
    if (auditState.status === 'ready' || auditState.status === 'loading') return;
    setAuditState({ status: 'loading' });
    void loadAudit(pair.slug)
      .then((data) => {
        if (!mountedRef.current) return;
        setAuditState({ status: 'ready', data });
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setAuditState({ status: 'error' });
      });
  }

  return (
    <div className="cp-paper-plate">
      <div className="cp-paper-top">
        <span className="cp-paper-badge">Sample chapter · Not your personal report</span>
        {chapter && (
          <span className="cp-paper-preset">
            Archive chart: <strong>{chapter.preset.name}</strong> (Rodden{' '}
            {chapter.preset.roddenRating ?? 'AA'}) · {chapter.disclaimer}
          </span>
        )}
      </div>

      <p className="cp-paper-boundary">
        This excerpt comes from the public-archive monograph specimen—separate from the two-city
        tool’s fictional sample and not your personal chart. Commissioning a Personal edition ranks
        your own top 20 cities and does not guarantee that {cityAName} or {cityBName} will appear in
        your personal chapters.
      </p>

      {!chapter ? (
        <ChapterUnavailableNotice pair={pair} cityAName={cityAName} cityBName={cityBName} />
      ) : (
        <>
          <p className="cp-paper-summary">{chapter.formattedSummary}</p>

          {/* Default single real preview row */}
          <table
            className="cp-paper-table"
            aria-label={`Chapter IV sample preview row for ${cityAName} vs ${cityBName}`}
          >
            <thead>
              <tr>
                <th scope="col">Dimension</th>
                <th scope="col" className="num">
                  {cityAName}
                </th>
                <th scope="col" className="num">
                  {cityBName}
                </th>
                <th scope="col" className="num">
                  Delta (A − B)
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{chapter.teaserRow.label}</th>
                <td className="num" data-label={cityAName}>
                  {chapter.teaserRow.scoreA} / 100
                </td>
                <td className="num" data-label={cityBName}>
                  {chapter.teaserRow.scoreB} / 100
                </td>
                <td className="num" data-label="Delta (A − B)">
                  <span className="cp-delta-stack">
                    <span className={deltaToneClass(chapter.teaserRow.delta)}>
                      {formatSignedDelta(chapter.teaserRow.delta)} pts
                    </span>
                    <span className="cp-delta-note">
                      {describeDeltaLeader(chapter.teaserRow.delta, cityAName, cityBName)}
                    </span>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Native expandable disclosure for full A/B/Delta + ±15m audit */}
          <details
            className="cp-chapter-details"
            onToggle={(event) => handleDetailsToggle(event.currentTarget.open)}
          >
            <summary>Expand full Chapter IV table and ±15m birth-time audit</summary>
            <div className="cp-chapter-details__body">
              <table
                className="cp-paper-table"
                aria-label={`Full Chapter IV comparison table for ${cityAName} vs ${cityBName}`}
              >
                <thead>
                  <tr>
                    <th scope="col">Dimension</th>
                    <th scope="col" className="num">
                      {cityAName}
                    </th>
                    <th scope="col" className="num">
                      {cityBName}
                    </th>
                    <th scope="col" className="num">
                      Delta (A − B)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {chapter.comparison.dimensionDiffs.map((row) => (
                    <tr key={row.dimension}>
                      <th scope="row">{row.dimension}</th>
                      <td className="num" data-label={cityAName}>
                        {row.scoreA} / 100
                      </td>
                      <td className="num" data-label={cityBName}>
                        {row.scoreB} / 100
                      </td>
                      <td className="num" data-label="Delta (A − B)">
                        <span className="cp-delta-stack">
                          <span className={deltaToneClass(row.delta)}>
                            {formatSignedDelta(row.delta)} pts
                          </span>
                          <span className="cp-delta-note">
                            {describeDeltaLeader(row.delta, cityAName, cityBName)}
                          </span>
                        </span>
                      </td>
                    </tr>
                  ))}
                  <tr className="cp-row-overall">
                    <th scope="row">Composite overall</th>
                    <td className="num" data-label={cityAName}>
                      {chapter.comparison.cityA.overallScore} / 100
                    </td>
                    <td className="num" data-label={cityBName}>
                      {chapter.comparison.cityB.overallScore} / 100
                    </td>
                    <td className="num" data-label="Delta (A − B)">
                      <span className="cp-delta-stack">
                        <span className={deltaToneClass(chapter.comparison.overallDelta)}>
                          {formatSignedDelta(chapter.comparison.overallDelta)} pts
                        </span>
                        <span className="cp-delta-note">
                          {describeDeltaLeader(
                            chapter.comparison.overallDelta,
                            cityAName,
                            cityBName,
                          )}
                        </span>
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="cp-audit-block">
                <h3>Birth-time stability audit (±15 minutes)</h3>
                <p className="cp-audit-copy">
                  Chapter IV shifts {chapter.preset.name}’s recorded birth time by −15 and +15
                  minutes across all 291 atlas cities to check whether a city’s composite score
                  stays steady (spread ≤ 5 pts), shifts moderately (6–14 pts), or is time-sensitive
                  (≥ 15 pts).
                </p>

                {auditState.status === 'loading' && (
                  <p className="cp-audit-status" role="status">
                    Computing ±15-minute stability rows for {cityAName} and {cityBName}…
                  </p>
                )}

                {auditState.status === 'ready' && (
                  <>
                    <p className="cp-audit-copy">
                      Across all {auditState.data.rankedCount} global cities,{' '}
                      <strong>{auditState.data.summary.highCount}</strong> hold steady,{' '}
                      <strong>{auditState.data.summary.mediumCount}</strong> shift moderately, and{' '}
                      <strong>{auditState.data.summary.sensitiveCount}</strong> are time-sensitive
                      (average spread {auditState.data.summary.averageSpread.toFixed(1)} pts).
                    </p>
                    <table
                      className="cp-paper-table"
                      aria-label={`±15 minute birth-time stability audit for ${cityAName} and ${cityBName}`}
                    >
                      <thead>
                        <tr>
                          <th scope="col">City</th>
                          <th scope="col" className="num">
                            Nominal rank
                          </th>
                          <th scope="col" className="num">
                            −15m
                          </th>
                          <th scope="col" className="num">
                            Nominal
                          </th>
                          <th scope="col" className="num">
                            +15m
                          </th>
                          <th scope="col" className="num">
                            Spread
                          </th>
                          <th scope="col">Stability</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditState.data.rows.map((row) => (
                          <tr key={row.cityId}>
                            <th scope="row">
                              {row.cityName}, {row.country}
                            </th>
                            <td className="num" data-label="Nominal rank">
                              #{row.primaryRank}
                            </td>
                            <td className="num" data-label="−15m">
                              {row.minus15 ?? '—'} / 100
                            </td>
                            <td className="num" data-label="Nominal">
                              {row.nominal} / 100
                            </td>
                            <td className="num" data-label="+15m">
                              {row.plus15 ?? '—'} / 100
                            </td>
                            <td className="num" data-label="Spread">
                              {row.scoreSpread} {row.scoreSpread === 1 ? 'pt' : 'pts'}
                            </td>
                            <td data-label="Stability">
                              <span
                                className={`cp-stability-pill cp-stability-pill--${row.stability}`}
                              >
                                {row.stability}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}

                {auditState.status === 'error' && (
                  <p className="cp-audit-status" role="status">
                    The inline ±15-minute audit could not load right now. No placeholder figures are
                    shown—inspect the complete stability table in{' '}
                    <a href={`/sample-report/#${pair.sampleAnchor}`}>
                      Chapter IV of the full sample report
                    </a>{' '}
                    or continue to the free comparison tool.
                  </p>
                )}

                <noscript>
                  <p className="cp-audit-status">
                    Open{' '}
                    <a href={`/sample-report/#${pair.sampleAnchor}`}>
                      Chapter IV in the full sample report
                    </a>{' '}
                    to read the complete ±15-minute stability table without JavaScript.
                  </p>
                </noscript>
              </div>
            </div>
          </details>
        </>
      )}

      <div className="cp-paper-foot">
        <a className="cp-paper-sample-link" href={`/sample-report/#${pair.sampleAnchor}`}>
          Open full Chapter IV in the sample report
        </a>
        <p className="cp-paper-print-note">
          Save any sample or personal report using your browser’s Print / Save as PDF menu. Reports
          are formatted locally rather than emailed or delivered automatically.
        </p>
      </div>
    </div>
  );
}

export function CityPairPage({
  slug,
  theme = 'nocturne',
  loadAudit = defaultAuditLoader,
  chapterLoader,
  offerOverride,
}: CityPairPageProps) {
  const pair = getCityPair(slug);
  if (!pair) {
    throw new Error(`Unknown city pair route: ${slug}`);
  }
  const otherPair = getCityPair(pair.otherSlug)!;
  const { cityA, cityB } = resolvePairCities(pair);
  const matchedCityGuides = [cityA, cityB]
    .map((city) => CITY_GUIDES.find((guide) => guide.city.id === city.id))
    .filter((guide): guide is CityGuide => Boolean(guide));

  const liveOffer = usePersonalOffer();
  const offer = offerOverride ?? liveOffer;

  const clockA = useMemo(
    () => formatCityClockSnapshot(cityA.tz ?? 'UTC', REFERENCE_CLOCK_UTC),
    [cityA.tz],
  );
  const clockB = useMemo(
    () => formatCityClockSnapshot(cityB.tz ?? 'UTC', REFERENCE_CLOCK_UTC),
    [cityB.tz],
  );

  const chapter = useMemo(() => {
    try {
      return chapterLoader ? chapterLoader(pair.slug) : computeSampleChapterPair(pair.slug);
    } catch {
      return null;
    }
  }, [chapterLoader, pair.slug]);

  return (
    <div className="mys-mono-page cp-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + cityPairStyles}</style>

      <article className="mys-mono-main">
        <nav className="cp-breadcrumb no-print" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span aria-hidden="true">/</span>
          <a href="/compare-cities/">Compare two cities</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{pair.breadcrumbLabel}</span>
        </nav>

        <header className="cp-hero">
          <h1>{pair.h1}</h1>
          <p className="cp-answer">{HERO_FIRST_ANSWER}</p>
          <p className="cp-hero-sub">{pair.heroSubline}</p>
          <div className="cp-hero-actions no-print">
            <a className="cp-btn-primary" href={`/compare-cities/?pair=${pair.slug}`}>
              Compare these cities free
            </a>
            <a className="cp-link-secondary" href="#preview-city-chapter">
              Preview the PDF chapter
            </a>
          </div>
        </header>

        {/* H2 1: What changes between these cities? */}
        <section className="mys-mono-section" aria-labelledby="cp-changes-heading">
          <h2 id="cp-changes-heading">What changes between these cities?</h2>

          <div className="cp-clock-plate">
            <div className="cp-clock-head">
              <h3>{pair.clockHeadline}</h3>
              <span className="cp-clock-utc">Reference instant: 15 Jan 2027 · 15:00 UTC</span>
            </div>
            <p className="cp-clock-summary">{pair.clockSummary}</p>

            <div className="cp-clock-grid">
              <div className="cp-clock-card">
                <div className="cp-clock-card__place">
                  <span className="cp-clock-card__city">{cityA.name}</span>
                  <span className="cp-clock-card__country">{cityA.country}</span>
                </div>
                <span className="cp-clock-card__tz">{clockA.tz}</span>
                <div className="cp-clock-card__time">
                  <time dateTime={clockA.isoInstant} className="cp-clock-card__hm">
                    {clockA.timeLabel}
                  </time>
                  <span className="cp-clock-card__date">
                    {clockA.weekday}, {clockA.dateLabel}
                  </span>
                </div>
                <span className="cp-clock-card__dayshift">{pair.clockRelativeLabels[0]}</span>
                <p className="cp-clock-card__role">{pair.cityAClockRole}</p>
              </div>

              <div className="cp-clock-card">
                <div className="cp-clock-card__place">
                  <span className="cp-clock-card__city">{cityB.name}</span>
                  <span className="cp-clock-card__country">{cityB.country}</span>
                </div>
                <span className="cp-clock-card__tz">{clockB.tz}</span>
                <div className="cp-clock-card__time">
                  <time dateTime={clockB.isoInstant} className="cp-clock-card__hm">
                    {clockB.timeLabel}
                  </time>
                  <span className="cp-clock-card__date">
                    {clockB.weekday}, {clockB.dateLabel}
                  </span>
                </div>
                <span className="cp-clock-card__dayshift">{pair.clockRelativeLabels[1]}</span>
                <p className="cp-clock-card__role">{pair.cityBClockRole}</p>
              </div>
            </div>

            <p className="cp-clock-dst">{pair.clockDstNote}</p>
          </div>

          <div className="mys-mono-prose">
            {pair.contrastParagraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>

        {/* H2 2: How to read the lines */}
        <section className="mys-mono-section" aria-labelledby="cp-lines-heading">
          <h2 id="cp-lines-heading">How to read the lines</h2>
          <p className="mys-mono-prose">{pair.readingIntro}</p>

          <div className="cp-lens-grid">
            {pair.lineLenses.map((lens) => (
              <div key={lens.axisLabel} className="cp-lens-card">
                <h3>{lens.axisLabel}</h3>
                <p className="cp-lens-angles">{lens.focusAngles}</p>
                <p>{lens.explanation}</p>
              </div>
            ))}
          </div>

          <p className="cp-caution-note">{pair.readingCaution}</p>

          <div className="cp-scope-grid">
            <div className="cp-scope-col">
              <h3>Free two-city comparison</h3>
              <ul>
                <li>Side-by-side scores across Career, Lifestyle, Connections, and Stability</li>
                <li>Nearest planetary angles and all 48 spherical line distances (km and orb weight)</li>
                <li>Calculated privately in your browser—swap or switch cities freely</li>
              </ul>
            </div>
            <div className="cp-scope-col">
              <h3>Personal monograph report</h3>
              <ul>
                <li>Wider city rankings across all 291 curated destinations (top 20 plus 10 caution zones)</li>
                <li>Detailed line interpretations, relocated Whole-Sign wheel, and 2026–2027 transits</li>
                <li>Printable report layout saved locally via Print / Save as PDF (no subscription)</li>
              </ul>
            </div>
          </div>
        </section>

        {/* H2 3: Preview the city chapter */}
        <section
          id="preview-city-chapter"
          className="mys-mono-section cp-chapter-section"
          aria-labelledby="cp-chapter-heading"
        >
          <h2 id="cp-chapter-heading">Preview the city chapter</h2>
          <p className="mys-mono-prose">{pair.previewBridgeNote}</p>

          <ChapterPreviewBoundary
            key={pair.slug}
            fallback={
              <div className="cp-paper-plate">
                <div className="cp-paper-top">
                  <span className="cp-paper-badge">Sample chapter · Not your personal report</span>
                </div>
                <ChapterUnavailableNotice
                  pair={pair}
                  cityAName={cityA.name}
                  cityBName={cityB.name}
                />
              </div>
            }
          >
            <SampleChapterSpecimen
              pair={pair}
              cityAName={cityA.name}
              cityBName={cityB.name}
              chapter={chapter}
              loadAudit={loadAudit}
            />
          </ChapterPreviewBoundary>

          <aside className="cp-offer no-print" aria-label="Personal report options">
            <div className="cp-offer__copy">
              <p className="cp-offer__kicker">{offer.badgeLabel}</p>
              <h3>Compare two cities free or explore all 291 places?</h3>
              <p>
                Comparing {cityA.name} and {cityB.name} across all four axes and 48 line distances
                is always free. The Personal report adds broader 291-city rankings, detailed line
                interpretations, and a browser-printable monograph saved via Print / Save as PDF.
              </p>
              <p className="cp-offer__reenter">{offer.reenterNote}</p>
            </div>
            <div className="cp-offer__actions">
              <a className="cp-btn-primary" href={offer.ctaHref}>
                {offer.ctaLabel}
              </a>
              <a className="cp-link-secondary" href={`/compare-cities/?pair=${pair.slug}`}>
                Keep comparing for free
              </a>
            </div>
          </aside>
        </section>

        {/* H2 4: What to check before moving */}
        <section className="mys-mono-section" aria-labelledby="cp-check-heading">
          <h2 id="cp-check-heading">What to check before moving</h2>
          <p className="mys-mono-prose">{pair.checkIntro}</p>

          <ul className="cp-checklist">
            {pair.checklist.map((item) => (
              <li key={item.title}>
                <strong>{item.title}</strong>
                <p>{item.detail}</p>
              </li>
            ))}
          </ul>

          <nav className="cp-tail-nav no-print" aria-label="Related comparisons and references">
            <h3>Continue exploring</h3>
            <div className="cp-tail-links">
              <a href={`${otherPair.path}/`}>{otherPair.h1}</a>
              {matchedCityGuides.map(({ city, path }) => (
                <a key={path} href={`${path}/`}>
                  {city.name} relocation guide
                </a>
              ))}
              <a href="/methodology/">Methodology</a>
              <a href="/lines/">All 48 planetary lines</a>
              <a href={`/compare-cities/?pair=${pair.slug}`}>Compare {pair.breadcrumbLabel} free</a>
            </div>
          </nav>
        </section>
      </article>

      <footer className="cp-footer">
        <span>
          Location data:{' '}
          <a href="https://www.geonames.org/" rel="noreferrer">
            GeoNames
          </a>{' '}
          ·{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer">
            CC BY 4.0
          </a>
        </span>
        <div className="cp-footer-links">
          <a href="/compare-cities/">Compare two cities</a>
          <a href="/sample-report/">Sample report</a>
          <a href="/privacy/">Privacy</a>
          <a href="/terms/">Terms &amp; refunds</a>
        </div>
      </footer>
    </div>
  );
}

export default CityPairPage;
