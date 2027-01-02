import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Compass,
  FileText,
  Printer,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  buildDeterministicDossier,
  type AiRelocationDossier,
  type DossierFocus,
  type SanitizedAiDossierInput,
} from '../lib/aiDossier';
import { useModalDialog } from '../lib/useModalDialog';
import '../styles/monograph.css';

const DOSSIER_FOCUS_OPTIONS: readonly { id: DossierFocus; label: string }[] = [
  { id: 'Overall', label: 'Overall Relocation' },
  { id: 'Career', label: 'Career & Calling' },
  { id: 'Love', label: 'Love & Belonging' },
  { id: 'Wealth', label: 'Wealth & Rhythm' },
] as const;

export interface AiRelocationDossierPanelProps {
  /** Strictly non-PII astrological telemetry built via buildSafeDossierPayload */
  payload: SanitizedAiDossierInput;
  /** Optional display context label (e.g. 'Specimen Archive · Taylor Swift' or 'Your Current Atlas') */
  contextLabel?: string;
  /** Allow switching the dossier lens interactively */
  onChangeFocus?: (focus: DossierFocus) => void;
  /** Optional action to open full monograph / explore studio */
  onSecondaryAction?: () => void;
  secondaryActionLabel?: string;
  /** Optional heading level tag context */
  headingId?: string;
}

export function AiRelocationDossierPanel({
  payload,
  contextLabel,
  onChangeFocus,
  onSecondaryAction,
  secondaryActionLabel,
  headingId = 'ai-relocation-dossier-heading',
}: AiRelocationDossierPanelProps) {
  const [localFocus, setLocalFocus] = useState<DossierFocus>(payload.focus);
  const effectiveFocus = onChangeFocus ? payload.focus : localFocus;

  const effectivePayload = useMemo<SanitizedAiDossierInput>(
    () => ({
      ...payload,
      focus: effectiveFocus,
    }),
    [payload, effectiveFocus],
  );

  // Instant deterministic editorial synthesis on first paint — zero blank state or layout shift.
  const deterministicDossier = useMemo(
    () => buildDeterministicDossier(effectivePayload, '2027-01-01T00:00:00.000Z'),
    [effectivePayload],
  );

  const [liveDossier, setLiveDossier] = useState<AiRelocationDossier | null>(null);
  const [liveKey, setLiveKey] = useState<string>('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'fallback' | 'error'>('idle');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [activeCityIdx, setActiveCityIdx] = useState<number>(0);
  const [expandAllCities, setExpandAllCities] = useState<boolean>(false);

  const payloadKey = useMemo(
    () =>
      JSON.stringify({
        focus: effectivePayload.focus,
        cities: effectivePayload.topCities.map((c) => `${c.name}:${c.overallScore}`),
        warnings: effectivePayload.warningCities.map((w) => `${w.name}:${w.planet}${w.angle}`),
      }),
    [effectivePayload],
  );

  const dossier = liveDossier && liveKey === payloadKey ? liveDossier : deterministicDossier;

  useEffect(() => {
    setActiveCityIdx(0);
    if (liveKey && liveKey !== payloadKey) {
      setStatus('idle');
      setStatusNote(null);
    }
  }, [payloadKey, liveKey]);

  const handleSelectFocus = (nextFocus: DossierFocus) => {
    if (onChangeFocus) {
      onChangeFocus(nextFocus);
    } else {
      setLocalFocus(nextFocus);
    }
  };

  const handleSynthesizeLive = async () => {
    setStatus('loading');
    setStatusNote(null);

    try {
      const response = await fetch('/api/ai-dossier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        body: JSON.stringify(effectivePayload),
      });

      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        fallbackUsed?: boolean;
        dossier?: AiRelocationDossier;
        error?: string;
      } | null;

      if (!response.ok || !data?.ok || !data.dossier) {
        setStatus('error');
        setStatusNote(
          data?.error === 'rate_limited'
            ? 'Brief rate limit reached. Your local editorial dossier remains ready below.'
            : 'Live editorial synthesis is temporarily unavailable. Showing your local Observatory Edition.',
        );
        return;
      }

      setLiveDossier(data.dossier);
      setLiveKey(payloadKey);
      if (data.dossier.mode === 'live-ai') {
        setStatus('ready');
        setStatusNote('Fresh editorial narrative synthesized without uploading personal birth details.');
      } else {
        setStatus('fallback');
        setStatusNote(
          'Composed cleanly with the local Observatory Edition (zero personal birth details transmitted).',
        );
      }
    } catch {
      setStatus('error');
      setStatusNote(
        'Could not reach the synthesis endpoint right now. Your full local editorial dossier remains ready.',
      );
    }
  };

  const safeCityIdx = Math.min(activeCityIdx, Math.max(0, dossier.cityChapters.length - 1));
  const visibleChapters = expandAllCities
    ? dossier.cityChapters
    : dossier.cityChapters.slice(safeCityIdx, safeCityIdx + 1);

  return (
    <section className="ai-dossier-sheet" aria-labelledby={headingId}>
      {/* Top Editorial Masthead & Controls */}
      <header className="ai-dossier-sheet__masthead">
        <div className="ai-dossier-sheet__kicker-row">
          <span className="ai-dossier-sheet__edition-badge">
            <Compass size={13} aria-hidden="true" />
            <span>{dossier.modelLabel}</span>
          </span>
          {contextLabel && <span className="ai-dossier-sheet__context">{contextLabel}</span>}
          <span className="ai-dossier-sheet__privacy-pill">
            <ShieldCheck size={12} aria-hidden="true" />
            <span>Zero-PII synthesis</span>
          </span>
        </div>

        <h2
          id={headingId}
          className="ai-dossier-sheet__title"
          style={{ scrollMarginTop: '90px' }}
        >
          {dossier.title}
        </h2>
        <p className="ai-dossier-sheet__subtitle">{dossier.subtitle}</p>

        {/* Interactive Focus Lens Switcher & Action Bar */}
        <div className="ai-dossier-sheet__controls no-print">
          <div className="ai-dossier-sheet__lens-group" role="group" aria-label="Dossier reading lens">
            {DOSSIER_FOCUS_OPTIONS.map((opt) => {
              const active = effectiveFocus === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  className={`ai-dossier-pill ${active ? 'ai-dossier-pill--active' : ''}`}
                  onClick={() => handleSelectFocus(opt.id)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="ai-dossier-sheet__actions">
            <button
              type="button"
              className="monograph-btn monograph-btn--bronze"
              onClick={handleSynthesizeLive}
              disabled={status === 'loading'}
            >
              <RotateCcw
                size={13}
                className={status === 'loading' ? 'ai-dossier-spin' : undefined}
                aria-hidden="true"
              />
              <span>
                {status === 'loading'
                  ? 'Composing narrative…'
                  : status === 'ready'
                    ? 'Refresh AI narrative'
                    : 'Compose live AI reading'}
              </span>
            </button>
            <button
              type="button"
              className="monograph-btn monograph-btn--paper-outline"
              onClick={() => {
                setExpandAllCities(true);
                window.setTimeout(() => window.print(), 60);
              }}
            >
              <Printer size={13} aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {statusNote && (
          <p
            role="status"
            aria-live="polite"
            className={`ai-dossier-sheet__status ${
              status === 'error' ? 'ai-dossier-sheet__status--warn' : ''
            }`}
          >
            {status === 'ready' && <Check size={13} aria-hidden="true" />}
            <span>{statusNote}</span>
          </p>
        )}
      </header>

      {/* Opening Editorial Letter */}
      <div className="ai-dossier-letter">
        <p className="ai-dossier-letter__opening">{dossier.emotionalOpening}</p>
        <p className="ai-dossier-letter__arc">{dossier.threeCityArc}</p>
      </div>

      {/* Three-City Interactive Folio Navigation */}
      <div className="ai-dossier-cities">
        <div className="ai-dossier-cities__bar no-print">
          <div className="ai-dossier-cities__tabs" role="tablist" aria-label="Three-city dossier chapters">
            {dossier.cityChapters.map((chapter, idx) => {
              const selected = !expandAllCities && idx === safeCityIdx;
              return (
                <button
                  key={`${chapter.cityName}-${chapter.rank}`}
                  type="button"
                  role="tab"
                  aria-selected={selected || expandAllCities}
                  className={`ai-dossier-city-tab ${
                    selected || expandAllCities ? 'ai-dossier-city-tab--active' : ''
                  }`}
                  onClick={() => {
                    setExpandAllCities(false);
                    setActiveCityIdx(idx);
                  }}
                >
                  <span className="ai-dossier-city-tab__rank">0{chapter.rank}</span>
                  <span className="ai-dossier-city-tab__name">{chapter.cityName}</span>
                  <span className="ai-dossier-city-tab__score">{chapter.score}</span>
                </button>
              );
            })}
          </div>

          {dossier.cityChapters.length > 1 && (
            <button
              type="button"
              className="ai-dossier-expand-toggle"
              aria-pressed={expandAllCities}
              onClick={() => setExpandAllCities((prev) => !prev)}
            >
              <FileText size={13} aria-hidden="true" />
              <span>{expandAllCities ? 'Focus one city' : 'Expand all 3 cities'}</span>
            </button>
          )}
        </div>

        {/* Rendered City Chapter Spreads (screen shows selected or expanded; print renders all) */}
        <div className="ai-dossier-chapters">
          {dossier.cityChapters.map((chapter, idx) => {
            const isVisibleOnScreen = expandAllCities || idx === safeCityIdx;
            return (
              <div
                key={`${chapter.cityName}-chapter-${chapter.rank}`}
                role="region"
                className={`ai-dossier-chapter ${
                  isVisibleOnScreen ? '' : 'ai-dossier-chapter--print-only'
                }`}
                aria-label={`City ${chapter.rank}: ${chapter.cityName}`}
              >
                <div className="ai-dossier-chapter__head">
                  <div>
                    <div className="ai-dossier-chapter__meta">
                      <span>Horizon 0{chapter.rank}</span>
                      <span>·</span>
                      <span>{chapter.archetypeTitle}</span>
                      <span>·</span>
                      <span className="ai-dossier-mono">{chapter.leadLineLabel}</span>
                    </div>
                    <h3 className="ai-dossier-chapter__city">
                      {chapter.cityName}, <span>{chapter.country}</span>
                    </h3>
                  </div>
                  <div className="ai-dossier-chapter__score">
                    <span className="ai-dossier-chapter__score-num">{chapter.score}</span>
                    <span className="ai-dossier-chapter__score-label">Resonance</span>
                  </div>
                </div>

                <p className="ai-dossier-chapter__atmosphere">{chapter.emotionalAtmosphere}</p>

                {/* Career / Love / Wealth Editorial Triptych */}
                <div className="ai-dossier-triptych">
                  <div className="ai-dossier-triptych__col">
                    <h4>Career &amp; public calling</h4>
                    <p>{chapter.careerNarrative}</p>
                  </div>
                  <div className="ai-dossier-triptych__col">
                    <h4>Love &amp; belonging</h4>
                    <p>{chapter.loveNarrative}</p>
                  </div>
                  <div className="ai-dossier-triptych__col">
                    <h4>Wealth &amp; daily rhythm</h4>
                    <p>{chapter.wealthNarrative}</p>
                  </div>
                </div>

                <div className="ai-dossier-chapter__footnotes">
                  <div className="ai-dossier-note ai-dossier-note--gentle">
                    <strong>Shadow pacing</strong>
                    <span>{chapter.watchOut}</span>
                  </div>
                  <div className="ai-dossier-note ai-dossier-note--ritual">
                    <strong>First-step scout ritual</strong>
                    <span>{chapter.firstStepRitual}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {/* Keep visibleChapters referenced for strict noUnusedLocals compliance */}
        <span className="sr-only">
          Showing {visibleChapters.length} of {dossier.cityChapters.length} relocation chapters
        </span>
      </div>

      {/* Warning Lines & Crucible Guardrails */}
      <section className="ai-dossier-warnings" aria-label="Warning lines and pacing boundaries">
        <div className="ai-dossier-section-head">
          <AlertTriangle size={15} className="ai-dossier-icon--caution" aria-hidden="true" />
          <h3>{dossier.warningLinesBrief.headline}</h3>
        </div>
        <p className="ai-dossier-section-intro">{dossier.warningLinesBrief.summary}</p>

        <div className="ai-dossier-warning-list">
          {dossier.warningLinesBrief.zones.map((zone) => (
            <div key={`${zone.cityName}-${zone.lineLabel}`} className="ai-dossier-warning-row">
              <div className="ai-dossier-warning-row__head">
                <strong>
                  {zone.cityName}, {zone.country}
                </strong>
                <span className="ai-dossier-mono ai-dossier-warning-row__line">
                  {zone.lineLabel}
                  {zone.lineLabel !== 'Birth-time sensitivity buffer'
                    ? zone.distanceKm === 0
                      ? ' · 0 km (exact)'
                      : ` · ${zone.distanceKm} km`
                    : ''}
                </span>
              </div>
              <p className="ai-dossier-warning-row__heavy">{zone.whatFeelsHeavy}</p>
              <p className="ai-dossier-warning-row__rule">
                <strong>Boundary rule:</strong> {zone.boundaryRule}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 12-Month Relocation Timing Window */}
      <section className="ai-dossier-timeline" aria-label="12-month relocation timing window">
        <div className="ai-dossier-section-head">
          <CalendarClock size={15} className="ai-dossier-icon--bronze" aria-hidden="true" />
          <h3>12-month relocation timing cadence</h3>
        </div>
        <div className="ai-dossier-quarters">
          {dossier.twelveMonthTimeline.map((q) => (
            <div key={q.quarterLabel} className="ai-dossier-quarter">
              <div className="ai-dossier-quarter__top">
                <span className="ai-dossier-mono ai-dossier-quarter__label">{q.quarterLabel}</span>
                <span className="ai-dossier-quarter__city">{q.recommendedCity}</span>
              </div>
              <h4 className="ai-dossier-quarter__title">{q.windowTitle}</h4>
              <div className="ai-dossier-quarter__transit">{q.activeTransit}</div>
              <p className="ai-dossier-quarter__guidance">{q.guidance}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Closing Reflection + Zero-PII Transparency Proof */}
      <footer className="ai-dossier-sheet__footer">
        <p className="ai-dossier-sheet__closing">{dossier.closingNote}</p>

        <div className="ai-dossier-sheet__foot-bar no-print">
          <details className="ai-dossier-privacy-details">
            <summary>Inspect exact zero-PII telemetry sent for synthesis</summary>
            <p className="ai-dossier-privacy-details__note">
              Your birth date, birth time, birthplace, coordinates, and personal name stay strictly
              in your browser and are never transmitted or stored. Only the anonymized city and line
              highlights below are used when you click &ldquo;Compose live AI reading&rdquo;:
            </p>
            <pre className="ai-dossier-privacy-details__json">
              {JSON.stringify(effectivePayload, null, 2)}
            </pre>
          </details>

          {onSecondaryAction && secondaryActionLabel && (
            <button
              type="button"
              className="monograph-btn monograph-btn--gold"
              onClick={onSecondaryAction}
            >
              <span>{secondaryActionLabel}</span>
            </button>
          )}
        </div>
      </footer>
    </section>
  );
}

export interface AiRelocationDossierModalProps {
  open: boolean;
  onClose: () => void;
  payload: SanitizedAiDossierInput;
  contextLabel?: string;
  onChangeFocus?: (focus: DossierFocus) => void;
  onOpenFullMonograph?: () => void;
  returnFocusRef?: MutableRefObject<HTMLElement | null>;
}

export function AiRelocationDossierModal({
  open,
  onClose,
  payload,
  contextLabel,
  onChangeFocus,
  onOpenFullMonograph,
  returnFocusRef,
}: AiRelocationDossierModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const skipFocusRestoreRef = useRef(false);

  useModalDialog({
    open,
    dialogRef,
    initialFocusRef: closeBtnRef,
    onClose,
    skipFocusRestoreRef,
    returnFocusRef,
  });

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="monograph-backdrop ai-dossier-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-ai-dossier-heading"
    >
      <div className="monograph-toolbar no-print">
        <div className="monograph-toolbar__left">
          <div className="monograph-toolbar__title-wrap">
            <span className="monograph-toolbar__title">
              3-City Personalized Relocation Dossier
            </span>
            <span className="monograph-edition-stamp">Free Editorial Preview</span>
          </div>
        </div>
        <div className="monograph-toolbar__actions">
          <button
            ref={closeBtnRef}
            type="button"
            className="monograph-btn monograph-btn--ghost monograph-toolbar__close"
            onClick={onClose}
            aria-label="Close relocation dossier preview"
          >
            <X size={15} aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>
      </div>

      <div className="monograph-scroll">
        <div className="monograph-book ai-dossier-modal-book">
          <AiRelocationDossierPanel
            payload={payload}
            contextLabel={contextLabel}
            onChangeFocus={onChangeFocus}
            headingId="studio-ai-dossier-heading"
            onSecondaryAction={
              onOpenFullMonograph
                ? () => {
                    skipFocusRestoreRef.current = true;
                    onClose();
                    onOpenFullMonograph();
                  }
                : undefined
            }
            secondaryActionLabel={
              onOpenFullMonograph ? 'Inspect full 30-page monograph' : undefined
            }
          />
        </div>
      </div>
    </div>
  );
}
