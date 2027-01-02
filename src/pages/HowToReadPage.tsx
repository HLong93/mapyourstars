import { useMemo } from 'react';
import {
  ORB_MAX_KM,
  computeChartFromBirthInput,
  computeTimeSensitivity,
  haversineKm,
  orbWeight,
} from '../engine';
import type { Angle, CityLocation, Planet } from '../engine';
import {
  ANGLE_ORDER,
  ANGLE_STYLES,
  LINE_INTERPRETATIONS,
  PLANET_COLORS,
  PLANET_ORDER,
} from '../data/interpretations';
import { CELEBRITY_PRESETS } from '../data/celebrityPresets';
import rawCities from '../data/relocationCities.json';
import { planetToRoute } from '../seo/routesManifest';

export type EditorialRoute =
  | '/'
  | '/how-to-read-astrocartography-map'
  | '/sample-report'
  | '/vs-astro-com'
  | '/vs-astro-seek'
  | '/methodology';

export interface SeoPageProps {
  onLaunchMap?: () => void;
  onBackToAtlas?: () => void;
  onNavigate?: (route: EditorialRoute) => void;
  theme?: 'nocturne' | 'parchment';
}

const ALL_CITIES = rawCities as CityLocation[];

export const EDITORIAL_THEME_CSS = `
  .mys-mono-page {
    --ed-bg: #070C17;
    --ed-surface: #0E1626;
    --ed-surface-subtle: rgba(212, 174, 106, 0.05);
    --ed-plate: #0B1221;
    --ed-ink: #F3EDE1;
    --ed-ink-soft: rgba(243, 237, 225, 0.88);
    --ed-muted: #9BA9C2;
    --ed-accent: #D4AE6A;
    --ed-accent-ink: #070C17;
    --ed-rule: rgba(212, 174, 106, 0.24);
    --ed-rule-strong: rgba(212, 174, 106, 0.5);
    --ed-rule-faint: rgba(212, 174, 106, 0.12);
    --ed-positive: #7EB5A2;
    --ed-negative: #D9939E;
    --ed-sky: #78A2CC;
    --ed-rose: #D497A2;

    min-height: 100vh;
    background-color: var(--ed-bg);
    color: var(--ed-ink);
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, -apple-system, sans-serif);
    line-height: 1.7;
    font-size: 16px;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  :root[data-theme="parchment"] .mys-mono-page,
  .mys-mono-page[data-theme="parchment"] {
    --ed-bg: #F2EAE0;
    --ed-surface: #E7DDD0;
    --ed-surface-subtle: rgba(110, 79, 32, 0.06);
    --ed-plate: #EAE1D4;
    --ed-ink: #1F1913;
    --ed-ink-soft: #332A21;
    --ed-muted: #5A4B3C;
    --ed-accent: #7A5822;
    --ed-accent-ink: #FAF5EE;
    --ed-rule: rgba(122, 88, 34, 0.26);
    --ed-rule-strong: rgba(122, 88, 34, 0.56);
    --ed-rule-faint: rgba(122, 88, 34, 0.13);
    --ed-positive: #286657;
    --ed-negative: #8A3946;
    --ed-sky: #2D5A82;
    --ed-rose: #8E4455;
  }

  .mys-mono-page * {
    box-sizing: border-box;
  }

  .mys-mono-page ::selection {
    background-color: var(--ed-accent);
    color: var(--ed-accent-ink);
  }

  .mys-mono-header {
    border-bottom: 1px solid var(--ed-rule);
    padding: 20px 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    max-width: 1080px;
    margin: 0 auto;
    flex-wrap: wrap;
  }

  .mys-mono-brand {
    font-family: var(--font-display, 'Bodoni Moda', Georgia, serif);
    font-size: 1.45rem;
    font-weight: 600;
    letter-spacing: -0.015em;
    color: var(--ed-ink);
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }

  .mys-mono-brand span {
    color: var(--ed-accent);
  }

  .mys-mono-nav {
    display: flex;
    align-items: center;
    gap: 22px;
    flex-wrap: wrap;
    font-size: 0.9rem;
  }

  .mys-mono-nav a {
    color: var(--ed-muted);
    text-decoration: none;
    padding: 4px 0;
    border-bottom: 1px solid transparent;
    transition: color 0.18s ease, border-color 0.18s ease;
  }

  .mys-mono-nav a:hover {
    color: var(--ed-ink);
  }

  .mys-mono-nav a[aria-current="page"] {
    color: var(--ed-accent);
    border-bottom-color: var(--ed-accent);
  }

  .mys-mono-main {
    max-width: 860px;
    margin: 0 auto;
    padding: 52px 28px 96px;
  }

  .mys-mono-prose {
    max-width: 66ch;
  }

  .mys-mono-page h1 {
    font-family: var(--font-display, 'Bodoni Moda', Georgia, serif);
    font-size: clamp(2.45rem, 5vw, 3.6rem);
    font-weight: 500;
    line-height: 1.08;
    letter-spacing: -0.025em;
    color: var(--ed-ink);
    margin: 0 0 22px;
    text-wrap: balance;
  }

  .mys-mono-page h2 {
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: clamp(1.75rem, 3.2vw, 2.3rem);
    font-weight: 500;
    line-height: 1.18;
    letter-spacing: -0.015em;
    color: var(--ed-ink);
    margin: 0 0 14px;
    text-wrap: balance;
  }

  .mys-mono-page h3 {
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.38rem;
    font-weight: 600;
    line-height: 1.24;
    color: var(--ed-ink);
    margin: 0 0 8px;
  }

  .mys-mono-page p {
    margin: 0 0 18px;
    color: var(--ed-ink-soft);
  }

  .mys-mono-page .mys-mono-lead {
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.28rem;
    line-height: 1.56;
    color: var(--ed-muted);
    max-width: 60ch;
    margin: 0 0 24px;
  }

  .mys-mono-page .mys-mono-muted {
    color: var(--ed-muted);
  }

  .mys-mono-page .mys-mono-code {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.84em;
    font-variant-numeric: tabular-nums;
    color: var(--ed-ink);
    background-color: var(--ed-surface-subtle);
    padding: 1px 6px;
    border-radius: 2px;
  }

  .mys-mono-section {
    padding: 52px 0;
    border-top: 1px solid var(--ed-rule);
  }

  .mys-mono-figure {
    margin: 30px 0;
    padding: 26px 26px 20px;
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
  }

  .mys-mono-figcaption {
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid var(--ed-rule-faint);
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 0.98rem;
    font-style: italic;
    color: var(--ed-muted);
    line-height: 1.55;
  }

  .mys-mono-table-wrap {
    width: 100%;
    overflow-x: auto;
    margin: 24px 0 10px;
  }

  .mys-mono-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.92rem;
    font-variant-numeric: tabular-nums;
  }

  .mys-mono-table th {
    text-align: left;
    font-weight: 500;
    color: var(--ed-accent);
    border-bottom: 1px solid var(--ed-rule-strong);
    padding: 11px 14px 11px 0;
    font-size: 0.82rem;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }

  .mys-mono-table td {
    padding: 13px 14px 13px 0;
    border-bottom: 1px solid var(--ed-rule-faint);
    vertical-align: top;
    color: var(--ed-ink);
  }

  .mys-mono-table th.num,
  .mys-mono-table td.num {
    text-align: right;
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.84rem;
    padding-right: 22px;
    padding-left: 12px;
    white-space: nowrap;
  }

  .mys-mono-table th.num:last-child,
  .mys-mono-table td.num:last-child {
    padding-right: 0;
  }

  .mys-mono-grid-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 28px 44px;
    margin-top: 26px;
  }

  .mys-mono-rule-item {
    border-top: 1px solid var(--ed-rule);
    padding-top: 16px;
  }

  .mys-mono-btn-primary {
    background-color: var(--ed-accent);
    color: var(--ed-accent-ink);
    border: 1px solid var(--ed-accent);
    padding: 12px 26px;
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.92rem;
    font-weight: 600;
    letter-spacing: 0.01em;
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: opacity 0.18s ease;
  }

  .mys-mono-btn-primary:hover {
    opacity: 0.88;
  }

  .mys-mono-btn-primary:focus-visible,
  .mys-mono-btn-ghost:focus-visible,
  .mys-mono-brand:focus-visible,
  .mys-mono-nav a:focus-visible {
    outline: 2px solid var(--ed-accent);
    outline-offset: 3px;
  }

  .mys-mono-btn-ghost {
    background: transparent;
    color: var(--ed-ink);
    border: 1px solid var(--ed-rule-strong);
    padding: 8px 16px;
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.86rem;
    font-weight: 500;
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: border-color 0.18s ease, color 0.18s ease;
  }

  .mys-mono-btn-ghost:hover {
    border-color: var(--ed-accent);
    color: var(--ed-accent);
  }

  .mys-mono-cta {
    margin-top: 56px;
    padding: 38px 32px;
    background-color: var(--ed-surface);
    border-top: 1px solid var(--ed-rule-strong);
    border-bottom: 1px solid var(--ed-rule-strong);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
  }

  .mys-mono-footer {
    max-width: 1080px;
    margin: 0 auto;
    padding: 28px 28px 52px;
    border-top: 1px solid var(--ed-rule);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 16px;
    font-size: 0.86rem;
    color: var(--ed-muted);
  }

  .mys-mono-footer a {
    color: var(--ed-muted);
    text-decoration: none;
  }

  .mys-mono-footer a:hover {
    color: var(--ed-accent);
  }

  .mys-mono-list {
    margin: 0 0 18px;
    padding-left: 20px;
    max-width: 66ch;
    color: var(--ed-ink-soft);
  }

  .mys-mono-list li {
    margin-bottom: 10px;
  }

  .mys-mono-toc {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    padding: 16px 0 0;
    border-top: 1px solid var(--ed-rule-faint);
    font-size: 0.84rem;
  }

  .mys-mono-toc a {
    color: var(--ed-muted);
    text-decoration: none;
    border-bottom: 1px solid var(--ed-rule-faint);
    padding-bottom: 2px;
    transition: color 0.16s ease, border-color 0.16s ease;
  }

  .mys-mono-toc a:hover {
    color: var(--ed-accent);
    border-bottom-color: var(--ed-accent);
  }

  @media (max-width: 700px) {
    .mys-mono-grid-2 {
      grid-template-columns: 1fr;
      gap: 24px;
    }
    .mys-mono-header {
      padding: 16px 20px;
    }
    .mys-mono-main {
      padding: 40px 20px 68px;
    }
    .mys-mono-figure {
      padding: 16px;
    }
    .mys-mono-cta {
      padding: 28px 20px;
    }
    .mys-mono-footer {
      padding: 24px 20px 44px;
    }
  }
`;

export function handleEditorialRoute(
  route: EditorialRoute,
  props: SeoPageProps,
  e?: React.MouseEvent,
) {
  if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;
  if (e) e.preventDefault();
  if (route === '/') {
    if (props.onBackToAtlas) {
      props.onBackToAtlas();
      return;
    }
    if (props.onLaunchMap) {
      props.onLaunchMap();
      return;
    }
  }
  if (props.onNavigate) {
    props.onNavigate(route);
    return;
  }
  if (typeof window !== 'undefined') {
    window.location.href = route;
  }
}

export function BrandAstrolabeMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.2" opacity="0.55" />
      <circle cx="12" cy="12" r="5" stroke="var(--ed-accent)" strokeWidth="1.2" />
      <path d="M12 1.5V22.5M1.5 12H22.5" stroke="var(--ed-accent)" strokeWidth="1" opacity="0.7" />
      <circle cx="12" cy="12" r="1.6" fill="var(--ed-accent)" />
    </svg>
  );
}

function angleDashSvg(angle: Angle): string | undefined {
  const dash = ANGLE_STYLES[angle].dashArray;
  if (!dash) return undefined;
  return dash.map((v) => v * 2.4).join(' ');
}

function buildOrbCurvePath(
  width: number,
  height: number,
  padLeft: number,
  padBottom: number,
  padTop: number,
  padRight: number,
) {
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const samples = 70;
  const points: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const d = (i / samples) * ORB_MAX_KM;
    const w = orbWeight(d, ORB_MAX_KM);
    const x = padLeft + (d / ORB_MAX_KM) * plotW;
    const y = padTop + (1 - w) * plotH;
    points.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const linePath = points.join(' ');
  const areaPath = `${linePath} L ${(padLeft + plotW).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${padLeft.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
  return { linePath, areaPath, plotW, plotH };
}

export function HowToReadPage(props: SeoPageProps = {}) {
  const { theme } = props;
  const preset = CELEBRITY_PRESETS[0];

  const orbCurve = useMemo(() => buildOrbCurvePath(680, 260, 56, 44, 24, 28), []);

  const orbCheckpoints = useMemo(
    () =>
      [0, 50, 100, 175, 250, 300, 350].map((km) => ({
        km,
        weight: orbWeight(km, ORB_MAX_KM),
      })),
    [],
  );

  const latitudeShifts = useMemo(
    () =>
      [
        { label: 'Equator (Quito, Singapore)', lat: 0 },
        { label: 'Mid-latitude (Lisbon, Tokyo, New York)', lat: 38 },
        { label: 'Northern Europe (London, Salzburg)', lat: 50 },
      ].map((row) => ({
        ...row,
        km15: haversineKm(row.lat, 0, row.lat, 3.75),
        km30: haversineKm(row.lat, 0, row.lat, 7.5),
      })),
    [],
  );

  const sensitivityExample = useMemo(() => {
    const birthInput = {
      birthDate: preset.birthDate,
      birthTime: preset.birthTime,
      tz: preset.tz,
      lat: preset.lat,
      lon: preset.lon,
      city: preset.city,
      country: preset.country,
    };
    const chart = computeChartFromBirthInput(birthInput);
    const sunMc = chart.lines.find((l) => l.planet === 'Sun' && l.angle === 'MC');
    const result = computeTimeSensitivity(birthInput, ALL_CITIES, 15);
    const notableSensitive = [...result.cities]
      .sort((a, b) => b.scoreSpread - a.scoreSpread || a.primaryRank - b.primaryRank)
      .slice(0, 4);
    const topStable = result.cities.slice(0, 2);
    return {
      sunMcLon: sunMc?.segments[0]?.[0]?.[0] ?? 0,
      summary: result.summary,
      rows: [
        ...notableSensitive,
        ...topStable.filter((c) => !notableSensitive.some((n) => n.city.id === c.city.id)),
      ],
    };
  }, [preset]);

  const planetRows = useMemo(
    () =>
      PLANET_ORDER.map((planet: Planet) => {
        const meta = PLANET_COLORS[planet];
        return {
          planet,
          meta,
          mc: LINE_INTERPRETATIONS[`${planet}-MC`].theme,
          ic: LINE_INTERPRETATIONS[`${planet}-IC`].theme,
          asc: LINE_INTERPRETATIONS[`${planet}-ASC`].theme,
          dsc: LINE_INTERPRETATIONS[`${planet}-DSC`].theme,
        };
      }),
    [],
  );

  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS}</style>

      <main className="mys-mono-main">
        <article>
          <header style={{ paddingBottom: '36px' }}>
            <h1>How to read an astrocartography map</h1>
            <p className="mys-mono-lead">
              An astrocartography map projects twelve celestial bodies at the exact instant of birth
              onto Earth&rsquo;s surface—tracing 48 planetary lines (10 classical planets plus
              Chiron and the True North Node) where each body stood overhead, underfoot, rising, or
              setting. This field guide walks through the four primary angles, orb distance,
              birth-time sensitivity, and deeper celestial layers: paran crossings, relocated
              charts, local space azimuths, the solar terminator, and 2027 outer-planet transits.
            </p>
            <nav className="mys-mono-toc" aria-label="Guide contents">
              <a href="#angles-heading">Four angles</a>
              <a href="#planets-heading">Twelve bodies</a>
              <a href="#orb-heading">Orb attenuation</a>
              <a href="#parans-heading">Paran crossings</a>
              <a href="#relocated-heading">Relocated charts</a>
              <a href="#local-space-heading">Local space</a>
              <a href="#terminator-heading">Solar terminator</a>
              <a href="#transits-heading">2027 transits</a>
              <a href="#sensitivity-heading">Birth-time drift</a>
              <a href="#explore-guides-heading">All 12 planet guides</a>
            </nav>
          </header>

          {/* 1. Four Angular Lines */}
          <section className="mys-mono-section" aria-labelledby="angles-heading">
            <div className="mys-mono-prose">
              <h2 id="angles-heading">The four angular lines: MC, IC, ASC, and DSC</h2>
              <p>
                Every planet draws four lines around the globe. Two are straight meridians where the
                body crosses directly overhead or directly beneath the Earth; the other two are
                sweeping horizon curves where the body appears to rise in the east or set in the
                west. Once you recognize the four dash patterns, even crowded regions become calm
                and legible.
              </p>
            </div>

            <figure className="mys-mono-figure">
              <svg
                viewBox="0 0 680 300"
                width="100%"
                role="img"
                aria-label="Astronomical projection schematic showing vertical MC and IC meridians and curved ASC and DSC horizon lines across Earth's latitudes"
                style={{ display: 'block', height: 'auto' }}
              >
                <rect
                  x="48"
                  y="32"
                  width="584"
                  height="210"
                  fill="none"
                  stroke="var(--ed-rule)"
                  strokeWidth="1"
                />
                {[74, 137, 200].map((y, idx) => (
                  <line
                    key={y}
                    x1="48"
                    y1={y}
                    x2="632"
                    y2={y}
                    stroke={idx === 1 ? 'var(--ed-rule-strong)' : 'var(--ed-rule-faint)'}
                    strokeWidth="1"
                    strokeDasharray={idx === 1 ? '4 4' : '2 6'}
                  />
                ))}
                {[145, 242, 340, 438, 535].map((x) => (
                  <line
                    key={x}
                    x1={x}
                    y1="32"
                    x2={x}
                    y2="242"
                    stroke="var(--ed-rule-faint)"
                    strokeWidth="1"
                  />
                ))}

                <text x="38" y="78" textAnchor="end" fontSize="10.5" fill="var(--ed-muted)">
                  +45°N
                </text>
                <text x="38" y="141" textAnchor="end" fontSize="10.5" fill="var(--ed-muted)">
                  0° Eq
                </text>
                <text x="38" y="204" textAnchor="end" fontSize="10.5" fill="var(--ed-muted)">
                  −45°S
                </text>

                {/* IC meridian */}
                <line
                  x1="145"
                  y1="32"
                  x2="145"
                  y2="242"
                  stroke="var(--ed-muted)"
                  strokeWidth="2.1"
                  strokeDasharray={angleDashSvg('IC')}
                />
                <circle cx="145" cy="137" r="4" fill="var(--ed-muted)" />

                {/* ASC horizon curve */}
                <path
                  d="M 278 32 C 266 78, 250 110, 242 137 C 234 164, 218 196, 206 242"
                  fill="none"
                  stroke="var(--ed-sky)"
                  strokeWidth="2.2"
                  strokeDasharray={angleDashSvg('ASC')}
                />
                <circle cx="242" cy="137" r="4" fill="var(--ed-sky)" />

                {/* MC meridian */}
                <line
                  x1="388"
                  y1="32"
                  x2="388"
                  y2="242"
                  stroke="var(--ed-accent)"
                  strokeWidth="2.6"
                />
                <circle cx="388" cy="137" r="5" fill="var(--ed-accent)" />

                {/* DSC horizon curve */}
                <path
                  d="M 498 32 C 510 78, 526 110, 534 137 C 542 164, 558 196, 570 242"
                  fill="none"
                  stroke="var(--ed-rose)"
                  strokeWidth="2.2"
                  strokeDasharray={angleDashSvg('DSC')}
                />
                <circle cx="534" cy="137" r="4" fill="var(--ed-rose)" />

                <text x="145" y="21" textAnchor="middle" fontSize="11.5" fill="var(--ed-ink)" fontWeight="500">
                  IC (Nadir)
                </text>
                <text x="278" y="21" textAnchor="middle" fontSize="11.5" fill="var(--ed-ink)" fontWeight="500">
                  ASC (Rising)
                </text>
                <text x="388" y="21" textAnchor="middle" fontSize="11.5" fill="var(--ed-accent)" fontWeight="600">
                  MC (Zenith)
                </text>
                <text x="498" y="21" textAnchor="middle" fontSize="11.5" fill="var(--ed-ink)" fontWeight="500">
                  DSC (Setting)
                </text>

                <line x1="248" y1="154" x2="382" y2="154" stroke="var(--ed-rule-strong)" strokeWidth="1" />
                <text x="315" y="170" textAnchor="middle" fontSize="10.5" fill="var(--ed-accent)">
                  90° west at equator
                </text>

                <line x1="394" y1="154" x2="528" y2="154" stroke="var(--ed-rule-strong)" strokeWidth="1" />
                <text x="461" y="170" textAnchor="middle" fontSize="10.5" fill="var(--ed-accent)">
                  90° east at equator
                </text>

                <text x="340" y="268" textAnchor="middle" fontSize="11.5" fill="var(--ed-muted)">
                  MC &amp; IC remain straight meridians from pole to pole; ASC &amp; DSC curve with latitude
                </text>
                <text x="340" y="285" textAnchor="middle" fontSize="11.5" fill="var(--ed-muted)">
                  following cos(H) = −tan(latitude) × tan(declination).
                </text>
              </svg>
              <figcaption className="mys-mono-figcaption">
                Plate I. Geometric projection of the four angular lines for a single celestial body
                with positive declination.
              </figcaption>
            </figure>

            <div className="mys-mono-grid-2">
              {ANGLE_ORDER.map((angle) => {
                const entry = ANGLE_STYLES[angle];
                return (
                  <div key={angle} className="mys-mono-rule-item">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        marginBottom: '8px',
                      }}
                    >
                      <h3 style={{ margin: 0 }}>{entry.label}</h3>
                      <svg width="64" height="10" aria-hidden="true">
                        <line
                          x1="2"
                          y1="5"
                          x2="62"
                          y2="5"
                          stroke="var(--ed-accent)"
                          strokeWidth="2.2"
                          strokeDasharray={angleDashSvg(angle)}
                        />
                      </svg>
                    </div>
                    <p style={{ fontSize: '0.95rem', marginBottom: '8px' }}>{entry.description}</p>
                    <p className="mys-mono-muted" style={{ fontSize: '0.88rem', margin: 0 }}>
                      Primary lens: {entry.arena}.
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="mys-mono-prose">
              <h3>One planet, four questions</h3>
              <p>
                Imagine a musician comparing four Venus lines. On <strong>Venus ASC</strong>,
                they might ask, “How do I express my style on stage?” On <strong>Venus DSC</strong>,
                the focus shifts to a duet partner. “How do we listen to each other?” With{' '}
                <strong>Venus MC</strong>, “What might an audience remember me for?” And on{' '}
                <strong>Venus IC</strong>, “What would make my practice room at home feel welcoming?”
              </p>
              <p>
                Use these symbolic questions for reflection. A line cannot predict what will happen.{' '}
                <a href="/" onClick={(e) => handleEditorialRoute('/', props, e)}>
                  Open the interactive atlas
                </a>{' '}
                and compare the angle labels on your own Venus lines, or read our dedicated{' '}
                <a href="/astrocartography-angles-explained/">
                  AC, DC, MC &amp; IC abbreviations guide
                </a>{' '}
                for real kilometer examples.
              </p>
            </div>
          </section>

          {/* 2. Twelve Celestial Bodies */}
          <section className="mys-mono-section" aria-labelledby="planets-heading">
            <div className="mys-mono-prose">
              <h2 id="planets-heading">Twelve celestial bodies at a glance</h2>
              <p>
                Pigment distinguishes <em>which</em> celestial body you are reading, while stroke
                style distinguishes <em>which angle</em> it holds. In the Atlas Studio, the default
                Highlights lens surfaces just the most legible story lines first so you can explore
                without visual clutter before toggling all 48 trajectories (including Chiron and
                the True North Node). Click any body below to read its complete four-angle guide.
              </p>
            </div>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th>Body</th>
                    <th>Core motif</th>
                    <th>MC theme</th>
                    <th>IC theme</th>
                    <th>ASC theme</th>
                    <th>DSC theme</th>
                  </tr>
                </thead>
                <tbody>
                  {planetRows.map(({ planet, meta, mc, ic, asc, dsc }) => (
                    <tr key={planet}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            display: 'inline-block',
                            width: '9px',
                            height: '9px',
                            borderRadius: '50%',
                            backgroundColor: meta.color,
                            marginRight: '8px',
                            verticalAlign: 'middle',
                          }}
                        />
                        <a
                          href={planetToRoute(planet)}
                          style={{ fontWeight: 500, color: 'var(--ed-ink)', textDecoration: 'none' }}
                        >
                          {meta.label}
                        </a>
                      </td>
                      <td className="mys-mono-muted">{meta.motif}</td>
                      <td>{mc}</td>
                      <td>{ic}</td>
                      <td>{asc}</td>
                      <td>{dsc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. Orb Distance */}
          <section className="mys-mono-section" aria-labelledby="orb-heading">
            <div className="mys-mono-prose">
              <h2 id="orb-heading">Orb distance and smooth cosine attenuation</h2>
              <p>
                Real cities rarely sit dead-center on a mathematical meridian. Rather than applying
                an abrupt binary cutoff that swings from full strength to zero across one kilometer,
                MapYourStars computes the shortest great-circle distance from each city to every
                line segment and tapers influence smoothly from <strong>0 km</strong> out to{' '}
                <strong>{ORB_MAX_KM} km</strong>.
              </p>
              <p>
                Directly beneath a line (0 km), the weight equals{' '}
                <code className="mys-mono-code">1.00</code>. At <strong>175 km</strong>, weight sits
                at <code className="mys-mono-code">0.50</code>. Beyond{' '}
                <strong>{ORB_MAX_KM} km</strong>, the line contributes zero weight so rankings
                remain calm and grounded.
              </p>
              <p>
                Distance is only one part of a city score.{' '}
                <a href="/vs-astro-com/">Compare MapYourStars and Astro.com</a> to see how
                ranking cities differs from selecting a point on a travel map.
              </p>
            </div>

            <figure className="mys-mono-figure">
              <svg
                viewBox="0 0 680 260"
                width="100%"
                role="img"
                aria-label="Raised-cosine orb attenuation curve from 0 km (weight 1.00) to 350 km (weight 0.00)"
                style={{ display: 'block', height: 'auto' }}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((w) => {
                  const y = 24 + (1 - w) * orbCurve.plotH;
                  return (
                    <g key={w}>
                      <line
                        x1="56"
                        y1={y}
                        x2={56 + orbCurve.plotW}
                        y2={y}
                        stroke={w === 0 ? 'var(--ed-rule-strong)' : 'var(--ed-rule-faint)'}
                        strokeWidth="1"
                        strokeDasharray={w === 0.5 ? '4 4' : undefined}
                      />
                      <text x="46" y={y + 4} textAnchor="end" fontSize="10.5" fill="var(--ed-muted)">
                        {w.toFixed(2)}
                      </text>
                    </g>
                  );
                })}

                <path d={orbCurve.areaPath} fill="var(--ed-accent)" opacity="0.14" />
                <path d={orbCurve.linePath} fill="none" stroke="var(--ed-accent)" strokeWidth="2.5" />

                {orbCheckpoints.map(({ km, weight }) => {
                  const x = 56 + (km / ORB_MAX_KM) * orbCurve.plotW;
                  const y = 24 + (1 - weight) * orbCurve.plotH;
                  const isKey = km === 0 || km === 175 || km === 350;
                  return (
                    <g key={km}>
                      <line
                        x1={x}
                        y1={24 + orbCurve.plotH}
                        x2={x}
                        y2={24 + orbCurve.plotH + 5}
                        stroke="var(--ed-rule-strong)"
                      />
                      <text
                        x={x}
                        y={24 + orbCurve.plotH + 20}
                        textAnchor="middle"
                        fontSize="10.5"
                        fill={isKey ? 'var(--ed-ink)' : 'var(--ed-muted)'}
                      >
                        {km} km
                      </text>
                      {isKey && (
                        <>
                          <circle
                            cx={x}
                            cy={y}
                            r="4.5"
                            fill="var(--ed-plate)"
                            stroke="var(--ed-accent)"
                            strokeWidth="2"
                          />
                          <text
                            x={km === 350 ? x - 6 : km === 0 ? x + 8 : x}
                            y={km === 350 ? y - 10 : y - 12}
                            textAnchor={km === 350 ? 'end' : km === 0 ? 'start' : 'middle'}
                            fontSize="11"
                            fill="var(--ed-accent)"
                          >
                            {weight.toFixed(2)}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}

                <text
                  x={56 + orbCurve.plotW / 2}
                  y="254"
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--ed-muted)"
                >
                  Shortest great-circle distance from city center to planetary line (km)
                </text>
              </svg>
              <figcaption className="mys-mono-figcaption">
                Plate II. Raised-cosine orb weighting{' '}
                <code>w(d) = 0.5 × (1 + cos(πd / {ORB_MAX_KM}))</code>. Checkpoints:{' '}
                {orbCheckpoints.map((p) => `${p.km} km → ${p.weight.toFixed(2)}`).join(' · ')}.
              </figcaption>
            </figure>
          </section>

          {/* 4. V2 Breakthrough: Paran Crossings */}
          <section className="mys-mono-section" aria-labelledby="parans-heading">
            <div className="mys-mono-prose">
              <h2 id="parans-heading">Paran crossings: where two lines meet around a latitude</h2>
              <p>
                In classical locational astronomy, a <strong>paran</strong> occurs when two planetary
                lines intersect on Earth&rsquo;s surface—meaning both celestial bodies simultaneously
                held angular positions (overhead, rising, setting, or underfoot) for observers along
                that exact parallel of latitude.
              </p>
              <p>
                Even when a crossing falls over the ocean, every city sitting within roughly{' '}
                <code className="mys-mono-code">±1°</code> of that latitude shares the subtle blend
                of both archetypes. Toggle <strong>Parans</strong> in the Studio dock to reveal
                diamond intersection nodes and illuminate the active latitude band for any city you
                inspect.
              </p>
            </div>

            <figure className="mys-mono-figure">
              <svg
                viewBox="0 0 680 185"
                width="100%"
                role="img"
                aria-label="Schematic showing two planetary lines crossing in mid-ocean and projecting a shared paran latitude band onto coastal cities"
                style={{ display: 'block', height: 'auto' }}
              >
                {/* Latitude highlight band */}
                <rect
                  x="48"
                  y="74"
                  width="584"
                  height="38"
                  fill="var(--ed-accent)"
                  opacity="0.11"
                />
                <line
                  x1="48"
                  y1="74"
                  x2="632"
                  y2="74"
                  stroke="var(--ed-rule)"
                  strokeDasharray="3 5"
                />
                <line
                  x1="48"
                  y1="112"
                  x2="632"
                  y2="112"
                  stroke="var(--ed-rule)"
                  strokeDasharray="3 5"
                />
                <line
                  x1="48"
                  y1="93"
                  x2="632"
                  y2="93"
                  stroke="var(--ed-accent)"
                  strokeWidth="1"
                  opacity="0.65"
                />

                {/* Crossing lines */}
                <line x1="255" y1="22" x2="255" y2="162" stroke="var(--ed-accent)" strokeWidth="2.2" />
                <path
                  d="M 162 24 C 202 58, 228 76, 255 93 C 282 110, 310 130, 356 162"
                  fill="none"
                  stroke="var(--ed-sky)"
                  strokeWidth="2.2"
                  strokeDasharray="8 4"
                />

                {/* Diamond intersection */}
                <polygon
                  points="255,83 265,93 255,103 245,93"
                  fill="var(--ed-plate)"
                  stroke="var(--ed-accent)"
                  strokeWidth="2"
                />
                <circle cx="255" cy="93" r="2.6" fill="var(--ed-accent)" />

                {/* Distant city sharing the latitude */}
                <circle cx="510" cy="93" r="5" fill="var(--ed-ink)" />
                <text x="510" y="64" textAnchor="middle" fontSize="11.5" fill="var(--ed-ink)" fontWeight="500">
                  Coastal City (same latitude)
                </text>
                <text x="510" y="130" textAnchor="middle" fontSize="10.5" fill="var(--ed-muted)">
                  Within ±1° paran band
                </text>

                <text x="255" y="16" textAnchor="middle" fontSize="11" fill="var(--ed-accent)">
                  Planet A · MC
                </text>
                <text x="154" y="20" textAnchor="end" fontSize="11" fill="var(--ed-sky)">
                  Planet B · ASC
                </text>
                <text x="340" y="175" textAnchor="middle" fontSize="11" fill="var(--ed-muted)">
                  An intersection node activates its entire east–west parallel, linking distant hubs across oceans.
                </text>
              </svg>
              <figcaption className="mys-mono-figcaption">
                Plate III. Paran crossing geometry: vertical meridian and horizon curve intersecting
                at one shared point, echoing horizontally along the parallel.
              </figcaption>
            </figure>
          </section>

          {/* 5. V2 Breakthrough: Relocated Birth Charts */}
          <section className="mys-mono-section" aria-labelledby="relocated-heading">
            <div className="mys-mono-prose">
              <h2 id="relocated-heading">Relocated birth charts and Whole-Sign house shifts</h2>
              <p>
                A planetary line map shows <em>angular spikes</em>, while a{' '}
                <strong>relocated birth chart</strong> reveals the entire room you step into. Using
                the exact same Universal Time instant of birth, moving the observer&rsquo;s
                coordinates to a new city rotates the local Ascendant (ASC) and Midheaven (MC) to
                new zodiac signs—shifting every planet into a fresh Whole-Sign house without altering
                a single planetary longitude.
              </p>
              <p>
                Open any city in the <strong>Place</strong> tab inside the Atlas Studio to inspect
                its live SVG relocated wheel, read plain-English notes on the new Rising and
                Midheaven signs, and spot which planets step into angular houses (1st, 4th, 7th,
                and 10th).
              </p>
            </div>

            <div className="mys-mono-grid-2">
              <div className="mys-mono-rule-item">
                <h3>What stays constant</h3>
                <p style={{ margin: 0, fontSize: '0.94rem' }}>
                  Every planet&rsquo;s tropical zodiac sign, degree, and mutual aspect pattern remain
                  identical to your natal moment—you are still viewing the exact same sky.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>What shifts with longitude</h3>
                <p style={{ margin: 0, fontSize: '0.94rem' }}>
                  The horizon (ASC/DSC), meridian (MC/IC), and Whole-Sign house numbers rotate as
                  you travel east or west, re-framing which themes take center stage in daily life.
                </p>
              </div>
            </div>
          </section>

          {/* 6. V2 Breakthrough: Local Space Azimuth Compass */}
          <section className="mys-mono-section" aria-labelledby="local-space-heading">
            <div className="mys-mono-prose">
              <h2 id="local-space-heading">Local Space azimuth compass</h2>
              <p>
                While astrocartography tracks where planets sat on the horizon or meridian globally,{' '}
                <strong>Local Space</strong> places you at the center of your birthplace (or chosen
                city) and draws ten geodesic rays pointing along each planet&rsquo;s true compass
                bearing (azimuth <code className="mys-mono-code">0°–360°</code>) at the moment of
                birth.
              </p>
              <p>
                Because Local Space lines radiate outward across the globe as great-circle routes,
                they offer an intuitive second lens for shorter trips, creative direction, or
                cities located hundreds of kilometers away from any primary angular meridian.
              </p>
            </div>
          </section>

          {/* 7. V2 Breakthrough: Birth-Moment Solar Terminator */}
          <section className="mys-mono-section" aria-labelledby="terminator-heading">
            <div className="mys-mono-prose">
              <h2 id="terminator-heading">Birth-moment Solar Terminator</h2>
              <p>
                Every birth instant illuminates exactly half of Earth while casting the opposite
                hemisphere into twilight and night. The <strong>Solar Terminator</strong> overlay
                draws that authentic day–night curve using the Sun&rsquo;s exact declination and
                subsolar longitude at your UTC birth moment—giving immediate visual context to why
                certain horizons appear lit in daylight while others rest under midnight skies.
              </p>
            </div>
          </section>

          {/* 8. V2 Breakthrough: 2027 Outer-Planet Transits */}
          <section className="mys-mono-section" aria-labelledby="transits-heading">
            <div className="mys-mono-prose">
              <h2 id="transits-heading">2027 outer-planet transits</h2>
              <p>
                Your natal lines form a lifelong baseline, whereas slow-moving outer planets—
                <strong>Jupiter, Saturn, Uranus, Neptune, and Pluto</strong>—sweep gradually across
                new terrestrial longitudes over time. Enabling the <strong>2027</strong> overlay
                projects where those five slow movers hold angular positions during the coming year,
                helping distinguish timeless personal affinities from seasonal chapters of change,
                study, or consolidation.
              </p>
            </div>
          </section>

          {/* 9. Birth-Time Sensitivity */}
          <section className="mys-mono-section" aria-labelledby="sensitivity-heading">
            <div className="mys-mono-prose">
              <h2 id="sensitivity-heading">Why a 15-minute birth-time error shifts rankings</h2>
              <p>
                Earth rotates 360° every 24 hours—roughly <strong>1° every 4 minutes</strong>. A
                modest 15-minute discrepancy shifts every meridian and horizon line by{' '}
                <strong>3.75° of longitude</strong>. Use the live brass time scrubber or{' '}
                <code className="mys-mono-code">±15m / ±30m</code> sensitivity envelope before
                shortlisting any destination near a steep planetary edge.
              </p>
            </div>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th>Latitude band</th>
                    <th className="num">15-min shift (3.75°)</th>
                    <th className="num">30-min shift (7.5°)</th>
                  </tr>
                </thead>
                <tbody>
                  {latitudeShifts.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td className="num">{row.km15.toFixed(0)} km</td>
                      <td className="num">{row.km30.toFixed(0)} km</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mys-mono-prose" style={{ marginTop: '30px' }}>
              <h3>
                Live check: {preset.name} ({preset.birthDate}, {preset.birthTime})
              </h3>
              <p>
                With the Sun MC meridian anchored at{' '}
                <code className="mys-mono-code">{sensitivityExample.sunMcLon.toFixed(1)}°</code>{' '}
                longitude, testing <code className="mys-mono-code">±15m</code> across all{' '}
                {ALL_CITIES.length} catalog cities yields{' '}
                <strong>{sensitivityExample.summary.highCount}</strong> high-stability cities
                (spread ≤ 5), <strong>{sensitivityExample.summary.mediumCount}</strong> moderate
                (6–14), and <strong>{sensitivityExample.summary.sensitiveCount}</strong>{' '}
                time-sensitive destinations (≥ 15 points):
              </p>
            </div>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th>City</th>
                    <th className="num">Primary</th>
                    <th className="num">−15m to +15m</th>
                    <th className="num">Spread</th>
                    <th>Stability</th>
                  </tr>
                </thead>
                <tbody>
                  {sensitivityExample.rows.map((c) => (
                    <tr key={c.city.id}>
                      <td>
                        {c.city.name}, <span className="mys-mono-muted">{c.city.country}</span>
                      </td>
                      <td className="num">{c.primaryScore}</td>
                      <td className="num">
                        {c.minScore}–{c.maxScore}
                      </td>
                      <td className="num">
                        {c.scoreSpread} {c.scoreSpread === 1 ? 'pt' : 'pts'}
                      </td>
                      <td
                        style={{
                          color:
                            c.stability === 'high'
                              ? 'var(--ed-positive)'
                              : c.stability === 'medium'
                                ? 'var(--ed-accent)'
                                : 'var(--ed-negative)',
                          textTransform: 'capitalize',
                          fontWeight: 500,
                        }}
                      >
                        {c.stability}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 10. Internal Link Grid: All 12 Planet Guides, Archive & Calculators */}
          <section className="mys-mono-section" aria-labelledby="explore-guides-heading">
            <div className="mys-mono-prose">
              <h2 id="explore-guides-heading">
                Deep-dive planet guides, calculators, and archive charts
              </h2>
              <p>
                Continue from the foundational mechanics above into individual planetary line
                monographs, specialized calculators, and Rodden-rated celebrity breakdowns:
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                gap: '10px',
                marginTop: '18px',
                marginBottom: '26px',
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

            <div className="mys-mono-grid-2">
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/astrocartography-angles-explained/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    Astrocartography Angles Explained (AC, DC, MC, IC) →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Decode map abbreviations with real kilometer examples, meridian vs. horizon
                  geometry, and an interactive sample-globe inspector.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a href="/lines/" style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}>
                    All 48 Planetary Lines Index →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Filter all 12 celestial bodies and 4 angles by Career, Love, Wealth, Peace, or
                  Nomad focus.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/relocation-chart-calculator/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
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
                    href="/celebrities/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    Rodden-Rated Celebrity Archive →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Inspect real 48-line sanctuaries and crucible zones for Taylor Swift, Albert
                  Einstein, Princess Diana, and Frida Kahlo.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/birthday-solar-return-map/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    Birthday Solar Return Map →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Solve your exact UTC Solar Return instant and rank 2026–2027 birthday travel
                  cities across the globe.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/astrocartography-for-love/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    Astrocartography for Love &amp; Couples →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Explore Venus, Moon, and Descendant sanctuaries or compare 2–6 charts in{' '}
                  <a href="/couples-astrocartography/" style={{ color: 'var(--ed-accent)' }}>
                    Couples Together Mode
                  </a>
                  .
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/best-places-to-live-astrology/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    Best Places to Live by Astrology →
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Rank 291 global destinations across 5 life dimensions with climate, budget, and
                  safety filters.
                </p>
              </div>
            </div>
          </section>

          <div className="mys-mono-cta">
            <div style={{ maxWidth: '48ch' }}>
              <h2 style={{ fontSize: '1.7rem', marginBottom: '6px' }}>
                Ready to trace your own globe?
              </h2>
              <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.96rem' }}>
                Explore Highlights, Paran crossings, Relocated Wheels, Local Space azimuths, and
                collectible 1080×1920 posters directly in your browser.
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

      <footer className="mys-mono-footer">
<div style={{display:"flex",gap:"1rem",flexWrap:"wrap"}}><a href="/terms/">Terms &amp; refunds</a> <a href="/privacy/">Privacy</a> <a href="mailto:hello@mapyourstars.com">Support</a></div>
        <span>
          © {new Date().getFullYear()} MapYourStars · Cultural self-reflection and locational
          astronomy.
        </span>
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
          <a href="/lines/">All 48 Lines</a>
          <a href="/celebrities/">Celebrities</a>
          <a href="/relocation-chart-calculator/">Relocation Calculator</a>
          <a href="/sample-report/" onClick={(e) => handleEditorialRoute('/sample-report', props, e)}>
            Sample Report
          </a>
          <a href="/methodology/" onClick={(e) => handleEditorialRoute('/methodology', props, e)}>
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

export default HowToReadPage;
