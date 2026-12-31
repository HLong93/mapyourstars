import { useMemo, useState } from 'react';
import { ANGLE_GUIDES } from '../data/angleGuides';
import cities from '../data/relocationCities.json';
import { computePlanetaryLines, distanceToLineKm, orbWeight, ORB_MAX_KM } from '../engine/astrocartography';
import { planetToRoute } from '../seo/routesManifest';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

const geometry = {
  MC: 'At upper culmination the body crosses the local meridian at its highest daily altitude, which need not be overhead. Subtract Greenwich sidereal time from right ascension to get the east longitude. Every latitude shares that meridian.',
  IC: 'At lower culmination the body crosses the meridian at its lowest daily altitude. Add 180° to the upper transit longitude and wrap the result into the range −180° to 180°. The two meridians are opposite each other.',
  ASC: 'At rising, Jupiter crosses the eastern horizon. The hour angle is the negative solution of cos H = −tan(latitude) × tan(declination). Changing latitude changes the crossing longitude. Where the right side falls outside [−1, 1], there is no crossing.',
  DSC: 'At moonset the Moon crosses the western horizon. The positive solution of cos H = −tan(latitude) × tan(declination) gives the setting hour angle. Moonrise uses the negative solution. At some polar latitudes the Moon never crosses the horizon that day.',
};

export default function AngleGuidePage({ path, theme = 'nocturne' }: { path: string } & Pick<SeoPageProps, 'theme'>) {
  const guide = ANGLE_GUIDES.find(item => item.path === path)!;
  const { planet, angle, name } = guide;
  const [offset, setOffset] = useState(0);
  const rows = useMemo(() => {
    const instant = new Date(Date.UTC(2000, 0, 1, 12, offset));
    const line = computePlanetaryLines(instant).find(l => l.planet === planet && l.angle === angle)!;
    return cities.filter(city => city.tier !== 'unfiltered').map(city => ({
      city, km: distanceToLineKm(city.lat, city.lon, line),
    })).sort((a, b) => a.km - b.km).slice(0, 3);
  }, [planet, angle, offset]);

  return <div className="mys-mono-page" data-theme={theme}>
    <style>{EDITORIAL_THEME_CSS}</style>
    <main className="mys-mono-main"><article>
      <nav aria-label="Breadcrumb"><a href="/lines/">Planetary lines</a> / <a href={planetToRoute(planet)}>{planet}</a></nav>
      <h1>{name} in Astrocartography</h1>
      <p className="mys-mono-lead">{guide.reading}</p>
      <a className="mys-mono-btn-primary" href={`/?planet=${planet}&angle=${angle}`}>Show {planet} {angle} on the 3D globe</a>
      <p className="mys-mono-muted">Opens just this line on your current chart or the map’s default example.</p>
      <section className="mys-mono-section mys-mono-prose">
        <h2>Where does the line run?</h2><p>{geometry[angle]}</p>
        <p>Earth turns about 2.5° in ten minutes. The body also moves against the stars, so the example below recalculates its position at each time.</p>
        <h2>Try a ten-minute shift</h2>
        <p>Use a fixed example for 1 January 2000, independent of your chart. Compare the three closest cities in our curated list. All calculations run locally.</p>
        <label>Example time (UTC){' '}<select style={{ minHeight: 44, font: 'inherit' }} value={offset} onChange={e => setOffset(Number(e.target.value))}>
          <option value={-10}>11:50</option><option value={0}>12:00</option><option value={10}>12:10</option>
        </select></label>
        <div className="mys-mono-table-wrap" aria-live="polite">
          <table className="mys-mono-table"><thead><tr><th>City</th><th>Distance</th><th>Weight</th></tr></thead>
            <tbody>{rows.map(({ city, km }) => <tr key={city.id}><th scope="row">{city.name}, {city.countryCode}</th><td>{`${Math.round(km)} km`}</td><td>{(100 * orbWeight(km)).toFixed(1)}%</td></tr>)}</tbody>
          </table>
        </div>
        <p>Weight measures proximity in the <a href="/methodology/">scoring model</a>. It falls from 100% on the line to zero at {ORB_MAX_KM} km. It is not a probability of success.</p>
      </section>
      <section className="mys-mono-section mys-mono-prose">
        <h2>A field test for the {name}</h2><p>{guide.test}</p>
        <p>Astrological interpretations are for reflection and entertainment. For a broader comparison, <a href="/sample-report/">preview the $19 PDF dossier covering 20 cities</a>.</p>
      </section>
    </article></main>
  </div>;
}
