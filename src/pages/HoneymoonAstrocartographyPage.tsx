import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Orbit,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  Angle,
  BirthInput,
  ChartSignature,
  CityLocation,
  CoupleCityScoreResult,
  Planet,
} from '../engine/types';
import {
  ORB_MAX_KM,
  computeChartFromBirthInput,
  computeChartSignature,
  computeParanCrossings,
  scoreCities,
  scoreCouples,
} from '../engine';
import { PLANET_COLORS } from '../data/interpretations';
import rawCities from '../data/relocationCities.json';
import {
  COMMON_TIMEZONES,
  HONEYMOON_DESCRIPTION,
  HONEYMOON_DESTINATIONS,
  HONEYMOON_FAQS,
  HONEYMOON_HEADLINE,
  HONEYMOON_LINE_ARCHETYPES,
  SAMPLE_COUPLE_PAIRS,
  type HoneymoonDestinationSpec,
  type HoneymoonMood,
  type HoneymoonSetting,
} from '../data/honeymoonGuide';
import { EmailSummaryCard } from '../components/EmailSummaryCard';
import { emitPricingMicroscope } from '../lib/pricingMicroscope';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

const ALL_CITIES = rawCities as CityLocation[];
const CITY_BY_ID = new Map<string, CityLocation>(ALL_CITIES.map((city) => [city.id, city]));

const HONEYMOON_CITIES: CityLocation[] = HONEYMOON_DESTINATIONS.map((spec) => {
  const match = CITY_BY_ID.get(spec.id);
  if (!match) {
    throw new Error(`Missing honeymoon destination in relocationCities.json: ${spec.id}`);
  }
  return match;
});

const SPEC_BY_ID = new Map<string, HoneymoonDestinationSpec>(
  HONEYMOON_DESTINATIONS.map((spec) => [spec.id, spec]),
);

const CAUTION_PLANETS = new Set<Planet>(['Saturn', 'Mars', 'Pluto']);
const ROMANTIC_EMAIL_PLANETS: ReadonlySet<Planet> = new Set<Planet>([
  'Venus',
  'Jupiter',
  'Sun',
  'Moon',
]);
const ROMANTIC_EMAIL_ANGLES: ReadonlySet<Angle> = new Set<Angle>(['DSC', 'ASC', 'IC']);

const MOOD_OPTIONS: readonly { id: HoneymoonMood; label: string }[] = [
  { id: 'all', label: 'All moods' },
  { id: 'venus', label: 'Venus romance' },
  { id: 'jupiter', label: 'Jupiter adventure' },
  { id: 'sun', label: 'Sunlit joy' },
  { id: 'sanctuary', label: 'Quiet sanctuary' },
];

const SETTING_OPTIONS: readonly { id: HoneymoonSetting; label: string }[] = [
  { id: 'all', label: 'All settings' },
  { id: 'coastal', label: 'Coastal & island' },
  { id: 'heritage', label: 'Heritage & sanctuary' },
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidLocalChartInput(dateStr: string, timeStr: string): boolean {
  if (!ISO_DATE_RE.test(dateStr) || !TIME_RE.test(timeStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (y < 1900 || y > 2027 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

function formatLeadInfluence(
  result: CoupleCityScoreResult['scoreA'],
): { label: string; km: number | null; caution: boolean } {
  const lead = result.influences[0] ?? result.closestLine;
  if (!lead) return { label: 'Open sky', km: null, caution: false };
  const label = `${PLANET_COLORS[lead.planet].label} ${lead.angle}`;
  const km = Math.round(lead.distanceKm);
  const caution = CAUTION_PLANETS.has(lead.planet) && km <= 260;
  return { label, km, caution };
}

function hasMoodMatch(
  entry: CoupleCityScoreResult,
  spec: HoneymoonDestinationSpec,
  mood: HoneymoonMood,
): boolean {
  if (mood === 'all') return true;
  if (spec.moodTags.includes(mood)) return true;
  const activePlanets = new Set(entry.sharedLines.map((line) => line.planet));
  if (mood === 'venus') return activePlanets.has('Venus') || entry.scores.Love >= 62;
  if (mood === 'jupiter') return activePlanets.has('Jupiter') || entry.scores.Nomad >= 60;
  if (mood === 'sun') return activePlanets.has('Sun');
  return activePlanets.has('Moon') || entry.scores.Peace >= 62;
}

const HONEYMOON_PAGE_CSS = `
  .honeymoon-guide .mys-mono-main {
    max-width: 980px;
  }

  .honeymoon-guide .hm-breadcrumb {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
    margin-bottom: 24px;
    font-size: 0.88rem;
    color: var(--ed-muted);
  }

  .honeymoon-guide .hm-breadcrumb a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--ed-muted);
    text-decoration: none;
    border-bottom: 1px solid transparent;
  }

  .honeymoon-guide .hm-breadcrumb a:hover {
    color: var(--ed-accent);
    border-bottom-color: var(--ed-accent);
  }

  .honeymoon-guide .hm-hero-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(260px, 0.85fr);
    gap: 28px 36px;
    align-items: start;
  }

  .honeymoon-guide .hm-hero-aside {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-strong);
    padding: 20px 20px 18px;
  }

  .honeymoon-guide .hm-hero-aside h2 {
    font-size: 1.2rem;
    margin: 0 0 10px;
  }

  .honeymoon-guide .hm-hero-aside ul {
    margin: 0;
    padding-left: 18px;
    color: var(--ed-ink-soft);
    font-size: 0.9rem;
  }

  .honeymoon-guide .hm-hero-aside li {
    margin-bottom: 8px;
  }

  .honeymoon-guide .hm-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    margin: 22px 0 12px;
  }

  .honeymoon-guide .hm-actions a,
  .honeymoon-guide .hm-chip,
  .honeymoon-guide .hm-tab-btn,
  .honeymoon-guide .hm-faq summary {
    min-height: 44px;
  }

  .honeymoon-guide .hm-plate {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    padding: 22px 20px 16px;
    margin: 24px 0 8px;
  }

  .honeymoon-guide .hm-finder {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-strong);
    padding: 26px 24px;
    margin-top: 22px;
  }

  .honeymoon-guide .hm-finder__top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px 18px;
    padding-bottom: 18px;
    border-bottom: 1px solid var(--ed-rule-faint);
    margin-bottom: 18px;
  }

  .honeymoon-guide .hm-tab-row,
  .honeymoon-guide .hm-chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .honeymoon-guide .hm-tab-btn,
  .honeymoon-guide .hm-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 0 14px;
    background: transparent;
    color: var(--ed-ink-soft);
    border: 1px solid var(--ed-rule);
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.88rem;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.16s ease, background-color 0.16s ease, color 0.16s ease;
  }

  .honeymoon-guide .hm-tab-btn:hover,
  .honeymoon-guide .hm-chip:hover {
    border-color: var(--ed-accent);
    color: var(--ed-ink);
  }

  .honeymoon-guide .hm-tab-btn[aria-pressed="true"],
  .honeymoon-guide .hm-chip[aria-pressed="true"] {
    background: var(--ed-accent);
    border-color: var(--ed-accent);
    color: var(--ed-accent-ink);
    font-weight: 600;
  }

  .honeymoon-guide .hm-tab-btn:focus-visible,
  .honeymoon-guide .hm-chip:focus-visible,
  .honeymoon-guide .hm-input:focus-visible,
  .honeymoon-guide .hm-select:focus-visible {
    outline: 2px solid var(--ed-accent);
    outline-offset: 2px;
  }

  .honeymoon-guide .hm-custom-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    margin: 16px 0 18px;
  }

  .honeymoon-guide .hm-partner-box {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    border-top: 3px solid var(--ed-accent);
    padding: 16px;
  }

  .honeymoon-guide .hm-partner-box--b {
    border-top-color: var(--ed-rose);
  }

  .honeymoon-guide .hm-partner-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.92rem;
    font-weight: 600;
    color: var(--ed-ink);
    margin: 0 0 12px;
  }

  .honeymoon-guide .hm-field-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 10px;
  }

  .honeymoon-guide .hm-field label {
    display: block;
    font-size: 0.78rem;
    color: var(--ed-muted);
    margin-bottom: 4px;
  }

  .honeymoon-guide .hm-input,
  .honeymoon-guide .hm-select {
    width: 100%;
    min-height: 44px;
    padding: 8px 10px;
    background: var(--ed-bg);
    color: var(--ed-ink);
    border: 1px solid var(--ed-rule-strong);
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.9rem;
  }

  .honeymoon-guide .hm-filter-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 14px 20px;
    margin: 16px 0 20px;
    padding-top: 14px;
    border-top: 1px solid var(--ed-rule-faint);
  }

  .honeymoon-guide .hm-filter-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .honeymoon-guide .hm-filter-label {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.75rem;
    color: var(--ed-muted);
  }

  .honeymoon-guide .hm-podium {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
    margin: 18px 0 24px;
  }

  .honeymoon-guide .hm-city-card {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    padding: 18px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .honeymoon-guide .hm-city-card--lead {
    border-color: var(--ed-accent);
  }

  .honeymoon-guide .hm-city-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .honeymoon-guide .hm-city-name {
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.32rem;
    font-weight: 600;
    color: var(--ed-ink);
    line-height: 1.15;
    margin: 0;
  }

  .honeymoon-guide .hm-city-country {
    font-size: 0.82rem;
    color: var(--ed-muted);
  }

  .honeymoon-guide .hm-score-badge {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 1.05rem;
    font-weight: 600;
    color: var(--ed-accent);
    background: var(--ed-surface-subtle);
    border: 1px solid var(--ed-rule);
    padding: 4px 8px;
    white-space: nowrap;
  }

  .honeymoon-guide .hm-meter-row {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 0.8rem;
    color: var(--ed-muted);
  }

  .honeymoon-guide .hm-meter-track {
    width: 100%;
    height: 6px;
    background: var(--ed-rule-faint);
    overflow: hidden;
  }

  .honeymoon-guide .hm-meter-fill {
    height: 100%;
    background: var(--ed-accent);
  }

  .honeymoon-guide .hm-partner-lines {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 0;
    border-top: 1px solid var(--ed-rule-faint);
    border-bottom: 1px solid var(--ed-rule-faint);
    font-size: 0.84rem;
  }

  .honeymoon-guide .hm-partner-line-item {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    align-items: baseline;
  }

  .honeymoon-guide .hm-dot-a {
    color: var(--ed-accent);
    font-weight: 600;
  }

  .honeymoon-guide .hm-dot-b {
    color: var(--ed-rose);
    font-weight: 600;
  }

  .honeymoon-guide .hm-echo-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 0.78rem;
    color: var(--ed-positive);
    border: 1px solid var(--ed-rule);
    padding: 3px 8px;
    width: fit-content;
  }

  .honeymoon-guide .hm-caution-tag {
    color: var(--ed-negative);
    font-size: 0.78rem;
  }

  .honeymoon-guide .hm-card-foot {
    margin-top: auto;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px;
    font-size: 0.84rem;
    padding-top: 4px;
  }

  .honeymoon-guide .hm-card-foot a {
    color: var(--ed-accent);
    text-decoration: none;
    font-weight: 500;
  }

  .honeymoon-guide .hm-card-foot a:hover {
    text-decoration: underline;
  }

  .honeymoon-guide .hm-archetype-stack {
    display: flex;
    flex-direction: column;
    gap: 24px;
    margin-top: 22px;
  }

  .honeymoon-guide .hm-archetype {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    padding: 24px 24px 20px;
  }

  .honeymoon-guide .hm-archetype__head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px 16px;
    margin-bottom: 10px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--ed-rule-faint);
  }

  .honeymoon-guide .hm-archetype__vibe {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.78rem;
    color: var(--ed-accent);
  }

  .honeymoon-guide .hm-angle-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    margin: 16px 0 18px;
  }

  .honeymoon-guide .hm-angle-cell {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule-faint);
    padding: 14px;
  }

  .honeymoon-guide .hm-angle-cell strong {
    display: block;
    font-size: 0.88rem;
    color: var(--ed-ink);
    margin-bottom: 6px;
  }

  .honeymoon-guide .hm-angle-cell p {
    margin: 0;
    font-size: 0.88rem;
  }

  .honeymoon-guide .hm-dossier-bridge {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule-strong);
    padding: 28px 26px;
  }

  .honeymoon-guide .hm-dossier-preview-strip {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin: 18px 0 22px;
  }

  .honeymoon-guide .hm-dossier-slot {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    padding: 14px;
  }

  .honeymoon-guide .hm-dossier-slot__rank {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.74rem;
    color: var(--ed-accent);
    display: block;
    margin-bottom: 4px;
  }

  .honeymoon-guide .hm-conversion-split {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
    gap: 24px;
    align-items: start;
    margin-top: 22px;
  }

  .honeymoon-guide .hm-email-host {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-strong);
    padding: 22px 22px 20px;
    --border-brass: var(--ed-rule-strong);
    --ink-primary: var(--ed-ink);
    --ink-muted: var(--ed-muted);
    --tone-stable: var(--ed-positive);
    --tone-sensitive: var(--ed-negative);
  }

  .honeymoon-guide .hm-email-host .email-summary-card {
    margin-top: 0;
    padding: 0;
    border-top: none;
  }

  .honeymoon-guide .hm-email-host .email-summary-card__title-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .honeymoon-guide .hm-email-host .email-summary-card__title {
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.35rem;
    color: var(--ed-ink);
    margin: 0;
  }

  .honeymoon-guide .hm-email-host .email-summary-card__lead,
  .honeymoon-guide .hm-email-host .email-summary-card__privacy {
    font-size: 0.88rem;
    color: var(--ed-muted);
  }

  .honeymoon-guide .hm-email-host .email-summary-card__privacy {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    margin: 12px 0 0;
  }

  .honeymoon-guide .hm-email-host .email-summary-card__preview {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule-faint);
    padding: 12px 14px;
    margin: 12px 0 14px;
    font-size: 0.88rem;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .honeymoon-guide .hm-email-host .email-summary-card__meta-row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    align-items: baseline;
  }

  .honeymoon-guide .hm-email-host .email-summary-card__form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .honeymoon-guide .hm-email-host .email-summary-card__hp {
    position: absolute;
    left: -9999px;
    width: 1px;
    height: 1px;
    overflow: hidden;
    opacity: 0;
    pointer-events: none;
  }

  .honeymoon-guide .hm-email-host .field__label {
    display: block;
    font-size: 0.82rem;
    color: var(--ed-muted);
    margin-bottom: 5px;
  }

  .honeymoon-guide .hm-email-host .obs-input {
    width: 100%;
    min-height: 44px;
    padding: 10px 12px;
    background: var(--ed-bg);
    color: var(--ed-ink);
    border: 1px solid var(--ed-rule-strong);
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.94rem;
  }

  .honeymoon-guide .hm-email-host .obs-input:focus-visible {
    outline: 2px solid var(--ed-accent);
    outline-offset: 2px;
  }

  .honeymoon-guide .hm-email-host .checkbox-row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    color: var(--ed-ink-soft);
    font-size: 0.86rem;
    line-height: 1.45;
    cursor: pointer;
  }

  .honeymoon-guide .hm-email-host .checkbox-row input[type="checkbox"] {
    width: 18px;
    height: 18px;
    margin-top: 2px;
    accent-color: var(--ed-accent);
    flex-shrink: 0;
  }

  .honeymoon-guide .hm-email-host .btn--brass {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 10px 18px;
    background: var(--ed-accent);
    color: var(--ed-accent-ink);
    border: 1px solid var(--ed-accent);
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.92rem;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.16s ease;
  }

  .honeymoon-guide .hm-email-host .btn--brass:hover:not(:disabled) {
    opacity: 0.9;
  }

  .honeymoon-guide .hm-email-host .btn--brass:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .honeymoon-guide .hm-email-host .btn--brass:focus-visible,
  .honeymoon-guide .hm-faq summary:focus-visible,
  .honeymoon-guide a:focus-visible {
    outline: 2px solid var(--ed-accent);
    outline-offset: 2px;
  }

  .honeymoon-guide .hm-email-host .email-summary-card__status {
    margin: 0;
    padding: 10px 12px;
    font-size: 0.86rem;
    line-height: 1.45;
    border: 1px solid var(--ed-rule);
    background: var(--ed-surface);
  }

  .honeymoon-guide .hm-email-host .email-summary-card__status--ok {
    color: var(--ed-positive);
    border-color: var(--ed-positive);
  }

  .honeymoon-guide .hm-email-host .email-summary-card__status--error {
    color: var(--ed-negative);
    border-color: var(--ed-negative);
  }

  .honeymoon-guide .hm-email-host .accent-icon {
    color: var(--ed-accent);
    flex-shrink: 0;
  }

  .honeymoon-guide .hm-pricing-card {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    padding: 22px 22px 20px;
  }

  .honeymoon-guide .hm-tier-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin: 14px 0 18px;
  }

  .honeymoon-guide .hm-tier-row {
    border-top: 1px solid var(--ed-rule-faint);
    padding-top: 12px;
  }

  .honeymoon-guide .hm-tier-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    margin-bottom: 4px;
  }

  .honeymoon-guide .hm-tier-price {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.96rem;
    font-weight: 600;
    color: var(--ed-accent);
    white-space: nowrap;
  }

  .honeymoon-guide .hm-faq details {
    border-bottom: 1px solid var(--ed-rule-faint);
  }

  .honeymoon-guide .hm-faq summary {
    display: flex;
    align-items: center;
    cursor: pointer;
    padding: 14px 0;
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.18rem;
    font-weight: 500;
    color: var(--ed-ink);
    list-style: none;
  }

  .honeymoon-guide .hm-faq summary::-webkit-details-marker {
    display: none;
  }

  .honeymoon-guide .hm-faq summary::before {
    content: '+';
    display: inline-block;
    width: 22px;
    color: var(--ed-accent);
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 1rem;
    flex-shrink: 0;
  }

  .honeymoon-guide .hm-faq details[open] summary::before {
    content: '−';
  }

  .honeymoon-guide .hm-faq details p {
    margin: 0 0 18px 22px;
    color: var(--ed-ink-soft);
    font-size: 0.96rem;
    max-width: 66ch;
  }

  .honeymoon-guide .hm-mono-num {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.85rem;
    white-space: nowrap;
  }

  @media (max-width: 860px) {
    .honeymoon-guide .hm-hero-grid,
    .honeymoon-guide .hm-podium,
    .honeymoon-guide .hm-angle-grid,
    .honeymoon-guide .hm-dossier-preview-strip,
    .honeymoon-guide .hm-conversion-split,
    .honeymoon-guide .hm-custom-grid {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 640px) {
    .honeymoon-guide .mys-mono-main {
      padding: 34px 18px 72px;
    }

    .honeymoon-guide .hm-finder,
    .honeymoon-guide .hm-archetype,
    .honeymoon-guide .hm-dossier-bridge,
    .honeymoon-guide .hm-email-host,
    .honeymoon-guide .hm-pricing-card {
      padding: 18px 16px;
    }

    .honeymoon-guide .hm-field-row {
      grid-template-columns: 1fr;
    }

    .honeymoon-guide .mys-mono-table th,
    .honeymoon-guide .mys-mono-table td {
      padding: 10px 8px;
      font-size: 0.82rem;
    }
  }
`;

export function HoneymoonAstrocartographyPage({ theme = 'nocturne' }: SeoPageProps) {
  const [pairMode, setPairMode] = useState<'sample' | 'custom'>('sample');
  const [selectedPairId, setSelectedPairId] = useState<string>(SAMPLE_COUPLE_PAIRS[0].id);
  const [mood, setMood] = useState<HoneymoonMood>('all');
  const [setting, setSetting] = useState<HoneymoonSetting>('all');

  // Custom local-only couple chart inputs (zero network transmission, zero URL query state)
  const [customADate, setCustomADate] = useState('1991-05-14');
  const [customATime, setCustomATime] = useState('08:40');
  const [customATz, setCustomATz] = useState('America/New_York');
  const [customBDate, setCustomBDate] = useState('1992-09-22');
  const [customBTime, setCustomBTime] = useState('19:15');
  const [customBTz, setCustomBTz] = useState('Europe/London');

  const activeSamplePair = useMemo(
    () => SAMPLE_COUPLE_PAIRS.find((p) => p.id === selectedPairId) ?? SAMPLE_COUPLE_PAIRS[0],
    [selectedPairId],
  );

  const customValid =
    isValidLocalChartInput(customADate, customATime) &&
    isValidLocalChartInput(customBDate, customBTime);

  const activeInputs = useMemo<{
    labelA: string;
    labelB: string;
    inputA: BirthInput;
    inputB: BirthInput;
    isCustom: boolean;
  }>(() => {
    if (pairMode === 'custom' && customValid) {
      return {
        labelA: 'Partner A (your local chart)',
        labelB: 'Partner B (your local chart)',
        inputA: {
          birthDate: customADate,
          birthTime: customATime,
          tz: customATz,
          city: 'Partner A',
        },
        inputB: {
          birthDate: customBDate,
          birthTime: customBTime,
          tz: customBTz,
          city: 'Partner B',
        },
        isCustom: true,
      };
    }
    return {
      labelA: activeSamplePair.partnerALabel,
      labelB: activeSamplePair.partnerBLabel,
      inputA: activeSamplePair.partnerA,
      inputB: activeSamplePair.partnerB,
      isCustom: false,
    };
  }, [
    pairMode,
    customValid,
    customADate,
    customATime,
    customATz,
    customBDate,
    customBTime,
    customBTz,
    activeSamplePair,
  ]);

  const coupleEngine = useMemo(() => {
    const chartA = computeChartFromBirthInput(activeInputs.inputA);
    const chartB = computeChartFromBirthInput(activeInputs.inputB);
    const allCoupleCities = scoreCouples(chartA.lines, chartB.lines, HONEYMOON_CITIES);
    const singleScoredA = scoreCities(chartA.lines, HONEYMOON_CITIES);
    const paransA = computeParanCrossings(chartA.lines);
    const signatureA: ChartSignature = computeChartSignature(
      chartA.lines,
      singleScoredA,
      paransA,
    );
    return { allCoupleCities, signatureA };
  }, [activeInputs]);

  const filteredResults = useMemo(() => {
    const matched = coupleEngine.allCoupleCities.filter((entry) => {
      const spec = SPEC_BY_ID.get(entry.city.id);
      if (!spec) return false;
      if (setting !== 'all' && spec.setting !== setting) return false;
      return hasMoodMatch(entry, spec, mood);
    });
    return matched.length > 0 ? matched : coupleEngine.allCoupleCities.slice(0, 6);
  }, [coupleEngine.allCoupleCities, mood, setting]);

  const topThree = filteredResults.slice(0, 3);
  const tableRows = filteredResults.slice(0, 10);

  const emailTopCities = useMemo(
    () =>
      topThree.map((entry) => ({
        ...entry.scoreA,
        overallScore: entry.coupleScore,
      })),
    [topThree],
  );

  const emailSignature: ChartSignature = useMemo(() => {
    const lead = topThree[0];
    const leadLine = lead?.sharedLines[0];
    return {
      ...coupleEngine.signatureA,
      headline: lead
        ? `Honeymoon Shortlist led by ${lead.city.name} (${lead.coupleScore}/100)`
        : 'Honeymoon Astrocartography Shortlist',
      dominantPlanet: leadLine?.planet ?? 'Venus',
      dominantAngle: leadLine?.angle ?? 'DSC',
      primaryCorridor: lead ? `${lead.city.name}, ${lead.city.country}` : 'Shared Honeymoon Atlas',
    };
  }, [coupleEngine.signatureA, topThree]);

  return (
    <div className="mys-mono-page honeymoon-guide" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + HONEYMOON_PAGE_CSS}</style>

      <main className="mys-mono-main">
        <article>
          <nav className="hm-breadcrumb" aria-label="Breadcrumb">
            <a href="/">MapYourStars</a>
            <span aria-hidden="true">/</span>
            <a href="/lines/">Planetary lines</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page" style={{ color: 'var(--ed-ink)' }}>
              Honeymoon astrocartography
            </span>
          </nav>

          {/* Hero */}
          <header style={{ paddingBottom: '36px' }}>
            <div className="hm-hero-grid">
              <div>
                <h1>{HONEYMOON_HEADLINE}</h1>
                <p className="mys-mono-lead">{HONEYMOON_DESCRIPTION}</p>
                <p className="mys-mono-prose" style={{ marginBottom: 0 }}>
                  A great honeymoon city does not ask one partner to love the destination while the
                  other fights fatigue. Compare both birth charts side by side across{' '}
                  <strong>Venus</strong>, <strong>Jupiter</strong>, and <strong>Sun</strong> lines,
                  verify kilometer distances inside the 350 km orb, and carry your top three
                  shortlisted cities straight into the zero-PII AI Travel &amp; Relocation Dossier.
                </p>

                <div className="hm-actions">
                  <a className="mys-mono-btn-primary" href="/?tab=together">
                    <Users size={15} aria-hidden="true" />
                    Open Couples 3D Globe
                  </a>
                  <a className="mys-mono-btn-ghost" href="/?planet=Venus&angle=DSC">
                    <Orbit size={15} aria-hidden="true" />
                    Explore Venus DSC Line
                  </a>
                  <a className="mys-mono-btn-ghost" href="/?mode=ai-dossier">
                    <Sparkles size={15} aria-hidden="true" />
                    Preview AI 3-City Dossier
                  </a>
                </div>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                  Free 3D globe &amp; all 48 planetary lines forever. Optional keepsake PDF city
                  dossier is a one-time $19 Personal or $29 Couples edition—never a subscription.
                </p>
              </div>

              <aside className="hm-hero-aside" aria-label="Honeymoon selection checklist">
                <h2>Three checks before booking</h2>
                <ul>
                  <li>
                    <strong>Balance over peak score:</strong> Favor cities where both partners land
                    in supportive orbs rather than a 95 vs. 40 split.
                  </li>
                  <li>
                    <strong>Spot Crucible friction:</strong> Check if Saturn, Mars, or Pluto sits
                    within 260 km for either partner.
                  </li>
                  <li>
                    <strong>Match season and pace:</strong> Pair your strongest Venus, Jupiter, or
                    Sun corridor with direct flights and unhurried mornings.
                  </li>
                </ul>
              </aside>
            </div>
          </header>

          {/* Custom Celestial SVG Diagram */}
          <section className="mys-mono-section" aria-labelledby="overlap-geometry-heading">
            <h2 id="overlap-geometry-heading">
              How two birth charts intersect inside a 350 km honeymoon orb
            </h2>
            <p className="mys-mono-prose">
              Your lines rarely overlap at 0 km—and they do not need to. MapYourStars blends each
              partner’s deterministic VSOP87 distances using a smooth raised-cosine orb out to{' '}
              <strong>{ORB_MAX_KM} km</strong> (100% weight on the curve, 50% at 175 km, 0% beyond
              350 km), weighting 70% mean score and 30% minimum score plus a mutual intersection
              bonus so neither traveler is left on an exhausting corridor.
            </p>

            <figure className="hm-plate">
              <svg
                viewBox="0 0 720 250"
                width="100%"
                role="img"
                aria-label="Diagram showing Partner A Venus DSC curve intersecting Partner B Jupiter ASC curve with a shared 350 km honeymoon balance zone and an avoided Saturn crucible zone"
                style={{ display: 'block', height: 'auto' }}
              >
                <rect
                  x="32"
                  y="24"
                  width="656"
                  height="176"
                  fill="none"
                  stroke="var(--ed-rule)"
                  strokeWidth="1"
                />
                {/* Graticule */}
                <line x1="32" y1="82" x2="688" y2="82" stroke="var(--ed-rule-faint)" strokeWidth="1" />
                <line x1="32" y1="140" x2="688" y2="140" stroke="var(--ed-rule-faint)" strokeWidth="1" />
                <line x1="196" y1="24" x2="196" y2="200" stroke="var(--ed-rule-faint)" strokeWidth="1" />
                <line x1="360" y1="24" x2="360" y2="200" stroke="var(--ed-rule-faint)" strokeWidth="1" />
                <line x1="524" y1="24" x2="524" y2="200" stroke="var(--ed-rule-faint)" strokeWidth="1" />

                {/* Shared 350 km Harmony Orb */}
                <ellipse
                  cx="352"
                  cy="112"
                  rx="76"
                  ry="48"
                  fill="var(--ed-surface-subtle)"
                  stroke="var(--ed-positive)"
                  strokeWidth="1.4"
                  strokeDasharray="4 4"
                />

                {/* Partner A: Venus DSC (Brass Gold) */}
                <path
                  d="M 218 24 C 258 66, 304 94, 352 112 C 402 132, 444 162, 486 200"
                  fill="none"
                  stroke="var(--ed-accent)"
                  strokeWidth="2.6"
                />

                {/* Partner B: Jupiter ASC (Rose Gilt) */}
                <path
                  d="M 476 24 C 434 62, 396 90, 352 112 C 306 136, 266 164, 224 200"
                  fill="none"
                  stroke="var(--ed-rose)"
                  strokeWidth="2.6"
                  strokeDasharray="8 4"
                />

                {/* Avoided Saturn Meridian on far right */}
                <line
                  x1="604"
                  y1="24"
                  x2="604"
                  y2="200"
                  stroke="var(--ed-negative)"
                  strokeWidth="1.8"
                  strokeDasharray="3 5"
                />

                {/* Sweet-spot destination marker */}
                <circle cx="352" cy="112" r="6" fill="var(--ed-accent)" />
                <circle cx="352" cy="112" r="11" fill="none" stroke="var(--ed-rose)" strokeWidth="1.5" />

                {/* Labels */}
                <text x="198" y="16" fontSize="11" fill="var(--ed-accent)" fontWeight="600">
                  Partner A · Venus DSC
                </text>
                <text x="430" y="16" fontSize="11" fill="var(--ed-rose)" fontWeight="600">
                  Partner B · Jupiter ASC
                </text>
                <text x="604" y="16" textAnchor="middle" fontSize="11" fill="var(--ed-negative)">
                  Saturn IC (avoid &lt; 260 km)
                </text>
                <text
                  x="352"
                  y="176"
                  textAnchor="middle"
                  fontSize="11.5"
                  fill="var(--ed-positive)"
                  fontWeight="600"
                >
                  Balanced Honeymoon Window (both within 350 km orb)
                </text>
                <text x="360" y="226" textAnchor="middle" fontSize="11.5" fill="var(--ed-muted)">
                  Couple Score = 70% mean + 30% lower partner score + mutual intersection bonus (up to +6 pts).
                </text>
                <text x="360" y="242" textAnchor="middle" fontSize="11.5" fill="var(--ed-muted)">
                  Astronomical curves are deterministic VSOP87 geometry; romantic themes are symbolic travel prompts.
                </text>
              </svg>
              <figcaption className="mys-mono-figcaption">
                Figure 1. Dual-chart corridor overlap. A shared city inside both partners’ 350 km
                benefic orbs yields higher trip symmetry than chasing one partner’s solitary line.
              </figcaption>
            </figure>
          </section>

          {/* Interactive Couple Honeymoon City Finder */}
          <section className="mys-mono-section" aria-labelledby="couple-finder-heading">
            <h2 id="couple-finder-heading">Interactive honeymoon couple city finder</h2>
            <p className="mys-mono-prose">
              Explore {HONEYMOON_CITIES.length} curated honeymoon destinations computed live in your
              browser with deterministic VSOP87 planetary geometry. Switch between documented
              specimen pairs or enter your own two birth times locally—nothing leaves your tab.
            </p>

            <div className="hm-finder">
              <div className="hm-finder__top">
                <div className="hm-tab-row" role="group" aria-label="Chart input mode">
                  <button
                    type="button"
                    className="hm-tab-btn"
                    aria-pressed={pairMode === 'sample'}
                    onClick={() => setPairMode('sample')}
                  >
                    Verified sample pairs
                  </button>
                  <button
                    type="button"
                    className="hm-tab-btn"
                    aria-pressed={pairMode === 'custom'}
                    onClick={() => setPairMode('custom')}
                  >
                    Enter your own two charts (local)
                  </button>
                </div>

                <span
                  className="mys-mono-muted"
                  style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <ShieldCheck size={14} aria-hidden="true" style={{ color: 'var(--ed-accent)' }} />
                  100% browser-local calculation
                </span>
              </div>

              {pairMode === 'sample' ? (
                <div>
                  <div className="hm-chip-row" role="group" aria-label="Choose a sample couple">
                    {SAMPLE_COUPLE_PAIRS.map((pair) => (
                      <button
                        key={pair.id}
                        type="button"
                        className="hm-chip"
                        aria-pressed={selectedPairId === pair.id}
                        onClick={() => setSelectedPairId(pair.id)}
                      >
                        {pair.label}
                      </button>
                    ))}
                  </div>
                  <p className="mys-mono-muted" style={{ margin: '12px 0 0', fontSize: '0.88rem' }}>
                    {activeSamplePair.subtitle}
                  </p>
                </div>
              ) : (
                <div>
                  <div className="hm-custom-grid">
                    <div className="hm-partner-box">
                      <p className="hm-partner-title">
                        <span>Partner A</span>
                        <span className="hm-dot-a">Brass orbit</span>
                      </p>
                      <div className="hm-field-row">
                        <div className="hm-field">
                          <label htmlFor="hm-partner-a-date">Birth date</label>
                          <input
                            id="hm-partner-a-date"
                            type="date"
                            className="hm-input"
                            value={customADate}
                            onChange={(e) => setCustomADate(e.target.value)}
                          />
                        </div>
                        <div className="hm-field">
                          <label htmlFor="hm-partner-a-time">Local time (24h)</label>
                          <input
                            id="hm-partner-a-time"
                            type="time"
                            className="hm-input"
                            value={customATime}
                            onChange={(e) => setCustomATime(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="hm-field">
                        <label htmlFor="hm-partner-a-tz">Birth timezone</label>
                        <select
                          id="hm-partner-a-tz"
                          className="hm-select"
                          value={customATz}
                          onChange={(e) => setCustomATz(e.target.value)}
                        >
                          {COMMON_TIMEZONES.map((item) => (
                            <option key={item.tz} value={item.tz}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="hm-partner-box hm-partner-box--b">
                      <p className="hm-partner-title">
                        <span>Partner B</span>
                        <span className="hm-dot-b">Rose orbit</span>
                      </p>
                      <div className="hm-field-row">
                        <div className="hm-field">
                          <label htmlFor="hm-partner-b-date">Birth date</label>
                          <input
                            id="hm-partner-b-date"
                            type="date"
                            className="hm-input"
                            value={customBDate}
                            onChange={(e) => setCustomBDate(e.target.value)}
                          />
                        </div>
                        <div className="hm-field">
                          <label htmlFor="hm-partner-b-time">Local time (24h)</label>
                          <input
                            id="hm-partner-b-time"
                            type="time"
                            className="hm-input"
                            value={customBTime}
                            onChange={(e) => setCustomBTime(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="hm-field">
                        <label htmlFor="hm-partner-b-tz">Birth timezone</label>
                        <select
                          id="hm-partner-b-tz"
                          className="hm-select"
                          value={customBTz}
                          onChange={(e) => setCustomBTz(e.target.value)}
                        >
                          {COMMON_TIMEZONES.map((item) => (
                            <option key={item.tz} value={item.tz}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                  {!customValid && (
                    <p
                      role="alert"
                      style={{ color: 'var(--ed-negative)', fontSize: '0.88rem', margin: '0 0 10px' }}
                    >
                      Enter a valid birth date (1900–2027) and 24-hour time for both partners to
                      update the shortlist; showing the reference sample until both fields are
                      complete.
                    </p>
                  )}
                  <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.84rem' }}>
                    Need exact birthplace search across 2,800+ world cities and private hash-sync
                    invites?{' '}
                    <a href="/?tab=together" style={{ color: 'var(--ed-accent)' }}>
                      Open full Couples Together Mode on the 3D globe
                    </a>
                    .
                  </p>
                </div>
              )}

              {/* Mood & Setting Filters */}
              <div className="hm-filter-row">
                <div className="hm-filter-group">
                  <span className="hm-filter-label" id="hm-mood-label">
                    Planetary mood lens
                  </span>
                  <div className="hm-chip-row" role="group" aria-labelledby="hm-mood-label">
                    {MOOD_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className="hm-chip"
                        aria-pressed={mood === opt.id}
                        onClick={() => setMood(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="hm-filter-group">
                  <span className="hm-filter-label" id="hm-setting-label">
                    Destination setting
                  </span>
                  <div className="hm-chip-row" role="group" aria-labelledby="hm-setting-label">
                    {SETTING_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className="hm-chip"
                        aria-pressed={setting === opt.id}
                        onClick={() => setSetting(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Top 3 Couple Shortlist Cards */}
              <div className="hm-podium" aria-live="polite">
                {topThree.map((entry, idx) => {
                  const spec = SPEC_BY_ID.get(entry.city.id)!;
                  const leadA = formatLeadInfluence(entry.scoreA);
                  const leadB = formatLeadInfluence(entry.scoreB);
                  return (
                    <div
                      key={entry.city.id}
                      className={`hm-city-card ${idx === 0 ? 'hm-city-card--lead' : ''}`}
                    >
                      <div className="hm-city-head">
                        <div>
                          <h3 className="hm-city-name">{entry.city.name}</h3>
                          <span className="hm-city-country">
                            {entry.city.country} · {spec.seasonHint}
                          </span>
                        </div>
                        <span className="hm-score-badge" title="Shared Couple Harmony Score">
                          {entry.coupleScore}/100
                        </span>
                      </div>

                      <div>
                        <div className="hm-meter-row">
                          <span>Balance symmetry</span>
                          <strong style={{ color: 'var(--ed-ink)' }}>{entry.balanceScore}%</strong>
                        </div>
                        <div className="hm-meter-track" aria-hidden="true">
                          <div
                            className="hm-meter-fill"
                            style={{ width: `${entry.balanceScore}%` }}
                          />
                        </div>
                      </div>

                      <div className="hm-partner-lines">
                        <div className="hm-partner-line-item">
                          <span className="hm-dot-a">Partner A</span>
                          <span className="hm-mono-num">
                            {leadA.label}
                            {leadA.km !== null ? ` (${leadA.km} km)` : ''}
                          </span>
                        </div>
                        <div className="hm-partner-line-item">
                          <span className="hm-dot-b">Partner B</span>
                          <span className="hm-mono-num">
                            {leadB.label}
                            {leadB.km !== null ? ` (${leadB.km} km)` : ''}
                          </span>
                        </div>
                        {(leadA.caution || leadB.caution) && (
                          <span className="hm-caution-tag">
                            Note: tight Mars/Saturn/Pluto proximity for one partner—check pace.
                          </span>
                        )}
                      </div>

                      {entry.echoPlanets.length > 0 && (
                        <span className="hm-echo-pill">
                          Echo planet:{' '}
                          {entry.echoPlanets.map((p) => PLANET_COLORS[p].label).join(', ')}
                        </span>
                      )}

                      <p style={{ margin: 0, fontSize: '0.86rem' }}>{spec.paceNote}</p>

                      <div className="hm-card-foot">
                        <a href={`/?city=${entry.city.id}`}>View on 3D Globe</a>
                        <span className="mys-mono-muted">
                          Love {entry.scores.Love} · Peace {entry.scores.Peace}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Ranked Honeymoon Comparison Table */}
              <div className="mys-mono-table-wrap">
                <table className="mys-mono-table" aria-label="Honeymoon couple city scores">
                  <thead>
                    <tr>
                      <th scope="col">Destination</th>
                      <th scope="col" className="num">
                        Couple
                      </th>
                      <th scope="col" className="num">
                        Love
                      </th>
                      <th scope="col" className="num">
                        Balance
                      </th>
                      <th scope="col">Partner A nearest</th>
                      <th scope="col">Partner B nearest</th>
                      <th scope="col">Best season</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((entry) => {
                      const spec = SPEC_BY_ID.get(entry.city.id)!;
                      const leadA = formatLeadInfluence(entry.scoreA);
                      const leadB = formatLeadInfluence(entry.scoreB);
                      return (
                        <tr key={entry.city.id}>
                          <th scope="row">
                            <a
                              href={`/?city=${entry.city.id}`}
                              style={{ color: 'var(--ed-ink)', textDecoration: 'none' }}
                            >
                              {entry.city.name}
                            </a>
                            <div className="mys-mono-muted" style={{ fontSize: '0.78rem' }}>
                              {entry.city.country}
                            </div>
                          </th>
                          <td className="num">{entry.coupleScore}</td>
                          <td className="num">{entry.scores.Love}</td>
                          <td className="num">{entry.balanceScore}%</td>
                          <td className="hm-mono-num">
                            {leadA.label}
                            {leadA.km !== null ? ` · ${leadA.km} km` : ''}
                          </td>
                          <td className="hm-mono-num">
                            {leadB.label}
                            {leadB.km !== null ? ` · ${leadB.km} km` : ''}
                          </td>
                          <td>{spec.seasonHint}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mys-mono-muted" style={{ margin: '10px 0 0', fontSize: '0.84rem' }}>
                Active charts: {activeInputs.labelA} &amp; {activeInputs.labelB}. Scores are
                symbolic travel prompts layered onto exact spherical distances—not guarantees of
                weather, romance, or logistics.
              </p>
            </div>
          </section>

          {/* Venus, Jupiter, and Sun Line Honeymoon Guide */}
          <section className="mys-mono-section" aria-labelledby="triad-lines-heading">
            <h2 id="triad-lines-heading">
              Venus, Jupiter, and Sun lines: choosing the tone of your honeymoon
            </h2>
            <p className="mys-mono-prose">
              Every couple pictures a different post-wedding rhythm. Some want languid coastal
              dinners; others want volcanic hikes, vineyard drives, and big-sky adventure. Match
              your itinerary style to the three primary honeymoon archetypes below, then inspect
              how ASC, DSC, IC, and MC shift the mood.
            </p>

            <div className="hm-archetype-stack">
              {HONEYMOON_LINE_ARCHETYPES.map((arch) => {
                const pal = PLANET_COLORS[arch.planet];
                return (
                  <div key={arch.planet} className="hm-archetype">
                    <div className="hm-archetype__head">
                      <h3 style={{ margin: 0 }}>
                        <span aria-hidden="true" style={{ color: pal.color, marginRight: 8 }}>
                          {pal.glyph}
                        </span>
                        {arch.headline}
                      </h3>
                      <span className="hm-archetype__vibe">{arch.vibeTag}</span>
                    </div>
                    <p className="mys-mono-prose">{arch.atmosphere}</p>

                    <div className="hm-angle-grid">
                      {arch.angleNuance.map((item) => (
                        <div key={item.angle} className="hm-angle-cell">
                          <strong>{item.label}</strong>
                          <p>{item.reading}</p>
                        </div>
                      ))}
                    </div>

                    <p style={{ margin: '0 0 8px', fontSize: '0.92rem' }}>
                      <strong>Best paired with:</strong> {arch.idealFor}
                    </p>
                    <p className="mys-mono-muted" style={{ margin: '0 0 14px', fontSize: '0.9rem' }}>
                      <strong>Pacing watch-out:</strong> {arch.watchOut}
                    </p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', fontSize: '0.88rem' }}>
                      <a href={arch.globeHref} style={{ color: 'var(--ed-accent)', fontWeight: 600 }}>
                        Isolate {pal.label} on 3D Globe
                      </a>
                      <a href={arch.guideHref} style={{ color: 'var(--ed-muted)' }}>
                        Read full {pal.label} line guide
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Crucible Caution & Birth-Time Check */}
          <section className="mys-mono-section mys-mono-prose" aria-labelledby="caution-heading">
            <h2 id="caution-heading">
              When to pause: Saturn, Mars, Pluto &amp; ±15-minute birth-time drift
            </h2>
            <p>
              Wedding weeks are joyful and exhausting. Even a dream island can feel unexpectedly
              tense if one partner’s tight <strong>Saturn</strong>, <strong>Mars</strong>, or{' '}
              <strong>Pluto</strong> line runs within 260 km without a strong Venus, Jupiter, or
              Moon counterbalance. MapYourStars flags those corridors as Crucible Zones so you can
              save high-intensity proving grounds for ambitious work sprints rather than your first
              week of marriage.
            </p>
            <ul className="mys-mono-list">
              <li>
                <strong>Check ±15 minutes before locking non-refundable hotels:</strong> Earth turns
                1° every 4 minutes, shifting meridians by 3.75° (roughly 260–417 km) across a
                15-minute uncertainty window. Use the Studio sensitivity check if either birth
                minute is rounded to the quarter hour.
              </li>
              <li>
                <strong>Consider Moon IC for pure recovery:</strong> If you are stepping off a huge
                celebration and want deep sleep, sea air, and unhurried mornings, a{' '}
                <a href="/lines/moon-line/" style={{ color: 'var(--ed-accent)' }}>
                  Moon line sanctuary
                </a>{' '}
                often outperforms louder capitals.
              </li>
              <li>
                <strong>Use geometry as a conversation starter, not a veto:</strong> If both of you
                have dreamed of Kyoto or Santorini for years, go—and use your relocated chart notes
                to pace the itinerary kindly.
              </li>
            </ul>
          </section>

          {/* AI 3-City Relocation & Travel Dossier Bridge */}
          <section className="mys-mono-section" aria-labelledby="ai-travel-dossier-heading">
            <div className="hm-dossier-bridge">
              <h2 id="ai-travel-dossier-heading" style={{ marginTop: 0 }}>
                Turn your top 3 honeymoon cities into an AI Travel &amp; Relocation Dossier
              </h2>
              <p className="mys-mono-prose">
                Once your couple shortlist narrows to three finalists, open the zero-PII{' '}
                <strong>AI 3-City Relocation &amp; Travel Dossier</strong>. It synthesizes
                anonymized kilometer distances, relocated Whole-Sign Rising shifts, active line
                pairings, and practical neighborhood trade-offs across your top three destinations—
                while your birth dates, birth times, and birthplaces remain strictly inside your
                browser.
              </p>

              <div className="hm-dossier-preview-strip" aria-label="Current top 3 finalists ready for dossier">
                {topThree.map((entry, idx) => {
                  const lead = entry.sharedLines[0];
                  return (
                    <div key={entry.city.id} className="hm-dossier-slot">
                      <span className="hm-dossier-slot__rank">Finalist #{idx + 1}</span>
                      <strong style={{ display: 'block', color: 'var(--ed-ink)', fontSize: '1rem' }}>
                        {entry.city.name}, {entry.city.country}
                      </strong>
                      <span className="mys-mono-muted" style={{ fontSize: '0.84rem' }}>
                        Couple {entry.coupleScore}/100 · Balance {entry.balanceScore}%
                        {lead
                          ? ` · ${PLANET_COLORS[lead.planet].label} ${lead.angle} (${Math.round(lead.distanceKm)} km)`
                          : ''}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="hm-actions" style={{ margin: 0 }}>
                <a className="mys-mono-btn-primary" href="/?mode=ai-dossier">
                  <Sparkles size={15} aria-hidden="true" />
                  Open AI 3-City Dossier
                </a>
                <a
                  className="mys-mono-btn-ghost"
                  href="/sample-report/#sample-ai-dossier-title"
                >
                  Preview Sample AI Dossier
                </a>
                <a className="mys-mono-btn-ghost" href="/compare-cities/">
                  Compare Two Cities Side by Side
                </a>
              </div>
            </div>
          </section>

          {/* First-Party Email Capture & Transparent One-Time Pricing Anchor */}
          <section className="mys-mono-section" aria-labelledby="save-and-pricing-heading">
            <h2 id="save-and-pricing-heading">
              Save your honeymoon shortlist &amp; explore keepsake editions
            </h2>
            <p className="mys-mono-prose">
              Send your anonymized top three honeymoon destinations and active Venus, Jupiter, or
              Sun lines straight to your inbox—or keep exploring free on the 3D globe before ever
              deciding on a print-ready keepsake PDF dossier.
            </p>

            <div className="hm-conversion-split">
              <div className="hm-email-host">
                <EmailSummaryCard
                  focusDim="Love"
                  chartSignature={emailSignature}
                  topCities={emailTopCities}
                  visiblePlanets={ROMANTIC_EMAIL_PLANETS}
                  visibleAngles={ROMANTIC_EMAIL_ANGLES}
                />
              </div>

              <aside className="hm-pricing-card" aria-label="Transparent pricing and free atlas scope">
                <h3 style={{ marginTop: 0 }}>Free interactive atlas, optional one-time PDF</h3>
                <p style={{ fontSize: '0.92rem', marginBottom: 0 }}>
                  Explore without creating an account or signing up for a recurring membership.
                </p>

                <div className="hm-tier-list">
                  <div className="hm-tier-row">
                    <div className="hm-tier-head">
                      <strong>Free 3D Globe &amp; 48 Lines</strong>
                      <span className="hm-tier-price">$0 forever</span>
                    </div>
                    <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                      Interactive 3D Earth &amp; 2D Vellum atlas, all 48 planetary lines (12 bodies
                      × 4 angles), Couples Together Mode, two-city comparison, and your free
                      Chapter I monograph plate.
                    </p>
                  </div>

                  <div className="hm-tier-row">
                    <div className="hm-tier-head">
                      <strong>Personal PDF City Dossier</strong>
                      <span className="hm-tier-price">$19 one-time</span>
                    </div>
                    <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                      Full 30-page print-ready PDF edition: 20 Power Sanctuaries, 10 Crucible
                      Avoidance Zones, 2026–2027 Transit Calendar, and ±15m stability audit.
                      Pre-tax subtotal; no subscription.
                    </p>
                  </div>

                  <div className="hm-tier-row">
                    <div className="hm-tier-head">
                      <strong>Couples Keepsake Edition</strong>
                      <span className="hm-tier-price">$29 one-time</span>
                    </div>
                    <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                      Dual-chart keepsake PDF dossier for two travelers with shared Couple Harmony
                      rankings and Echo Planet overlays. Pre-tax subtotal; no subscription.
                    </p>
                  </div>
                </div>

                <div className="hm-actions" style={{ margin: '0 0 12px' }}>
                  <a
                    className="mys-mono-btn-primary"
                    href="/sample-report/#personal"
                    onClick={() =>
                      emitPricingMicroscope(
                        'sample_open',
                        {
                          sku: 'personal',
                          surface: 'honeymoon_pricing',
                          source: 'sample_cta',
                        },
                        { path: '/honeymoon-astrocartography/', useBeacon: true },
                      )
                    }
                  >
                    Preview $19 Sample Monograph
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                  <a className="mys-mono-btn-ghost" href="/?tab=together">
                    <Compass size={15} aria-hidden="true" />
                    Start Free on 3D Globe
                  </a>
                </div>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.82rem' }}>
                  Applicable tax is shown at checkout. Protected by our{' '}
                  <a href="/terms/" style={{ color: 'var(--ed-accent)' }}>
                    14-day refund policy
                  </a>
                  . Optional Birthday Solar Return add-on is $7 one-time.
                </p>
              </aside>
            </div>
          </section>

          {/* FAQs matching FAQPage JSON-LD verbatim */}
          <section className="mys-mono-section hm-faq" aria-labelledby="honeymoon-faq-heading">
            <h2 id="honeymoon-faq-heading">Frequently asked questions</h2>
            {HONEYMOON_FAQS.map((faq) => (
              <details key={faq.question}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </section>

          {/* Related Guides */}
          <section className="mys-mono-section" aria-labelledby="honeymoon-related-heading">
            <h2 id="honeymoon-related-heading">Continue planning together</h2>
            <div className="mys-mono-grid-2">
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/couples-astrocartography/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    Couples &amp; Group Astrocartography
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Overlay 2 to 6 birth charts on one shared 3D Earth and send private hash-link
                  invites with zero server storage.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/astrocartography-for-love/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    Astrocartography for Love
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Compare Venus DSC, Moon IC, Sun DSC, and paran latitude bands across your solo
                  love map.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/astrocartography-for-travel/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    Astrocartography for Travel Planning
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Pair multi-stop itineraries and realistic transfer times with Venus ASC line
                  distances.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/astrocartography-angles-explained/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    AC, DC, MC &amp; IC Angles Explained
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Decode horizon vs. meridian abbreviations with real kilometer benchmarks before
                  comparing cities.
                </p>
              </div>
            </div>
          </section>
        </article>
      </main>

      <footer className="mys-mono-footer">
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <a href="/terms/">Terms &amp; refunds</a>
          <a href="/privacy/">Privacy</a>
          <a href="mailto:hello@mapyourstars.com">Support</a>
        </div>
        <span>
          © {new Date().getFullYear()} MapYourStars · Private local-first VSOP87 astronomy &amp;
          symbolic travel prompts.
        </span>
        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
          <a href="/lines/">Lines</a>
          <a href="/couples-astrocartography/">Couples</a>
          <a href="/group-astrocartography-trip-planner/">Group Trips</a>
          <a href="/astrocartography-for-love/">Love Map</a>
          <a href="/sample-report/">Sample Report</a>
          <a href="/methodology/">Methodology</a>
        </div>
      </footer>
    </div>
  );
}

export default HoneymoonAstrocartographyPage;
