import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Compass, Lock, Sparkles } from 'lucide-react';
import { BirthplaceSearch, type SelectedBirthplace } from '../components/BirthplaceSearch';
import { CITY_GUIDES } from '../data/cityGuides';
import { CITY_PAIRS, getCityPairFromSearch, type CityPairSlug } from '../data/cityPairs';
import rawCities from '../data/relocationCities.json';
import { formatUtcOffset, type CityLocation, type TimezoneResolution } from '../engine';
import { birthSky, pairError, resolveBirth, type Fold, type Comparison } from '../engine/twoCityScorer';
import { usePersonalOffer, type PersonalOfferView } from '../lib/personalOffer';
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

type DestinationSlot =
  | { readonly kind: 'city'; readonly city: CityLocation }
  | { readonly kind: 'other' }
  | { readonly kind: 'neutral' };

export type ComparePairResolution =
  | {
      readonly kind: 'ready';
      readonly pair: readonly [CityLocation, CityLocation];
      readonly slug: CityPairSlug | null;
    }
  | {
      readonly kind: 'neutral';
      readonly reason: 'ssr' | 'unrecognized';
    };

/**
 * Resolves the active initial city pair for /compare-cities/:
 * - Static SSR (search === null): stays neutral so prerendered HTML never displays wrong cities or scores
 *   for deep-linked ?pair=... routes before JS runs or when JS is disabled.
 * - Direct /compare-cities/ (no ?pair= param): loads the default Lisbon vs Tokyo sample.
 * - Whitelisted ?pair=lisbon-vs-tokyo or ?pair=tokyo-vs-new-york: loads that exact pair.
 * - Unrecognized or malformed ?pair=...: stays in a neutral placeholder without echoing the invalid value.
 */
export function resolveComparePairState(search: string | null): ComparePairResolution {
  if (search === null) {
    return { kind: 'neutral', reason: 'ssr' };
  }
  const params = new URLSearchParams(search);
  if (!params.has('pair')) {
    return { kind: 'ready', pair: initialPair, slug: null };
  }
  const matched = getCityPairFromSearch(search);
  if (!matched) {
    return { kind: 'neutral', reason: 'unrecognized' };
  }
  const nextA = atlas.get(matched.aId);
  const nextB = atlas.get(matched.bId);
  if (!nextA || !nextB) {
    return { kind: 'neutral', reason: 'unrecognized' };
  }
  return { kind: 'ready', pair: [nextA, nextB], slug: matched.slug };
}

function sampleSky(): Sky | null {
  try {
    const resolution = resolveBirth({ ...sample, tz: samplePlace.tz });
    if (resolution.kind === 'ready') return { score: birthSky(resolution.time), sample: true, historical: false };
  } catch { /* Keep the form usable even if the ephemeris is unavailable. */ }
  return null;
}

function DestinationField({ side, slot, onChange }: {
  side: 'A' | 'B'; slot: DestinationSlot; onChange: (value: DestinationSlot) => void;
}) {
  const city = slot.kind === 'city' ? slot.city : null;
  const selectValue = slot.kind === 'city' ? slot.city.id : slot.kind === 'other' ? 'other' : '';

  return (
    <div className="field">
      <label htmlFor={`cc-${side}`} className="field__label">City {side}</label>
      <select
        id={`cc-${side}`}
        className="obs-select"
        value={selectValue}
        onChange={e => {
          const nextValue = e.target.value;
          if (!nextValue) {
            onChange({ kind: 'neutral' });
            return;
          }
          if (nextValue === 'other') {
            onChange({ kind: 'other' });
            return;
          }
          const found = atlas.get(nextValue);
          onChange(found ? { kind: 'city', city: found } : { kind: 'other' });
        }}
      >
        {slot.kind === 'neutral' && <option value="">Choose a city…</option>}
        <option value="other">Search more places or use coordinates…</option>
        {city && !atlas.has(city.id) && <option value={city.id}>{city.name}, {city.country}</option>}
        {cities.map(c => <option key={c.id} value={c.id}>{c.name}, {c.country}</option>)}
      </select>
      {slot.kind === 'other' && <BirthplaceSearch idPrefix={`cc-extra-${side}`} destination value={emptyPlace}
        placeholder="Type a city name…" label={`Other place ${side}`} onSelect={({ name, country, lat, lon }) => {
          onChange({ kind: 'city', city: { name, country, lat, lon, id: `point:${lat}:${lon}` } });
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

function getEffectiveInitialSearch(initialSearch?: string | null): string | null {
  if (initialSearch !== undefined) return initialSearch;
  return typeof window !== 'undefined' ? window.location.search : null;
}

export default function CompareCitiesPage({
  ownsReport = false,
  offerOverride,
  initialSearch,
}: {
  ownsReport?: boolean;
  offerOverride?: PersonalOfferView;
  initialSearch?: string | null;
}) {
  const liveOffer = usePersonalOffer(ownsReport);
  const offer = offerOverride ?? liveOffer;
  const [pairResolution, setPairResolution] = useState<ComparePairResolution>(() =>
    resolveComparePairState(getEffectiveInitialSearch(initialSearch)),
  );
  const [birth, setBirth] = useState<typeof empty>(empty);
  const [selected, setSelected] = useState(false);
  const [sampleInput, setSampleInput] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [foldTime, setFoldTime] = useState<TimezoneResolution | null>(null);
  const [fold, setFold] = useState<Fold>();
  const [defaultPair, setDefaultPair] = useState<readonly [CityLocation, CityLocation] | null>(() =>
    pairResolution.kind === 'ready' ? pairResolution.pair : null,
  );
  const [slotA, setSlotA] = useState<DestinationSlot>(() =>
    pairResolution.kind === 'ready'
      ? { kind: 'city', city: pairResolution.pair[0] }
      : { kind: 'neutral' },
  );
  const [slotB, setSlotB] = useState<DestinationSlot>(() =>
    pairResolution.kind === 'ready'
      ? { kind: 'city', city: pairResolution.pair[1] }
      : { kind: 'neutral' },
  );
  const [submittedWithMissingPair, setSubmittedWithMissingPair] = useState(false);
  const [sky, setSky] = useState<Sky | null>(() =>
    pairResolution.kind === 'ready' ? sampleSky() : null,
  );
  const [error, setError] = useState<string | null>(() =>
    pairResolution.kind === 'ready' && !sky ? unavailable : null,
  );
  const output = useRef<HTMLElement>(null);
  const lastSyncedSearch = useRef<string | null>(getEffectiveInitialSearch(initialSearch));

  useEffect(() => {
    if (typeof window === 'undefined' || initialSearch !== undefined) return;

    function syncFromLocation(force = false) {
      const search = window.location.search;
      if (!force && search === lastSyncedSearch.current) return;
      lastSyncedSearch.current = search;
      const resolved = resolveComparePairState(search);
      setPairResolution(resolved);
      setSubmittedWithMissingPair(false);
      setBirth(empty);
      setSelected(false);
      setSampleInput(false);
      setFoldTime(null);
      setFold(undefined);
      setResetKey(k => k + 1);
      if (resolved.kind === 'ready') {
        setDefaultPair(resolved.pair);
        setSlotA({ kind: 'city', city: resolved.pair[0] });
        setSlotB({ kind: 'city', city: resolved.pair[1] });
        const next = sampleSky();
        setSky(next);
        setError(next ? null : unavailable);
      } else {
        setDefaultPair(null);
        setSlotA({ kind: 'neutral' });
        setSlotB({ kind: 'neutral' });
        setSky(null);
        setError(null);
      }
    }

    // Re-sync on browser history navigation and bfcache restores so Back/Forward
    // always reflects the current URL's ?pair= query rather than stale form state.
    const onPopState = () => syncFromLocation(true);
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) syncFromLocation(true);
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [initialSearch]);

  const a = slotA.kind === 'city' ? slotA.city : null;
  const b = slotB.kind === 'city' ? slotB.city : null;
  const hasNeutralSlot = slotA.kind === 'neutral' || slotB.kind === 'neutral';
  const pairIssue = a && b ? pairError(a, b) : 'Select both destinations to compare them.';
  const showPairIssue = Boolean(pairIssue) && (!hasNeutralSlot || submittedWithMissingPair);
  const placeIssue = !!error && !selected && !!birth.birthDate && !!birth.birthTime;
  const compare = () => {
    if (!sky || !a || !b || pairIssue) return null;
    try { return sky.score(a, b); } catch { return null; }
  };
  const result = compare();

  function handleSlotChange(side: 'A' | 'B', next: DestinationSlot) {
    setSubmittedWithMissingPair(false);
    if (side === 'A') setSlotA(next);
    else setSlotB(next);
  }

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
    setSubmittedWithMissingPair(false);
    setResetKey(k => k + 1);
    const targetPair = defaultPair ?? (useSample ? initialPair : null);
    if (targetPair) {
      setSlotA({ kind: 'city', city: targetPair[0] });
      setSlotB({ kind: 'city', city: targetPair[1] });
    } else {
      setSlotA({ kind: 'neutral' });
      setSlotB({ kind: 'neutral' });
    }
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
    setSubmittedWithMissingPair(false);
    if (!birth.birthDate || !birth.birthTime) return setError('Enter your birth date and local birth time. If you’re unsure, try the sample.');
    if (!selected) return setError('Choose a birthplace from the list or apply its coordinates and time zone.');
    if (pairIssue || !a || !b) {
      setSubmittedWithMissingPair(true);
      return;
    }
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
        <h1>Compare two cities</h1>
        <p className="cc-lead">See how one birth sky reads across two destinations—side-by-side scores, angular proximity, and the nearest planetary corridors.</p>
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
            <button type="button" className="inline-action" disabled={!a || !b} onClick={() => { setSlotA(slotB); setSlotB(slotA); }}>
              <ArrowLeftRight size={15} aria-hidden="true" />Swap cities
            </button>
          </div>
          <DestinationField side="A" slot={slotA} onChange={next => handleSlotChange('A', next)} />
          <DestinationField side="B" slot={slotB} onChange={next => handleSlotChange('B', next)} />
          {showPairIssue && <p role="alert">{pairIssue}</p>}
          {error && <p role="alert" id="cc-error">{error}
            {!birth.birthTime && <> A few minutes can move a line. For an approximate time, <a href="/?intent=fresh-start">try ±15m in the atlas</a>.</>}
          </p>}
          <button className="btn btn--brass btn--full" type="submit">Compare cities</button>
          <p className="cc-note"><Lock size={14} aria-hidden="true" /> Birth details stay in this browser.</p>
          <button type="button" className="inline-action cc-clear" onClick={() => reset(false)}>Clear my data</button>
        </form>
        <section className="cc-output" ref={output} tabIndex={-1} aria-label="Comparison results">
          {result && sky ? <>
            <CityComparison result={result} sample={sky.sample} />
            <SharePreview key={`${result.left.city.id}/${result.right.city.id}`} result={result} sample={sky.sample} />
            {sky.historical && <p>Before 1970, historical time zone rules may be approximate.</p>}
          </> : <div className="cc-wait" data-state={hasNeutralSlot ? 'neutral' : 'ready'}>
            <Compass size={56} strokeWidth={1} aria-hidden="true" />
            <h2>{sky && !pairIssue ? 'Chart unavailable' : 'One chart, two places'}</h2>
            <p>
              {hasNeutralSlot
                ? pairResolution.kind === 'neutral' && pairResolution.reason === 'unrecognized'
                  ? 'That city-pair link was not recognized. Choose two destinations on the left—or try a sample—to see four scores and all 48 planetary line distances side by side.'
                  : 'Choose two destinations—or enable JavaScript to load a linked city pair or sample comparison—to see four scores and all 48 planetary line distances side by side.'
                : pairIssue || (sky ? unavailable : 'Enter your birth details or try a sample to see the four scores and planetary line distances side by side.')}
            </p>
          </div>}
        </section>
      </div>
      <p className="cc-disclaimer">For entertainment and self-reflection only. These symbolic scores reflect planetary-line model weights rather than probabilities, and don’t predict income, relationships or safety. Check real costs, visas and local conditions before moving.</p>
      <section className="cc-pairs" aria-labelledby="cc-pairs-heading">
        <div className="cc-pairs__head">
          <h2 id="cc-pairs-heading">Explore city pairs</h2>
          <p>Read side-by-side clock and line notes for two relocation pairs, or inspect their Chapter IV sample tables.</p>
        </div>
        <div className="cc-pairs__list">
          {CITY_PAIRS.map((pair) => (
            <div key={pair.slug} className="cc-pair-item">
              <a className="cc-pair-item__title" href={`${pair.path}/`}>{pair.h1}</a>
              <p className="cc-pair-item__meta">{pair.pairLinkSummary}</p>
              <a className="cc-pair-item__sample" href={`/sample-report/#${pair.sampleAnchor}`}>
                Preview {pair.breadcrumbLabel} sample chapter
              </a>
            </div>
          ))}
        </div>
      </section>
      <section className="cc-city-guides" aria-labelledby="cc-city-guides-heading">
        <div className="cc-city-guides__head">
          <h2 id="cc-city-guides-heading">Explore 10 city relocation guides</h2>
          <p>Check three planetary lines in a sample UTC window and everyday travel tradeoffs before comparing two destinations.</p>
        </div>
        <ul className="cc-city-guides__list">
          {CITY_GUIDES.map(({ city, path }) => (
            <li key={path}>
              <a className="cc-city-guide-link" href={`${path}/`}>
                <span className="cc-city-guide-link__name">{city.name}</span>
                <span className="cc-city-guide-link__country">{city.country}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section className="cc-offer">
        <div>
          <p className="cc-offer-kicker">{offer.badgeLabel}</p>
          <h2>Compare two places or explore your full map?</h2>
          <p>Two-city comparisons across all four axes and 48 line distances are always free. The Personal report ranks all 291 atlas cities worldwide, includes detailed line interpretations, and formats a printable monograph via Print / Save as PDF. {offer.reenterNote}</p>
          <button type="button" className="inline-action" onClick={() => document.getElementById('cc-A')?.focus()}>Keep comparing for free</button>
        </div>
        <div className="cc-links">
          <a className="btn btn--brass" href={offer.ctaHref}>{offer.ctaLabel}</a>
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
