import type { ScenarioRoute } from '../data/scenarioRoutes';
import { SCENARIO_GUIDES } from '../data/scenarioGuides';
import cities from '../data/relocationCities.json';
import { computePlanetaryLines, distanceToLineKm } from '../engine';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

const instant = '2000-01-01T12:00:00Z';
const lines = computePlanetaryLines(new Date(instant));

function exampleRows({ path, planet, angle }: ScenarioRoute) {
  const copy = SCENARIO_GUIDES[path];
  const line = lines.find(l => l.planet === planet && l.angle === angle);
  if (!line) throw new Error(`Missing line: ${planet} ${angle}`);
  function measure(city: typeof cities[number], note = '') {
    const km = distanceToLineKm(city.lat, city.lon, line!);
    if (!Number.isFinite(km)) throw new Error(`Invalid distance: ${path} ${city.id}`);
    return { ...city, km, note };
  }
  if (copy.task === 'nearest') {
    if (cities.length < 5) throw new Error('Incomplete Jupiter city sample');
    return cities.map(city => measure(city))
      .sort((a, b) => a.km - b.km || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, 5);
  }
  return copy.stops.map(([id, note]) => {
    const city = cities.find(c => c.id === id);
    if (!city) throw new Error(`Missing city: ${id}`);
    return measure(city, note);
  });
}

export default function ScenarioGuidePage({ guide, theme }: SeoPageProps & { guide: ScenarioRoute }) {
  const { path, planet, angle } = guide;
  const copy = SCENARIO_GUIDES[path];
  const rows = exampleRows(guide);
  return (
    <div className="mys-mono-page scenario" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + `
        .scenario .mys-mono-table th { white-space:normal; vertical-align:top }
        .scenario .mys-mono-table td:first-of-type { white-space:nowrap }
        .scenario .mys-mono-nav a { display:inline-flex; align-items:center; min-height:44px }
        @media(max-width:560px){.scenario .mys-mono-table :is(th,td){padding-right:7px;font-size:.8rem;overflow-wrap:anywhere}}
      `}</style>
      <main className="mys-mono-main"><article>
        <nav className="mys-mono-nav" aria-label="Breadcrumb">
          <a href="/">MapYourStars</a><a href="/lines/">Planetary lines</a><span aria-current="page">{copy.headline}</span>
        </nav>
        <header className="mys-mono-section">
          <h1>{copy.headline}</h1>
          <p className="mys-mono-lead">{copy.description}</p>
          <a className="mys-mono-btn-primary" href={`/?planet=${planet}&angle=${angle}`}>{copy.cta} →</a>
          <p className="mys-mono-muted">The globe uses your current chart or a sample. Only the selected line is shown.</p>
        </header>
        <section className="mys-mono-section">
          <h2>{copy.question}</h2>
          {copy.task === 'nearest' && <p>These five city centers are closest among {cities.length} in the atlas. The order uses unrounded distances before rounding to the nearest kilometer.</p>}
          <p>Example: <time dateTime={instant}>1 Jan 2000, 12:00 UTC</time>. Distances describe geometry, not predictions.</p>
          <div className="mys-mono-table-wrap">
            <table className="mys-mono-table">
              <thead><tr><th scope="col">City</th><th scope="col">Distance to {planet} {angle}</th>{copy.task !== 'nearest' && <th scope="col">What to check</th>}</tr></thead>
              <tbody>{rows.map(city => <tr key={city.id}>
                <th scope="row">{city.name}, {city.country}</th><td>{Math.round(city.km)} km</td>
                {copy.task !== 'nearest' && <td>{city.note}</td>}
              </tr>)}</tbody>
            </table>
          </div>
          {copy.task === 'tools' && <dl className="mys-mono-prose">
            <dt>What stays fixed</dt><dd>Both tools use the same birth instant, even when local clocks differ.</dd>
            <dt>What changes</dt><dd>The map shows distance to a line. A relocation chart recalculates local angles and houses for one place.</dd>
            <dt>Which tool to open</dt><dd>Scan the globe for alternatives. Use the calculator for a city you already have in mind.</dd>
          </dl>}
          <p>{copy.practice}</p>
        </section>
        <nav className="mys-mono-nav" aria-label="Related guides">
          {copy.links.map(([href, title]) => <a key={href} href={href}>{title}</a>)}
        </nav>
        <footer className="mys-mono-section"><a href="/sample-report/">Preview the sample report</a></footer>
      </article></main>
    </div>
  );
}
