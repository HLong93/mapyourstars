import { Fragment, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { PLANET_GLYPHS } from '../data/planetPalettes';
import { AXES, CORE, type CityReading, type Comparison } from '../engine/twoCityScorer';
import type { Angle, Dimension, Planet } from '../engine';

const ANGLE_DASH: Record<Angle, string | undefined> = {
  MC: undefined,
  IC: '1.6 3',
  ASC: '5 3',
  DSC: '6 2.5 1.5 2.5',
};

const ORB_ACTIVE_KM = 350;

function formatPlanetName(planet: Planet) {
  return planet === 'NorthNode' ? 'North Node' : planet;
}

// The adjacent table carries the exact values and labels for assistive technology.
function SkyDial({ left, right }: Comparison) {
  return (
    <div className="cc-dial-wrap" aria-hidden="true">
      <svg className="cc-dial" viewBox="-78 -78 156 156" fill="none" stroke="currentColor">
        <circle r="64" strokeWidth="1" opacity=".28" />
        <circle r="60" strokeWidth="2.5" strokeDasharray="0.7 5.58" opacity=".62" />
        <circle r="52" strokeWidth="0.8" opacity=".4" />
        <path d="M-54 0H54M0 -54V54" strokeWidth="0.75" opacity=".38" />
        {[13, 26, 39, 52].map(r => (
          <path key={r} d={`M0 -${r}L${r} 0L0 ${r}L-${r} 0Z`} strokeWidth="0.75" opacity={r === 26 ? '.5' : '.28'} />
        ))}
        {/* Neutral 45 baseline diamond */}
        <path d="M0 -23.4L23.4 0L0 23.4L-23.4 0Z" strokeWidth="0.9" strokeDasharray="2 2.5" opacity=".55" />
        {[left, right].map(({ city, scores }, index) => {
          const [n, e, s, w] = AXES.map(({ key }) => scores[key] * 0.52);
          const points = [[0, -n], [e, 0], [0, s], [-w, 0]];
          return (
            <g key={city.id} className={index ? 'cc-b' : 'cc-a'} fill="currentColor">
              <polygon
                points={points.join(' ')}
                fillOpacity={index ? '.14' : '.16'}
                strokeWidth="1.9"
                strokeDasharray={index ? '4.5 2.8' : undefined}
              />
              {points.map(([x, y], i) => index
                ? <rect key={i} x={x - 2.3} y={y - 2.3} width="4.6" height="4.6" />
                : <circle key={i} cx={x} cy={y} r="2.4" />)}
            </g>
          );
        })}
        <g className="cc-dial-labels" stroke="none" fill="currentColor" textAnchor="middle">
          <text x="0" y="-68">C</text>
          <text x="71" y="3">L</text>
          <text x="0" y="75">Co</text>
          <text x="-71" y="3">S</text>
        </g>
      </svg>
    </div>
  );
}

function CityTitle({ reading, side }: { reading: CityReading; side: 'A' | 'B' }) {
  const { city, nearest } = reading;
  const closest = [...nearest].sort((a, b) => a.km - b.km)[0];
  const inOrb = closest && closest.km < ORB_ACTIVE_KM;
  const key = side.toLowerCase();
  return (
    <div className={`cc-city cc-city--${key}`}>
      <span className={`cc-city-marker cc-${key}`}>
        <span className={`cc-glyph-shape cc-glyph-shape--${key}`} aria-hidden="true" />
        <span>City {side} · {city.country}</span>
      </span>
      <strong>{city.name}</strong>
      <span className="cc-coords mono">
        {Math.abs(city.lat).toFixed(2)}°{city.lat < 0 ? 'S' : 'N'} · {Math.abs(city.lon).toFixed(2)}°{city.lon < 0 ? 'W' : 'E'}
      </span>
      {closest && (
        <span className={`cc-city-pill ${inOrb ? 'cc-city-pill--active' : ''}`}>
          <span className={`cc-planet-dot cc-planet--${closest.planet.toLowerCase()}`} aria-hidden="true" />
          <span>{formatPlanetName(closest.planet)} {closest.angle}</span>
          <span className="mono">{Math.round(closest.km)} km</span>
        </span>
      )}
    </div>
  );
}

function Bar({ value, side, lead }: { value: number; side: 'a' | 'b'; lead: boolean }) {
  return (
    <td className={`cc-${side}${lead ? ' cc-lead-cell' : ''}`}>
      <div className="cc-bar">
        <b className="mono">{value}</b>
        <span className="cc-track">
          <i style={{ width: `${value}%` }} />
        </span>
      </div>
    </td>
  );
}

function Sources({ reading, axis }: { reading: CityReading; axis: Dimension }) {
  const sources = reading.influences.map(line => ({ ...line, raw: line.contributions[axis] ?? 0 }))
    .filter(line => line.raw !== 0)
    .sort((a, b) => Math.abs(b.raw) - Math.abs(a.raw) || a.distanceKm - b.distanceKm || a.lineId.localeCompare(b.lineId))
    .slice(0, 3);
  return (
    <div className="cc-source-col">
      <strong>{reading.city.name}</strong>
      {!sources.length && <div className="cc-source-empty">No material influence within the scoring orb.</div>}
      {sources.map(({ lineId, planet, raw }) => (
        <div key={lineId} className="cc-source-row">
          <span className="cc-source-name">
            <span className={`cc-planet-glyph cc-planet--${planet.toLowerCase()}`} aria-hidden="true">{PLANET_GLYPHS[planet]}</span>
            {lineId}
          </span>
          <b className={`mono ${raw > 0 ? 'cc-pos' : 'cc-neg'}`}>{raw > 0 ? '+' : ''}{raw.toFixed(2)}</b>
        </div>
      ))}
    </div>
  );
}

function AngleBadge({ angle }: { angle: Angle }) {
  return (
    <span className="cc-angle-badge">
      <svg width="16" height="6" viewBox="0 0 16 6" aria-hidden="true">
        <line x1="0" y1="3" x2="16" y2="3" stroke="currentColor" strokeWidth="1.6" strokeDasharray={ANGLE_DASH[angle]} />
      </svg>
      <span>{angle}</span>
    </span>
  );
}

function Distance({ line, detail = false, closer = false }: { line: CityReading['distances'][number]; detail?: boolean; closer?: boolean }) {
  const inOrb = line.km < ORB_ACTIVE_KM;
  return (
    <td className={`mono cc-dist-cell${inOrb ? ' cc-dist-cell--orb' : ''}${closer ? ' cc-dist-cell--closer' : ''}`}>
      <span className="cc-dist-km">{line.km.toFixed(1)} km</span>{' '}
      {detail
        ? <small className="cc-dist-weight">w {line.weight.toFixed(4)}</small>
        : <small className="cc-dist-angle"><AngleBadge angle={line.angle} /></small>}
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
      <div className="cc-output-head">
        <h2 className="cc-result-title" aria-live="polite" aria-atomic="true">
          {sample ? 'Fictional sample — not your chart.' : 'Your comparison'} · Scores out of 100
          <span className="sr-only">: {left.city.name} and {right.city.name}</span>
        </h2>
        <span className="cc-orb-legend mono" aria-hidden="true">Orb ≤ 350 km highlighted</span>
      </div>
      <div className="cc-sky">
        <CityTitle reading={left} side="A" />
        <SkyDial {...result} />
        <CityTitle reading={right} side="B" />
      </div>
      <table className="cc-scores" aria-label="Four scores and differences">
        <Headers left={left} right={right} title="A − B" />
        <tbody>
          {rows.map(({ key, label, delta, meaning }) => (
            <Fragment key={key}>
              <tr className={expanded === key ? 'cc-row-open' : undefined}>
                <Bar value={left.scores[key]} side="a" lead={delta > 0} />
                <th scope="row">
                  <button type="button" aria-expanded={expanded === key} onClick={() => setExpanded(expanded === key ? null : key)}>
                    <span className="cc-axis-name">{label} <ChevronDown size={13} aria-hidden="true" /></span>
                    <small className={`mono cc-delta ${delta > 0 ? 'cc-delta--a' : delta < 0 ? 'cc-delta--b' : ''}`}>
                      {delta === 0 ? 'Even' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} · ${delta > 0 ? 'A' : 'B'}`}
                    </small>
                  </button>
                </th>
                <Bar value={right.scores[key]} side="b" lead={delta < 0} />
              </tr>
              {expanded === key && <tr><td colSpan={3} className="cc-detail">
                <p className="cc-detail-lead">{meaning}. Strongest raw contributions before scaling:</p>
                <div className="cc-sources"><Sources reading={left} axis={key} /><Sources reading={right} axis={key} /></div>
              </td></tr>}
            </Fragment>
          ))}
        </tbody>
      </table>
      <p className="cc-note cc-note--ledger">45 is neutral (marked on each track). Scores reflect symbolic planetary-line model weights, not probabilities. Select any dimension to inspect active planetary contributions.</p>
      {[left, right].map(({ city, influences }) => !influences.length && (
        <p className="cc-note" key={city.id}>{city.name}: No material influence within the scoring orb.</p>
      ))}
      <div className="cc-subhead">
        <h3>Nearest planetary lines</h3>
        <span className="cc-subhead-meta mono">Spherical surface distance</span>
      </div>
      <table className="cc-distances" aria-label="Shortest spherical distances to the nearest angle of each body">
        <Headers left={left} right={right} title="Planet" />
        <tbody>{CORE.map((planet, i) => {
          const leftLine = left.nearest[i];
          const rightLine = right.nearest[i];
          return (
            <tr key={planet}>
              <Distance line={leftLine} closer={leftLine.km < rightLine.km} />
              <th scope="row" className="cc-planet-cell">
                <span className={`cc-planet-badge cc-planet--${planet.toLowerCase()}`}>
                  <span className="cc-planet-glyph" aria-hidden="true">{PLANET_GLYPHS[planet]}</span>
                  <span>{planet}</span>
                </span>
              </th>
              <Distance line={rightLine} closer={rightLine.km < leftLine.km} />
            </tr>
          );
        })}</tbody>
      </table>
      <details className="cc-all-lines" onToggle={e => setShowAll(e.currentTarget.open)}>
        <summary>All 48 line distances and weights</summary>
        {showAll && <>
          <p className="cc-all-note">Distance is measured to each line, not between cities. Weight (w) falls from 1 on the line to 0 at 350 km. Only material contributions count.</p>
          <table className="cc-distances cc-distances--full" aria-label="All line distances and weights">
            <Headers left={left} right={right} title="Line" />
            <tbody>{left.distances.map((line, i) => {
              const rightLine = right.distances[i];
              return (
                <tr key={line.id}>
                  <Distance line={line} detail closer={line.km < rightLine.km} />
                  <th scope="row" className="cc-planet-cell">
                    <span className={`cc-planet-badge cc-planet--${line.planet.toLowerCase()}`}>
                      <span className="cc-planet-glyph" aria-hidden="true">{PLANET_GLYPHS[line.planet]}</span>
                      <span>{formatPlanetName(line.planet)} {line.angle}</span>
                    </span>
                  </th>
                  <Distance line={rightLine} detail closer={rightLine.km < line.km} />
                </tr>
              );
            })}</tbody>
          </table>
        </>}
      </details>
    </>
  );
}
