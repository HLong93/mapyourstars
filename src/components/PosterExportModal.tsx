import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, ShieldCheck, Sparkles, X } from 'lucide-react';
import { reportPosterExport } from '../lib/siteEvents';
import type {
  Angle,
  BirthInput,
  CautionCityResult,
  CityScoreResult,
  CoupleCityScoreResult,
  Planet,
  PlanetaryLine,
  RelocatedChartResult,
  SolarTerminatorResult,
  TimezoneResolution,
  ZodiacSign,
} from '../engine/types';
import {
  normalizePosterEdition,
  preloadPosterGeoAssets,
  renderObservatoryPoster,
  type CanonicalPosterEdition,
  type PosterEdition,
  type PosterLifeMapEntry,
} from './posterRenderer';

export type { CanonicalPosterEdition, PosterEdition, PosterLifeMapEntry } from './posterRenderer';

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
  // V5 additive optional props
  cautionCities?: CautionCityResult[];
  lifeMapEntries?: PosterLifeMapEntry[];
  natalRisingSign?: ZodiacSign;
  partnerLabel?: string;
  primaryLabel?: string;
}

const EDITION_META: {
  id: CanonicalPosterEdition;
  numeral: string;
  title: string;
  note: string;
}[] = [
  {
    id: 'nocturne',
    numeral: 'I',
    title: '3 Sanctuaries + 1 Crucible',
    note: '“Where My Stars Come Alive” + honest crucible callout',
  },
  {
    id: 'boarding',
    numeral: 'II',
    title: 'Relocated Alter-Ego Pass',
    note: 'First-class rising shift ticket with engraved zodiac seal',
  },
  {
    id: 'atelier',
    numeral: 'III',
    title: 'My Celestial Passport',
    note: '3D arc globe, arc km & stamped destination seals',
  },
  {
    id: 'couples',
    numeral: 'IV',
    title: 'Where Our Stars Collide',
    note: 'Dual-arc harmony, Echo Planet & skip-together callout',
  },
];

const MODAL_CSS = `
  .mys-pm-editions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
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
    border-color: var(--border-brass-strong, rgba(224, 190, 120, 0.58));
  }
  .mys-pm-edition-btn[data-active="true"] {
    border-color: var(--brass, #E0BE78);
    background: var(--bg-active, rgba(224, 190, 120, 0.14));
  }
  .mys-pm-edition-btn__head {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  .mys-pm-edition-btn__num {
    font-family: "Azeret Mono", ui-monospace, monospace;
    font-size: 10.5px;
    font-weight: 600;
    color: var(--brass, #E0BE78);
    letter-spacing: 0.06em;
  }
  .mys-pm-edition-btn__title {
    font-size: 12.5px;
    font-weight: 600;
    line-height: 1.25;
  }
  .mys-pm-edition-btn__note {
    font-size: 11px;
    color: var(--ink-muted, #9BA9C2);
    line-height: 1.32;
  }
  .mys-pm-preview-wrap {
    position: relative;
  }
  .mys-pm-rendering {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(5, 9, 20, 0.72);
    color: var(--brass, #E0BE78);
    font-family: "Azeret Mono", ui-monospace, monospace;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    pointer-events: none;
  }
  .mys-pm-privacy {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border: 1px solid var(--border-brass, rgba(224, 190, 120, 0.24));
    background: var(--bg-input, rgba(8, 13, 24, 0.55));
    border-radius: 3px;
    cursor: pointer;
    width: 100%;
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
    margin-top: 2px;
  }
  .mys-pm-toggle {
    position: relative;
    width: 36px;
    height: 20px;
    border-radius: 999px;
    background: rgba(140, 155, 181, 0.3);
    border: 1px solid var(--border-brass, rgba(224, 190, 120, 0.32));
    flex-shrink: 0;
    transition: background-color 0.16s ease;
  }
  .mys-pm-toggle[data-on="true"] {
    background: var(--brass, #E0BE78);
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
  .mys-pm-callout {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 3px;
    border: 1px solid rgba(224, 190, 120, 0.22);
    background: rgba(224, 190, 120, 0.06);
    font-size: 11.5px;
    color: var(--ink-muted, #9BA9C2);
    line-height: 1.4;
  }
  .mys-pm-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .mys-pm-actions-secondary {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 8px;
  }
  .mys-pm-feedback {
    margin: 0;
    font-size: 11.5px;
    color: var(--brass, #E0BE78);
    line-height: 1.35;
  }
  @media (max-width: 680px) {
    .mys-pm-editions {
      grid-template-columns: 1fr;
    }
  }
`;

function ShareGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } else {
      resolve(null);
    }
  });
}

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
  cautionCities,
  lifeMapEntries,
  natalRisingSign,
  partnerLabel,
  primaryLabel,
}: PosterExportModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderSeqRef = useRef(0);

  const [edition, setEdition] = useState<CanonicalPosterEdition>(() =>
    normalizePosterEdition(initialEdition),
  );
  const [posterTitle, setPosterTitle] = useState(defaultTitle);
  const [useAllLines, setUseAllLines] = useState(true);
  // Privacy-safe default: hide exact birth date/time on exported 9:16 cards
  const [hideBirthDetails, setHideBirthDetails] = useState(true);
  const [selectedCityId, setSelectedCityId] = useState<string>('');
  const [isRendering, setIsRendering] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [copiedState, setCopiedState] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const canNativeShare = useMemo(
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    [],
  );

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
      setEdition(normalizePosterEdition(initialEdition));
      const fallbackId = cityChoices[0]?.city.id ?? topCities[0]?.city.id ?? '';
      setSelectedCityId(initialCityId || fallbackId);
      setShareFeedback(null);
      setCopiedState('idle');
      void preloadPosterGeoAssets();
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
    const seq = ++renderSeqRef.current;

    const draw = async () => {
      if (cancelled || !canvasRef.current) return;
      setIsRendering(true);
      try {
        await renderObservatoryPoster(canvasRef.current, {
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
          cautionCities,
          lifeMapEntries,
          natalRisingSign,
          partnerLabel,
          primaryLabel,
        });
      } finally {
        if (!cancelled && seq === renderSeqRef.current) {
          setIsRendering(false);
        }
      }
    };

    void draw();

    // Re-render cleanly once web fonts settle so Bodoni Moda / EB Garamond stay razor-sharp
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (!cancelled && seq === renderSeqRef.current) {
            void draw();
          }
        })
        .catch(() => {});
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
    cautionCities,
    lifeMapEntries,
    natalRisingSign,
    partnerLabel,
    primaryLabel,
  ]);

  if (!open) return null;

  const buildFilename = (): string => {
    const baseName =
      edition === 'boarding' && boardingCity
        ? `${boardingCity.city.name}-alter-ego-pass`
        : edition === 'atelier'
          ? `${posterTitle || 'mapyourstars'}-celestial-passport`
          : edition === 'couples'
            ? `${posterTitle || 'mapyourstars'}-where-our-stars-collide`
            : `${posterTitle || 'mapyourstars'}-where-my-stars-come-alive`;
    const slug = baseName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `${slug || 'mapyourstars'}-1080x1920.png`;
  };

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const filename = buildFilename();
    const blob = await canvasToPngBlob(canvas);
    const link = document.createElement('a');
    link.download = filename;

    if (blob) {
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } else {
      link.href = canvas.toDataURL('image/png');
      link.click();
    }

    reportPosterExport();
    setDownloaded(true);
    setShareFeedback(null);
    window.setTimeout(() => setDownloaded(false), 2600);
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setShareFeedback(null);

    try {
      const hasClipboardWrite =
        typeof navigator !== 'undefined' &&
        typeof navigator.clipboard?.write === 'function' &&
        typeof ClipboardItem !== 'undefined';

      if (hasClipboardWrite) {
        const blob = await canvasToPngBlob(canvas);
        if (blob) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          reportPosterExport();
          setCopiedState('copied');
          setShareFeedback('Copied 1080×1920 PNG to clipboard — paste straight into Stories or DM.');
          window.setTimeout(() => setCopiedState('idle'), 2800);
          return;
        }
      }

      // Safe text fallback when image clipboard API is unavailable or blocked
      const fallbackCaption = `My MapYourStars 9:16 Celestial Card (${
        EDITION_META.find((e) => e.id === edition)?.title ?? edition
      }) · mapyourstars.com`;
      if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
        await navigator.clipboard.writeText(fallbackCaption);
      }
      setCopiedState('fallback');
      setShareFeedback('Image clipboard unavailable in this browser — use Download PNG above.');
      window.setTimeout(() => setCopiedState('idle'), 3200);
    } catch {
      setCopiedState('fallback');
      setShareFeedback('Browser blocked image clipboard — use Download 1080×1920 PNG instead.');
      window.setTimeout(() => setCopiedState('idle'), 3200);
    }
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !canNativeShare) return;
    setShareFeedback(null);

    const filename = buildFilename();
    const editionLabel = EDITION_META.find((e) => e.id === edition)?.title ?? 'Celestial Card';
    const shareTitle = `MapYourStars · ${editionLabel}`;
    const shareText =
      edition === 'couples'
        ? 'Where our stars collide — mapped privately with MapYourStars.'
        : 'Where my stars come alive — mapped privately with MapYourStars.';

    try {
      const blob = await canvasToPngBlob(canvas);
      if (blob && typeof File !== 'undefined') {
        const file = new File([blob], filename, { type: 'image/png' });
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
        if (canShareFiles) {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            files: [file],
          });
          reportPosterExport();
          setShareFeedback('Shared 1080×1920 card.');
          return;
        }
      }

      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: typeof window !== 'undefined' ? window.location.origin : 'https://mapyourstars.com',
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setShareFeedback('Could not open native share sheet — use Download PNG above.');
    }
  };

  const activeEditionMeta = EDITION_META.find((e) => e.id === edition) ?? EDITION_META[0];
  const hasCouplesData = Boolean(topCoupleCities && topCoupleCities.length > 0);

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
            Export collectible 9:16 story artifact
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
            <div className="poster-preview-frame mys-pm-preview-wrap">
              <canvas
                ref={canvasRef}
                aria-label={`Preview of 1080×1920 ${activeEditionMeta.title} 9:16 card`}
              />
              {isRendering && (
                <div className="mys-pm-rendering" aria-live="polite">
                  Engraving 1080×1920…
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              <div className="field">
                <span className="field__label">Collectible 9:16 edition</span>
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
                      <span className="mys-pm-edition-btn__head">
                        <span className="mys-pm-edition-btn__num">{item.numeral}</span>
                        <span className="mys-pm-edition-btn__title">{item.title}</span>
                      </span>
                      <span className="mys-pm-edition-btn__note">{item.note}</span>
                    </button>
                  ))}
                </div>
              </div>

              {edition === 'boarding' && (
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

              {edition === 'couples' && !hasCouplesData && (
                <div className="mys-pm-callout">
                  <Sparkles size={14} style={{ color: 'var(--brass, #E0BE78)', flexShrink: 0, marginTop: 2 }} />
                  <span>
                    Previewing solo sky. Open the <strong>Together</strong> tab and add a partner or
                    best friend to intertwine both charts &amp; Echo Planets live.
                  </span>
                </div>
              )}

              <div className="field">
                <label className="field__label" htmlFor="poster-title-input">
                  {edition === 'boarding'
                    ? 'Traveler inscription'
                    : edition === 'atelier'
                      ? 'Passport holder inscription'
                      : 'Card inscription'}
                </label>
                <input
                  id="poster-title-input"
                  className="obs-input"
                  value={posterTitle}
                  onChange={(e) => setPosterTitle(e.target.value)}
                  maxLength={42}
                  placeholder="Personal Celestial Atlas"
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
                    All 48 planetary lines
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
                aria-checked={!hideBirthDetails}
                onClick={() => setHideBirthDetails((prev) => !prev)}
              >
                <span className="mys-pm-privacy__text">
                  <ShieldCheck size={16} style={{ color: 'var(--brass, #E0BE78)', flexShrink: 0 }} />
                  <span style={{ textAlign: 'left' }}>
                    Show birth timestamp
                    <span className="mys-pm-privacy__hint">
                      {hideBirthDetails
                        ? 'Privacy-safe: exact birth date & time hidden for Stories & TikTok'
                        : 'Visible on card: exact birth date & local time included'}
                    </span>
                  </span>
                </span>
                <span className="mys-pm-toggle" data-on={!hideBirthDetails} aria-hidden="true" />
              </button>

              <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.48 }}>
                Rendered privately in your browser at 1080 × 1920 px (9:16 lossless PNG) across all
                48 planetary lines (12 celestial bodies including Chiron &amp; North Node) with zero
                server uploads.
              </p>

              <div className="mys-pm-actions">
                <button
                  type="button"
                  className="btn btn--brass"
                  onClick={handleDownload}
                  disabled={isRendering}
                >
                  {downloaded ? <Check size={15} /> : <Download size={15} />}
                  <span>
                    {downloaded ? 'Saved 1080×1920 PNG' : 'Download 1080×1920 PNG'}
                  </span>
                </button>

                <div className="mys-pm-actions-secondary">
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={handleCopyImage}
                    disabled={isRendering}
                  >
                    {copiedState === 'copied' ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedState === 'copied' ? 'Image Copied' : 'Copy Image'}</span>
                  </button>

                  {canNativeShare && (
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={handleNativeShare}
                      disabled={isRendering}
                    >
                      <ShareGlyph size={14} />
                      <span>Share</span>
                    </button>
                  )}
                </div>

                {shareFeedback && (
                  <p className="mys-pm-feedback" role="status">
                    {shareFeedback}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
