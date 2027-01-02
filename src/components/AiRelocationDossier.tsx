import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Compass,
  Copy,
  Lock,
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

function firstSentence(text: string): string {
  const match = text.match(/^[^.!?]+[.!?]/);
  return match ? match[0].trim() : text;
}

export interface AiRelocationDossierPanelProps {
  /** Strictly non-PII astrological telemetry built via buildSafeDossierPayload */
  payload: SanitizedAiDossierInput;
  /** Optional display context label (e.g. 'Specimen Archive · Taylor Swift' or 'Your Current Atlas') */
  contextLabel?: string;
  /** Allow switching the dossier lens interactively */
  onChangeFocus?: (focus: DossierFocus) => void;
  /** Primary action to open the full 20-city monograph / studio */
  onSecondaryAction?: () => void;
  secondaryActionLabel?: string;
  /** Optional free-tier exit control inside the conversion bridge */
  onFreeExit?: () => void;
  freeExitLabel?: string;
  /** Controls whether the conversion bridge displays live $19 pricing or price-neutral SSR copy */
  pricingMode?: 'monograph-bridge' | 'price-neutral';
  /** Optional heading level tag context */
  headingId?: string;
}

export function AiRelocationDossierPanel({
  payload,
  contextLabel,
  onChangeFocus,
  onSecondaryAction,
  secondaryActionLabel,
  onFreeExit,
  freeExitLabel = 'Keep comparing cities on the free 3D globe',
  pricingMode = 'monograph-bridge',
  headingId = 'ai-relocation-dossier-heading',
}: AiRelocationDossierPanelProps) {
  const isPriceNeutral = pricingMode === 'price-neutral';
  const resolvedSecondaryLabel =
    secondaryActionLabel ??
    (isPriceNeutral ? 'Compose My Own Personal Monograph' : 'Review Personal Monograph — $19 once');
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
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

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
    setCopyState('idle');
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

  const leadChapter = dossier.cityChapters[0];
  const runnerChapters = dossier.cityChapters.slice(1);
  const primaryWarning = dossier.warningLinesBrief.zones[0];
  const additionalWarningsCount = Math.max(0, dossier.warningLinesBrief.zones.length - 1);
  const q1Quarter = dossier.twelveMonthTimeline[0];
  const lockedQuarters = dossier.twelveMonthTimeline.slice(1);

  const handleCopyLeadSummary = async () => {
    if (!leadChapter) return;
    const summaryText = [
      `MapYourStars Free Horizon #01 Summary — ${leadChapter.cityName}, ${leadChapter.country}`,
      `Score: ${leadChapter.score}/100 | ${leadChapter.leadLineLabel}`,
      leadChapter.emotionalAtmosphere,
      leadChapter.watchOut,
      `First-step ritual: ${leadChapter.firstStepRitual}`,
      'Note: Symbolic cultural self-reflection and travel exploration only. Generated zero-PII at mapyourstars.com.',
    ].join('\n');

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        setCopyState('copied');
        setStatusNote(`Copied your ${leadChapter.cityName} (#01) plain-text summary.`);
        return;
      }
      setCopyState('failed');
      setStatusNote('Clipboard access is unavailable in this browser.');
    } catch {
      setCopyState('failed');
      setStatusNote('Could not copy automatically. Select the #01 summary text directly.');
    }
  };

  const stabilityLine = effectivePayload.stabilitySummary
    ? `${effectivePayload.stabilitySummary.sensitiveCount} clock-sensitive destinations flagged alongside ${effectivePayload.stabilitySummary.highCount} high-stability anchors (average spread ${effectivePayload.stabilitySummary.averageSpread} pts across 291 cities).`
    : 'Audit every shortlisted city under a ±15-minute birth-time shift before signing a lease.';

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
            {leadChapter && (
              <button
                type="button"
                className="monograph-btn monograph-btn--paper-outline"
                onClick={handleCopyLeadSummary}
              >
                {copyState === 'copied' ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                <span>{copyState === 'copied' ? 'Copied #01 summary' : 'Copy #01 city summary'}</span>
              </button>
            )}
          </div>
        </div>

        {statusNote && (
          <p
            role="status"
            aria-live="polite"
            className={`ai-dossier-sheet__status ${
              status === 'error' || copyState === 'failed' ? 'ai-dossier-sheet__status--warn' : ''
            }`}
          >
            {(status === 'ready' || copyState === 'copied') && <Check size={13} aria-hidden="true" />}
            <span>{statusNote}</span>
          </p>
        )}
      </header>

      {/* Opening Editorial Letter */}
      <div className="ai-dossier-letter">
        <p className="ai-dossier-letter__opening">{dossier.emotionalOpening}</p>
        <p className="ai-dossier-letter__arc">{dossier.threeCityArc}</p>
      </div>

      {/* Horizon #01 Full Aha Chapter + #02/#03 Contrast Preview Strip */}
      <div className="ai-dossier-cities">
        {leadChapter && (
          <div className="ai-dossier-chapters">
            <div
              role="region"
              className="ai-dossier-chapter"
              aria-label={`City ${leadChapter.rank}: ${leadChapter.cityName}`}
            >
              <div className="ai-dossier-chapter__head">
                <div>
                  <div className="ai-dossier-chapter__meta">
                    <span>Horizon 0{leadChapter.rank} · Full free preview</span>
                    <span>·</span>
                    <span>{leadChapter.archetypeTitle}</span>
                    <span>·</span>
                    <span className="ai-dossier-mono">{leadChapter.leadLineLabel}</span>
                  </div>
                  <h3 className="ai-dossier-chapter__city">
                    {leadChapter.cityName}, <span>{leadChapter.country}</span>
                  </h3>
                </div>
                <div className="ai-dossier-chapter__score">
                  <span className="ai-dossier-chapter__score-num">{leadChapter.score}</span>
                  <span className="ai-dossier-chapter__score-label">Resonance</span>
                </div>
              </div>

              <p className="ai-dossier-chapter__atmosphere">{leadChapter.emotionalAtmosphere}</p>

              {/* Career / Love / Wealth Editorial Triptych */}
              <div className="ai-dossier-triptych">
                <div className="ai-dossier-triptych__col">
                  <h4>Career &amp; public calling</h4>
                  <p>{leadChapter.careerNarrative}</p>
                </div>
                <div className="ai-dossier-triptych__col">
                  <h4>Love &amp; belonging</h4>
                  <p>{leadChapter.loveNarrative}</p>
                </div>
                <div className="ai-dossier-triptych__col">
                  <h4>Wealth &amp; daily rhythm</h4>
                  <p>{leadChapter.wealthNarrative}</p>
                </div>
              </div>

              <div className="ai-dossier-chapter__footnotes">
                <div className="ai-dossier-note ai-dossier-note--gentle">
                  <strong>Shadow pacing</strong>
                  <span>{leadChapter.watchOut}</span>
                </div>
                <div className="ai-dossier-note ai-dossier-note--ritual">
                  <strong>First-step scout ritual</strong>
                  <span>{leadChapter.firstStepRitual}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {runnerChapters.length > 0 && (
          <div className="ai-dossier-runners" aria-label="Contrast preview for runner-up cities">
            {runnerChapters.map((chapter) => (
              <div key={`${chapter.cityName}-preview-${chapter.rank}`} className="ai-dossier-runner-card">
                <div className="ai-dossier-runner-card__head">
                  <div>
                    <div className="ai-dossier-runner-card__meta">
                      <span className="ai-dossier-mono">Horizon 0{chapter.rank}</span>
                      <span>·</span>
                      <span>{chapter.archetypeTitle}</span>
                    </div>
                    <h4 className="ai-dossier-runner-card__city">
                      {chapter.cityName}, <span>{chapter.country}</span>
                    </h4>
                  </div>
                  <span className="ai-dossier-city-tab__score ai-dossier-mono">{chapter.score}</span>
                </div>
                <div className="ai-dossier-runner-card__line ai-dossier-mono">{chapter.leadLineLabel}</div>
                <p className="ai-dossier-runner-card__excerpt">
                  {firstSentence(chapter.emotionalAtmosphere)}
                </p>
                <p className="ai-dossier-runner-card__note">
                  <Lock size={12} aria-hidden="true" />
                  <span>Full Career, Love, Wealth &amp; scout plan in 20-City Monograph</span>
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Single High-Pressure Warning Line Hook */}
      {primaryWarning && (
        <section className="ai-dossier-warnings" aria-label="Warning line and pacing boundary">
          <div className="ai-dossier-section-head">
            <AlertTriangle size={15} className="ai-dossier-icon--caution" aria-hidden="true" />
            <h3>{dossier.warningLinesBrief.headline}</h3>
          </div>
          <p className="ai-dossier-section-intro">{dossier.warningLinesBrief.summary}</p>

          <div className="ai-dossier-warning-list">
            <div
              key={`${primaryWarning.cityName}-${primaryWarning.lineLabel}`}
              className="ai-dossier-warning-row"
            >
              <div className="ai-dossier-warning-row__head">
                <strong>
                  {primaryWarning.cityName}, {primaryWarning.country}
                </strong>
                <span className="ai-dossier-mono ai-dossier-warning-row__line">
                  {primaryWarning.lineLabel}
                  {primaryWarning.lineLabel !== 'Birth-time sensitivity buffer'
                    ? primaryWarning.distanceKm === 0
                      ? ' · 0 km (exact)'
                      : ` · ${primaryWarning.distanceKm} km`
                    : ''}
                </span>
              </div>
              <p className="ai-dossier-warning-row__heavy">{primaryWarning.whatFeelsHeavy}</p>
              <p className="ai-dossier-warning-row__rule">
                <strong>Boundary rule:</strong> {primaryWarning.boundaryRule}
              </p>
            </div>
          </div>

          {additionalWarningsCount > 0 && (
            <p className="ai-dossier-section-more">
              <Lock size={12} aria-hidden="true" />
              <span>
                {additionalWarningsCount} additional high-friction{' '}
                {additionalWarningsCount === 1 ? 'zone is' : 'zones are'} mapped in your full
                20-City Monograph.
              </span>
            </p>
          )}
        </section>
      )}

      {/* Q1 Timing Window + Q2–Q4 Cliffhanger Preview */}
      {q1Quarter && (
        <section className="ai-dossier-timeline" aria-label="Relocation timing preview">
          <div className="ai-dossier-section-head">
            <CalendarClock size={15} className="ai-dossier-icon--bronze" aria-hidden="true" />
            <h3>12-month relocation timing preview</h3>
          </div>

          <div className="ai-dossier-timing-grid">
            <div className="ai-dossier-quarter">
              <div className="ai-dossier-quarter__top">
                <span className="ai-dossier-mono ai-dossier-quarter__label">
                  {q1Quarter.quarterLabel}
                </span>
                <span className="ai-dossier-quarter__city">{q1Quarter.recommendedCity}</span>
              </div>
              <h4 className="ai-dossier-quarter__title">{q1Quarter.windowTitle}</h4>
              <div className="ai-dossier-quarter__transit">{q1Quarter.activeTransit}</div>
              <p className="ai-dossier-quarter__guidance">{q1Quarter.guidance}</p>
            </div>

            {lockedQuarters.length > 0 && (
              <div className="ai-dossier-quarter ai-dossier-quarter--locked">
                <div className="ai-dossier-quarter__top">
                  <span className="ai-dossier-mono ai-dossier-quarter__label">
                    Months 4–12 · Q2–Q4
                  </span>
                  <span className="ai-dossier-quarter__lock-pill">
                    <Lock size={11} aria-hidden="true" />
                    <span>Full edition</span>
                  </span>
                </div>
                <p className="ai-dossier-quarter__guidance">
                  {dossier.monographBridgeTeaser.timingCliffhanger}
                </p>
                <ul className="ai-dossier-quarter__list">
                  {lockedQuarters.map((q) => (
                    <li key={q.quarterLabel}>
                      <span className="ai-dossier-mono">{q.quarterLabel}</span>
                      <span>
                        {q.windowTitle} · {q.recommendedCity}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Zero-PII Inspector + Closing Reflection + $19 Conversion Bridge */}
      <footer className="ai-dossier-sheet__footer">
        <details className="ai-dossier-privacy-details no-print">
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

        <section
          className="ai-dossier-bridge no-print"
          aria-labelledby={`${headingId}-bridge-title`}
        >
          <div className="ai-dossier-bridge__kicker">
            <Lock size={13} aria-hidden="true" />
            <span>Free 3D globe &amp; 48 planetary lines · Optional one-time PDF edition</span>
          </div>
          <h3 id={`${headingId}-bridge-title`} className="ai-dossier-bridge__title">
            Beyond Your Top 3: Unlock Your Full 20-City Print-Ready PDF Monograph
          </h3>

          <ul className="ai-dossier-bridge__gaps">
            <li>
              <strong>17 more ranked cities (#04–#20):</strong>{' '}
              {dossier.monographBridgeTeaser.city4To20Hook}
            </li>
            <li>
              <strong>±15-minute birth-time stability audit:</strong> {stabilityLine}
            </li>
            <li>
              <strong>Full 12-Month Transit Calendar (Q1–Q4) &amp; A4 Print-to-PDF Edition:</strong>{' '}
              {dossier.monographBridgeTeaser.timingCliffhanger}
            </li>
          </ul>

          <ul className="ai-dossier-bridge__trust">
            <li>
              <a href="/sample-report/#personal">Inspect a full sample city chapter</a>
            </li>
            <li>
              Once payment is confirmed, open your 20-city monograph right here and print to PDF.
            </li>
            <li>
              {isPriceNeutral
                ? 'Optional one-time Personal digital edition — no subscription. View live edition pricing inside your personal atlas.'
                : 'One-time $19 USD before tax (Couples $29 / Circle $49; optional +$7 Birthday Edition unchecked by default). No subscription.'}
            </li>
            <li>Your birth date, time, and coordinates stay strictly in this browser.</li>
          </ul>

          {(onFreeExit || onSecondaryAction) && (
            <div className="ai-dossier-bridge__actions">
              {onFreeExit && (
                <button
                  type="button"
                  className="monograph-btn monograph-btn--paper-outline ai-dossier-bridge__btn"
                  onClick={onFreeExit}
                >
                  <span>{freeExitLabel}</span>
                </button>
              )}
              {onSecondaryAction && resolvedSecondaryLabel && (
                <button
                  type="button"
                  className="monograph-btn monograph-btn--gold ai-dossier-bridge__btn"
                  onClick={onSecondaryAction}
                >
                  <span>{resolvedSecondaryLabel}</span>
                </button>
              )}
            </div>
          )}
        </section>

        <p className="ai-dossier-sheet__closing">{dossier.closingNote}</p>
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
            onFreeExit={onClose}
            freeExitLabel="Keep comparing cities on the free 3D globe"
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
              onOpenFullMonograph ? 'Review Personal Monograph — $19 once' : undefined
            }
          />
        </div>
      </div>
    </div>
  );
}
