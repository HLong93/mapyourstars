import { useId, useMemo, useState, type FormEvent } from 'react';
import { Check, Mail, ShieldCheck } from 'lucide-react';
import type { Angle, ChartSignature, CityScoreResult, Planet } from '../engine/types';
import { trackTelemetryEvent } from '../lib/telemetry';

export interface EmailSummaryCardProps {
  focusDim: string;
  chartSignature: ChartSignature | null;
  topCities: CityScoreResult[];
  visiblePlanets: ReadonlySet<Planet>;
  visibleAngles: ReadonlySet<Angle>;
}

const PLANET_DISPLAY: Record<Planet, string> = {
  Sun: 'Sun',
  Moon: 'Moon',
  Mercury: 'Mercury',
  Venus: 'Venus',
  Mars: 'Mars',
  Jupiter: 'Jupiter',
  Saturn: 'Saturn',
  Uranus: 'Uranus',
  Neptune: 'Neptune',
  Pluto: 'Pluto',
  Chiron: 'Chiron',
  NorthNode: 'North Node',
};

type SubmitStatus = 'idle' | 'submitting' | 'sent' | 'saved' | 'error';

export interface EmailReportResponse {
  ok?: boolean;
  delivered?: boolean;
  saved?: boolean;
  error?: string;
}

export interface EmailSummaryOutcome {
  status: 'sent' | 'saved' | 'error';
  feedback: string;
  clearEmail: boolean;
  telemetryEvent: 'email_summary_success' | 'email_summary_error';
  errorReason?: string;
}

export function resolveEmailSummaryOutcome(
  responseOk: boolean,
  data: EmailReportResponse | null,
): EmailSummaryOutcome {
  if (!responseOk || !data?.ok || (!data.delivered && !data.saved)) {
    const errorReason =
      data?.error ?? (!data?.delivered && !data?.saved ? 'delivery_unavailable' : 'request_failed');
    const feedback =
      errorReason === 'rate_limited'
        ? 'Too many requests in a minute. Please pause briefly and try again.'
        : errorReason === 'delivery_unavailable'
          ? 'Email delivery and request storage are temporarily unavailable. Please try again shortly or print/save directly from the atlas.'
          : 'Please check your email address and try again.';
    return {
      status: 'error',
      feedback,
      clearEmail: false,
      telemetryEvent: 'email_summary_error',
      errorReason,
    };
  }

  if (data.delivered) {
    return {
      status: 'sent',
      feedback: 'Your astrocartography summary is on its way to your inbox.',
      clearEmail: true,
      telemetryEvent: 'email_summary_success',
    };
  }

  return {
    status: 'saved',
    feedback:
      'Your summary request has been saved, though instant email delivery is currently offline. You can also print or save your map anytime.',
    clearEmail: true,
    telemetryEvent: 'email_summary_success',
  };
}

export function EmailSummaryCard({
  focusDim,
  chartSignature,
  topCities,
  visiblePlanets,
  visibleAngles,
}: EmailSummaryCardProps) {
  const emailId = useId();
  const optInId = useId();
  const honeypotId = useId();

  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedLines = useMemo(() => {
    const angles = Array.from(visibleAngles);
    const leadAngle = angles[0] ?? 'MC';
    return Array.from(visiblePlanets)
      .slice(0, 6)
      .map((planet) => `${PLANET_DISPLAY[planet]} ${leadAngle}`);
  }, [visiblePlanets, visibleAngles]);

  const topThree = useMemo(
    () =>
      topCities.slice(0, 3).map((item) => {
        const lead = item.influences[0] ?? item.closestLine;
        return {
          name: item.city.name,
          country: item.city.country,
          score: item.overallScore,
          line: lead ? `${PLANET_DISPLAY[lead.planet]} ${lead.angle}` : undefined,
        };
      }),
    [topCities],
  );

  const dominantLine = chartSignature
    ? `${PLANET_DISPLAY[chartSignature.dominantPlanet]} ${chartSignature.dominantAngle}`
    : selectedLines[0];

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      setStatus('error');
      setFeedback('Enter a valid email address so we can send your summary.');
      return;
    }

    setStatus('submitting');
    setFeedback(null);
    trackTelemetryEvent('email_summary_submit', {
      focus: focusDim,
      opt_in: marketingOptIn,
      highlights_count: topThree.length,
    });

    try {
      const response = await fetch('/api/email-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        body: JSON.stringify({
          email: trimmed,
          website,
          marketing_opt_in: marketingOptIn,
          summary: {
            focus: focusDim,
            headline: chartSignature?.headline,
            dominantLine,
            primaryCorridor: chartSignature?.primaryCorridor,
            selectedLines,
            topCities: topThree,
            locale: typeof document !== 'undefined' ? document.documentElement.lang || 'en' : 'en',
          },
        }),
      });

      const data = (await response.json().catch(() => null)) as EmailReportResponse | null;
      const outcome = resolveEmailSummaryOutcome(response.ok, data);
      setStatus(outcome.status);
      setFeedback(outcome.feedback);
      if (outcome.clearEmail) {
        setEmail('');
      }
      if (outcome.telemetryEvent === 'email_summary_error') {
        trackTelemetryEvent('email_summary_error', { reason: outcome.errorReason ?? 'request_failed' });
        return;
      }
      trackTelemetryEvent('email_summary_success', {
        delivered: Boolean(data?.delivered),
        saved: Boolean(data?.saved),
        opt_in: marketingOptIn,
      });
    } catch {
      setStatus('error');
      setFeedback('Unable to reach the summary service right now. Please try again shortly.');
      trackTelemetryEvent('email_summary_error', { reason: 'network_error' });
    }
  };

  return (
    <section
      className="email-summary-card no-print"
      aria-labelledby="mys-email-summary-heading"
    >
      <div className="email-summary-card__head">
        <div className="email-summary-card__title-row">
          <Mail size={15} className="accent-icon" aria-hidden="true" />
          <h3 id="mys-email-summary-heading" className="email-summary-card__title">
            Email my astrocartography summary
          </h3>
        </div>
        <p className="email-summary-card__lead">
          Keep a clean digest of your top destinations and active planetary lines for later reading.
        </p>
      </div>

      {(dominantLine || topThree.length > 0) && (
        <div className="email-summary-card__preview" aria-label="Anonymized summary contents">
          {dominantLine && (
            <div className="email-summary-card__meta-row">
              <span>Lead line</span>
              <strong className="tabular">{dominantLine}</strong>
            </div>
          )}
          {topThree.length > 0 && (
            <div className="email-summary-card__meta-row">
              <span>Top cities</span>
              <strong className="tabular">{topThree.map((c) => c.name).join(', ')}</strong>
            </div>
          )}
        </div>
      )}

      <form className="email-summary-card__form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field__label" htmlFor={emailId}>
            Email address
          </label>
          <input
            id={emailId}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            className="obs-input"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status === 'error') {
                setStatus('idle');
                setFeedback(null);
              }
            }}
            disabled={status === 'submitting'}
          />
        </div>

        {/* Honeypot anti-spam field — invisible to humans */}
        <div className="email-summary-card__hp" aria-hidden="true">
          <label htmlFor={honeypotId}>Website</label>
          <input
            id={honeypotId}
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <label className="checkbox-row email-summary-card__optin" htmlFor={optInId}>
          <input
            id={optInId}
            type="checkbox"
            checked={marketingOptIn}
            onChange={(e) => setMarketingOptIn(e.target.checked)}
            disabled={status === 'submitting'}
          />
          <span>
            Send me occasional astrocartography guides &amp; new line features (unsubscribe anytime)
          </span>
        </label>

        <button
          type="submit"
          className="btn btn--brass btn--full"
          disabled={status === 'submitting'}
        >
          {status === 'sent' || status === 'saved' ? (
            <>
              <Check size={14} aria-hidden="true" />
              <span>Summary requested</span>
            </>
          ) : status === 'submitting' ? (
            <span>Sending summary…</span>
          ) : (
            <span>Email me my summary</span>
          )}
        </button>

        {feedback && (
          <p
            role="status"
            aria-live="polite"
            className={`email-summary-card__status ${
              status === 'error'
                ? 'email-summary-card__status--error'
                : 'email-summary-card__status--ok'
            }`}
          >
            {feedback}
          </p>
        )}

        <p className="email-summary-card__privacy">
          <ShieldCheck size={13} className="accent-icon" aria-hidden="true" />
          <span>
            Only your email and public line/city highlights are sent. Birth date, time, and
            birthplace remain strictly in your browser.
          </span>
        </p>
      </form>
    </section>
  );
}
