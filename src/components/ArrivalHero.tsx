import { Fragment, useMemo } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Compass,
  FileText,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type { BirthInput, DeltaMinutes, TimezoneResolution } from '../engine/types';
import { formatUtcOffset } from '../engine';
import { CELEBRITY_PRESETS, PRESET_DISCLAIMER } from '../data/celebrityPresets';
import { getCheckoutConfig, getPricingTiers } from '../lib/checkout';
import { BirthplaceSearch, type SelectedBirthplace } from './BirthplaceSearch';
import type { AppRoute } from './TopBar';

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
}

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

function shortPresetLabel(preset: (typeof CELEBRITY_PRESETS)[number]): string {
  if (preset.id === 'albert-einstein') return 'Einstein';
  if (preset.id === 'princess-diana') return 'Diana';
  return preset.name;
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
}: ArrivalHeroProps) {
  const pricing = useMemo(() => {
    const cfg = getCheckoutConfig();
    return getPricingTiers(cfg.priceVariant);
  }, []);

  const personalTier = pricing[0];
  const couplesTier = pricing[1];

  const isUnsureTime =
    deltaMinutes === 15 || deltaMinutes === 30 || deltaMinutes === 'unknown';

  const birthplaceValue: SelectedBirthplace = {
    name: birthInput.city || 'Reading, PA',
    country: birthInput.country || 'United States',
    lat: birthInput.lat ?? 40.3356,
    lon: birthInput.lon ?? -75.9269,
    tz: birthInput.tz,
  };

  const activePreset = useMemo(
    () =>
      activePresetId
        ? CELEBRITY_PRESETS.find((p) => p.id === activePresetId) ?? null
        : null,
    [activePresetId],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onEnterStudio();
  };

  const scrollToStory = () => {
    const el = document.getElementById('arrival-story');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <section className="arrival-hero-stage" aria-label="Celestial Atlas Arrival">
        <div className="arrival-hero__veil" aria-hidden="true" />
        <div className="arrival-hero__bottom-fade" aria-hidden="true" />

        {/* Mobile transparent viewing window exposing the persistent 3D Earth above the headline */}
        <div className="arrival-hero__mobile-window" aria-hidden="true" />

        {/* Floating editorial column on left while cloud-veiled 3D Earth + astrolabe ring dominate right 65%+ */}
        <div className="arrival-hero__foreground">
          <div className="arrival-hero__column">
            <h1 className="arrival-hero__headline">
              Where on Earth do your stars come alive?
            </h1>
            <p className="arrival-hero__subtitle">
              Trace forty planetary lines, relocated rising signs, and paran crossings across a
              living 3D Earth — computed privately in your browser with VSOP87 astronomy.
            </p>

            <form className="arrival-form" onSubmit={handleSubmit} aria-label="Birth chart entry">
              <div className="arrival-form__row">
                <div className="field">
                  <div className="field__head">
                    <label className="field__label" htmlFor="arrival-birth-date">
                      Birth date
                    </label>
                  </div>
                  <input
                    id="arrival-birth-date"
                    type="date"
                    className="obs-input mono tabular"
                    value={birthInput.birthDate}
                    onChange={(e) =>
                      onChangeBirthInput({
                        ...birthInput,
                        birthDate: e.target.value,
                      })
                    }
                    required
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
                    id="arrival-birth-time"
                    type="time"
                    className="obs-input mono tabular"
                    value={birthInput.birthTime}
                    onChange={(e) =>
                      onChangeBirthInput({
                        ...birthInput,
                        birthTime: e.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>

              <BirthplaceSearch
                idPrefix="arrival"
                label="Birthplace"
                value={birthplaceValue}
                compact
                onSelect={(place) =>
                  onChangeBirthInput({
                    ...birthInput,
                    city: place.name,
                    country: place.country,
                    lat: place.lat,
                    lon: place.lon,
                    tz: place.tz,
                  })
                }
              />

              {timezone.isDstAmbiguous && timezone.ambiguousOffsetsMinutes && (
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

              {timezone.isPre1970 && (
                <div className="arrival-tz-notice" role="status">
                  <span>
                    Pre-1970 archive date: historical timezone offset approximated from{' '}
                    <span className="mono">{birthInput.tz}</span> (
                    <span className="mono">{formatUtcOffset(timezone.offsetMinutes)}</span>).
                  </span>
                </div>
              )}

              <div className="arrival-form__cta-row">
                <button type="submit" className="btn btn--brass btn--hero">
                  <span>Enter Your Atlas</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </form>

            {/* Quiet Editorial Text-Link Row — ZERO bordered pill clutter */}
            <div className="arrival-stories" aria-label="Documented archive skies">
              <div className="arrival-stories__row">
                <span className="arrival-stories__prefix">Or explore —</span>
                <div className="arrival-stories__links">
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
                          onClick={() => onSelectPreset(preset.id)}
                        >
                          {shortPresetLabel(preset)}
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
                  somewhere on the globe. Connecting those points produces forty locational curves.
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
                freely; commission your personalized 24-page monograph only when you want the full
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
                  <li>All 40 razor-fine planetary lines, silk Life Lenses &amp; upright badges</li>
                  <li>Click any city or spot on Earth for instant plain-English readings</li>
                  <li>Live Relocated Nativity Wheel, Paran Crossings, Local Space &amp; 2027 Transits</li>
                  <li>Top 3 power cities, 1 Shadow/Caution city &amp; complete Birthplace Reading</li>
                  <li>My Life Map tracker, 2-city Constellation Radar &amp; 2–4 traveler Together sync</li>
                  <li>Export three collectible 1080×1920 posters (Nocturne, Engraved Atlas, Boarding Pass)</li>
                </ul>
                <button type="button" className="btn btn--brass" onClick={onEnterStudio}>
                  <Compass size={15} aria-hidden="true" />
                  <span>Enter Your Atlas</span>
                </button>
              </div>

              <div className="pricing-ledger__col pricing-ledger__col--featured">
                <div className="pricing-ledger__top">
                  <h3 className="pricing-ledger__title">24-Page Illustrated Relocation Monograph</h3>
                  <div className="pricing-ledger__price-row">
                    <span className="pricing-ledger__amount tabular">
                      {personalTier.priceDisplay}
                    </span>
                    <span className="pricing-ledger__cadence">
                      one-time · Couples {couplesTier.priceDisplay} · 7-day refund guarantee
                    </span>
                  </div>
                </div>
                <ul className="pricing-ledger__list">
                  <li>Reveals all hidden power cities from rank #4 through #20 across 291 destinations</li>
                  <li>Complete Shadow &amp; Caution avoidance map (Saturn, Pluto &amp; Mars zones)</li>
                  <li>Personalized 2026–2027 outer-planet timing windows mapped to your top cities</li>
                  <li>Full 5-dimension orb breakdown &amp; 20-city birth-time stability verification</li>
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
