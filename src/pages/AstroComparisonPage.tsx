import { comparison } from '../seo/astroComparison';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

const ASTRO_COMPARISON_CSS = `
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

  .astro-comparison p a {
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
    font-size: 1.08rem;
    font-weight: 600;
    color: var(--ed-ink);
    width: 16%;
  }

  .astro-comparison .mys-mono-table tbody td {
    width: 42%;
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
    font-size: 1.24rem;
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
    .astro-example-layout,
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
      width: 20%;
    }
    .astro-actions .mys-mono-btn-primary,
    .astro-actions .mys-mono-btn-ghost {
      width: 100%;
      justify-content: center;
    }
  }
`;

function ProjectionSchematic() {
  return (
    <figure className="astro-plate">
      <div className="astro-plate__grid">
        <div className="astro-plate__panel astro-plate__panel--mys">
          <div className="astro-plate__label">
            <span>MapYourStars</span>
            <span className="astro-plate__meta">3D globe + 291 cities</span>
          </div>
          <svg viewBox="0 0 280 156" fill="none" aria-hidden="true">
            <circle cx="140" cy="78" r="62" stroke="var(--ed-rule-strong)" strokeWidth="1.1" />
            <circle cx="140" cy="78" r="67" stroke="var(--ed-rule)" strokeWidth="2.5" strokeDasharray="0.8 5.2" />
            <ellipse cx="140" cy="78" rx="62" ry="22" stroke="var(--ed-rule-faint)" strokeWidth="0.9" />
            <ellipse cx="140" cy="78" rx="28" ry="62" stroke="var(--ed-rule-faint)" strokeWidth="0.9" />
            <path d="M98 30 C 122 64, 152 94, 184 126" stroke="var(--ed-accent)" strokeWidth="2" />
            <path d="M84 96 C 126 76, 162 64, 200 56" stroke="var(--ed-sky)" strokeWidth="1.6" strokeDasharray="5 3" />
            <circle cx="132" cy="72" r="14" fill="var(--ed-accent)" fillOpacity="0.12" stroke="var(--ed-accent)" strokeWidth="0.9" strokeDasharray="2 2" />
            <circle cx="132" cy="72" r="3.4" fill="var(--ed-accent)" />
            <circle cx="152" cy="64" r="2.8" fill="var(--ed-sky)" />
            <text x="16" y="24" fontSize="9.5" fill="var(--ed-muted)">Continuous curves</text>
            <text x="16" y="144" fontSize="9.5" fill="var(--ed-accent)">350 km orb halo</text>
          </svg>
          <p className="astro-plate__caption">
            Continuous spherical horizons plus a scored city shortlist for side-by-side comparison.
          </p>
        </div>

        <div className="astro-plate__panel">
          <div className="astro-plate__label">
            <span>AstroClick Travel</span>
            <span className="astro-plate__meta">2D map + point click</span>
          </div>
          <svg viewBox="0 0 280 156" fill="none" aria-hidden="true">
            <rect x="24" y="24" width="232" height="108" stroke="var(--ed-rule)" strokeWidth="1.1" />
            {[60, 96].map(y => (
              <line key={y} x1="24" y1={y} x2="256" y2={y} stroke="var(--ed-rule-faint)" strokeWidth="0.9" strokeDasharray="3 4" />
            ))}
            {[82, 140, 198].map(x => (
              <line key={x} x1={x} y1="24" x2={x} y2="132" stroke="var(--ed-rule-faint)" strokeWidth="0.9" />
            ))}
            <line x1="112" y1="24" x2="112" y2="132" stroke="var(--ed-muted)" strokeWidth="1.7" />
            <path d="M24 58 C 72 78, 128 98, 182 114 C 216 122, 238 126, 256 128" stroke="var(--ed-sky)" strokeWidth="1.5" strokeDasharray="5 3" />
            <circle cx="112" cy="86" r="6" stroke="var(--ed-ink)" strokeWidth="1.1" />
            <path d="M112 75V97M101 86H123" stroke="var(--ed-ink)" strokeWidth="0.9" opacity="0.7" />
            <text x="32" y="18" fontSize="9.5" fill="var(--ed-muted)">−180°</text>
            <text x="232" y="18" fontSize="9.5" fill="var(--ed-muted)">+180°</text>
            <text x="32" y="148" fontSize="9.5" fill="var(--ed-muted)">Flat regional scan &amp; direct point inspection</text>
          </svg>
          <p className="astro-plate__caption">
            Flat world projection ideal when you already know the exact coast or crossing to inspect.
          </p>
        </div>
      </div>
      <figcaption className="mys-mono-figcaption">
        Plate I. Two projection models for the same underlying sky: continuous globe &amp; ranked
        city shortlist vs. flat 2D regional map with direct point-and-crossing readings.
      </figcaption>
    </figure>
  );
}

export default function AstroComparisonPage({ theme = 'nocturne' }: SeoPageProps) {
  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + ASTRO_COMPARISON_CSS}</style>
      <article className="mys-mono-main astro-comparison">
        <nav className="astro-breadcrumb" aria-label="Breadcrumb">
          <a href="/">MapYourStars</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Comparison</span>
        </nav>

        <header>
          <h1>{comparison.title}</h1>
          <p className="mys-mono-lead">
            Already booked a week in Lisbon? Pick a point on Astro.com’s 2D map to read about it.
            Still deciding between Lisbon and Porto? Spin the MapYourStars globe and compare the
            lines behind each city’s score.
          </p>
          <div className="astro-actions">
            <a className="mys-mono-btn-primary" href="/?planet=Venus">Explore Venus on the free 3D globe</a>
            <a className="mys-mono-btn-ghost" href="/sample-report/">Preview the $19 Personal report</a>
          </div>
        </header>

        <ProjectionSchematic />

        <section className="mys-mono-section" aria-labelledby="comparison-heading">
          <h2 id="comparison-heading">A point on a map or a shortlist of cities?</h2>
          <div className="astro-table-plate">
            <div className="mys-mono-table-wrap" role="region" aria-labelledby="comparison-heading" tabIndex={0}>
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th scope="col">Task</th>
                    <th scope="col">MapYourStars</th>
                    <th scope="col">Astro.com AstroClick Travel</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">View</th>
                    <td>Rotate the interactive 3D Earth or switch to the flat 2D atlas.</td>
                    <td>Scan regions side by side on a flat, interactive 2D world map.</td>
                  </tr>
                  <tr>
                    <th scope="row">Places</th>
                    <td>Start with a ranked list drawn from 291 cities, then inspect a city’s nearby lines.</td>
                    <td>Click a point, planet, line or crossing to read its explanation.</td>
                  </tr>
                  <tr>
                    <th scope="row">Compare</th>
                    <td>Compare two cities across Career, Love, Wealth, Peace and Nomad scores.</td>
                    <td>Choose the locations yourself and compare the interpretations for those points.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <p className="astro-source-note">
            Source: <a href={comparison.source} rel="noreferrer">Astro.com’s AstroClick Travel introduction</a>.
            {' '}MapYourStars publishes this independent comparison. We use the names Astro.com and
            AstroClick Travel solely to identify the service. MapYourStars is not affiliated with,
            sponsored by or endorsed by Astrodienst. All trademarks belong to their respective owners.
          </p>
        </section>

        <section className="mys-mono-section">
          <h2>Try the same question in Lisbon and Porto</h2>
          <div className="astro-example-layout">
            <div className="mys-mono-prose">
              <p>
                Start with the same birth details on both maps. In AstroClick Travel, select central
                Lisbon, then central Porto. Note whether you clicked a location or a nearby crossing.
                If you want to explore the exact stretch of coast between the two cities, keep clicking
                along the coast rather than treating a city centre as a stand-in for the whole region.
              </p>
              <p>
                On the globe, follow a <a href="/lines/venus-line/">Venus line</a> and check its angle.
                A rising Venus (ASC) and a setting Venus (DSC) are different lines. Compare the two cities
                and look at the distance to each line before you look at the overall rank.
              </p>
              <p>
                For example, a line 175 km from a city gets half the weight it would have directly on
                that city. At 350 km its weight drops to zero. Those are examples of the{' '}
                <a href="/methodology/">scoring method</a>, not measurements for Lisbon or Porto.
                Your birth time sets the positions; other nearby lines can change the order.
              </p>
              <p>
                If you only wanted to see where a line runs, stop at the free map. For a written
                comparison, <a href="/sample-report/">read the sample report</a> before deciding whether
                the full edition is worth $19 to you. Neither tool predicts how a move will turn out.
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
                Check each line’s spherical surface distance before weighing the summary score.
              </p>
            </aside>
          </div>
        </section>

        <section className="mys-mono-section" aria-labelledby="comparison-faq">
          <h2 id="comparison-faq">Frequently asked questions</h2>
          <div className="astro-faq-grid">
            {comparison.faqs.map(({ question, answer }) => (
              <div className="mys-mono-rule-item" key={question}>
                <h3>{question}</h3>
                <p>{answer}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mys-mono-cta">
          <div className="astro-cta-copy">
            <h2>Explore your 48 lines on the free 3D globe</h2>
            <p>Computed locally in your browser with VSOP87 astronomy. Inspect top cities and Chapter I before deciding on the optional $19 edition.</p>
          </div>
          <div className="astro-cta-actions">
            <a className="mys-mono-btn-primary" href="/?intent=fresh-start">Make my free map</a>
            <a className="mys-mono-btn-ghost" href="/methodology/">Read the methodology</a>
          </div>
        </div>
      </article>

      <footer className="mys-mono-footer">
        <span>© {new Date().getFullYear()} MapYourStars · Independent comparison</span>
        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
          <a href="/vs-astro-seek/">MapYourStars vs Astro-Seek</a>
          <a href="/lines/">Planetary lines</a>
          <a href="/how-to-read-astrocartography-map/">Reading guide</a>
          <a href="/methodology/">Methodology</a>
          <a href="/terms/">Terms &amp; refunds</a>
          <a href="/privacy/">Privacy</a>
        </div>
      </footer>
    </div>
  );
}
