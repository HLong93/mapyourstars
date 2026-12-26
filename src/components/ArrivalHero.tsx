import { useMemo, type ReactNode } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Compass,
  FileText,
  Globe,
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
  globeSlot: ReactNode;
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
      'Where a planet stood directly overhead at your birth. Often felt through public work, ambition, visible craft, and civic momentum.',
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

export function ArrivalHero({
  globeSlot,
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

  const isUnsureTime = deltaMinutes === 15 || deltaMinutes === 30 || deltaMinutes === 'unknown';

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
      <section className="arrival-hero-stage" aria-label="Interactive 3D Celestial Globe">
        <div className="arrival-hero__globe-bg">{globeSlot}</div>
        <div className="arrival-hero__veil" aria-hidden="true" />
        <div className="arrival-hero__bottom-fade" aria-hidden="true" />

        {/* Foreground sculptural editorial overlay sitting on top of the live 3D globe */}
        <div className="arrival-hero__foreground">
        <div className="arrival-hero__column">
          <h1 className="arrival-hero__headline">
            The world has places that remember your sky.
          </h1>
          <p className="arrival-hero__subtitle">
            Trace forty planetary lines, relocated rising signs, and paran crossings across a live
            3D Earth computed locally with VSOP87 astronomy.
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
                    className={`unsure-chip ${isUnsureTime ? 'unsure-chip--active' : ''}`}
                    aria-pressed={isUnsureTime}
                    onClick={onToggleUnsureTime}
                    title="Enable ±15 minute sensitivity verification bands"
                  >
                    <Clock size={11} aria-hidden="true" />
                    <span className="unsure-chip__full">Unsure (±15m)</span>
                    <span className="unsure-chip__short">±15m</span>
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
                <Globe size={16} aria-hidden="true" />
                <span>Draw My 3D Globe</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </form>

          <div className="arrival-stories" aria-label="Modern archive stories">
            <span className="arrival-stories__label">Explore a documented sky</span>
            <div className="arrival-stories__list">
              {CELEBRITY_PRESETS.map((preset) => {
                const selected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`story-chip ${selected ? 'story-chip--active' : ''}`}
                    aria-pressed={selected}
                    onClick={() => onSelectPreset(preset.id)}
                  >
                    <span>{preset.name}</span>
                  </button>
                );
              })}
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
          aria-label="Scroll to read how the observatory works"
        >
          <span>How the atlas works</span>
          <ChevronDown size={15} aria-hidden="true" />
        </button>
      </div>
      </section>

      {/* Below-the-fold Editorial Monograph */}
      <div id="arrival-story" className="arrival-editorial">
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

              {/* Authored Precision SVG Celestial Horizon & Meridian Diagram */}
              <figure className="angles-diagram" aria-label="Celestial meridian and horizon diagram">
                <svg viewBox="0 0 420 230" className="angles-diagram__svg" role="img">
                  {/* Outer celestial sphere */}
                  <circle
                    cx="210"
                    cy="115"
                    r="86"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.26"
                    strokeWidth="1"
                  />
                  <ellipse
                    cx="210"
                    cy="115"
                    rx="86"
                    ry="28"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.34"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  {/* Meridian vertical axis MC -> IC */}
                  <line
                    x1="210"
                    y1="19"
                    x2="210"
                    y2="115"
                    stroke="var(--brass)"
                    strokeWidth="1.9"
                  />
                  <line
                    x1="210"
                    y1="115"
                    x2="210"
                    y2="211"
                    stroke="var(--brass)"
                    strokeWidth="1.6"
                    strokeDasharray="2.5 3.5"
                  />
                  {/* Horizon east-west axis ASC -> DSC */}
                  <line
                    x1="82"
                    y1="115"
                    x2="210"
                    y2="115"
                    stroke="var(--tone-accent-b)"
                    strokeWidth="1.7"
                    strokeDasharray="7 3.5"
                  />
                  <line
                    x1="210"
                    y1="115"
                    x2="338"
                    y2="115"
                    stroke="var(--tone-accent-b)"
                    strokeWidth="1.6"
                    strokeDasharray="8 3 2 3"
                  />
                  {/* Center Earth node */}
                  <circle cx="210" cy="115" r="5" fill="var(--brass)" />
                  <circle
                    cx="210"
                    cy="115"
                    r="11"
                    fill="none"
                    stroke="var(--brass)"
                    strokeOpacity="0.45"
                    strokeWidth="1"
                  />
                  {/* Cardinal points */}
                  <circle cx="210" cy="29" r="3.5" fill="var(--brass)" />
                  <circle cx="210" cy="201" r="3.5" fill="var(--brass)" />
                  <circle cx="124" cy="115" r="3.5" fill="var(--tone-accent-b)" />
                  <circle cx="296" cy="115" r="3.5" fill="var(--tone-accent-b)" />

                  {/* Labels */}
                  <text x="222" y="27" className="angles-diagram__code">
                    MC · Midheaven
                  </text>
                  <text x="222" y="210" className="angles-diagram__code">
                    IC · Imum Coeli
                  </text>
                  <text x="22" y="108" className="angles-diagram__code">
                    ASC
                  </text>
                  <text x="22" y="124" className="angles-diagram__sub">
                    Eastern Horizon
                  </text>
                  <text x="346" y="108" className="angles-diagram__code">
                    DSC
                  </text>
                  <text x="346" y="124" className="angles-diagram__sub">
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
                          strokeWidth="1.6"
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
                fifteen minutes, planetary lines shift roughly 400 kilometers near the equator—more
                than enough to move a city into or out of orb.
              </p>
              <p className="editorial-p">
                Instead of pretending a rounded hospital timestamp is exact, MapYourStars includes a
                live horological time scrubber (<span className="mono">-30m … +30m</span> and full{' '}
                <span className="mono">24h</span> sweep) alongside real uncertainty bands so you can
                see which destinations remain steady under small clock errors.
              </p>
            </article>

            <article className="editorial-column">
              <h2 className="editorial-h2">
                Verify your own history with My Life Map
              </h2>
              <p className="editorial-p">
                Before choosing where to spend a sabbatical or next chapter, test the atlas against
                places you already know intimately. Log cities where you have lived, studied, or
                traveled inside your browser-only Life Map.
              </p>
              <p className="editorial-p">
                MapYourStars connects your chapters with golden Great-Circle arcs across the 3D
                globe and surfaces the exact planetary lines, paran latitude crossings, and
                relocated rising sign active at each stop.
              </p>
            </article>
          </div>
        </section>

        {/* Section 3: Transparent Free vs Full Dossier Comparison */}
        <section className="editorial-band" aria-labelledby="story-pricing-heading">
          <div className="editorial-band__head">
            <h2 id="story-pricing-heading" className="editorial-h2">
              Generous free observatory. One honest upgrade.
            </h2>
            <p className="editorial-p editorial-p--narrow">
              No recurring subscriptions, no email traps, and zero server uploads of your birth
              time. Use the complete 3D globe studio freely; unlock the full 20-city ranked dossier
              only if you want deeper shortlists.
            </p>
          </div>

          <div className="pricing-ledger">
            <div className="pricing-ledger__col">
              <div className="pricing-ledger__top">
                <h3 className="pricing-ledger__title">Interactive Observatory Studio</h3>
                <div className="pricing-ledger__price tabular">
                  $0 <span>no account needed</span>
                </div>
              </div>
              <ul className="pricing-ledger__list">
                <li>Live 3D Celestial Globe &amp; 2D Royal Engraved Atlas themes</li>
                <li>All 40 planetary lines, Life Lens presets, and inline line labels</li>
                <li>Click any city or spot on Earth for instant plain-English deep reads</li>
                <li>Live Relocated Nativity Wheel, Paran Crossings, Local Space &amp; 2027 Transits</li>
                <li>Top 3 curated global cities + complete Birthplace Reading</li>
                <li>My Life Map tracker, 2-city Constellation Radar compare, and 2–4 person Together sync</li>
                <li>Export three collectible 1080×1920 posters (Nocturne, Engraved Atlas, Boarding Pass)</li>
              </ul>
              <button type="button" className="btn btn--brass" onClick={onEnterStudio}>
                <Compass size={15} aria-hidden="true" />
                <span>Launch Free 3D Studio</span>
              </button>
            </div>

            <div className="pricing-ledger__col pricing-ledger__col--featured">
              <div className="pricing-ledger__top">
                <h3 className="pricing-ledger__title">Full 20-City Relocation Dossier</h3>
                <div className="pricing-ledger__price tabular">
                  {personalTier.priceDisplay} <span>one-time · Couples {couplesTier.priceDisplay}</span>
                </div>
              </div>
              <ul className="pricing-ledger__list">
                <li>Unlocks complete ranks #4 through #20 across 291 curated world cities</li>
                <li>Full 5-dimension orb breakdown and active line ledger for every shortlisted city</li>
                <li>Expanded 20-city birth-time stability verification table</li>
                <li>Optional Couples Relocation Dossier with top 20 shared sweet spots &amp; echo planets</li>
                <li>Print-ready dossier layout ready for travel planning or personal archives</li>
              </ul>
              <div className="pricing-ledger__actions">
                <button type="button" className="btn btn--brass" onClick={onOpenUnlock}>
                  <span>Preview Dossier Options</span>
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
    </>
  );
}
