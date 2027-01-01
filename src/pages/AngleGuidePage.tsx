import { ANGLE_ROUTES, type AngleRoute } from '../data/angleRoutes';
import { ANGLE_GUIDES } from '../data/angleGuides';
import cities from '../data/relocationCities.json';
import { computePlanetaryLines, distanceToLineKm } from '../engine';
import { planetToRoute } from '../seo/routesManifest';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

// One public fixture shared by all five articles; never read a saved birth record here.
const times = ['2000-01-01T12:00:00Z', '2000-01-01T12:15:00Z'];
const samples = times.map(time => computePlanetaryLines(new Date(time)));

export default function AngleGuidePage({ guide, theme }: { guide: AngleRoute } & SeoPageProps) {
  const { path, planet, angle } = guide;
  const copy = ANGLE_GUIDES[path];
  const lines = samples.map(chart => chart.find(line => line.planet === planet && line.angle === angle)!);
  const label = `${planet} ${angle}`;
  const parent = planetToRoute(planet);

  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS}</style>
      <main className="mys-mono-main">
        <article>
          <nav className="mys-mono-nav" aria-label="Breadcrumb">
            <a href="/">MapYourStars</a><a href="/lines/">Planetary lines</a>
            <a href={parent}>{planet} line</a><span aria-current="page">{label}</span>
          </nav>
          <header className="mys-mono-section">
            <h1>{copy.headline}</h1>
            <p className="mys-mono-lead">{copy.lead}</p>
            <a className="mys-mono-btn-primary" href={`/?planet=${planet}&angle=${angle}`}>
              Open {label} in 3D →
            </a>
            <p className="mys-mono-muted">The globe opens with your current chart or a sample. Only the {label} line is selected.</p>
          </header>
          <section className="mys-mono-section mys-mono-prose">
            <h2>How the map locates {label}</h2>
            <p>{copy.geometry}</p>
            <p>To find the Midheaven (MC) longitude, subtract Greenwich apparent sidereal time from the body’s right ascension. Multiply the difference in hours by 15 to get degrees east, wrapping around the globe. The IC lies 180° away.</p>
            <p>For rising (ASC or AC) and setting (DSC, DC or DS), the atlas solves for zero altitude on an ideal horizon. The crossing time depends on latitude and the body’s declination. At high latitudes a body can stay above or below the horizon for the whole rotation.</p>
            <a href="/methodology/">See the calculation method</a>
          </section>
          <section className="mys-mono-section">
            <h2>Same cities, fifteen minutes apart</h2>
            <p>These are example charts for <time dateTime={times[0]}>1 January 2000 at 12:00 UTC</time> and <time dateTime={times[1]}>12:15 UTC</time>. The atlas measures the shortest surface distance from each city center to the {label} line, rounded to the nearest kilometer.</p>
            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead><tr><th scope="col">City</th><th scope="col">12:00 UTC</th><th scope="col">12:15 UTC</th></tr></thead>
                <tbody>{copy.cities.map(id => {
                  const city = cities.find(item => item.id === id)!;
                  return (
                    <tr key={id}>
                      <th scope="row">{city.name}, {city.country}</th>
                      {lines.map((line, i) => <td key={times[i]}>{Math.round(distanceToLineKm(city.lat, city.lon, line))} km</td>)}
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
            <p>{copy.observation}</p>
          </section>
          <section className="mys-mono-section mys-mono-prose">
            <h2>{copy.question}</h2>
            <p>{copy.practice}</p>
            <p className="mys-mono-muted">The distances describe astronomical geometry. Astrological meanings are symbolic prompts, not scientific predictions.</p>
            <a href={parent}>Compare all four {planet} angles</a>
          </section>
          <nav className="mys-mono-nav" aria-label="Other angle guides">
            <a href="/astrocartography-angles-explained/">All four angles explained (AC, DC, MC, IC)</a>
            {ANGLE_ROUTES.filter(other => other.path !== path).map(other => (
              <a key={other.path} href={`${other.path}/`}>{other.planet} {other.angle} line</a>
            ))}
          </nav>
        </article>
      </main>
    </div>
  );
}
