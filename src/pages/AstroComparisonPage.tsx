import { comparison } from '../seo/astroComparison';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

export default function AstroComparisonPage({ theme = 'nocturne' }: SeoPageProps) {
  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + `
        .astro-comparison header { padding-bottom: 36px; }
        .astro-comparison p a { color: var(--ed-accent); text-underline-offset: 3px; }
        .astro-comparison .mys-mono-table :is(th, td):last-child { padding-right: 0; }
        @media (max-width: 520px) {
          .astro-comparison .mys-mono-table :is(th, td) { padding-right: 8px; }
        }
        .astro-comparison th { vertical-align: top; white-space: normal; }
        .astro-comparison td { width: 41%; }
        .astro-comparison .mys-mono-table-wrap:focus-visible { outline: 2px solid var(--ed-accent); }
        .astro-comparison .mys-mono-rule-item { padding-block: 20px 4px; }
      `}</style>
      <article className="mys-mono-main astro-comparison">
        <header>
          <h1>{comparison.title}</h1>
          <p className="mys-mono-lead">
            Already booked a week in Lisbon? Pick a point on Astro.com’s 2D map to read about it.
            Still deciding between Lisbon and Porto? Spin the MapYourStars globe and compare the
            lines behind each city’s score.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <a className="mys-mono-btn-primary" href="/?planet=Venus">Explore Venus on the free 3D globe</a>
            <a className="mys-mono-btn-ghost" href="/sample-report/">Preview the $19 Personal report</a>
          </div>
        </header>

        <section className="mys-mono-section" aria-labelledby="comparison-heading">
          <h2 id="comparison-heading">A point on a map or a shortlist of cities?</h2>
          <div className="mys-mono-table-wrap" role="region" aria-labelledby="comparison-heading" tabIndex={0}>
            <table className="mys-mono-table">
              <thead>
                <tr><th scope="col">Task</th><th scope="col">MapYourStars</th><th scope="col">Astro.com AstroClick Travel</th></tr>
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
          <p className="mys-mono-muted">
            Source: <a href={comparison.source} rel="noreferrer">Astro.com’s AstroClick Travel introduction</a>.
            {' '}MapYourStars publishes this independent comparison. We use the names Astro.com and
            AstroClick Travel solely to identify the service. MapYourStars is not affiliated with,
            sponsored by or endorsed by Astrodienst. All trademarks belong to their respective owners.
          </p>
        </section>

        <section className="mys-mono-section mys-mono-prose">
          <h2>Try the same question in Lisbon and Porto</h2>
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
        </section>

        <section className="mys-mono-section mys-mono-prose" aria-labelledby="comparison-faq">
          <h2 id="comparison-faq">Frequently asked questions</h2>
          {comparison.faqs.map(({ question, answer }) => (
            <div className="mys-mono-rule-item" key={question}>
              <h3>{question}</h3>
              <p>{answer}</p>
            </div>
          ))}
        </section>
        <a className="mys-mono-btn-primary" href="/?intent=fresh-start">Make my free map</a>
      </article>
    </div>
  );
}
