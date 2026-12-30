import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Compass,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  DIMENSIONS,
  ORB_MAX_KM,
  computeBirthdayCities,
  computeChartFromBirthInput,
  computeRelocatedDiff,
  computeSolarReturnUtc,
  scoreCities,
  scoreCouples,
} from '../engine';
import type { BirthInput, CityLocation } from '../engine/types';
import {
  PLANET_COLORS,
  PLANET_GLYPHS,
  ZODIAC_GLYPHS,
  getCityAnswerSummary,
  getRelocatedRisingShiftNarrative,
} from '../data/interpretations';
import { CELEBRITY_PRESETS, PRESET_DISCLAIMER } from '../data/celebrityPresets';
import rawCities from '../data/relocationCities.json';
import {
  TOOL_FAQS,
  TOOL_SLUGS,
  planetToRoute,
  type ToolSlug as AllToolSlugs,
} from '../seo/routesManifest';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

type ToolSlug = Exclude<AllToolSlugs, 'compare-cities'>;

export interface ToolLandingPageProps extends SeoPageProps {
  toolSlug?: ToolSlug;
}

const ALL_CITIES = rawCities as CityLocation[];
const CURATED_CITIES = ALL_CITIES.filter((c) => c.tier !== 'unfiltered');
const SAMPLE_PRESET = CELEBRITY_PRESETS[0]; // Taylor Swift (post-1970, Rodden AA)
const PARTNER_PRESET = CELEBRITY_PRESETS[3] ?? CELEBRITY_PRESETS[1]; // Princess Diana (Rodden AA)

function presetToInput(p: (typeof CELEBRITY_PRESETS)[number]): BirthInput {
  return {
    birthDate: p.birthDate,
    birthTime: p.birthTime,
    tz: p.tz,
    lat: p.lat,
    lon: p.lon,
    city: p.city,
    country: p.country,
  };
}

interface ToolCopyConfig {
  slug: ToolSlug;
  badge: string;
  h1: string;
  lead: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryHref: string;
  secondaryLabel: string;
  essayHeading: string;
  essayParagraphs: string[];
  pillars: { title: string; body: string }[];
  relatedLinks: { label: string; href: string }[];
}

const TOOL_CONFIGS: Record<ToolSlug, ToolCopyConfig> = {
  'relocation-chart-calculator': {
    slug: 'relocation-chart-calculator',
    badge: 'WHOLE-SIGN RELOCATION ENGINE · VSOP87',
    h1: 'Relocation Chart Calculator: See How Moving Shifts Your Rising Sign & Houses',
    lead: 'Hold your exact UTC birth moment fixed while moving the observer’s coordinates across Earth. Instantly compare your natal chart against any relocated city’s Whole-Sign Ascendant, Midheaven, and angular 1st, 4th, 7th, and 10th house shifts—100% private in your browser.',
    ctaLabel: 'Calculate My Relocated Chart on 3D Earth →',
    ctaHref: '/?intent=fresh-start',
    secondaryHref: '/how-to-read-astrocartography-map/',
    secondaryLabel: 'Read Relocation Guide',
    essayHeading: 'Why a relocation chart completes your astrocartography map',
    essayParagraphs: [
      'Planetary lines show where a celestial body stood directly on an angle within 350 km, yet millions of beloved destinations sit between lines in open territory. A relocated birth chart bridges that gap completely: by recalculating local sidereal time and true obliquity at your destination’s latitude and longitude, it rotates the Ascendant (ASC) and Midheaven (MC) into new zodiac signs without altering a single natal planetary degree.',
      'In MapYourStars, every relocated wheel uses classical Whole-Sign houses so high-latitude cities like Stockholm, Oslo, or Reykjavik never suffer geometric house collapse. Moving six time zones east or west can shift a quiet natal 12th-house planet straight onto your 10th-house Midheaven or 1st-house Rising—explaining why the exact same person feels reserved in one city and effortlessly magnetic in another.',
    ],
    pillars: [
      {
        title: 'Fixed natal sky, rotated horizon',
        body: 'Every planet retains its exact natal tropical sign, degree, and mutual aspect geometry while local sidereal time shifts which houses take center stage.',
      },
      {
        title: 'Whole-Sign angular clarity',
        body: 'Instantly flags every planet stepping into angular 1st, 4th, 7th, or 10th houses—including Chiron and the True North Node.',
      },
      {
        title: 'Natal vs. Relocated diff table',
        body: 'Compare house-by-house transitions side by side instead of guessing from raw degrees, paired with plain-English Rising Shift narratives.',
      },
      {
        title: 'Zero server storage',
        body: 'All ephemeris inversion, obliquity math, and house rotation run locally inside your browser tab.',
      },
    ],
    relatedLinks: [
      { label: 'Best Places to Live Astrology', href: '/best-places-to-live-astrology/' },
      { label: 'Birthday Solar Return Map', href: '/birthday-solar-return-map/' },
      { label: 'All 48 Planetary Lines', href: '/lines/' },
      { label: 'Sample Relocation Monograph', href: '/sample-report/' },
    ],
  },
  'birthday-solar-return-map': {
    slug: 'birthday-solar-return-map',
    badge: 'RELOCATED SOLAR RETURN · 2026–2027 PRECISION',
    h1: 'Birthday Solar Return Map: Choose the Best City for Your Next Solar Year',
    lead: 'Once each year the Sun returns to the exact tropical longitude it occupied at your birth minute. Compute your deterministic UTC Solar Return instant via VSOP87 binary search and rank 291 global destinations to see where Love, Career, Abundance, or Peace peak for your upcoming birthday year.',
    ctaLabel: 'Open My Birthday Solar Return Map →',
    ctaHref: '/?mode=birthday',
    secondaryHref: '/methodology/',
    secondaryLabel: 'Verify VSOP87 Precision',
    essayHeading: 'How UTC precision turns birthday travel into a conscious yearly keynote',
    essayParagraphs: [
      'Because a tropical solar year runs roughly 365 days, 5 hours, and 49 minutes, your true astronomical birthday rarely strikes at the same clock hour twice—and often lands on the day before or after your calendar birthday. MapYourStars solves that exact Solar Return instant to sub-second UTC precision, then projects all 48 planetary lines of that solar-return sky onto our interactive 3D Earth.',
      'By spending the days around your exact Solar Return instant in a chosen city, traditional locational practice frames the Ascendant and angular planets of the coming twelve months. Inside the Birthday Map Studio panel, you can toggle directly between Overall, Love, Career, Abundance, and Peace focuses while automatically avoiding tight Saturn, Mars, and Pluto friction zones.',
    ],
    pillars: [
      {
        title: 'Exact arcsecond UTC solver',
        body: 'Binary-searches VSOP87 solar ecliptic longitude until the return Sun matches your natal Sun degree cleanly for 2026, 2027, or any target year.',
      },
      {
        title: 'Five birthday chapter lenses',
        body: 'Optimize your birthday shortlist for Love, Career, Abundance, Peace, or Overall balance with distinct benefic weighting.',
      },
      {
        title: 'Live Solar Return globe overlay',
        body: 'Swap your natal lines for your Solar Return lines directly on the 3D Earth to inspect Jupiter, Venus, and Sun peaks visually.',
      },
      {
        title: 'Relocated Solar Return Rising sign',
        body: 'Preview the exact Ascendant sign governing your upcoming solar year at every destination before booking flights.',
      },
    ],
    relatedLinks: [
      { label: 'Jupiter Line Guide', href: planetToRoute('Jupiter') },
      { label: 'Sun Line Guide', href: planetToRoute('Sun') },
      { label: 'Relocation Chart Calculator', href: '/relocation-chart-calculator/' },
      { label: 'Best Places to Live Astrology', href: '/best-places-to-live-astrology/' },
    ],
  },
  'astrocartography-for-love': {
    slug: 'astrocartography-for-love',
    badge: 'LOVE & MAGNETISM LENS · VENUS / MOON / DSC',
    h1: 'Astrocartography for Love: Find Your Venus, Moon & Descendant Sanctuaries',
    lead: 'Explore the exact global longitudes where social armor drops, warmth arrives unforced, and deep one-on-one reciprocity blooms. Combine Venus, Moon, Sun, and Descendant horizon curves with latitude paran crossings on a living 3D Earth.',
    ctaLabel: 'Open My Love & Magnetism Map →',
    ctaHref: '/?lens=love',
    secondaryHref: '/couples-astrocartography/',
    secondaryLabel: 'Compare Two Charts Together',
    essayHeading: 'Beyond clichés: reading Venus, Moon, Sun, and Descendant love corridors',
    essayParagraphs: [
      'Most beginner guides reduce romantic astrocartography to a single headline—“move to your Venus line”—yet lived romance has distinct textures depending on both planet and angle. Venus on the Descendant (DSC) brings effortless charm, aesthetic delight, and affectionate reciprocity across the table; Moon DSC and Moon IC cultivate deep emotional safety, cozy domestic rhythm, and feeling immediately understood; Sun DSC draws bright, admiring partners who bring out your boldest vitality.',
      'Equally important is knowing what to watch for: Pluto DSC and Mars DSC can generate electrifying first-week chemistry that tests boundaries intensely, while Chiron DSC brings candid relational mirrors that heal long-held armor. MapYourStars isolates the Love & Connection lens in one click so you can inspect Venus, Moon, Sun, and Jupiter along every relationship horizon without chart clutter.',
    ],
    pillars: [
      {
        title: 'Venus DSC & Venus ASC magnetism',
        body: 'The highest-weighted Love corridors (+26 Venus base × 1.55 DSC multiplier) for romantic warmth, art, and graceful hospitality.',
      },
      {
        title: 'Moon IC & Moon DSC belonging',
        body: 'Emotional reciprocity and nervous-system exhale—cities where small talk falls away early and closeness feels grounded.',
      },
      {
        title: 'Paran latitude rings',
        body: 'Discover east–west latitude bands where Venus–Jupiter or Sun–Moon crossings echo even when meridians pass over open ocean.',
      },
      {
        title: 'Honest intensity flags',
        body: 'Clear distinction between harmonious Venusian ease and high-voltage Pluto/Mars chemistry so you travel with eyes open.',
      },
    ],
    relatedLinks: [
      { label: 'Venus Line Deep Guide', href: planetToRoute('Venus') },
      { label: 'Moon Line Deep Guide', href: planetToRoute('Moon') },
      { label: 'Couples Astrocartography', href: '/couples-astrocartography/' },
      { label: 'Chiron Line Guide', href: planetToRoute('Chiron') },
    ],
  },
  'couples-astrocartography': {
    slug: 'couples-astrocartography',
    badge: 'TOGETHER MODE · 2 TO 6 TRAVELERS',
    h1: 'Couples & Group Astrocartography: Find Shared Horizons & Echo Planets',
    lead: 'Overlay two to six birth charts on one photorealistic 3D Earth to discover destinations where both partners—or an entire family or creative crew—thrive together. Surface rare Echo Planets, inspect Balance Scores, and share private hash-only invite links.',
    ctaLabel: 'Launch Couples & Group Together Mode →',
    ctaHref: '/?tab=together',
    secondaryHref: '/astrocartography-for-love/',
    secondaryLabel: 'Solo Love Sanctuary Guide',
    essayHeading: 'How balanced synergy prevents one-sided relocation compromises',
    essayParagraphs: [
      'A classic mistake in couples travel is simply averaging two city scores—which can disguise a city that scores 94 for Partner A while dropping Partner B straight onto a 38-point Saturn or Pluto crucible line. MapYourStars prevents lopsided picks using a balance-aware blend: 70% mean score + 30% minimum score + up to a +6 mutual intersection bonus whenever both charts place an active line within 350 km.',
      'Even better, Together Mode automatically detects Echo Planets—rare geographic corridors where the exact same planet (for example, both partners’ Venus or Jupiter lines) runs within 350 km of the same city. And when you want a partner or friend to add their sky remotely, our invite links encode birth parameters strictly inside the client-side URL hash fragment (#sync=...), never touching a server database.',
    ],
    pillars: [
      {
        title: '2–6 traveler group overlay',
        body: 'Compare romantic partners, families planning a move, or friends picking a group reunion destination on one shared atlas.',
      },
      {
        title: 'Echo Planet detection',
        body: 'Automatically highlights destinations where both partners activate the same planetary archetype inside 350 km.',
      },
      {
        title: 'Explicit Balance Score (0–100)',
        body: 'Measures symmetry between partners so high-harmony shared sanctuaries rank ahead of asymmetric compromises.',
      },
      {
        title: 'Private #sync hash invites',
        body: 'Share a single URL fragment that decodes locally in your partner’s browser with zero account creation or server logging.',
      },
    ],
    relatedLinks: [
      { label: 'Astrocartography for Love', href: '/astrocartography-for-love/' },
      { label: 'Venus Line Guide', href: planetToRoute('Venus') },
      { label: 'Best Places to Live Astrology', href: '/best-places-to-live-astrology/' },
      { label: 'Methodology & Privacy', href: '/methodology/' },
    ],
  },
  'best-places-to-live-astrology': {
    slug: 'best-places-to-live-astrology',
    badge: '291-CITY GLOBAL ATLAS · 5-DIMENSION SCORING',
    h1: 'Best Places to Live by Astrology: 5-Dimension Scoring Across 291 Destinations',
    lead: 'Move past vague horoscopes to a transparent, auditable relocation shortlist. Rank 291 curated global destinations across Career, Love, Wealth, Peace, and Nomad dimensions using 48 planetary lines, real-world lifestyle filters, ±15m stability audits, and a free Chapter I Monograph preview.',
    ctaLabel: 'Rank My Best Places to Live Now →',
    ctaHref: '/?intent=fresh-start',
    secondaryHref: '/sample-report/',
    secondaryLabel: 'Inspect Sample Monograph',
    essayHeading: 'Pairing deterministic celestial geometry with real-world livability',
    essayParagraphs: [
      'A beautiful Jupiter MC meridian does not help if it runs through a climate, cost tier, or urban pace you dislike. MapYourStars pairs deterministic 48-line VSOP87 scoring across 291 world destinations (tagged across six continents, walkable safety, cost tier, climate group, terrain, and nomad-friendliness) so your top astronomical matches also align with how you actually want to live on Tuesday mornings.',
      'Before shortlisting any destination for a serious move, every visitor can run our live ±15-minute birth-time sensitivity scrubber (flagging High, Medium, or Time-Sensitive cities), inspect their Crucible Avoidance zones, and read their full Chapter I Celestial Monograph plate free—including an engraved regional vector star map and relocated Rising sign narrative.',
    ],
    pillars: [
      {
        title: 'Five transparent life dimensions',
        body: 'Dedicated scores (0–100) for Career, Love, Wealth, Peace, and Nomad calculated with published planet affinities and angle multipliers.',
      },
      {
        title: '291 curated world destinations',
        body: 'Filter by continent, iconic vs. hidden-gem tier, warm/four-seasons/cool climate, coastal/mountain/metropolis terrain, and budget.',
      },
      {
        title: '±15m & ±30m stability audit',
        body: 'Tests how much each city’s score shifts if your birth time varies by 15 or 30 minutes—protecting you from fragile knife-edge crossings.',
      },
      {
        title: 'Complimentary Chapter I Monograph',
        body: 'Read your #01 Lead Sanctuary plate, relocated alter-ego wheel, and orb ledger free before ever considering the complete 30-page edition.',
      },
    ],
    relatedLinks: [
      { label: 'Relocation Chart Calculator', href: '/relocation-chart-calculator/' },
      { label: 'Sample 30-Page Monograph', href: '/sample-report/' },
      { label: 'All 48 Planetary Lines', href: '/lines/' },
      { label: 'Astronomical Methodology', href: '/methodology/' },
    ],
  },
};

const TOOL_EXTRA_CSS = `
  .mys-tool-kicker {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.76rem;
    letter-spacing: 0.08em;
    color: var(--ed-accent);
    margin-bottom: 10px;
  }

  .mys-tool-preview-box {
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule-strong);
    padding: 24px 26px;
    margin: 28px 0;
  }

  .mys-tool-pill-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 14px 0 18px;
  }

  .mys-tool-pill {
    background: transparent;
    color: var(--ed-muted);
    border: 1px solid var(--ed-rule);
    padding: 6px 12px;
    font-size: 0.82rem;
    cursor: pointer;
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
  }

  .mys-tool-pill--active {
    background-color: var(--ed-accent);
    border-color: var(--ed-accent);
    color: var(--ed-accent-ink);
    font-weight: 600;
  }

  .mys-faq-item {
    border-top: 1px solid var(--ed-rule);
    padding: 18px 0;
  }

  .mys-faq-item:last-child {
    border-bottom: 1px solid var(--ed-rule);
  }
`;

export function ToolLandingPage(props: ToolLandingPageProps = {}) {
  const { theme } = props;
  const toolSlug: ToolSlug = props.toolSlug ?? 'relocation-chart-calculator';
  const config = TOOL_CONFIGS[toolSlug];
  const faqs = TOOL_FAQS[toolSlug];

  const [birthdayFocus, setBirthdayFocus] = useState<
    'overall' | 'love' | 'career' | 'abundance' | 'peace'
  >('overall');

  const sampleInput = useMemo(() => presetToInput(SAMPLE_PRESET), []);
  const partnerInput = useMemo(() => presetToInput(PARTNER_PRESET), []);

  // Deterministic live preview tailored to each specific tool route
  const previewData = useMemo(() => {
    const chart = computeChartFromBirthInput(sampleInput);

    if (toolSlug === 'relocation-chart-calculator') {
      const targetIds = ['lisbon', 'tokyo', 'new-york', 'sydney'];
      const cities = targetIds
        .map((id) => ALL_CITIES.find((c) => c.id === id))
        .filter((c): c is CityLocation => Boolean(c));
      const diffs = cities.map((city) => {
        const diff = computeRelocatedDiff(sampleInput, city.lat, city.lon);
        const shiftText = getRelocatedRisingShiftNarrative(
          diff.natalChart.ascSign,
          diff.relocatedChart.ascSign,
          city.name,
        );
        return { city, diff, shiftText };
      });
      return { kind: 'relocation' as const, diffs };
    }

    if (toolSlug === 'birthday-solar-return-map') {
      const sr2026 = computeSolarReturnUtc(chart.timezone.utcDate, 2026);
      const topCities = computeBirthdayCities(sr2026, CURATED_CITIES, birthdayFocus).slice(0, 5);
      return { kind: 'birthday' as const, sr: sr2026, topCities };
    }

    if (toolSlug === 'astrocartography-for-love') {
      const scored = scoreCities(chart.lines, CURATED_CITIES);
      const topLove = [...scored]
        .sort((a, b) => b.scores.Love - a.scores.Love || b.overallScore - a.overallScore)
        .slice(0, 5);
      return { kind: 'love' as const, topLove };
    }

    if (toolSlug === 'couples-astrocartography') {
      const partnerChart = computeChartFromBirthInput(partnerInput);
      const coupleRanked = scoreCouples(chart.lines, partnerChart.lines, CURATED_CITIES).slice(
        0,
        5,
      );
      return { kind: 'couples' as const, coupleRanked };
    }

    // best-places-to-live-astrology
    const scored = scoreCities(chart.lines, CURATED_CITIES);
    const continentCounts = new Map<string, number>();
    for (const c of ALL_CITIES) {
      const key = c.continent ?? 'Global';
      continentCounts.set(key, (continentCounts.get(key) ?? 0) + 1);
    }
    const dimLeaders = DIMENSIONS.map((dim) => {
      const best = [...scored].sort((a, b) => b.scores[dim] - a.scores[dim])[0];
      return { dim, best };
    });
    return {
      kind: 'best-places' as const,
      totalCities: ALL_CITIES.length,
      curatedCount: CURATED_CITIES.length,
      continentRows: Array.from(continentCounts.entries()).sort((a, b) => b[1] - a[1]),
      dimLeaders,
      leadCity: scored[0],
    };
  }, [toolSlug, sampleInput, partnerInput, birthdayFocus]);

  const ToolIcon =
    toolSlug === 'birthday-solar-return-map'
      ? CalendarClock
      : toolSlug === 'astrocartography-for-love'
        ? Sparkles
        : toolSlug === 'couples-astrocartography'
          ? Users
          : toolSlug === 'best-places-to-live-astrology'
            ? MapPin
            : Compass;

  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + TOOL_EXTRA_CSS}</style>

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
            <span aria-current="page" style={{ color: 'var(--ed-ink)' }}>
              {config.badge.split('·')[0].trim()}
            </span>
          </nav>

          {/* Hero */}
          <header style={{ paddingBottom: '32px' }}>
            <div className="mys-tool-kicker">
              <ToolIcon
                size={13}
                style={{ verticalAlign: '-2px', marginRight: '7px' }}
                aria-hidden="true"
              />
              {config.badge}
            </div>
            <h1>{config.h1}</h1>
            <p className="mys-mono-lead">{config.lead}</p>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '20px' }}>
              <a href={config.ctaHref} className="mys-mono-btn-primary">
                <Sparkles size={15} aria-hidden="true" />
                {config.ctaLabel}
              </a>
              <a href={config.secondaryHref} className="mys-mono-btn-ghost">
                {config.secondaryLabel}
              </a>
            </div>
          </header>

          {/* Live Deterministic Engine Preview */}
          <section className="mys-mono-section" aria-labelledby="tool-preview-heading">
            <h2 id="tool-preview-heading">Live deterministic engine specimen</h2>
            <p className="mys-mono-muted" style={{ fontSize: '0.92rem' }}>
              Computed live from our deterministic VSOP87 engine using documented Rodden AA archive
              coordinates ({SAMPLE_PRESET.name}
              {toolSlug === 'couples-astrocartography' ? ` × ${PARTNER_PRESET.name}` : ''}).{' '}
              {PRESET_DISCLAIMER}
            </p>

            <div className="mys-tool-preview-box">
              {previewData.kind === 'relocation' && (
                <>
                  <h3 style={{ marginTop: 0, marginBottom: '10px' }}>
                    Natal vs. Relocated Whole-Sign ASC &amp; MC Comparison ({SAMPLE_PRESET.name})
                  </h3>
                  <p className="mys-mono-muted" style={{ fontSize: '0.9rem' }}>
                    Natal chart ({SAMPLE_PRESET.city}):{' '}
                    <strong>
                      {ZODIAC_GLYPHS[previewData.diffs[0].diff.natalChart.ascSign]}{' '}
                      {previewData.diffs[0].diff.natalChart.ascSign} Rising
                    </strong>{' '}
                    ·{' '}
                    <strong>
                      {ZODIAC_GLYPHS[previewData.diffs[0].diff.natalChart.mcSign]}{' '}
                      {previewData.diffs[0].diff.natalChart.mcSign} Midheaven
                    </strong>
                    . See how identical UTC birth coordinates rotate across four longitudes:
                  </p>
                  <div className="mys-mono-table-wrap">
                    <table className="mys-mono-table">
                      <thead>
                        <tr>
                          <th>Destination</th>
                          <th>Relocated Rising</th>
                          <th>Relocated MC</th>
                          <th>Angular Planets (1st / 4th / 7th / 10th)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewData.diffs.map(({ city, diff }) => (
                          <tr key={city.id}>
                            <td style={{ fontWeight: 500 }}>
                              {city.name}, <span className="mys-mono-muted">{city.country}</span>
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              {ZODIAC_GLYPHS[diff.relocatedChart.ascSign]}{' '}
                              {diff.relocatedChart.ascSign}{' '}
                              <span className="mys-mono-code">
                                {diff.relocatedChart.ascDegree.toFixed(1)}°
                              </span>
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              {ZODIAC_GLYPHS[diff.relocatedChart.mcSign]}{' '}
                              {diff.relocatedChart.mcSign}
                            </td>
                            <td className="mys-mono-muted">
                              {diff.relocatedChart.angularPlanets.length > 0
                                ? diff.relocatedChart.angularPlanets
                                    .slice(0, 4)
                                    .map(
                                      (p) =>
                                        `${PLANET_GLYPHS[p.planet]} ${PLANET_COLORS[p.planet].label} (H${p.house})`,
                                    )
                                    .join(' · ')
                                : 'Balanced non-angular spread'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {previewData.kind === 'birthday' && (
                <>
                  <h3 style={{ marginTop: 0, marginBottom: '8px' }}>
                    2026 Relocated Solar Return Specimen ({SAMPLE_PRESET.name})
                  </h3>
                  <p className="mys-mono-muted" style={{ fontSize: '0.9rem', marginBottom: '12px' }}>
                    Exact VSOP87 Solar Return UTC:{' '}
                    <code className="mys-mono-code">
                      {previewData.sr.returnUtcIso.replace('.000Z', 'Z')}
                    </code>{' '}
                    · Sun longitude locked at{' '}
                    <code className="mys-mono-code">{previewData.sr.returnSunLon.toFixed(4)}°</code>
                  </p>
                  <div className="mys-tool-pill-bar" role="group" aria-label="Birthday focus filter">
                    {(['overall', 'love', 'career', 'abundance', 'peace'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        className={`mys-tool-pill ${
                          birthdayFocus === f ? 'mys-tool-pill--active' : ''
                        }`}
                        aria-pressed={birthdayFocus === f}
                        onClick={() => setBirthdayFocus(f)}
                      >
                        {f.charAt(0).toUpperCase() + f.slice(1)}
                      </button>
                    ))}
                  </div>
                  <div className="mys-mono-table-wrap">
                    <table className="mys-mono-table">
                      <thead>
                        <tr>
                          <th>Birthday Destination</th>
                          <th>Solar Return Rising</th>
                          <th>Lead Solar Return Line</th>
                          <th className="num">Birthday Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewData.topCities.map((row) => (
                          <tr key={row.city.id}>
                            <td style={{ fontWeight: 500 }}>
                              {row.city.name},{' '}
                              <span className="mys-mono-muted">{row.city.country}</span>
                            </td>
                            <td>
                              {ZODIAC_GLYPHS[row.relocatedAscSign]} {row.relocatedAscSign}
                            </td>
                            <td className="mys-mono-muted">
                              {row.dominantLine
                                ? `${PLANET_GLYPHS[row.dominantLine.planet]} ${PLANET_COLORS[row.dominantLine.planet].label} ${row.dominantLine.angle} (${Math.round(row.dominantLine.distanceKm)} km)`
                                : 'Open Solar Return Horizon'}
                            </td>
                            <td className="num" style={{ color: 'var(--ed-accent)', fontWeight: 600 }}>
                              {row.birthdayScore}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {previewData.kind === 'love' && (
                <>
                  <h3 style={{ marginTop: 0, marginBottom: '10px' }}>
                    Top 5 Love Sanctuaries Specimen ({SAMPLE_PRESET.name})
                  </h3>
                  <div className="mys-mono-table-wrap">
                    <table className="mys-mono-table">
                      <thead>
                        <tr>
                          <th>Destination</th>
                          <th className="num">Love Score</th>
                          <th className="num">Peace</th>
                          <th>Primary Active Line</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewData.topLove.map((entry) => {
                          const lead = entry.influences[0];
                          return (
                            <tr key={entry.city.id}>
                              <td style={{ fontWeight: 500 }}>
                                {entry.city.name},{' '}
                                <span className="mys-mono-muted">{entry.city.country}</span>
                              </td>
                              <td className="num" style={{ color: 'var(--ed-accent)', fontWeight: 600 }}>
                                {entry.scores.Love}
                              </td>
                              <td className="num">{entry.scores.Peace}</td>
                              <td className="mys-mono-muted">
                                {lead
                                  ? `${PLANET_GLYPHS[lead.planet]} ${PLANET_COLORS[lead.planet].label} ${lead.angle} · ${lead.distanceKm.toFixed(1)} km`
                                  : 'Open horizon'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {previewData.kind === 'couples' && (
                <>
                  <h3 style={{ marginTop: 0, marginBottom: '10px' }}>
                    Shared Horizon Specimen: {SAMPLE_PRESET.name} × {PARTNER_PRESET.name}
                  </h3>
                  <div className="mys-mono-table-wrap">
                    <table className="mys-mono-table">
                      <thead>
                        <tr>
                          <th>Shared Destination</th>
                          <th className="num">Couple</th>
                          <th className="num">Balance</th>
                          <th className="num">A / B</th>
                          <th>Echo Planets</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewData.coupleRanked.map((row) => (
                          <tr key={row.city.id}>
                            <td style={{ fontWeight: 500 }}>
                              {row.city.name},{' '}
                              <span className="mys-mono-muted">{row.city.country}</span>
                            </td>
                            <td className="num" style={{ color: 'var(--ed-accent)', fontWeight: 600 }}>
                              {row.coupleScore}
                            </td>
                            <td className="num">{row.balanceScore}</td>
                            <td className="num">
                              {row.scoreA.overallScore} / {row.scoreB.overallScore}
                            </td>
                            <td className="mys-mono-muted">
                              {row.echoPlanets.length > 0
                                ? row.echoPlanets
                                    .map((p) => `${PLANET_GLYPHS[p]} ${PLANET_COLORS[p].label}`)
                                    .join(', ')
                                : row.hasIntersection
                                  ? 'Mutual line crossing'
                                  : 'Balanced open ground'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {previewData.kind === 'best-places' && (
                <>
                  <h3 style={{ marginTop: 0, marginBottom: '10px' }}>
                    Five-Dimension Leaders Across {previewData.totalCities} Global Destinations (
                    {SAMPLE_PRESET.name})
                  </h3>
                  <p className="mys-mono-muted" style={{ fontSize: '0.9rem' }}>
                    #01 Composite Sanctuary: <strong>{previewData.leadCity.city.name}</strong> (
                    {previewData.leadCity.overallScore}/100) —{' '}
                    {getCityAnswerSummary(previewData.leadCity).verdict}
                  </p>
                  <div className="mys-mono-table-wrap">
                    <table className="mys-mono-table">
                      <thead>
                        <tr>
                          <th>Life Dimension</th>
                          <th>#01 Matched City</th>
                          <th className="num">Dimension Score</th>
                          <th>Active Line (≤ {ORB_MAX_KM} km)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewData.dimLeaders.map(({ dim, best }) => {
                          const lead = best.influences[0];
                          return (
                            <tr key={dim}>
                              <td style={{ fontWeight: 500 }}>{dim}</td>
                              <td>
                                {best.city.name},{' '}
                                <span className="mys-mono-muted">{best.city.country}</span>
                              </td>
                              <td className="num" style={{ color: 'var(--ed-accent)', fontWeight: 600 }}>
                                {best.scores[dim]}
                              </td>
                              <td className="mys-mono-muted">
                                {lead
                                  ? `${PLANET_GLYPHS[lead.planet]} ${PLANET_COLORS[lead.planet].label} ${lead.angle} (${Math.round(lead.distanceKm)} km)`
                                  : 'Open canvas'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              <div style={{ marginTop: '18px' }}>
                <a href={config.ctaHref} className="mys-mono-btn-primary">
                  {config.ctaLabel}
                </a>
              </div>
            </div>
          </section>

          {/* Editorial Deep-Dive Prose & Pillars */}
          <section className="mys-mono-section" aria-labelledby="tool-essay-heading">
            <div className="mys-mono-prose">
              <h2 id="tool-essay-heading">{config.essayHeading}</h2>
              {config.essayParagraphs.map((para) => (
                <p key={para.slice(0, 32)}>{para}</p>
              ))}
            </div>

            <div className="mys-mono-grid-2">
              {config.pillars.map((pillar) => (
                <div key={pillar.title} className="mys-mono-rule-item">
                  <h3>{pillar.title}</h3>
                  <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.93rem' }}>
                    {pillar.body}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 5 Schema-Marked FAQs */}
          <section className="mys-mono-section" aria-labelledby="tool-faq-heading">
            <div className="mys-mono-prose" style={{ marginBottom: '20px' }}>
              <h2 id="tool-faq-heading">Frequently asked questions</h2>
            </div>
            <div>
              {faqs.map((faq) => (
                <div key={faq.question} className="mys-faq-item">
                  <h3 style={{ fontSize: '1.16rem', marginBottom: '8px' }}>{faq.question}</h3>
                  <p style={{ margin: 0, maxWidth: '68ch' }}>{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Related Tools & Guides */}
          <section className="mys-mono-section" aria-labelledby="tool-related-heading">
            <h2 id="tool-related-heading" style={{ fontSize: '1.4rem' }}>
              Related calculators &amp; field guides
            </h2>
            <div className="mys-mono-grid-2">
              {config.relatedLinks.map((link) => (
                <div key={link.href} className="mys-mono-rule-item">
                  <a
                    href={link.href}
                    style={{
                      color: 'var(--ed-accent)',
                      textDecoration: 'none',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    {link.label}
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                </div>
              ))}
            </div>

            <p className="mys-mono-muted" style={{ fontSize: '0.84rem', marginTop: '24px' }}>
              All tools:{' '}
              {TOOL_SLUGS.map((slug, idx) => (
                <span key={slug}>
                  {idx > 0 && ' · '}
                  <a
                    href={`/${slug}/`}
                    style={{
                      color: slug === toolSlug ? 'var(--ed-accent)' : 'var(--ed-muted)',
                      textDecoration: 'none',
                    }}
                  >
                    {slug === 'compare-cities' ? 'Compare Two Cities' : TOOL_CONFIGS[slug].badge.split('·')[0].trim()}
                  </a>
                </span>
              ))}
            </p>
          </section>

          {/* Final Studio Jump CTA */}
          <div className="mys-mono-cta">
            <div style={{ maxWidth: '48ch' }}>
              <h2 style={{ fontSize: '1.65rem', marginBottom: '6px' }}>
                Run this calculation on your own birth sky
              </h2>
              <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
                Free to explore, computed 100% locally in your browser with VSOP87 astronomy—with
                zero accounts and zero subscriptions.
              </p>
            </div>
            <a href={config.ctaHref} className="mys-mono-btn-primary">
              {config.ctaLabel}
            </a>
          </div>
        </article>
      </main>

      <footer className="mys-mono-footer">
<div style={{display:"flex",gap:"1rem",flexWrap:"wrap"}}><a href="/terms/">Terms &amp; refunds</a> <a href="/privacy/">Privacy</a> <a href="mailto:hello@mapyourstars.com">Support</a></div>
        <span>
          © {new Date().getFullYear()} MapYourStars · Cultural self-reflection and deterministic
          locational astronomy.
        </span>
        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
          <a href="/lines/">All 48 Lines</a>
          <a href="/how-to-read-astrocartography-map/">Reading Guide</a>
          <a href="/celebrities/">Celebrities</a>
          <a href="/sample-report/">Sample Report</a>
          <a href="/methodology/">Methodology</a>
        </div>
      </footer>
    </div>
  );
}

export default ToolLandingPage;
