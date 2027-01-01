import { CITY_GUIDES, type CityGuide } from '../data/cityGuides';
import type { CityGuideId } from '../data/cityGuideRoutes';
import { computePlanetaryLines, distanceToLineKm } from '../engine';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

const instant = '2000-01-01T12:00:00Z';
const windowSamples = Array.from({ length: 13 }, (_, i) => {
  const date = new Date(Date.parse(instant) + (i - 6) * 5 * 60_000);
  return { utc: date.toISOString().slice(11, 16), lines: computePlanetaryLines(date) };
});

function closestLines({ lat, lon }: CityGuide['city']) {
  return windowSamples[6].lines.map(line => ({ line, km: distanceToLineKm(lat, lon, line) }))
    .sort((a, b) => a.km - b.km).slice(0, 3).map(({ line, km }) => {
      const [closest] = windowSamples.map(({ utc, lines }) => {
        const sample = lines.find(l => l.id === line.id);
        if (!sample) throw new Error(`Missing ${line.id} at ${utc}`);
        return { utc, distance: distanceToLineKm(lat, lon, sample) };
      }).sort((a, b) => a.distance - b.distance);
      return { line, km, closest };
    });
}

export default function CityGuidePage({
  guide,
  cityId,
  theme,
}: SeoPageProps & { guide?: CityGuide; cityId?: CityGuideId }) {
  const resolvedGuide = guide ?? CITY_GUIDES.find((g) => g.city.id === cityId);
  if (!resolvedGuide) return null;
  const { city, headline, prompt } = resolvedGuide;
  const rows = closestLines(city);
  return <div className="mys-mono-page city-guide" data-theme={theme}>
    <style>{EDITORIAL_THEME_CSS + `
      .city-guide .mys-mono-table :is(th,td){white-space:normal;font-variant-numeric:tabular-nums}
      .city-guide .mys-mono-nav a{display:inline-flex;align-items:center;min-height:44px}
      @media(max-width:560px){.city-guide .mys-mono-table :is(th,td){padding:10px 4px;font-size:.8rem;overflow-wrap:anywhere}}
    `}</style>
    <main className="mys-mono-main"><article>
      <nav className="mys-mono-nav" aria-label="Breadcrumb"><a href="/">MapYourStars</a><a href="/lines/">Planetary lines</a><span aria-current="page">{city.name}</span></nav>
      <header className="mys-mono-section">
        <h1>{headline}</h1>
        <p className="mys-mono-lead">{city.country} · {Math.abs(city.lat).toFixed(4)}° {city.lat < 0 ? 'S' : 'N'}, {Math.abs(city.lon).toFixed(4)}° {city.lon < 0 ? 'W' : 'E'}</p>
        <a className="mys-mono-btn-primary" href={`/?city=${city.id}`}>View {city.name} on the 3D globe →</a>
        <p>The globe centers on {city.name} using your current chart or a sample. Its lines may differ from the example below.</p>
      </header>
      <section className="mys-mono-section">
        <h2>Which lines come closest to {city.name}?</h2>
        <p>At <time dateTime={instant}>12:00 UTC on 1 January 2000</time>, these three lines were nearest to the city center. We checked each line every five minutes from 11:30 to 12:30 UTC. The last column shows the closest sample within that hour, not an exact crossing.</p>
        <div className="mys-mono-table-wrap"><table className="mys-mono-table">
          <thead><tr><th scope="col">Line</th><th scope="col">At noon (UTC)</th><th scope="col">Closest sample (UTC)</th></tr></thead>
          <tbody>{rows.map(({ line, km, closest }) => <tr key={line.id}><th scope="row">{line.planet} {line.angle}</th><td>{Math.round(km)} km</td><td>{closest.utc}</td></tr>)}</tbody>
        </table></div>
        <p>At {rows[0].closest.utc} UTC, the {rows[0].line.planet} {rows[0].line.angle} line was about {Math.round(rows[0].closest.distance)} km from the center. This example uses no personal information and does not predict how a move will go.</p>
      </section>
      <section className="mys-mono-section"><h2>Before you move to {city.name}</h2><p>{prompt}</p><p>A city-center pin cannot tell you which street to live on. Compare those trips alongside your housing budget.</p></section>
      <nav className="mys-mono-nav" aria-label="Related guides"><a href="/methodology/">How distances work</a><a href="/compare-cities/">Compare two cities</a><a href="/lines/">More city guides</a></nav>
    </article></main>
  </div>;
}
