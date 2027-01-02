import { astroSeekComparison } from '../seo/astroSeekComparison';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

const ASTRO_SEEK_CSS = `
  .astro-comparison {
    max-width: 940px;
  }

  .astro-breadcrumb {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.84rem;
    color: var(--ed-muted);
    margin-bottom: 18px;
  }

  .astro-breadcrumb a {
    color: var(--ed-muted);
    text-decoration: none;
  }

  .astro-breadcrumb a:hover {
    color: var(--ed-accent);
  }

  .astro-comparison header {
    padding-bottom: 32px;
  }

  .astro-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    margin-top: 24px;
  }

  .astro-micro-trust {
    margin: 14px 0 0;
    font-size: 0.86rem;
    color: var(--ed-muted);
  }

  .astro-comparison p a,
  .astro-comparison li a,
  .astro-comparison td a {
    color: var(--ed-accent);
    text-underline-offset: 3px;
  }

  /* Engraved Dual-Projection Schematic Plate */
  .astro-plate {
    margin: 6px 0 0;
    padding: 24px 26px 20px;
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    border-top: 2px solid var(--ed-accent);
  }

  .astro-plate__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 24px;
  }

  .astro-plate__panel {
    display: grid;
    gap: 12px;
    padding: 18px 18px 16px;
    background: var(--ed-bg);
    border: 1px solid var(--ed-rule-faint);
  }

  .astro-plate__panel--mys {
    border-color: var(--ed-rule);
  }

  .astro-plate__label {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.12rem;
    color: var(--ed-ink);
  }

  .astro-plate__meta {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.72rem;
    color: var(--ed-accent);
  }

  .astro-plate__panel svg {
    width: 100%;
    height: auto;
    display: block;
  }

  .astro-plate__caption {
    margin: 0;
    font-size: 0.86rem;
    line-height: 1.5;
    color: var(--ed-muted);
  }

  /* Three-Point Editorial Pain Grid */
  .astro-pain-list {
    list-style: none;
    padding: 0;
    margin: 22px 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
  }

  .astro-pain-item {
    padding: 18px 18px 16px;
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-faint);
    border-top: 2px solid var(--ed-accent);
  }

  .astro-pain-item h3 {
    font-size: 1.14rem;
    margin: 0 0 8px;
    color: var(--ed-ink);
  }

  .astro-pain-item p {
    margin: 0;
    font-size: 0.92rem;
    line-height: 1.58;
    color: var(--ed-muted);
  }

  /* Comparison Table Plate */
  .astro-table-plate {
    margin: 24px 0 18px;
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    border-top: 2px solid var(--ed-accent);
  }

  .astro-table-plate .mys-mono-table-wrap {
    margin: 0;
  }

  .astro-comparison .mys-mono-table-wrap:focus-visible {
    outline: 2px solid var(--ed-accent);
    outline-offset: 2px;
  }

  .astro-comparison .mys-mono-table th,
  .astro-comparison .mys-mono-table td {
    padding: 16px 18px;
    vertical-align: top;
    white-space: normal;
  }

  .astro-comparison .mys-mono-table thead th {
    padding-block: 14px;
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.78rem;
    letter-spacing: 0.03em;
    border-bottom: 1px solid var(--ed-rule-strong);
  }

  .astro-comparison .mys-mono-table tbody th[scope='row'] {
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.06rem;
    font-weight: 600;
    color: var(--ed-ink);
    width: 19%;
  }

  .astro-comparison .mys-mono-table tbody td {
    width: 40.5%;
    line-height: 1.6;
  }

  .astro-comparison .mys-mono-table thead th:nth-child(2),
  .astro-comparison .mys-mono-table tbody td:nth-child(2) {
    background: var(--ed-surface-subtle);
  }

  .astro-comparison .mys-mono-table tbody tr:last-child th,
  .astro-comparison .mys-mono-table tbody tr:last-child td {
    border-bottom: 0;
  }

  .astro-source-note {
    margin: 0;
    padding: 14px 18px;
    background: var(--ed-plate);
    border-left: 2px solid var(--ed-rule-strong);
    font-size: 0.88rem;
    line-height: 1.6;
    color: var(--ed-muted);
  }

  /* Worked Example + Orb Ruler Spread */
  .astro-example-layout {
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(240px, 0.95fr);
    gap: 32px;
    align-items: start;
    margin-top: 18px;
  }

  .astro-orb-card {
    padding: 20px 20px 18px;
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    border-top: 2px solid var(--ed-accent);
  }

  .astro-orb-card__title {
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.18rem;
    font-weight: 500;
    color: var(--ed-ink);
    margin: 0 0 12px;
  }

  .astro-orb-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 12px;
  }

  .astro-orb-item {
    display: grid;
    gap: 5px;
    padding-top: 10px;
    border-top: 1px solid var(--ed-rule-faint);
  }

  .astro-orb-item:first-child {
    border-top: 0;
    padding-top: 0;
  }

  .astro-orb-item__head {
    display: flex;
    justify-content: space-between;
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.82rem;
    font-variant-numeric: tabular-nums;
  }

  .astro-orb-item__head span:first-child {
    color: var(--ed-muted);
  }

  .astro-orb-item__head strong {
    color: var(--ed-accent);
    font-weight: 500;
  }

  .astro-orb-bar {
    height: 5px;
    background: var(--ed-rule-faint);
    overflow: hidden;
  }

  .astro-orb-bar i {
    display: block;
    height: 100%;
    background: var(--ed-accent);
  }

  .astro-orb-foot {
    margin: 14px 0 0;
    padding-top: 10px;
    border-top: 1px solid var(--ed-rule-faint);
    font-size: 0.84rem;
    line-height: 1.5;
    color: var(--ed-muted);
  }

  /* Two-Column Decision Guide */
  .astro-decision-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px;
    margin-top: 20px;
  }

  .astro-decision-card {
    padding: 20px 22px;
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-faint);
  }

  .astro-decision-card--mys {
    border-color: var(--ed-rule);
    border-top: 2px solid var(--ed-accent);
  }

  .astro-decision-card h3 {
    margin: 0 0 12px;
    font-size: 1.24rem;
    color: var(--ed-ink);
  }

  .astro-decision-card ul {
    margin: 0;
    padding-left: 18px;
    display: grid;
    gap: 10px;
    line-height: 1.58;
    font-size: 0.94rem;
    color: var(--ed-muted);
  }

  .astro-decision-card--mys li {
    color: var(--ed-ink);
  }

  /* Two-Column Architectural FAQ Grid */
  .astro-faq-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 26px 38px;
    margin-top: 24px;
  }

  .astro-comparison .mys-mono-rule-item {
    padding-block: 18px 4px;
  }

  .astro-comparison .mys-mono-rule-item h3 {
    font-size: 1.22rem;
    margin-bottom: 10px;
  }

  .astro-comparison .mys-mono-rule-item p {
    font-size: 0.94rem;
    line-height: 1.62;
    margin: 0;
  }

  .astro-cta-copy {
    max-width: 46ch;
  }

  .astro-cta-copy h2 {
    font-size: 1.55rem;
    margin-bottom: 6px;
  }

  .astro-cta-copy p {
    margin: 0;
    font-size: 0.94rem;
    color: var(--ed-muted);
  }

  .astro-cta-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  @media (max-width: 760px) {
    .astro-plate__grid,
    .astro-pain-list,
    .astro-example-layout,
    .astro-decision-grid,
    .astro-faq-grid {
      grid-template-columns: 1fr;
    }
    .astro-plate {
      padding: 18px 16px;
    }
  }

  @media (max-width: 560px) {
    .astro-comparison .mys-mono-table th,
    .astro-comparison .mys-mono-table td {
      padding: 12px 10px;
      font-size: 0.86rem;
    }
    .astro-comparison .mys-mono-table tbody th[scope='row'] {
      font-size: 0.95rem;
      width: 24%;
    }
    .astro-actions .mys-mono-btn-primary,
    .astro-actions .mys-mono-btn-ghost {
      width: 100%;
      justify-content: center;
    }
  }
`;

function SeekProjectionSchematic() {
  return (
    <figure className="astro-plate">
      <div className="astro-plate__grid">
        <div className="astro-plate__panel astro-plate__panel--mys">
          <div className="astro-plate__label">
            <span>MapYourStars</span>
            <span className="astro-plate__meta">3D globe + city comparison</span>
          </div>
          <svg viewBox="0 0 280 156" fill="none" aria-hidden="true">
            <circle cx="140" cy="78" r="60" stroke="var(--ed-rule-strong)" strokeWidth="1.1" />
            <circle cx="140" cy="78" r="66" stroke="var(--ed-rule)" strokeWidth="2.4" strokeDasharray="0.8 5.2" />
            <ellipse cx="140" cy="78" rx="60" ry="22" stroke="var(--ed-rule-faint)" strokeWidth="0.9" />
            <ellipse cx="140" cy="78" rx="27" ry="60" stroke="var(--ed-rule-faint)" strokeWidth="0.9" />
            <path d="M98 30 C 122 64, 152 94, 184 126" stroke="var(--ed-accent)" strokeWidth="2" />
            <path d="M84 96 C 126 76, 162 64, 200 56" stroke="var(--ed-sky)" strokeWidth="1.6" strokeDasharray="5 3" />
            <circle cx="116" cy="70" r="13" fill="var(--ed-accent)" fillOpacity="0.12" stroke="var(--ed-accent)" strokeWidth="0.9" strokeDasharray="2 2" />
            <circle cx="116" cy="70" r="3.4" fill="var(--ed-accent)" />
            <circle cx="166" cy="64" r="11" fill="var(--ed-sky)" fillOpacity="0.12" stroke="var(--ed-sky)" strokeWidth="0.9" strokeDasharray="2 2" />
            <circle cx="166" cy="64" r="3.2" fill="var(--ed-sky)" />
            <line x1="120" y1="69" x2="162" y2="65" stroke="var(--ed-ink)" strokeWidth="0.9" strokeDasharray="2 3" opacity="0.7" />
            <text x="14" y="24" fontSize="9.5" fill="var(--ed-muted)">48 lines (VSOP87)</text>
            <text x="14" y="144" fontSize="9.5" fill="var(--ed-accent)">City A vs. City B distances</text>
          </svg>
          <p className="astro-plate__caption">
            Rotatable 3D globe plus side-by-side city scoring across 291 destinations with 0–350 km orb weights.
          </p>
        </div>

        <div className="astro-plate__panel">
          <div className="astro-plate__label">
            <span>Astro-Seek</span>
            <span className="astro-plate__meta">2D map + Zodio / Mundo tables</span>
          </div>
          <svg viewBox="0 0 280 156" fill="none" aria-hidden="true">
            <rect x="20" y="22" width="142" height="108" stroke="var(--ed-rule)" strokeWidth="1.1" />
            <line x1="20" y1="58" x2="162" y2="58" stroke="var(--ed-rule-faint)" strokeWidth="0.9" strokeDasharray="3 4" />
            <line x1="20" y1="94" x2="162" y2="94" stroke="var(--ed-rule-faint)" strokeWidth="0.9" strokeDasharray="3 4" />
            <line x1="68" y1="22" x2="68" y2="130" stroke="var(--ed-muted)" strokeWidth="1.6" />
            <line x1="114" y1="22" x2="114" y2="130" stroke="var(--ed-rule-faint)" strokeWidth="0.9" />
            <path d="M20 52 C 58 72, 102 96, 162 118" stroke="var(--ed-sky)" strokeWidth="1.5" strokeDasharray="5 3" />
            <rect x="174" y="22" width="86" height="108" stroke="var(--ed-rule)" strokeWidth="1.1" />
            {[42, 62, 82, 102, 118].map(y => (
              <line key={y} x1="182" y1={y} x2="252" y2={y} stroke="var(--ed-rule-faint)" strokeWidth="1.1" />
            ))}
            <text x="182" y="36" fontSize="8.5" fill="var(--ed-ink)">Zodio / Mundo</text>
            <text x="20" y="146" fontSize="9.5" fill="var(--ed-muted)">2D flat map, house systems &amp; coordinate tables</text>
          </svg>
          <p className="astro-plate__caption">
            Deep technical workbench with Zodio/Mundo toggles, parans, relocation charts, and coordinate grids.
          </p>
        </div>
      </div>
      <figcaption className="mys-mono-figcaption">
        Plate I. Visual city shortlisting on a 3D globe vs. flat 2D regional maps paired with technical Zodio/Mundo tables.
      </figcaption>
    </figure>
  );
}

export default function AstroSeekComparisonPage({ theme = 'nocturne' }: SeoPageProps) {
  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + ASTRO_SEEK_CSS}</style>
      <article className="mys-mono-main astro-comparison">
        <nav className="astro-breadcrumb" aria-label="Breadcrumb">
          <a href="/">MapYourStars</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Astro-Seek Alternative</span>
        </nav>

        <header>
          <h1>{astroSeekComparison.title}</h1>
          <p className="mys-mono-lead">
            Astro-Seek is a favorite among astrology students for its deep technical tables and Zodio/Mundo
            controls. When your real question is simpler — “Should I compare Lisbon and Tokyo, or narrow down
            two US cities for a job?” — MapYourStars gives you a free 3D globe, 48 planetary lines, and
            side-by-side city scoring in your browser.
          </p>
          <div className="astro-actions">
            <a className="mys-mono-btn-primary" href="/?intent=fresh-start">Explore the free 3D globe</a>
            <a className="mys-mono-btn-ghost" href="/compare-cities/">Compare two cities free</a>
          </div>
          <p className="astro-micro-trust">
            Computed locally in your browser with VSOP87 astronomy. No account required. Strictly for reflection only.
          </p>
        </header>

        <SeekProjectionSchematic />

        <section className="mys-mono-section" aria-labelledby="moments-heading">
          <h2 id="moments-heading">Two Great Tools Built for Different Moments</h2>
          <div className="mys-mono-prose">
            <p>
              If you’ve spent time in astrocartography forums, you’ve probably used <strong>Astro-Seek</strong>.
              It’s respected for a reason: it packs serious astrological tooling — Zodio vs. Mundo switches,
              parans, relocation charts, and dense coordinate tables — onto a fast, free site.
            </p>
            <p>Where many users get stuck isn’t accuracy. It’s decision fatigue:</p>
          </div>
          <ol className="astro-pain-list">
            <li className="astro-pain-item">
              <h3>Flat 2D maps crowd fast on mobile</h3>
              <p>
                Pinching and zooming across 40+ overlapping lines makes it hard to tell which line actually passes
                closest to a candidate city.
              </p>
            </li>
            <li className="astro-pain-item">
              <h3>Comparing two cities takes tab-juggling</h3>
              <p>
                When weighing Austin vs. Denver — or Lisbon vs. Tokyo — you end up flipping between maps and
                taking manual notes on line distances.
              </p>
            </li>
            <li className="astro-pain-item">
              <h3>Technical switches can confuse beginners</h3>
              <p>
                Knowing when to toggle Zodio vs. Mundo or read a relocated house cusp takes time when you just
                want a clear, readable shortlist.
              </p>
            </li>
          </ol>
          <div className="mys-mono-prose">
            <p>
              MapYourStars doesn’t try to replace Astro-Seek’s technical workbench. It solves the visual
              exploration and city-shortlist half cleanly — on a rotatable 3D globe (with a 2D toggle) plus a
              free <a href="/compare-cities/">side-by-side city comparison tool</a>.
            </p>
          </div>
        </section>

        <section className="mys-mono-section" aria-labelledby="comparison-heading">
          <h2 id="comparison-heading">MapYourStars vs. Astro-Seek at a Glance</h2>
          <div className="astro-table-plate">
            <div className="mys-mono-table-wrap" role="region" aria-labelledby="comparison-heading" tabIndex={0}>
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th scope="col">Workflow</th>
                    <th scope="col">MapYourStars</th>
                    <th scope="col">Astro-Seek</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Map projection</th>
                    <td>Interactive <strong>3D Earth globe</strong> (continuous curves across map edges) plus flat 2D atlas toggle.</td>
                    <td>Interactive <strong>2D flat world map</strong> with regional zoom and technical overlays.</td>
                  </tr>
                  <tr>
                    <th scope="row">Planetary lines</th>
                    <td><strong>48 planetary lines</strong> (12 celestial bodies × 4 angles: MC, IC, ASC, DSC) computed locally in browser via VSOP87.</td>
                    <td>Full classical &amp; modern astrocartography lines with <strong>Zodio (in mundo / in zodiaco)</strong> options and technical tables.</td>
                  </tr>
                  <tr>
                    <th scope="row">Comparing two cities</th>
                    <td>Built-in free <a href="/compare-cities/">Compare Cities</a> tool showing line distances side by side across themes.</td>
                    <td>Manual lookup: inspect each city or generate separate relocation charts and compare yourself.</td>
                  </tr>
                  <tr>
                    <th scope="row">Shortlist discovery</th>
                    <td>291-city global atlas with transparent distance-weighted scoring (0 km to 350 km orb halo), strictly for reflection only.</td>
                    <td>Map-first &amp; coordinate-first inspection; designed for users who already know which lines or regions to study.</td>
                  </tr>
                  <tr>
                    <th scope="row">Relocation chart education</th>
                    <td>Plain-English <a href="/astrocartography-vs-relocation-chart/">ACG vs. Relocation Chart guide</a> built for non-technical readers.</td>
                    <td>Full interactive relocation chart calculator with house systems and aspect tables.</td>
                  </tr>
                  <tr>
                    <th scope="row">Account &amp; pricing</th>
                    <td>Free 3D globe, 48 lines, two-city comparison, and Chapter I preview — no account needed. Optional <strong>$19 one-time</strong> Personal PDF city dossier (291-city ranking, no subscription).</td>
                    <td>Core astrocartography maps, relocation charts, and technical tables are available free online (check Astro-Seek directly for any optional supporter features).</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <p className="astro-source-note">
            Disclosure: We publish MapYourStars. This independent comparison is based on publicly described
            features on <a href={astroSeekComparison.source} rel="noreferrer">Astro-Seek’s astrocartography page</a> as
            of January 2027. Astro-Seek is the trademark of its respective owner and is used solely to identify the
            service; MapYourStars is not affiliated with, sponsored by, or endorsed by Astro-Seek.
          </p>
        </section>

        <section className="mys-mono-section" aria-labelledby="differences-heading">
          <h2 id="differences-heading">Why Two Astrocartography Maps Sometimes Look Slightly Different</h2>
          <div className="astro-example-layout">
            <div className="mys-mono-prose">
              <p>Before assuming one tool is “wrong,” run the exact same UTC birth instant and check three settings first:</p>
              <p>
                <strong>1. Birth time and historical time zone:</strong> A 15-minute shift or wrong daylight-saving
                offset moves Ascendant and Descendant lines noticeably across the map.
              </p>
              <p>
                <strong>2. Projection choice (Zodio vs. Mundo / latitude treatment):</strong> Astro-Seek lets
                advanced users switch between zodiacal (ecliptic) and mundane (in-mundo) line projection. Depending
                on a planet’s celestial latitude, ASC/DSC curves can shift slightly between the two conventions.
              </p>
              <p>
                <strong>3. Distance orb vs. exact crossing:</strong> MapYourStars measures spherical surface
                distance from a city to each of your 48 lines — full weight at <strong>0 km</strong>, half weight
                at <strong>175 km</strong>, tapering to zero at <strong>350 km</strong> (documented openly on our{' '}
                <a href="/methodology/">methodology page</a>).
              </p>
              <p>
                Want to see how it works without entering your own birthday yet? Open the{' '}
                <a href="/compare-cities/lisbon-vs-tokyo/">Lisbon vs. Tokyo sample</a> or launch{' '}
                <a href="/compare-cities/">Compare Cities</a> directly. For career shortlisting, pair line
                distances with our <a href="/astrocartography-for-career/">career moves guide</a> and always weigh
                real-world factors like jobs, visas, and housing first.
              </p>
            </div>

            <aside className="astro-orb-card" aria-label="Raised-cosine orb attenuation reference">
              <div className="astro-orb-card__title">Distance weight reference</div>
              <ul className="astro-orb-list">
                <li className="astro-orb-item">
                  <div className="astro-orb-item__head"><span>0 km (on the line)</span><strong>100%</strong></div>
                  <div className="astro-orb-bar" aria-hidden="true"><i style={{ width: '100%' }} /></div>
                </li>
                <li className="astro-orb-item">
                  <div className="astro-orb-item__head"><span>175 km midpoint</span><strong>50%</strong></div>
                  <div className="astro-orb-bar" aria-hidden="true"><i style={{ width: '50%' }} /></div>
                </li>
                <li className="astro-orb-item">
                  <div className="astro-orb-item__head"><span>350 km orb boundary</span><strong>0%</strong></div>
                  <div className="astro-orb-bar" aria-hidden="true"><i style={{ width: '0%' }} /></div>
                </li>
              </ul>
              <p className="astro-orb-foot">
                Spherical surface distances are calculated locally in your browser; readings are strictly for reflection only.
              </p>
            </aside>
          </div>
        </section>

        <section className="mys-mono-section" aria-labelledby="decision-heading">
          <h2 id="decision-heading">When to Use Astro-Seek vs. When to Use MapYourStars</h2>
          <div className="astro-decision-grid">
            <div className="astro-decision-card">
              <h3>Keep Astro-Seek open if:</h3>
              <ul>
                <li>
                  You are an astrology student or practitioner who specifically wants <strong>Zodio vs. Mundo switches</strong>,
                  custom house systems, parans, and detailed relocation aspect grids.
                </li>
                <li>
                  You already know how to read natal and relocated houses and want maximum technical depth in one place.
                </li>
              </ul>
            </div>
            <div className="astro-decision-card astro-decision-card--mys">
              <h3>Use MapYourStars if:</h3>
              <ul>
                <li>
                  You want a <strong>clean, touch-friendly 3D globe</strong> where lines wrap naturally around the
                  Earth without splitting at the map edges.
                </li>
                <li>
                  You’re actively choosing between <strong>two candidate cities</strong> and want a free, side-by-side
                  comparison without maintaining a spreadsheet.
                </li>
                <li>
                  You’re newer to astrocartography and want clear, jargon-free explanations — with the option to
                  download a structured <strong>$19 one-time Personal PDF city dossier</strong> after previewing{' '}
                  <a href="/sample-report/">Chapter I for free</a>.
                </li>
                <li>
                  You want your birth details computed <strong>locally in your browser</strong> without creating an
                  account just to spin the map.
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="mys-mono-section" aria-labelledby="comparison-faq">
          <h2 id="comparison-faq">Frequently asked questions</h2>
          <div className="astro-faq-grid">
            {astroSeekComparison.faqs.map(({ question, answer }) => (
              <div className="mys-mono-rule-item" key={question}>
                <h3>{question}</h3>
                <p>{answer}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mys-mono-cta">
          <div className="astro-cta-copy">
            <h2>Spin Your 48 Lines on the Free 3D Globe — Then Compare Your Top Two Cities</h2>
            <p>
              Computed locally in your browser. Zero signup required. Preview Chapter I before deciding if the
              optional $19 one-time PDF city dossier is right for you. Strictly for reflection only.
            </p>
          </div>
          <div className="astro-cta-actions">
            <a className="mys-mono-btn-primary" href="/?intent=fresh-start">Make My Free 3D Map</a>
            <a className="mys-mono-btn-ghost" href="/compare-cities/">Compare Two Cities Free</a>
            <a className="mys-mono-btn-ghost" href="/sample-report/">Preview $19 Report</a>
          </div>
        </div>
      </article>

      <footer className="mys-mono-footer">
        <span>© {new Date().getFullYear()} MapYourStars · Independent comparison</span>
        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
          <a href="/vs-astro-com/">MapYourStars vs Astro.com</a>
          <a href="/compare-cities/">Compare cities</a>
          <a href="/astrocartography-vs-relocation-chart/">ACG vs Relocation Chart</a>
          <a href="/methodology/">Methodology</a>
          <a href="/terms/">Terms &amp; refunds</a>
          <a href="/privacy/">Privacy</a>
        </div>
      </footer>
    </div>
  );
}
