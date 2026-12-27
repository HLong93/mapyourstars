import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Compass,
  FileText,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { BirthInput, DeltaMinutes, TimezoneResolution } from '../engine/types';
import { formatUtcOffset } from '../engine';
import { CELEBRITY_PRESETS, PRESET_DISCLAIMER } from '../data/celebrityPresets';
import { getCheckoutConfig, getPricingTiers } from '../lib/checkout';
import { BirthplaceSearch, type SelectedBirthplace } from './BirthplaceSearch';
import type { AppRoute } from './TopBar';

export type ChapterIntentId =
  | 'fresh-start'
  | 'love'
  | 'career'
  | 'abundance'
  | 'past-city';

export interface AssemblyStats {
  lineCount: number;
  paranCount: number;
  powerCount: number;
  cautionCount: number;
  utcIso: string;
}

interface ArrivalHeroProps {
  birthInput: BirthInput;
  onChangeBirthInput: (next: BirthInput) => void;
  activePresetId: string | null;
  onSelectPreset: (presetId: string) => void;
  timezone: TimezoneResolution;
  preferEarlierDst: boolean;
  onChangePreferEarlierDst: (preferEarlier: boolean) => void;
  deltaMinutes: DeltaMinutes;
  onToggleUnsureTime: () => void;
  onEnterStudio: () => void;
  onNavigate: (route: AppRoute) => void;
  onOpenUnlock: () => void;
  selectedIntent?: ChapterIntentId | null;
  onSelectIntent?: (intent: ChapterIntentId) => void;
  isUsingPersonalForm?: boolean;
  isAssembling?: boolean;
  assemblyStats?: AssemblyStats;
}

const CHAPTER_INTENTS: { id: ChapterIntentId; label: string }[] = [
  { id: 'fresh-start', label: 'Fresh Start' },
  { id: 'love', label: 'Love & Magnetism' },
  { id: 'career', label: 'Career Surge' },
  { id: 'abundance', label: 'Abundance' },
  { id: 'past-city', label: 'Test a Past City' },
];

const ANGLE_GUIDE = [
  {
    code: 'MC',
    name: 'Midheaven',
    stroke: 'Solid meridian',
    dash: undefined,
    meaning:
      'Where a planet stood directly overhead at your birth. Felt through public work, ambition, visible craft, and civic momentum.',
  },
  {
    code: 'IC',
    name: 'Imum Coeli',
    stroke: 'Dotted meridian',
    dash: '2.5 3',
    meaning:
      'The opposite lower meridian beneath the earth. Resonates with sanctuary, roots, family rhythm, and restorative private space.',
  },
  {
    code: 'ASC',
    name: 'Ascendant',
    stroke: 'Long-dash horizon',
    dash: '7 3.5',
    meaning:
      'The eastern curve where a body was rising. Colors personal presence, vitality, first impressions, and how naturally a city fits your stride.',
  },
  {
    code: 'DSC',
    name: 'Descendant',
    stroke: 'Dash-dot horizon',
    dash: '8 3 2 3',
    meaning:
      'The western horizon where a body was setting. Illuminates partnership, creative collaborators, hospitality, and mirror encounters.',
  },
];

function formatAssemblyUtc(iso: string): string {
  if (!iso) return 'UTC resolved';
  return `${iso.slice(0, 16).replace('T', ' ')} UTC`;
}

export function ArrivalHero({
  birthInput,
  onChangeBirthInput,
  activePresetId,
  onSelectPreset,
  timezone,
  preferEarlierDst,
  onChangePreferEarlierDst,
  deltaMinutes,
  onToggleUnsureTime,
  onEnterStudio,
  onNavigate,
  onOpenUnlock,
  selectedIntent,
  onSelectIntent,
  isUsingPersonalForm,
  isAssembling = false,
  assemblyStats,
}: ArrivalHeroProps) {
  const [localIntent, setLocalIntent] = useState<ChapterIntentId | null>(null);
  const [dateFocused, setDateFocused] = useState(false);
  const [timeFocused, setTimeFocused] = useState(false);
  const [missingField, setMissingField] = useState<'date' | 'time' | 'city' | null>(null);
  const [gentlePrompt, setGentlePrompt] = useState<string | null>(null);
  const [assemblyStage, setAssemblyStage] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const dateInputRef = useRef<HTMLInputElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);
  const birthplaceInputRef = useRef<HTMLInputElement>(null);

  const activeIntent = selectedIntent !== undefined ? selectedIntent : localIntent;

  const handleIntentClick = (intent: ChapterIntentId) => {
    setLocalIntent(intent);
    onSelectIntent?.(intent);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  // Honest 1.8s VSOP87 Celestial Assembly reveal progression (instant-complete under reduced motion)
  useEffect(() => {
    if (!isAssembling) {
      setAssemblyStage(0);
      return;
    }
    if (prefersReducedMotion) {
      setAssemblyStage(3);
      return;
    }
    setAssemblyStage(1);
    const t2 = window.setTimeout(() => setAssemblyStage(2), 540);
    const t3 = window.setTimeout(() => setAssemblyStage(3), 1120);
    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isAssembling, prefersReducedMotion]);

  const pricing = useMemo(() => {
    const cfg = getCheckoutConfig();
    return getPricingTiers(cfg.priceVariant);
  }, []);

  const personalTier = pricing[0];
  const couplesTier = pricing[1];

  const isUnsureTime =
    deltaMinutes === 15 || deltaMinutes === 30 || deltaMinutes === 'unknown';

  const activePreset = useMemo(
    () =>
      activePresetId
        ? CELEBRITY_PRESETS.find((p) => p.id === activePresetId) ?? null
        : null,
    [activePresetId],
  );

  // Never pre-fill Taylor Swift's city when personal form is active or city is blank
  const showEmptyPlaceholders =
    Boolean(isUsingPersonalForm) ||
    (!birthInput.birthDate?.trim() && !birthInput.city?.trim());

  const hasCity = Boolean(birthInput.city?.trim());
  const birthplaceValue: SelectedBirthplace = {
    name: hasCity ? birthInput.city! : '',
    country: hasCity ? birthInput.country || '' : '',
    lat: birthInput.lat ?? 0,
    lon: birthInput.lon ?? 0,
    tz: birthInput.tz || 'UTC',
  };

  const handleResetToPersonalForm = () => {
    setGentlePrompt(null);
    setMissingField(null);
    onChangeBirthInput({
      birthDate: '',
      birthTime: '',
      city: '',
      country: '',
      lat: undefined,
      lon: undefined,
      tz: 'UTC',
    });
    window.setTimeout(() => {
      setDateFocused(true);
      dateInputRef.current?.focus();
    }, 0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAssembling) return;

    const hasDate = Boolean(birthInput.birthDate?.trim());
    const hasTime = Boolean(birthInput.birthTime?.trim());
    const hasPlace = Boolean(birthInput.city?.trim());

    if (!hasDate) {
      setMissingField('date');
      setGentlePrompt(
        'Enter your birth date to map your sky — or choose a documented archive sky below.',
      );
      setDateFocused(true);
      window.setTimeout(() => dateInputRef.current?.focus(), 0);
      return;
    }

    if (!hasTime) {
      setMissingField('time');
      setGentlePrompt(
        'Add your birth time (or tap ±15m if approximate) — or explore a documented sky below.',
      );
      setTimeFocused(true);
      window.setTimeout(() => timeInputRef.current?.focus(), 0);
      return;
    }

    if (!hasPlace) {
      setMissingField('city');
      setGentlePrompt(
        'Choose your birth city from the list so we can lock your exact horizon and timezone.',
      );
      birthplaceInputRef.current?.focus();
      return;
    }

    setMissingField(null);
    setGentlePrompt(null);
    onEnterStudio();
  };

  const scrollToStory = () => {
    const el = document.getElementById('arrival-story');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const resolvedAssemblyStats = useMemo<AssemblyStats>(
    () => ({
      lineCount: assemblyStats?.lineCount ?? 48,
      paranCount: assemblyStats?.paranCount ?? 0,
      powerCount: assemblyStats?.powerCount ?? 12,
      cautionCount: assemblyStats?.cautionCount ?? 5,
      utcIso: assemblyStats?.utcIso || timezone.utcIso,
    }),
    [assemblyStats, timezone.utcIso],
  );

  const assemblySteps = useMemo(
    () => [
      `Locking natal ephemeris · ${formatAssemblyUtc(resolvedAssemblyStats.utcIso)}`,
      `Engraving ${resolvedAssemblyStats.lineCount} planetary horizons & ${resolvedAssemblyStats.paranCount} latitude parans`,
      `Locating ${resolvedAssemblyStats.powerCount} power sanctuaries & ${resolvedAssemblyStats.cautionCount} crucible zones`,
    ],
    [resolvedAssemblyStats],
  );

  return (
    <>
      <section className="arrival-hero-stage" aria-label="Celestial Atlas Arrival">
        <div className="arrival-hero__veil" aria-hidden="true" />
        <div className="arrival-hero__bottom-fade" aria-hidden="true" />

        {/* Mobile transparent viewing window exposing the persistent 3D Earth above the headline */}
        <div className="arrival-hero__mobile-window" aria-hidden="true" />

        {/* Floating editorial column on left while cloud-veiled 3D Earth + astrolabe ring dominate right 65%+ */}
        <div className="arrival-hero__foreground">
          <div className="arrival-hero__column" style={{ position: 'relative' }}>
            <h1
              className="arrival-hero__headline"
              style={{ fontSize: 'clamp(2.15rem, 3.45vw, 3.55rem)' }}
            >
              Some cities drain you. Others feel like remembering yourself.
            </h1>
            <p className="arrival-hero__subtitle">
              Map the exact places where love softens, your work catches fire, and your nervous
              system finally exhales—computed from the sky at the minute you were born.
            </p>

            {/* 1-Tap Chapter Intent Selector */}
            <div
              className="arrival-intent"
              role="group"
              aria-labelledby="arrival-intent-label"
              style={{ marginBottom: '12px' }}
            >
              <span
                id="arrival-intent-label"
                className="arrival-intent__label"
                style={{
                  display: 'block',
                  fontSize: '11.5px',
                  fontWeight: 500,
                  color: 'var(--ink-muted)',
                  marginBottom: '7px',
                  letterSpacing: '0.01em',
                }}
              >
                What chapter are you standing at?
              </span>
              <div
                className="arrival-intent__pills"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px',
                }}
              >
                {CHAPTER_INTENTS.map((item) => {
                  const selected = activeIntent === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`arrival-intent-pill ${
                        selected ? 'arrival-intent-pill--active' : ''
                      }`}
                      aria-pressed={selected}
                      onClick={() => handleIntentClick(item.id)}
                      style={{
                        height: '27px',
                        padding: '0 10px',
                        borderRadius: '999px',
                        border: `1px solid ${
                          selected ? 'var(--brass)' : 'var(--border-brass)'
                        }`,
                        background: selected ? 'var(--bg-active)' : 'transparent',
                        color: selected ? 'var(--brass-bright, var(--brass))' : 'var(--ink-secondary)',
                        fontSize: '11.5px',
                        fontWeight: selected ? 600 : 400,
                        whiteSpace: 'nowrap',
                        transition:
                          'border-color 160ms var(--ease-luxury), background-color 160ms var(--ease-luxury), color 160ms var(--ease-luxury)',
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <form
              className="arrival-form"
              onSubmit={handleSubmit}
              noValidate
              aria-label="Birth chart entry"
            >
              {activePreset && !isUsingPersonalForm && (
                <div
                  className="arrival-archive-badge"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    fontSize: '12px',
                    color: 'var(--ink-muted)',
                  }}
                >
                  <span>
                    Documented sky:{' '}
                    <strong style={{ color: 'var(--brass)', fontWeight: 500 }}>
                      {activePreset.name}
                    </strong>
                  </span>
                  <button
                    type="button"
                    className="inline-action arrival-archive-badge__reset"
                    onClick={handleResetToPersonalForm}
                  >
                    Enter my own sky
                  </button>
                </div>
              )}

              <div className="arrival-form__row">
                <div className="field">
                  <div className="field__head">
                    <label className="field__label" htmlFor="arrival-birth-date">
                      Birth date
                    </label>
                  </div>
                  <input
                    ref={dateInputRef}
                    id="arrival-birth-date"
                    type={dateFocused || Boolean(birthInput.birthDate) ? 'date' : 'text'}
                    className="obs-input mono tabular"
                    placeholder="Your birth date"
                    aria-invalid={missingField === 'date' || undefined}
                    style={
                      missingField === 'date'
                        ? { borderBottomColor: 'var(--tone-sensitive)' }
                        : undefined
                    }
                    value={birthInput.birthDate}
                    onFocus={() => setDateFocused(true)}
                    onBlur={() => setDateFocused(false)}
                    onChange={(e) => {
                      setMissingField(null);
                      setGentlePrompt(null);
                      onChangeBirthInput({
                        ...birthInput,
                        birthDate: e.target.value,
                      });
                    }}
                  />
                </div>

                <div className="field">
                  <div className="field__head">
                    <label className="field__label" htmlFor="arrival-birth-time">
                      Birth time
                    </label>
                    <button
                      type="button"
                      className={`unsure-toggle ${isUnsureTime ? 'unsure-toggle--active' : ''}`}
                      aria-pressed={isUnsureTime}
                      onClick={onToggleUnsureTime}
                      title="Toggle ±15 minute birth-time uncertainty bands"
                    >
                      <Clock size={11} aria-hidden="true" />
                      <span>±15m</span>
                    </button>
                  </div>
                  <input
                    ref={timeInputRef}
                    id="arrival-birth-time"
                    type={timeFocused || Boolean(birthInput.birthTime) ? 'time' : 'text'}
                    className="obs-input mono tabular"
                    placeholder="Birth time"
                    aria-invalid={missingField === 'time' || undefined}
                    style={
                      missingField === 'time'
                        ? { borderBottomColor: 'var(--tone-sensitive)' }
                        : undefined
                    }
                    value={birthInput.birthTime}
                    onFocus={() => setTimeFocused(true)}
                    onBlur={() => setTimeFocused(false)}
                    onChange={(e) => {
                      setMissingField(null);
                      setGentlePrompt(null);
                      onChangeBirthInput({
                        ...birthInput,
                        birthTime: e.target.value,
                      });
                    }}
                  />
                </div>
              </div>

              <BirthplaceSearch
                idPrefix="arrival"
                label="Birthplace"
                value={birthplaceValue}
                placeholder="Type your birth city…"
                inputRef={birthplaceInputRef}
                invalid={missingField === 'city'}
                compact
                showCoordsMeta={!showEmptyPlaceholders || hasCity}
                onSelect={(place) => {
                  setMissingField(null);
                  setGentlePrompt(null);
                  onChangeBirthInput({
                    ...birthInput,
                    city: place.name,
                    country: place.country,
                    lat: place.lat,
                    lon: place.lon,
                    tz: place.tz,
                  });
                }}
              />

              {gentlePrompt && (
                <div
                  className="arrival-tz-notice arrival-form__prompt"
                  role="alert"
                  style={{
                    borderLeftColor: 'var(--brass)',
                  }}
                >
                  <span>{gentlePrompt}</span>
                </div>
              )}

              {birthInput.birthDate && timezone.isDstAmbiguous && timezone.ambiguousOffsetsMinutes && (
                <div className="arrival-tz-notice" role="status">
                  <span>Daylight Saving overlap detected — choose which local hour occurred:</span>
                  <div className="arrival-tz-notice__actions">
                    <button
                      type="button"
                      className={`pill-btn ${preferEarlierDst ? 'pill-btn--active' : ''}`}
                      onClick={() => onChangePreferEarlierDst(true)}
                    >
                      Earlier ({formatUtcOffset(timezone.ambiguousOffsetsMinutes[0])})
                    </button>
                    <button
                      type="button"
                      className={`pill-btn ${!preferEarlierDst ? 'pill-btn--active' : ''}`}
                      onClick={() => onChangePreferEarlierDst(false)}
                    >
                      Later ({formatUtcOffset(timezone.ambiguousOffsetsMinutes[1])})
                    </button>
                  </div>
                </div>
              )}

              {birthInput.birthDate && timezone.isPre1970 && (
                <div className="arrival-tz-notice" role="status">
                  <span>
                    Pre-1970 archive date: historical timezone offset approximated from{' '}
                    <span className="mono">{birthInput.tz}</span> (
                    <span className="mono">{formatUtcOffset(timezone.offsetMinutes)}</span>).
                  </span>
                </div>
              )}

              <div className="arrival-form__cta-row">
                <button
                  type="submit"
                  className="btn btn--brass btn--hero"
                  disabled={isAssembling}
                >
                  <span>Reveal My World</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
                <p
                  className="arrival-form__trust"
                  style={{
                    margin: '10px 0 0',
                    fontSize: '11.5px',
                    lineHeight: 1.45,
                    color: 'var(--ink-muted)',
                  }}
                >
                  Free to explore · Private in your browser · Real VSOP87 astronomy · Zero
                  subscriptions
                </p>
              </div>
            </form>

            {/* Quiet Secondary Archive Sky Bookmarks */}
            <div className="arrival-stories" aria-label="Documented archive skies">
              <div className="arrival-stories__row">
                <span className="arrival-stories__prefix">Or explore a documented sky:</span>
                <div className="arrival-stories__links" style={{ flexWrap: 'wrap' }}>
                  {CELEBRITY_PRESETS.map((preset, idx) => {
                    const selected = activePresetId === preset.id;
                    return (
                      <Fragment key={preset.id}>
                        {idx > 0 && (
                          <span className="arrival-stories__sep" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <button
                          type="button"
                          className={`story-link ${selected ? 'story-link--active' : ''}`}
                          aria-pressed={selected}
                          onClick={() => {
                            setGentlePrompt(null);
                            setMissingField(null);
                            onSelectPreset(preset.id);
                          }}
                        >
                          {preset.name}
                        </button>
                      </Fragment>
                    );
                  })}
                </div>
              </div>
              {activePreset && (
                <p className="arrival-stories__note">
                  {activePreset.storyNote || `${activePreset.role} · ${PRESET_DISCLAIMER}`}
                </p>
              )}
            </div>

            {/* Honest 1.8s VSOP87 Celestial Assembly Telemetry Veil */}
            {isAssembling && (
              <div
                className="arrival-assembly-veil"
                role="status"
                aria-live="polite"
                aria-label="Assembling your natal atlas"
                style={{
                  position: 'absolute',
                  inset: '-14px',
                  zIndex: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: '18px',
                  padding: '28px 26px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-panel-solid)',
                  backgroundImage: 'var(--surface-sheen)',
                  border: '1px solid var(--border-brass-strong)',
                  boxShadow: 'var(--shadow-float), var(--glass-specular-strong)',
                  backdropFilter: 'blur(22px)',
                  WebkitBackdropFilter: 'blur(22px)',
                }}
              >
                <div
                  className="arrival-assembly-veil__head"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    paddingBottom: '12px',
                    borderBottom: '1px solid var(--border-hairline)',
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <Sparkles size={14} className="accent-icon" aria-hidden="true" />
                    <span
                      className="mono"
                      style={{
                        fontSize: '11px',
                        letterSpacing: '0.12em',
                        textTransform: 'uppercase',
                        color: 'var(--brass)',
                      }}
                    >
                      VSOP87 Celestial Assembly
                    </span>
                  </div>
                  <span
                    className="mono tabular"
                    style={{ fontSize: '11px', color: 'var(--ink-muted)' }}
                  >
                    0{Math.min(3, Math.max(1, assemblyStage))} / 03
                  </span>
                </div>

                <ol
                  className="arrival-assembly-veil__steps"
                  style={{
                    listStyle: 'none',
                    margin: 0,
                    padding: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '13px',
                  }}
                >
                  {assemblySteps.map((line, index) => {
                    const stepNum = index + 1;
                    const done = assemblyStage > stepNum || (prefersReducedMotion && stepNum <= 3);
                    const active = assemblyStage === stepNum;
                    const visible = assemblyStage >= stepNum;
                    return (
                      <li
                        key={line}
                        className={`arrival-assembly-veil__step ${
                          done
                            ? 'arrival-assembly-veil__step--done'
                            : active
                              ? 'arrival-assembly-veil__step--active'
                              : ''
                        }`}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '10px',
                          opacity: visible ? 1 : 0.28,
                          transform: visible ? 'translateY(0)' : 'translateY(4px)',
                          transition: prefersReducedMotion
                            ? 'none'
                            : 'opacity 320ms var(--ease-luxury), transform 320ms var(--ease-luxury)',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: '18px',
                            height: '18px',
                            marginTop: '1px',
                            borderRadius: '999px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            border: `1px solid ${
                              visible ? 'var(--brass)' : 'var(--border-hairline)'
                            }`,
                            background: done ? 'var(--bg-active)' : 'transparent',
                            color: 'var(--brass)',
                            fontSize: '10px',
                          }}
                        >
                          {done ? <Check size={11} /> : stepNum}
                        </span>
                        <span
                          className="mono tabular"
                          style={{
                            fontSize: '12.5px',
                            lineHeight: 1.5,
                            color: visible ? 'var(--ink-primary)' : 'var(--ink-muted)',
                          }}
                        >
                          {line}
                        </span>
                      </li>
                    );
                  })}
                </ol>

                <div
                  className="arrival-assembly-veil__progress"
                  aria-hidden="true"
                  style={{
                    width: '100%',
                    height: '2px',
                    borderRadius: '99px',
                    background: 'var(--border-hairline)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    className="arrival-assembly-veil__bar"
                    style={{
                      height: '100%',
                      width: `${
                        prefersReducedMotion
                          ? 100
                          : assemblyStage >= 3
                            ? 100
                            : assemblyStage === 2
                              ? 68
                              : 34
                      }%`,
                      background: 'var(--brass)',
                      transition: prefersReducedMotion
                        ? 'none'
                        : 'width 540ms var(--ease-luxury)',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="arrival-scroll-cue"
            onClick={scrollToStory}
            aria-label="Scroll to read how the atlas works"
          >
            <span>How the atlas works</span>
            <ChevronDown size={15} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Below-the-Fold Monograph over solid Cosmos / Atelier backdrop */}
      <div id="arrival-story" className="arrival-editorial-backdrop">
        <div className="arrival-editorial">
          {/* Section 1: Four Angles Visual Guide */}
          <section className="editorial-band" aria-labelledby="story-angles-heading">
            <div className="editorial-band__split">
              <div className="editorial-band__lead">
                <h2 id="story-angles-heading" className="editorial-h2">
                  Four celestial angles, engraved across one Earth
                </h2>
                <p className="editorial-p">
                  At the exact minute you were born, every planet was either culminating overhead,
                  resting beneath the earth, rising on the eastern horizon, or setting in the west
                  somewhere on the globe. Connecting those points produces 48 planetary lines
                  across 12 celestial bodies, including Chiron and the True North Node.
                </p>

                {/* Authored Precision SVG Celestial Horizon & Meridian Diagram (540x250 — >=44px side margins, ZERO clipping) */}
                <figure className="angles-diagram" aria-label="Celestial meridian and horizon diagram">
                  <svg viewBox="0 0 540 250" className="angles-diagram__svg" role="img">
                    {/* Outer celestial sphere */}
                    <circle
                      cx="270"
                      cy="125"
                      r="80"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity="0.26"
                      strokeWidth="1"
                    />
                    <ellipse
                      cx="270"
                      cy="125"
                      rx="80"
                      ry="26"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity="0.34"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    {/* Meridian vertical axis MC -> IC */}
                    <line
                      x1="270"
                      y1="32"
                      x2="270"
                      y2="125"
                      stroke="var(--brass)"
                      strokeWidth="1.8"
                    />
                    <line
                      x1="270"
                      y1="125"
                      x2="270"
                      y2="218"
                      stroke="var(--brass)"
                      strokeWidth="1.5"
                      strokeDasharray="2.5 3.5"
                    />
                    {/* Horizon east-west axis ASC -> DSC */}
                    <line
                      x1="158"
                      y1="125"
                      x2="270"
                      y2="125"
                      stroke="var(--tone-accent-b)"
                      strokeWidth="1.65"
                      strokeDasharray="7 3.5"
                    />
                    <line
                      x1="270"
                      y1="125"
                      x2="382"
                      y2="125"
                      stroke="var(--tone-accent-b)"
                      strokeWidth="1.55"
                      strokeDasharray="8 3 2 3"
                    />
                    {/* Center Earth node */}
                    <circle cx="270" cy="125" r="4.8" fill="var(--brass)" />
                    <circle
                      cx="270"
                      cy="125"
                      r="11"
                      fill="none"
                      stroke="var(--brass)"
                      strokeOpacity="0.42"
                      strokeWidth="1"
                    />
                    {/* Cardinal points */}
                    <circle cx="270" cy="45" r="3.4" fill="var(--brass)" />
                    <circle cx="270" cy="205" r="3.4" fill="var(--brass)" />
                    <circle cx="190" cy="125" r="3.4" fill="var(--tone-accent-b)" />
                    <circle cx="350" cy="125" r="3.4" fill="var(--tone-accent-b)" />

                    {/* Spacious Labels with >= 44px margin on every side */}
                    <text x="270" y="20" textAnchor="middle" className="angles-diagram__code">
                      MC · Midheaven
                    </text>
                    <text x="270" y="238" textAnchor="middle" className="angles-diagram__code">
                      IC · Imum Coeli
                    </text>

                    <text x="144" y="119" textAnchor="end" className="angles-diagram__code">
                      ASC
                    </text>
                    <text x="144" y="135" textAnchor="end" className="angles-diagram__sub">
                      Eastern Horizon
                    </text>

                    <text x="396" y="119" textAnchor="start" className="angles-diagram__code">
                      DSC
                    </text>
                    <text x="396" y="135" textAnchor="start" className="angles-diagram__sub">
                      Western Horizon
                    </text>
                  </svg>
                </figure>
              </div>

              <div className="angles-ledger">
                {ANGLE_GUIDE.map((item) => (
                  <div key={item.code} className="angles-ledger__row">
                    <div className="angles-ledger__head">
                      <span className="angles-ledger__code mono">{item.code}</span>
                      <h3 className="angles-ledger__title">{item.name}</h3>
                      <span className="angles-ledger__stroke">
                        <svg width="34" height="8" viewBox="0 0 34 8" aria-hidden="true">
                          <line
                            x1="1"
                            y1="4"
                            x2="33"
                            y2="4"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeDasharray={item.dash}
                          />
                        </svg>
                        <span>{item.stroke}</span>
                      </span>
                    </div>
                    <p className="angles-ledger__body">{item.meaning}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Section 2: Birth-Time Sensitivity & My Life Map */}
          <section className="editorial-band" aria-labelledby="story-precision-heading">
            <div className="editorial-two-col">
              <article className="editorial-column">
                <h2 id="story-precision-heading" className="editorial-h2">
                  Honest about birth-time uncertainty
                </h2>
                <p className="editorial-p">
                  Earth rotates one full degree every four minutes. If a birth record is rounded by
                  fifteen minutes, planetary lines shift roughly 400 kilometers near the equator —
                  more than enough to move a city into or out of orb.
                </p>
                <p className="editorial-p">
                  Instead of pretending a rounded hospital timestamp is exact, MapYourStars includes
                  a live horological time scrubber (<span className="mono">-30m … +30m</span> and
                  full <span className="mono">24h</span> sweep) alongside uncertainty bands so you
                  can verify which destinations hold steady under small clock errors.
                </p>
              </article>

              <article className="editorial-column">
                <h2 className="editorial-h2">Verify your own history with My Life Map</h2>
                <p className="editorial-p">
                  Before choosing where to spend a sabbatical or next chapter, test the atlas
                  against places you already know intimately. Log cities where you have lived,
                  studied, or traveled inside your browser-only Life Map.
                </p>
                <p className="editorial-p">
                  MapYourStars connects your chapters with luminous Great-Circle arcs across the 3D
                  Earth and surfaces the exact planetary lines, paran latitude crossings, and
                  relocated rising sign active at each stop.
                </p>
              </article>
            </div>
          </section>

          {/* Section 3: Transparent Free vs Full Monograph Dossier Comparison */}
          <section className="editorial-band" aria-labelledby="story-pricing-heading">
            <div className="editorial-band__head">
              <h2 id="story-pricing-heading" className="editorial-h2">
                Generous free observatory. One honest monograph.
              </h2>
              <p className="editorial-p editorial-p--narrow">
                No recurring subscriptions, no email traps, and zero server uploads of your birth
                time. Explore the living 3D Earth studio across Cosmos, Orbit, and Atelier styles
                freely; commission your personalized 30-page monograph only when you want the full
                shortlist and avoidance map.
              </p>
            </div>

            <div className="pricing-ledger">
              <div className="pricing-ledger__col">
                <div className="pricing-ledger__top">
                  <h3 className="pricing-ledger__title">Interactive Observatory Studio</h3>
                  <div className="pricing-ledger__price-row">
                    <span className="pricing-ledger__amount tabular">$0</span>
                    <span className="pricing-ledger__cadence">no account needed</span>
                  </div>
                </div>
                <ul className="pricing-ledger__list">
                  <li>Three live 3D Earth styles (Cosmos, Orbit &amp; Atelier) + 2D World Atlas</li>
                  <li>All 48 planetary lines (including Chiron &amp; True North Node) &amp; Life Lenses</li>
                  <li>Click any city or spot on Earth for instant plain-English readings across 291 destinations</li>
                  <li>Live Relocated Nativity Wheel, Paran Crossings, Local Space &amp; 2026–2027 Transits</li>
                  <li>Top 3 power sanctuaries, 1 Crucible zone &amp; complete Past City Proof</li>
                  <li>My Life Map tracker, 2-city Constellation Radar &amp; 2–4 traveler Together sync</li>
                  <li>Export collectible 1080×1920 posters (Nocturne, Engraved Atlas &amp; Boarding Pass)</li>
                </ul>
                <button type="button" className="btn btn--brass" onClick={onEnterStudio}>
                  <Compass size={15} aria-hidden="true" />
                  <span>Reveal My World</span>
                </button>
              </div>

              <div className="pricing-ledger__col pricing-ledger__col--featured">
                <div className="pricing-ledger__top">
                  <h3 className="pricing-ledger__title">30-Page Illustrated Relocation Monograph</h3>
                  <div className="pricing-ledger__price-row">
                    <span className="pricing-ledger__amount tabular">
                      {personalTier.priceDisplay}
                    </span>
                    <span className="pricing-ledger__cadence">
                      one-time · Couples {couplesTier.priceDisplay} · 14-day refund guarantee
                    </span>
                  </div>
                </div>
                <ul className="pricing-ledger__list">
                  <li>Reveals all hidden power sanctuaries from rank #4 through #20 across 291 destinations</li>
                  <li>Complete Crucible &amp; Avoidance map (Saturn, Pluto &amp; Mars zones)</li>
                  <li>Personalized 2026–2027 month-by-month transit windows mapped to your top cities</li>
                  <li>Full Natal → Relocated house shifts &amp; 20-city birth-time stability verification</li>
                  <li>Optional Couples &amp; Shared Horizons Edition with top 20 joint destinations</li>
                </ul>
                <div className="pricing-ledger__actions">
                  <button type="button" className="btn btn--brass" onClick={onOpenUnlock}>
                    <span>Preview Monograph Edition</span>
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onNavigate('/sample-report')}
                  >
                    <FileText size={14} aria-hidden="true" />
                    <span>Read Sample Report</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Editorial Links & Colophon */}
          <footer className="arrival-footer">
            <div className="arrival-footer__links">
              <a
                href="/lines"
                className="arrival-footer__link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/lines' as AppRoute);
                }}
              >
                <Compass size={14} aria-hidden="true" />
                <span>48 Planetary Line Atlas</span>
              </a>
              <a
                href="/how-to-read-astrocartography-map"
                className="arrival-footer__link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/how-to-read-astrocartography-map');
                }}
              >
                <MapPin size={14} aria-hidden="true" />
                <span>How to Read an Astrocartography Map</span>
              </a>
              <a
                href="/sample-report"
                className="arrival-footer__link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/sample-report');
                }}
              >
                <FileText size={14} aria-hidden="true" />
                <span>Sample Relocation Report</span>
              </a>
              <a
                href="/methodology"
                className="arrival-footer__link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/methodology');
                }}
              >
                <ShieldCheck size={14} aria-hidden="true" />
                <span>VSOP87 Methodology &amp; Local Privacy</span>
              </a>
            </div>
            <p className="arrival-footer__disclaimer">
              MapYourStars computes locational astronomy deterministically in your browser for
              personal reflection, travel inspiration, and cultural exploration. It is not medical,
              financial, legal, or relocation advice.
            </p>
          </footer>
        </div>
      </div>
    </>
  );
}
