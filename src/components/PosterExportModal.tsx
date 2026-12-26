import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, ShieldCheck, X } from 'lucide-react';
import type {
  Angle,
  BirthInput,
  CityScoreResult,
  CoupleCityScoreResult,
  Planet,
  PlanetaryLine,
  RelocatedChartResult,
  SolarTerminatorResult,
  TimezoneResolution,
} from '../engine/types';
import { renderObservatoryPoster, type PosterEdition } from './posterRenderer';

export type { PosterEdition } from './posterRenderer';

export interface PosterExportModalProps {
  open: boolean;
  onClose: () => void;
  defaultTitle: string;
  birthInput: BirthInput;
  timezone: TimezoneResolution;
  lines: PlanetaryLine[];
  visiblePlanets: ReadonlySet<Planet>;
  visibleAngles: ReadonlySet<Angle>;
  topCities: CityScoreResult[];
  couplesMode: boolean;
  partnerInput?: BirthInput;
  partnerLines?: PlanetaryLine[];
  topCoupleCities?: CoupleCityScoreResult[];
  // V2 additive optional props
  initialEdition?: PosterEdition;
  initialCityId?: string | null;
  theme?: 'nocturne' | 'parchment';
  solarTerminator?: SolarTerminatorResult | null;
  relocatedChart?: RelocatedChartResult | null;
  nightLights?: [number, number, number][];
}

const EDITION_META: {
  id: PosterEdition;
  title: string;
  note: string;
}[] = [
  {
    id: 'nocturne',
    title: 'Celestial Nocturne',
    note: '3D globe, night lights & terminator shadow',
  },
  {
    id: 'parchment',
    title: 'Royal Engraved Atlas',
    note: 'Warm ivory vellum & Robinson mineral plate',
  },
  {
    id: 'boarding-pass',
    title: 'Boarding Pass',
    note: 'Collectible city ticket with relocated seal',
  },
];

const MODAL_CSS = `
  .mys-pm-editions {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .mys-pm-edition-btn {
    text-align: left;
    padding: 10px 11px;
    background: var(--bg-input, rgba(8, 13, 24, 0.72));
    border: 1px solid var(--border-subtle, rgba(155, 169, 194, 0.22));
    color: var(--ink-primary, #F3EDE1);
    cursor: pointer;
    border-radius: 3px;
    transition: border-color 0.16s ease, background-color 0.16s ease;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .mys-pm-edition-btn:hover {
    border-color: var(--border-brass-strong, rgba(212, 174, 106, 0.56));
  }
  .mys-pm-edition-btn[data-active="true"] {
    border-color: var(--brass, #D4AE6A);
    background: var(--bg-active, rgba(212, 174, 106, 0.14));
  }
  .mys-pm-edition-btn__title {
    font-size: 12.5px;
    font-weight: 600;
    line-height: 1.25;
  }
  .mys-pm-edition-btn__note {
    font-size: 11px;
    color: var(--ink-muted, #9BA9C2);
    line-height: 1.3;
  }
  .mys-pm-privacy {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border: 1px solid var(--border-brass, rgba(212, 174, 106, 0.24));
    background: var(--bg-input, rgba(8, 13, 24, 0.55));
    border-radius: 3px;
    cursor: pointer;
  }
  .mys-pm-privacy__text {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--ink-primary, #F3EDE1);
  }
  .mys-pm-privacy__hint {
    display: block;
    font-size: 11px;
    color: var(--ink-muted, #9BA9C2);
  }
  .mys-pm-toggle {
    position: relative;
    width: 36px;
    height: 20px;
    border-radius: 999px;
    background: rgba(140, 155, 181, 0.3);
    border: 1px solid var(--border-brass, rgba(212, 174, 106, 0.3));
    flex-shrink: 0;
    transition: background-color 0.16s ease;
  }
  .mys-pm-toggle[data-on="true"] {
    background: var(--brass, #D4AE6A);
  }
  .mys-pm-toggle::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--bg-canvas, #070C17);
    transition: transform 0.16s ease;
  }
  .mys-pm-toggle[data-on="true"]::after {
    transform: translateX(16px);
  }
  @media (max-width: 680px) {
    .mys-pm-editions {
      grid-template-columns: 1fr;
    }
  }
`;

export function PosterExportModal({
  open,
  onClose,
  defaultTitle,
  birthInput,
  timezone,
  lines,
  visiblePlanets,
  visibleAngles,
  topCities,
  couplesMode,
  partnerInput,
  partnerLines,
  topCoupleCities,
  initialEdition = 'nocturne',
  initialCityId = null,
  theme = 'nocturne',
  solarTerminator = null,
  relocatedChart = null,
  nightLights,
}: PosterExportModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [edition, setEdition] = useState<PosterEdition>(initialEdition);
  const [posterTitle, setPosterTitle] = useState(defaultTitle);
  const [useAllLines, setUseAllLines] = useState(true);
  const [hideBirthDetails, setHideBirthDetails] = useState(true);
  const [selectedCityId, setSelectedCityId] = useState<string>('');
  const [downloaded, setDownloaded] = useState(false);

  const cityChoices = useMemo(() => {
    const curated = topCities.filter((c) => c.city.tier !== 'unfiltered');
    const source = curated.length >= 10 ? curated : topCities;
    const base = source.slice(0, 48);
    if (initialCityId && !base.some((c) => c.city.id === initialCityId)) {
      const hit = topCities.find((c) => c.city.id === initialCityId);
      if (hit) return [hit, ...base];
    }
    return base;
  }, [topCities, initialCityId]);

  useEffect(() => {
    setPosterTitle(defaultTitle);
  }, [defaultTitle]);

  useEffect(() => {
    if (open) {
      setEdition(initialEdition);
      const fallbackId = cityChoices[0]?.city.id ?? topCities[0]?.city.id ?? '';
      setSelectedCityId(initialCityId || fallbackId);
    }
  }, [open, initialEdition, initialCityId, cityChoices, topCities]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const boardingCity = useMemo(() => {
    if (selectedCityId) {
      const hit = topCities.find((c) => c.city.id === selectedCityId);
      if (hit) return hit;
    }
    return cityChoices[0] ?? topCities[0] ?? null;
  }, [selectedCityId, topCities, cityChoices]);

  const matchingRelocated =
    boardingCity && initialCityId && boardingCity.city.id === initialCityId
      ? relocatedChart
      : null;

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let cancelled = false;
    const draw = () => {
      if (cancelled || !canvasRef.current) return;
      renderObservatoryPoster(canvasRef.current, {
        edition,
        title: posterTitle,
        birthInput,
        timezone,
        lines,
        visiblePlanets,
        visibleAngles,
        useAllLines,
        topCities,
        couplesMode,
        partnerInput,
        partnerLines,
        topCoupleCities,
        hideBirthDetails,
        boardingCity,
        theme,
        solarTerminator,
        relocatedChart: matchingRelocated,
        nightLights,
      });
    };
    draw();
    // Re-render once web fonts settle so Bodoni Moda / EB Garamond render razor-sharp
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(draw).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [
    open,
    edition,
    posterTitle,
    birthInput,
    timezone,
    lines,
    visiblePlanets,
    visibleAngles,
    useAllLines,
    topCities,
    couplesMode,
    partnerInput,
    partnerLines,
    topCoupleCities,
    hideBirthDetails,
    boardingCity,
    theme,
    solarTerminator,
    matchingRelocated,
    nightLights,
  ]);

  if (!open) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const baseName =
      edition === 'boarding-pass' && boardingCity
        ? `${boardingCity.city.name}-boarding-pass`
        : `${posterTitle || 'mapyourstars-chart'}-${edition}`;
    const slug = baseName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const link = document.createElement('a');
    link.download = `${slug || 'mapyourstars'}-1080x1920.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2600);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="poster-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{MODAL_CSS}</style>
      <div className="modal-dialog modal-dialog--poster">
        <div className="modal-head">
          <h2 id="poster-modal-title" className="modal-head__title">
            Export collectible 9:16 print
          </h2>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-label="Close poster modal"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body obs-scroll">
          <div className="poster-modal-grid">
            <div className="poster-preview-frame">
              <canvas
                ref={canvasRef}
                aria-label={`Preview of 1080×1920 ${edition} edition print`}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <span className="field__label">Print edition</span>
                <div className="mys-pm-editions" role="radiogroup" aria-label="Poster edition">
                  {EDITION_META.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={edition === item.id}
                      data-active={edition === item.id}
                      className="mys-pm-edition-btn"
                      onClick={() => setEdition(item.id)}
                    >
                      <span className="mys-pm-edition-btn__title">{item.title}</span>
                      <span className="mys-pm-edition-btn__note">{item.note}</span>
                    </button>
                  ))}
                </div>
              </div>

              {edition === 'boarding-pass' && (
                <div className="field">
                  <label className="field__label" htmlFor="poster-city-picker">
                    Destination city
                  </label>
                  <select
                    id="poster-city-picker"
                    className="obs-input"
                    value={selectedCityId}
                    onChange={(e) => setSelectedCityId(e.target.value)}
                  >
                    {cityChoices.map((item, idx) => (
                      <option key={item.city.id} value={item.city.id}>
                        #{idx + 1} {item.city.name}, {item.city.country} ({item.overallScore})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="field">
                <label className="field__label" htmlFor="poster-title-input">
                  {edition === 'boarding-pass' ? 'Traveler inscription' : 'Chart inscription title'}
                </label>
                <input
                  id="poster-title-input"
                  className="obs-input"
                  value={posterTitle}
                  onChange={(e) => setPosterTitle(e.target.value)}
                  maxLength={42}
                  placeholder="Natal Celestial Globe"
                />
              </div>

              <div className="field">
                <span className="field__label">Planetary line selection</span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 4 }}>
                  <button
                    type="button"
                    className={`btn btn--sm ${useAllLines ? 'btn--brass' : ''}`}
                    onClick={() => setUseAllLines(true)}
                  >
                    All 40 lines
                  </button>
                  <button
                    type="button"
                    className={`btn btn--sm ${!useAllLines ? 'btn--brass' : ''}`}
                    onClick={() => setUseAllLines(false)}
                  >
                    Match active lens
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="mys-pm-privacy"
                role="switch"
                aria-checked={hideBirthDetails}
                onClick={() => setHideBirthDetails((prev) => !prev)}
              >
                <span className="mys-pm-privacy__text">
                  <ShieldCheck size={16} style={{ color: 'var(--brass, #D4AE6A)', flexShrink: 0 }} />
                  <span style={{ textAlign: 'left' }}>
                    Hide birth date &amp; exact time
                    <span className="mys-pm-privacy__hint">
                      Recommended before sharing publicly
                    </span>
                  </span>
                </span>
                <span className="mys-pm-toggle" data-on={hideBirthDetails} aria-hidden="true" />
              </button>

              <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                Rendered locally at 1080 × 1920 px (9:16 lossless PNG) with offline Natural Earth
                coastlines, deterministic VSOP87 trajectories, and zero server uploads.
              </p>

              <button type="button" className="btn btn--brass" onClick={handleDownload}>
                {downloaded ? <Check size={15} /> : <Download size={15} />}
                <span>
                  {downloaded ? 'Saved 1080×1920 PNG' : 'Download 1080×1920 PNG'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
