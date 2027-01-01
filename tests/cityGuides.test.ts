import { expect, it } from 'vitest';
import { renderRoute } from '../src/entry-server';
import { parseRoute } from '../src/lib/appRoute';
import { computePlanetaryLines, distanceToLineKm } from '../src/engine';
import cities from '../src/data/relocationCities.json';

const epoch = Date.UTC(2000, 0, 1, 12);
const lines = computePlanetaryLines(new Date(epoch));
it.each(['new-york', 'london', 'tokyo', 'los-angeles', 'paris', 'miami', 'singapore', 'sydney', 'barcelona', 'dubai'])('links and measures %s', id => {
  const path = `/cities/${id}/`;
  expect(parseRoute(path)).toBe(path.slice(0, -1));
  expect(renderRoute('/lines/').html).toContain(`href="${path}"`);
  const { html, meta } = renderRoute(path);
  expect(meta.canonical).toBe(`https://mapyourstars.com${path}`);
  expect(html).toContain(`href="/?city=${id}"`);
  const city = cities.find(c => c.id === id)!;
  const nearest = lines.map(line => ({ line, km: distanceToLineKm(city.lat, city.lon, line) }))
    .sort((a, b) => a.km - b.km).slice(0, 3);
  const rows = [...html.replaceAll('<!-- -->', '').matchAll(/<th scope="row">([^<]+)<\/th><td>(\d+) km<\/td><td>(\d\d:\d\d)<\/td>/g)];
  expect(rows.map(m => m.slice(1))).toEqual(nearest.map(({ line, km }) => {
    const samples = Array.from({ length: 13 }, (_, i) => {
      const time = new Date(epoch + (i - 6) * 300000);
      const sample = computePlanetaryLines(time).find(l => l.id === line.id)!;
      return { time, distance: distanceToLineKm(city.lat, city.lon, sample) };
    });
    const best = samples.sort((a, b) => a.distance - b.distance)[0];
    return [`${line.planet} ${line.angle}`, String(Math.round(km)), best.time.toISOString().slice(11, 16)];
  }));
});
