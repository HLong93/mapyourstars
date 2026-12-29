import { Fragment, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AXES, CORE, type CityReading, type Comparison } from '../engine/twoCityScorer';
import type { Dimension } from '../engine';

// The adjacent table carries the exact values and labels for assistive technology.
function SkyDial({ left, right }: Comparison) {
  return (
    <svg className="cc-dial" aria-hidden="true" viewBox="-65 -65 130 130" fill="none" stroke="currentColor">
      <circle r="61" strokeWidth="3" strokeDasharray="0.8 5.588" />
      <circle r="56" opacity=".5" />
      <path d="M-54 0H54M0 -54V54" opacity=".5" />
      {[13, 26, 39, 52].map(r => <path key={r} d={`M0 -${r}L${r} 0L0 ${r}L-${r} 0Z`} opacity=".45" />)}
      {[left, right].map(({ city, scores }, index) => {
        const [n, e, s, w] = AXES.map(({ key }) => scores[key] * 0.52);
        const points = [[0, -n], [e, 0], [0, s], [-w, 0]];
        return (
          <g key={city.id} className={index ? 'cc-b' : 'cc-a'} fill="currentColor">
            <polygon points={points.join(' ')} fillOpacity=".12" strokeWidth="2" strokeDasharray={index ? '4 3' : undefined} />
            {points.map(([x, y], i) => index
              ? <rect key={i} x={x - 2} y={y - 2} width="4" height="4" />
              : <circle key={i} cx={x} cy={y} r="2" />)}
          </g>
        );
      })}
    </svg>
  );
}

function CityTitle({ city, side }: { city: CityReading['city']; side: 'A' | 'B' }) {
  return (
    <div className="cc-city">
      <span className={`cc-tag cc-${side.toLowerCase()}`}>{side} · {city.country}</span>
      <strong>{city.name}</strong>
      <span className="mono">{Math.abs(city.lat).toFixed(2)}°{city.lat < 0 ? 'S' : 'N'} · {Math.abs(city.lon).toFixed(2)}°{city.lon < 0 ? 'W' : 'E'}</span>
    </div>
  );
}

function Bar({ value, side }: { value: number; side: 'a' | 'b' }) {
  return (
    <td className={`cc-${side}`}>
      <div className="cc-bar"><b className="mono">{value}</b><span><i style={{ width: `${value}%` }} /></span></div>
    </td>
  );
}

function Sources({ reading, axis }: { reading: CityReading; axis: Dimension }) {
  const sources = reading.influences.map(line => ({ ...line, raw: line.contributions[axis] ?? 0 }))
    .filter(line => line.raw !== 0)
    .sort((a, b) => Math.abs(b.raw) - Math.abs(a.raw) || a.distanceKm - b.distanceKm || a.lineId.localeCompare(b.lineId))
    .slice(0, 3);
  return (
    <div>
      <strong>{reading.city.name}</strong>
      {!sources.length && <div>No material influence within the scoring orb.</div>}
      {sources.map(({ lineId, raw }) => <div key={lineId}>{lineId} <b className="mono">{raw > 0 ? '+' : ''}{raw.toFixed(2)}</b></div>)}
    </div>
  );
}

function Distance({ line, detail = false }: { line: CityReading['distances'][number]; detail?: boolean }) {
  return (
    <td className="mono">
      <span>{line.km.toFixed(1)} km</span>{' '}
      <small>{detail ? `w ${line.weight.toFixed(4)}` : line.angle}</small>
    </td>
  );
}

function Headers({ left, right, title }: { left: CityReading; right: CityReading; title: string }) {
  return (
    <thead><tr>
      <th scope="col" className="cc-a">A · {left.city.name}</th>
      <th scope="col">{title}</th>
      <th scope="col" className="cc-b">B · {right.city.name}</th>
    </tr></thead>
  );
}

export default function CityComparison({ result, sample }: { result: Comparison; sample: boolean }) {
  const [expanded, setExpanded] = useState<Dimension | null>(null);
  const [showAll, setShowAll] = useState(false);
  const { left, right, rows } = result;
  return (
    <>
      <h2 className="cc-tag" aria-live="polite" aria-atomic="true">{sample ? 'Fictional sample' : 'Your comparison'} · Scores out of 100
        <span className="sr-only">: {left.city.name} and {right.city.name}</span>
      </h2>
      <div className="cc-sky">
        <CityTitle city={left.city} side="A" />
        <SkyDial {...result} />
        <CityTitle city={right.city} side="B" />
      </div>
      <table className="cc-scores" aria-label="Four scores and differences">
        <Headers left={left} right={right} title="A − B" />
        <tbody>
          {rows.map(({ key, label, delta, meaning }) => (
            <Fragment key={key}>
              <tr>
                <Bar value={left.scores[key]} side="a" />
                <th scope="row">
                  <button type="button" aria-expanded={expanded === key} onClick={() => setExpanded(expanded === key ? null : key)}>
                    {label} <ChevronDown size={12} aria-hidden="true" />
                    <small className="mono">{delta === 0 ? 'Even' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} · ${delta > 0 ? 'A' : 'B'}`}</small>
                  </button>
                </th>
                <Bar value={right.scores[key]} side="b" />
              </tr>
              {expanded === key && <tr><td colSpan={3} className="cc-detail">
                {meaning}. Strongest raw contributions before scaling:
                <div className="cc-sources"><Sources reading={left} axis={key} /><Sources reading={right} axis={key} /></div>
              </td></tr>}
            </Fragment>
          ))}
        </tbody>
      </table>
      <p className="cc-note">45 is neutral. Select a score label to see what changed it.</p>
      {[left, right].map(({ city, influences }) => !influences.length && (
        <p className="cc-note" key={city.id}>{city.name}: No material influence within the scoring orb.</p>
      ))}
      <h3>Nearest planetary lines</h3>
      <table className="cc-distances" aria-label="Shortest spherical distances to the nearest angle of each body">
        <Headers left={left} right={right} title="Planet" />
        <tbody>{CORE.map((planet, i) => (
          <tr key={planet}>
            <Distance line={left.nearest[i]} />
            <th scope="row">{planet}</th>
            <Distance line={right.nearest[i]} />
          </tr>
        ))}</tbody>
      </table>
      <details onToggle={e => setShowAll(e.currentTarget.open)}>
        <summary>All 48 line distances and weights</summary>
        {showAll && <>
          <p>Distance is measured to each line, not between cities. Weight (w) falls from 1 on the line to 0 at 350 km. Only material contributions count.</p>
          <table className="cc-distances" aria-label="All line distances and weights">
            <Headers left={left} right={right} title="Line" />
            <tbody>{left.distances.map((line, i) => (
              <tr key={line.id}>
                <Distance line={line} detail />
                <th scope="row">{line.planet === 'NorthNode' ? 'North Node' : line.planet} {line.angle}</th>
                <Distance line={right.distances[i]} detail />
              </tr>
            ))}</tbody>
          </table>
        </>}
      </details>
    </>
  );
}
