import { useRef, useState } from 'react';
import { ArrowLeftRight, ArrowRight, Compass, Lock, Sparkles } from 'lucide-react';
import { BirthplaceSearch, type SelectedBirthplace } from '../components/BirthplaceSearch';
import rawCities from '../data/relocationCities.json';
import { formatUtcOffset, type CityLocation, type TimezoneResolution } from '../engine';
import { birthSky, pairError, resolveBirth, type Fold, type Comparison } from '../engine/twoCityScorer';
import { reportComparison } from '../lib/siteEvents';
import { SITE_ORIGIN, TOOL_FAQS } from '../seo/routesManifest';
import CityComparison from './CityComparison';
import styles from './compareCities.css?inline';

const cities = [...rawCities as CityLocation[]].sort((a, b) => a.name.localeCompare(b.name, 'en'));
const atlas = new Map(cities.map(city => [city.id, city]));
const initialPair = [atlas.get('lisbon')!, atlas.get('tokyo')!] as const;
const emptyPlace: SelectedBirthplace = { name: '', country: '', lat: 0, lon: 0, tz: '' };
const samplePlace = { ...atlas.get('new-york')!, tz: 'America/New_York' };
const sample = { birthDate: '1992-08-12', birthTime: '20:30', place: samplePlace };
const empty = { birthDate: '', birthTime: '', place: emptyPlace };
const unavailable = 'The chart could not be calculated. Check your inputs and try again.';

type Sky = { score: ReturnType<typeof birthSky>; sample: boolean; historical: boolean };
type Destination = CityLocation | null;

function sampleSky(): Sky | null {
  try {
    const resolution = resolveBirth({ ...sample, tz: samplePlace.tz });
    if (resolution.kind === 'ready') return { score: birthSky(resolution.time), sample: true, historical: false };
  } catch { /* Keep the form usable even if the ephemeris is unavailable. */ }
  return null;
}

function DestinationField({ side, city, onChange }: {
  side: 'A' | 'B'; city: Destination; onChange: (value: Destination) => void;
}) {
  return (
    <div className="field">
      <label htmlFor={`cc-${side}`} className="field__label">City {side}</label>
      <select id={`cc-${side}`} className="obs-select" value={city?.id ?? 'other'}
        onChange={e => onChange(atlas.get(e.target.value) ?? null)}>
        <option value="other">Search more places or use coordinates…</option>
        {city && !atlas.has(city.id) && <option value={city.id}>{city.name}, {city.country}</option>}
        {cities.map(c => <option key={c.id} value={c.id}>{c.name}, {c.country}</option>)}
      </select>
      {!city && <BirthplaceSearch idPrefix={`cc-extra-${side}`} destination value={emptyPlace}
        placeholder="Type a city name…" label={`Other place ${side}`} onSelect={({ name, country, lat, lon }) => {
          onChange({ name, country, lat, lon, id: `point:${lat}:${lon}` });
          // The search control unmounts after a selection. Keep keyboard focus on this city.
          requestAnimationFrame(() => document.getElementById(`cc-${side}`)?.focus());
        }} />}
    </div>
  );
}

function SharePreview({ result, sample }: { result: Comparison; sample: boolean }) {
  const [includeScores, setIncludeScores] = useState(false);
  const [status, setStatus] = useState('');
  const { left, right, rows } = result;
  // Only atlas names can leave the page, never free text or custom coordinates.
  const a = atlas.get(left.city.id), b = atlas.get(right.city.id);
  const link = `${SITE_ORIGIN}/compare-cities/`;
  const text = includeScores && a && b ? [
    `${sample ? 'Fictional sample: ' : ''}${a.name}, ${a.country} vs ${b.name}, ${b.country}`,
    ...rows.map(({ key, label }) => `${label}: ${left.scores[key]} / ${right.scores[key]}`), link,
  ].join('\n') : link;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied to clipboard.');
    } catch {
      setStatus('Select the preview and copy it manually.');
    }
  }

  return (
    <details className="cc-share" onToggle={e => {
      if (!e.currentTarget.open) { setIncludeScores(false); setStatus(''); }
    }}>
      <summary>Preview what you share</summary>
      {a && b && <label><input type="checkbox" checked={includeScores} onChange={e => {
        setIncludeScores(e.target.checked); setStatus('');
      }} /> Include city names and scores</label>}
      <div className="mono">{text}</div>
      <button type="button" className="inline-action" onClick={copy}>Copy {includeScores ? 'comparison' : 'tool link'}</button>
      <span role="status">{status}</span>
    </details>
  );
}

export default function CompareCitiesPage({ ownsReport = false }: { ownsReport?: boolean }) {
  const [birth, setBirth] = useState<typeof empty>(empty);
  const [selected, setSelected] = useState(false);
  const [sampleInput, setSampleInput] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [foldTime, setFoldTime] = useState<TimezoneResolution | null>(null);
  const [fold, setFold] = useState<Fold>();
  const [a, setA] = useState<Destination>(initialPair[0]);
  const [b, setB] = useState<Destination>(initialPair[1]);
  const [sky, setSky] = useState<Sky | null>(sampleSky);
  const [error, setError] = useState<string | null>(() => sky ? null : unavailable);
  const output = useRef<HTMLElement>(null);
  const pairIssue = a && b ? pairError(a, b) : 'Select both destinations to compare them.';
  const placeIssue = !!error && !selected && !!birth.birthDate && !!birth.birthTime;
  const compare = () => {
    if (!sky || !a || !b || pairIssue) return null;
    try { return sky.score(a, b); } catch { return null; }
  };
  const result = compare();

  function editBirth(next: typeof empty, validPlace = selected) {
    setBirth(next);
    setSelected(validPlace);
    setSampleInput(false);
    setSky(null);
    setFoldTime(null);
    setFold(undefined);
    setError(null);
  }

  function focusOutput() {
    requestAnimationFrame(() => {
      output.current?.focus({ preventScroll: true });
      if (window.matchMedia('(max-width: 860px)').matches) output.current?.scrollIntoView({ block: 'start' });
    });
  }

  function reset(useSample: boolean) {
    editBirth(useSample ? sample : empty, useSample);
    setResetKey(k => k + 1);
    setA(initialPair[0]);
    setB(initialPair[1]);
    if (useSample) {
      setSampleInput(true);
      const next = sampleSky();
      setSky(next);
      if (!next) setError(unavailable);
      else focusOutput();
    }
  }

  function submit() {
    setSky(null);
    setError(null);
    if (!birth.birthDate || !birth.birthTime) return setError('Enter your birth date and local birth time. If you’re unsure, try the sample.');
    if (!selected) return setError('Choose a birthplace from the list or apply its coordinates and time zone.');
    if (pairIssue || !a || !b) return;
    const resolved = resolveBirth({ ...birth, tz: birth.place.tz }, fold);
    if (resolved.kind === 'gap') return setError('That local time was skipped when the clocks changed. Check your birth record and enter a different time.');
    if (resolved.kind === 'future') return setError('Enter a birth date and time in the past.');
    if (resolved.kind === 'fold') {
      setFoldTime(resolved.time);
      return setError('That time occurred twice. Select the correct occurrence, then compare again.');
    }
    if (resolved.kind !== 'ready') return setError('Check the date, time and birthplace time zone.');
    if (!sampleInput) reportComparison('task_start');
    try {
      const score = birthSky(resolved.time);
      score(a, b);
      setSky({ score, historical: resolved.time.isPre1970, sample: sampleInput });
      if (!sampleInput) reportComparison('task_complete');
      focusOutput();
    } catch {
      setError(unavailable);
      if (!sampleInput) reportComparison('task_error');
    }
  }

  return (
    <article className="cc" data-clarity-mask="true">
      <style>{styles}</style>
      <header className="cc-intro">
        <span className="cc-tag">Free astrocartography calculator</span>
        <h1>Compare <em>two cities</em></h1>
        <p>See how the same birth chart reads in two places, from career to everyday life.</p>
      </header>
      <div className="cc-grid">
        <form className="cc-form" autoComplete="off" noValidate aria-label="Compare two cities" aria-describedby={error ? 'cc-error' : undefined}
          onSubmit={event => { event.preventDefault(); submit(); }}>
          <div className="cc-heading">
            <h2>Birth details</h2>
            <button type="button" className="inline-action" onClick={() => reset(true)}><Sparkles size={15} aria-hidden="true" />Try a sample</button>
          </div>
          <div className="field-row">
            <label className="field"><span className="field__label">Birth date</span>
              <input className="obs-input" type="date" required value={birth.birthDate} aria-invalid={!!error && !birth.birthDate}
                onChange={e => editBirth({ ...birth, birthDate: e.target.value })} />
            </label>
            <label className="field"><span className="field__label">Local birth time</span>
              <input className="obs-input" type="time" required value={birth.birthTime} aria-invalid={!!error && !birth.birthTime}
                onChange={e => editBirth({ ...birth, birthTime: e.target.value })} />
            </label>
          </div>
          <BirthplaceSearch key={resetKey} idPrefix="cc" value={birth.place} showCoordsMeta={false}
            requireZone invalid={placeIssue} onTyping={() => editBirth(birth, false)} onSelect={place => editBirth({ ...birth, place }, true)} />
          {selected && <span className="cc-zone mono">{birth.place.tz}</span>}
          {foldTime && <fieldset>
            <legend>Which occurrence?</legend>
            {(['earlier', 'later'] as const).map((value, i) => (
              <label key={value}><input type="radio" name="occurrence" checked={fold === value} onChange={() => { setFold(value); setSky(null); setError(null); }} />
                {i ? 'Later' : 'Earlier'} · {formatUtcOffset(foldTime.ambiguousOffsetsMinutes![i])} · {foldTime.ambiguousUtcCandidates![i].slice(11, 16)} UTC
              </label>
            ))}
          </fieldset>}
          <div className="cc-heading cc-destinations">
            <h2>Destinations</h2>
            <button type="button" className="inline-action" disabled={!a || !b} onClick={() => { setA(b); setB(a); }}>
              <ArrowLeftRight size={15} aria-hidden="true" />Swap cities
            </button>
          </div>
          <DestinationField side="A" city={a} onChange={setA} />
          <DestinationField side="B" city={b} onChange={setB} />
          {pairIssue && <p role="alert">{pairIssue}</p>}
          {error && <p role="alert" id="cc-error">{error}
            {!birth.birthTime && <> A few minutes can move a line. For an approximate time, <a href="/?intent=fresh-start">try ±15m in the atlas</a>.</>}
          </p>}
          <button className="btn btn--brass btn--full" type="submit">Compare cities <ArrowRight size={17} aria-hidden="true" /></button>
          <p className="cc-note"><Lock size={14} aria-hidden="true" /> Birth details stay in this browser.</p>
          <button type="button" className="inline-action cc-clear" onClick={() => reset(false)}>Clear my data</button>
        </form>
        <section className="cc-output" ref={output} tabIndex={-1} aria-label="Comparison results">
          {result && sky ? <>
            <CityComparison result={result} sample={sky.sample} />
            <SharePreview key={`${result.left.city.id}/${result.right.city.id}`} result={result} sample={sky.sample} />
            {sky.historical && <p>Before 1970, historical time zone rules may be approximate.</p>}
          </> : <div className="cc-wait">
            <Compass size={56} strokeWidth={1} aria-hidden="true" />
            <h2>{sky && !pairIssue ? 'Chart unavailable' : 'One chart, two places'}</h2>
            <p>{pairIssue || (sky ? unavailable : 'Enter your birth details or try a sample to see the four scores and planetary line distances side by side.')}</p>
          </div>}
        </section>
      </div>
      <p className="cc-disclaimer">For entertainment and self-reflection only. These symbolic scores don’t predict income, relationships or safety. Check real costs, visas and local conditions before moving.</p>
      <section className="cc-offer">
        <div>
          <span className="cc-tag">Personal report · {ownsReport ? 'Already unlocked' : '$19 one-time'}</span>
          <h2>Compare two places or explore your full map?</h2>
          <p>Two-city comparisons are always free. The personal report ranks all 291 atlas cities worldwide and includes detailed line interpretations. Enter your birth details again in the atlas to get started.</p>
          <button type="button" className="inline-action" onClick={() => document.getElementById('cc-A')?.focus()}>Keep comparing for free</button>
        </div>
        <div className="cc-links">
          <a className="btn btn--brass" href="/?intent=fresh-start">{ownsReport ? 'Open my report' : 'Start my personal map'} <ArrowRight size={16} aria-hidden="true" /></a>
          <a href="/sample-report/">See a sample report</a>
        </div>
      </section>
      <section className="cc-faq">
        <h2>Reading your comparison</h2>
        {TOOL_FAQS['compare-cities'].map(({ question, answer }) => (
          <details key={question}><summary>{question}</summary><p>{answer}</p></details>
        ))}
        <p>The dial follows the table clockwise from the top. A uses a solid line and circles, B a dashed line and squares. <a href="/methodology/">Read the method</a> or <a href="/lines/">explore the lines</a>.</p>
      </section>
      <footer>
        <span>Location data: <a href="https://www.geonames.org/">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></span>
        <a href="/privacy/">Privacy</a>
        <a href="/terms/">Terms &amp; refunds</a>
      </footer>
    </article>
  );
}
