import { useMemo, useState } from 'react';
import { ArrowRight, Globe, Search, ShieldCheck } from 'lucide-react';
import {
  computeChartFromBirthInput,
  computeChartSignature,
  computeParanCrossings,
  scoreCities,
} from '../engine';
import type { BirthInput, CityLocation } from '../engine/types';
import { CELEBRITY_PRESETS, PRESET_DISCLAIMER } from '../data/celebrityPresets';
import { PLANET_COLORS, PLANET_GLYPHS } from '../data/interpretations';
import rawCities from '../data/relocationCities.json';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

const ALL_CITIES = rawCities as CityLocation[];
const CURATED_CITIES = ALL_CITIES.filter((c) => c.tier !== 'unfiltered');

const CELEB_HUB_CSS = `
  .mys-celeb-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 16px 20px;
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    margin: 26px 0 28px;
  }

  .mys-celeb-search {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1 1 240px;
    border-bottom: 1px solid var(--ed-rule-strong);
    padding: 4px 2px;
  }

  .mys-celeb-search input {
    background: transparent;
    border: none;
    color: var(--ed-ink);
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.92rem;
    width: 100%;
    outline: none;
  }

  .mys-celeb-card {
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    padding: 24px 26px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .mys-rodden-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.75rem;
    padding: 3px 9px;
    border: 1px solid var(--ed-rule-strong);
    color: var(--ed-accent);
    background-color: var(--ed-surface-subtle);
    white-space: nowrap;
  }
`;

export function CelebritiesHubPage(props: SeoPageProps = {}) {
  const { theme } = props;
  const [ratingFilter, setRatingFilter] = useState<'ALL' | 'AA' | 'A'>('ALL');
  const [query, setQuery] = useState('');

  const archiveCards = useMemo(() => {
    return CELEBRITY_PRESETS.map((preset) => {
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
      const parans = computeParanCrossings(chart.lines);
      const signature = computeChartSignature(chart.lines, ranked, parans);
      const leadCity = ranked[0];
      return {
        preset,
        rating: (preset.roddenRating ?? 'AA') as 'AA' | 'A',
        leadCity,
        signature,
        paranCount: parans.length,
        lineCount: chart.lines.length,
      };
    });
  }, []);

  const visibleCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return archiveCards.filter((card) => {
      if (ratingFilter !== 'ALL' && card.rating !== ratingFilter) return false;
      if (!q) return true;
      return (
        card.preset.name.toLowerCase().includes(q) ||
        card.preset.role.toLowerCase().includes(q) ||
        card.preset.city.toLowerCase().includes(q) ||
        card.leadCity.city.name.toLowerCase().includes(q)
      );
    });
  }, [archiveCards, ratingFilter, query]);

  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + CELEB_HUB_CSS}</style>

      <main className="mys-mono-main" style={{ maxWidth: '960px' }}>
        <article>
          <nav
            aria-label="Breadcrumb"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.82rem',
              color: 'var(--ed-muted)',
              marginBottom: '18px',
            }}
          >
            <a href="/" style={{ color: 'var(--ed-muted)', textDecoration: 'none' }}>
              MapYourStars
            </a>
            <span aria-hidden="true">/</span>
            <span aria-current="page" style={{ color: 'var(--ed-ink)' }}>
              Celebrity Archive
            </span>
          </nav>

          <header style={{ paddingBottom: '16px' }}>
            <h1>Rodden-Rated Celebrity Astrocartography Archive</h1>
            <p className="mys-mono-lead">
              Explore deterministic 48-line astrocartography maps computed from documented
              public-archive birth records. Every Top Power Sanctuary, Crucible Zone, and active
              planetary meridian below is calculated live with our VSOP87, Keplerian Chiron, and
              Meeus True North Node engine.
            </p>
          </header>

          {/* Search & Rodden Rating Filter */}
          <div className="mys-celeb-controls" role="region" aria-label="Filter archive charts">
            <label className="mys-celeb-search">
              <Search size={15} className="mys-mono-muted" aria-hidden="true" />
              <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
                Search archive charts
              </span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by name, craft, birthplace, or top city…"
              />
            </label>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }} role="group" aria-label="Rodden rating filter">
              {(['ALL', 'AA', 'A'] as const).map((rating) => {
                const active = ratingFilter === rating;
                return (
                  <button
                    key={rating}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRatingFilter(rating)}
                    style={{
                      background: active ? 'var(--ed-accent)' : 'transparent',
                      color: active ? 'var(--ed-accent-ink)' : 'var(--ed-muted)',
                      border: `1px solid ${active ? 'var(--ed-accent)' : 'var(--ed-rule)'}`,
                      padding: '6px 13px',
                      fontSize: '0.82rem',
                      fontWeight: active ? 600 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    {rating === 'ALL' ? 'All Ratings' : `Rodden ${rating}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Archive Cards Grid */}
          <div className="mys-mono-grid-2" style={{ gap: '22px' }}>
            {visibleCards.map(({ preset, rating, leadCity, signature, paranCount, lineCount }) => (
              <section key={preset.id} className="mys-celeb-card" aria-label={preset.name}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <div>
                    <h2 style={{ fontSize: '1.5rem', margin: 0 }}>
                      <a
                        href={`/celebrities/${preset.id}/`}
                        style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                      >
                        {preset.name}
                      </a>
                    </h2>
                    <div className="mys-mono-muted" style={{ fontSize: '0.86rem', marginTop: '2px' }}>
                      {preset.role}
                    </div>
                  </div>
                  <span className="mys-rodden-badge">
                    <ShieldCheck size={12} aria-hidden="true" />
                    Rodden {rating}
                  </span>
                </div>

                <div className="mys-mono-muted" style={{ fontSize: '0.84rem' }}>
                  <code className="mys-mono-code">
                    {preset.birthDate} · {preset.birthTime}
                  </code>{' '}
                  · {preset.city}, {preset.country}
                </div>

                <p style={{ margin: 0, fontSize: '0.94rem' }}>{preset.storyNote}</p>

                <div
                  style={{
                    padding: '12px 14px',
                    backgroundColor: 'var(--ed-surface-subtle)',
                    borderLeft: '2px solid var(--ed-accent)',
                    fontSize: '0.86rem',
                  }}
                >
                  <div>
                    <strong>#01 Power Sanctuary:</strong> {leadCity.city.name},{' '}
                    {leadCity.city.country} (<strong>{leadCity.overallScore}/100</strong>)
                  </div>
                  <div className="mys-mono-muted" style={{ marginTop: '3px' }}>
                    Dominant signature:{' '}
                    {PLANET_GLYPHS[signature.dominantPlanet]}{' '}
                    {PLANET_COLORS[signature.dominantPlanet].label} {signature.dominantAngle} ·{' '}
                    {lineCount} lines · {paranCount} parans
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    marginTop: 'auto',
                    paddingTop: '10px',
                    borderTop: '1px solid var(--ed-rule-faint)',
                    flexWrap: 'wrap',
                  }}
                >
                  <a
                    href={`/celebrities/${preset.id}/`}
                    style={{
                      color: 'var(--ed-accent)',
                      textDecoration: 'none',
                      fontWeight: 600,
                      fontSize: '0.88rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    Read Full 48-Line Breakdown
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                  <a
                    href={`/?preset=${preset.id}`}
                    className="mys-mono-muted"
                    style={{
                      textDecoration: 'none',
                      fontSize: '0.82rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Globe size={13} aria-hidden="true" />
                    Open 3D Sky
                  </a>
                </div>
              </section>
            ))}
          </div>

          {/* Rodden Rating Methodology Note */}
          <section className="mys-mono-section" aria-labelledby="rodden-note-heading" style={{ marginTop: '48px' }}>
            <div className="mys-mono-prose">
              <h2 id="rodden-note-heading">About Rodden data ratings &amp; archive methodology</h2>
              <p>
                In astrocartography, a 15-minute error in birth time shifts every planetary meridian
                and horizon curve by 3.75° of longitude—roughly 330 km at mid-latitudes. That is why
                MapYourStars curates exclusively high-reliability public archive records rated under
                the standard Lois Rodden scale:
              </p>
              <ul className="mys-mono-list">
                <li>
                  <strong>Rodden AA:</strong> Accurate data as recorded by official birth
                  certificates, civil registries, or contemporaneous hospital records (Taylor Swift,
                  Albert Einstein, Princess Diana).
                </li>
                <li>
                  <strong>Rodden A:</strong> Accurate data quoted from memory by the subject, a
                  parent, or a close contemporary biographer (Frida Kahlo).
                </li>
              </ul>
              <p className="mys-mono-muted" style={{ fontSize: '0.88rem' }}>
                <strong>Archive disclaimer:</strong> {PRESET_DISCLAIMER} Historical pre-1970 birth
                timestamps are resolved transparently through standard IANA timezone databases and
                explicitly flagged whenever historical municipal offsets may vary by several
                minutes. All readings are presented strictly for cultural self-reflection and
                educational illustration.
              </p>
            </div>
          </section>

          <div className="mys-mono-cta">
            <div style={{ maxWidth: '48ch' }}>
              <h2 style={{ fontSize: '1.65rem', marginBottom: '6px' }}>
                Now compare these skies against your own
              </h2>
              <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
                Enter your birth date, time, and city privately in your browser to compute your own
                48-line 3D Earth atlas and complimentary Chapter I monograph.
              </p>
            </div>
            <a href="/" className="mys-mono-btn-primary">
              Chart My Own Sky →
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
          <a href="/lines/">All 48 Lines</a>
          <a href="/how-to-read-astrocartography-map/">Reading Guide</a>
          <a href="/sample-report/">Sample Report</a>
          <a href="/methodology/">Methodology</a>
        </div>
      </footer>
    </div>
  );
}

export default CelebritiesHubPage;
