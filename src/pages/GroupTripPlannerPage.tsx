import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  Copy,
  Link2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  Angle,
  ChartSignature,
  CityLocation,
  CityScoreResult,
  Planet,
} from '../engine/types';
import {
  computeChartFromBirthInput,
  computeChartSignature,
  computeParanCrossings,
  scoreCities,
} from '../engine';
import { PLANET_COLORS } from '../data/interpretations';
import rawCities from '../data/relocationCities.json';
import {
  COMMON_TIMEZONES,
  GROUP_COHORT_BLUEPRINTS,
  GROUP_TRIP_DESTINATIONS,
  GROUP_TRIP_FAQS,
  GROUP_TRIP_HEADLINE,
  SAMPLE_GROUP_PRESETS,
  TRAVELER_ORBIT_COLORS,
  buildGroupTripShareUrl,
  scoreGroupDestinations,
  type GroupCityOverlapResult,
  type GroupDestinationSpec,
  type GroupRegionFilter,
  type GroupTravelerDraft,
  type GroupTripCohort,
} from '../data/groupTripPlanner';
import { EmailSummaryCard } from '../components/EmailSummaryCard';
import { emitPricingMicroscope } from '../lib/pricingMicroscope';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

const ALL_CITIES = rawCities as CityLocation[];
const CITY_BY_ID = new Map<string, CityLocation>(ALL_CITIES.map((city) => [city.id, city]));

const GROUP_CITIES: CityLocation[] = GROUP_TRIP_DESTINATIONS.map((spec) => {
  const match = CITY_BY_ID.get(spec.id);
  if (!match) {
    throw new Error(`Missing group trip destination in relocationCities.json: ${spec.id}`);
  }
  return match;
});

const SPEC_BY_ID = new Map<string, GroupDestinationSpec>(
  GROUP_TRIP_DESTINATIONS.map((spec) => [spec.id, spec]),
);

const GROUP_EMAIL_PLANETS: ReadonlySet<Planet> = new Set<Planet>([
  'Jupiter',
  'Venus',
  'Sun',
  'Mercury',
]);
const GROUP_EMAIL_ANGLES: ReadonlySet<Angle> = new Set<Angle>(['ASC', 'DSC', 'MC']);

const COHORT_OPTIONS: readonly { id: GroupTripCohort; label: string }[] = [
  { id: 'all', label: 'All trip styles' },
  { id: 'friends', label: 'Friends getaway' },
  { id: 'offsite', label: 'Team offsite' },
  { id: 'nomad', label: 'Nomad coliving' },
  { id: 'retreat', label: 'Quiet retreat' },
];

const REGION_OPTIONS: readonly { id: GroupRegionFilter; label: string }[] = [
  { id: 'all', label: 'All regions' },
  { id: 'europe', label: 'Europe' },
  { id: 'asia', label: 'Asia' },
  { id: 'americas', label: 'Americas' },
  { id: 'value', label: 'Value budget' },
  { id: 'coastal', label: 'Coastal' },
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

function matchesRegionFilter(
  entry: GroupCityOverlapResult,
  spec: GroupDestinationSpec,
  region: GroupRegionFilter,
): boolean {
  if (region === 'all') return true;
  if (region === 'europe') return entry.city.continent === 'Europe';
  if (region === 'asia') return entry.city.continent === 'Asia';
  if (region === 'americas') {
    return (
      entry.city.continent === 'North America' ||
      entry.city.continent === 'Latin America'
    );
  }
  if (region === 'value') return spec.budgetHint === 'Value' || entry.city.costTier === 'value';
  return entry.city.terrain === 'coastal';
}

function matchesCohortFilter(
  entry: GroupCityOverlapResult,
  spec: GroupDestinationSpec,
  cohort: GroupTripCohort,
): boolean {
  if (cohort === 'all') return true;
  if (spec.cohorts.includes(cohort)) return true;
  if (cohort === 'offsite') return entry.dimensionAverages.Career >= 58;
  if (cohort === 'nomad') return Boolean(entry.city.nomadFriendly);
  if (cohort === 'retreat') return entry.dimensionAverages.Peace >= 58;
  return entry.dimensionAverages.Love >= 56;
}

const DEFAULT_CUSTOM_ROSTER: readonly GroupTravelerDraft[] = [
  {
    id: 'cust-1',
    label: 'Traveler 1',
    color: TRAVELER_ORBIT_COLORS[0],
    birthInput: {
      birthDate: '1991-05-14',
      birthTime: '08:40',
      tz: 'America/New_York',
      city: 'New York',
    },
  },
  {
    id: 'cust-2',
    label: 'Traveler 2',
    color: TRAVELER_ORBIT_COLORS[1],
    birthInput: {
      birthDate: '1992-09-22',
      birthTime: '19:15',
      tz: 'Europe/London',
      city: 'London',
    },
  },
  {
    id: 'cust-3',
    label: 'Traveler 3',
    color: TRAVELER_ORBIT_COLORS[2],
    birthInput: {
      birthDate: '1994-02-09',
      birthTime: '14:25',
      tz: 'America/Los_Angeles',
      city: 'Los Angeles',
    },
  },
];

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

const GROUP_PLANNER_CSS = `
  .group-planner .mys-mono-main {
    max-width: 1020px;
  }

  .group-planner .gp-breadcrumb {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
    margin-bottom: 24px;
    font-size: 0.88rem;
    color: var(--ed-muted);
  }

  .group-planner .gp-breadcrumb a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--ed-muted);
    text-decoration: none;
    border-bottom: 1px solid transparent;
  }

  .group-planner .gp-breadcrumb a:hover {
    color: var(--ed-accent);
    border-bottom-color: var(--ed-accent);
  }

  .group-planner .gp-hero-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.32fr) minmax(270px, 0.88fr);
    gap: 28px 36px;
    align-items: start;
  }

  .group-planner .gp-formula-card {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-strong);
    padding: 20px 20px 18px;
  }

  .group-planner .gp-formula-card h2 {
    font-size: 1.2rem;
    margin: 0 0 10px;
  }

  .group-planner .gp-formula-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    padding: 8px 0;
    border-top: 1px solid var(--ed-rule-faint);
    font-size: 0.88rem;
  }

  .group-planner .gp-formula-row:first-of-type {
    border-top: none;
    padding-top: 2px;
  }

  .group-planner .gp-formula-weight {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.82rem;
    color: var(--ed-accent);
    white-space: nowrap;
  }

  .group-planner .gp-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    margin: 22px 0 12px;
  }

  .group-planner .gp-actions a,
  .group-planner .gp-chip,
  .group-planner .gp-tab-btn,
  .group-planner .gp-btn-sm,
  .group-planner .gp-faq summary {
    min-height: 44px;
  }

  .group-planner .gp-plate {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    padding: 22px 20px 16px;
    margin: 26px 0 8px;
  }

  .group-planner .gp-plate svg {
    width: 100%;
    height: auto;
    display: block;
  }

  .group-planner .gp-scorer {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-strong);
    padding: 26px 24px;
    margin-top: 22px;
  }

  .group-planner .gp-scorer__top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px 18px;
    padding-bottom: 18px;
    border-bottom: 1px solid var(--ed-rule-faint);
    margin-bottom: 18px;
  }

  .group-planner .gp-tab-row,
  .group-planner .gp-chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .group-planner .gp-tab-btn,
  .group-planner .gp-chip,
  .group-planner .gp-btn-sm {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 0 14px;
    background: transparent;
    color: var(--ed-ink-soft);
    border: 1px solid var(--ed-rule);
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.87rem;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.16s ease, background-color 0.16s ease, color 0.16s ease;
  }

  .group-planner .gp-tab-btn:hover,
  .group-planner .gp-chip:hover,
  .group-planner .gp-btn-sm:hover:not(:disabled) {
    border-color: var(--ed-accent);
    color: var(--ed-ink);
  }

  .group-planner .gp-tab-btn[aria-pressed="true"],
  .group-planner .gp-chip[aria-pressed="true"] {
    background: var(--ed-accent);
    color: var(--ed-accent-ink);
    border-color: var(--ed-accent);
    font-weight: 600;
  }

  .group-planner .gp-btn-sm:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .group-planner .gp-tab-btn:focus-visible,
  .group-planner .gp-chip:focus-visible,
  .group-planner .gp-btn-sm:focus-visible,
  .group-planner .gp-input:focus-visible,
  .group-planner .gp-select:focus-visible,
  .group-planner .gp-faq summary:focus-visible,
  .group-planner a:focus-visible {
    outline: 2px solid var(--ed-accent);
    outline-offset: 2px;
  }

  .group-planner .gp-roster-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 10px;
    margin-top: 14px;
  }

  .group-planner .gp-roster-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 11px;
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule-faint);
    font-size: 0.84rem;
    color: var(--ed-ink-soft);
  }

  .group-planner .gp-orbit-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    flex-shrink: 0;
    display: inline-block;
  }

  .group-planner .gp-custom-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
    gap: 14px;
    margin-bottom: 14px;
  }

  .group-planner .gp-traveler-card {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    border-top: 2px solid var(--ed-accent);
    padding: 14px 14px 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .group-planner .gp-traveler-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .group-planner .gp-traveler-label-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1 1 auto;
    min-width: 0;
  }

  .group-planner .gp-field-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .group-planner .gp-field label {
    display: block;
    font-size: 0.78rem;
    color: var(--ed-muted);
    margin-bottom: 4px;
  }

  .group-planner .gp-input,
  .group-planner .gp-select {
    width: 100%;
    min-height: 44px;
    padding: 8px 10px;
    background: var(--ed-bg);
    color: var(--ed-ink);
    border: 1px solid var(--ed-rule-strong);
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.88rem;
  }

  .group-planner .gp-roster-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 4px;
  }

  .group-planner .gp-share-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 16px;
    margin-top: 16px;
    padding: 12px 14px;
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    font-size: 0.86rem;
  }

  .group-planner .gp-share-bar__left {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
    color: var(--ed-ink-soft);
  }

  .group-planner .gp-share-bar__right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .group-planner .gp-checkbox-inline {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 44px;
    cursor: pointer;
    color: var(--ed-ink-soft);
    font-size: 0.85rem;
  }

  .group-planner .gp-checkbox-inline input[type="checkbox"] {
    width: 17px;
    height: 17px;
    accent-color: var(--ed-accent);
  }

  .group-planner .gp-filter-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin: 18px 0 22px;
    padding: 16px 0;
    border-top: 1px solid var(--ed-rule-faint);
    border-bottom: 1px solid var(--ed-rule-faint);
  }

  .group-planner .gp-filter-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px 20px;
  }

  .group-planner .gp-filter-group {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .group-planner .gp-filter-label {
    font-size: 0.78rem;
    color: var(--ed-muted);
    font-weight: 500;
  }

  .group-planner .gp-podium {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
    margin-bottom: 24px;
  }

  .group-planner .gp-city-card {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    padding: 18px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .group-planner .gp-city-card--lead {
    border-color: var(--ed-accent);
  }

  .group-planner .gp-city-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .group-planner .gp-city-name {
    font-family: var(--font-serif, 'EB Garamond', Georgia, serif);
    font-size: 1.42rem;
    font-weight: 500;
    margin: 0;
    color: var(--ed-ink);
    line-height: 1.15;
  }

  .group-planner .gp-city-meta {
    font-size: 0.8rem;
    color: var(--ed-muted);
    margin-top: 2px;
    display: block;
  }

  .group-planner .gp-score-badge {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.96rem;
    font-weight: 600;
    color: var(--ed-accent);
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-strong);
    padding: 4px 8px;
    white-space: nowrap;
  }

  .group-planner .gp-metrics-strip {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    padding: 8px 10px;
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-faint);
    font-size: 0.78rem;
  }

  .group-planner .gp-metric-cell span {
    display: block;
    color: var(--ed-muted);
    font-size: 0.72rem;
  }

  .group-planner .gp-metric-cell strong {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    color: var(--ed-ink);
    font-size: 0.86rem;
  }

  .group-planner .gp-orbit-matrix {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .group-planner .gp-orbit-row {
    display: grid;
    grid-template-columns: minmax(64px, 0.9fr) minmax(56px, 1fr) auto;
    align-items: center;
    gap: 8px;
    font-size: 0.8rem;
  }

  .group-planner .gp-orbit-who {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    color: var(--ed-ink-soft);
  }

  .group-planner .gp-orbit-who span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .group-planner .gp-orbit-track {
    position: relative;
    height: 6px;
    background: var(--ed-rule-faint);
    overflow: hidden;
  }

  .group-planner .gp-orbit-fill {
    height: 100%;
    display: block;
  }

  .group-planner .gp-orbit-read {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.75rem;
    color: var(--ed-ink);
    white-space: nowrap;
  }

  .group-planner .gp-orbit-line-sub {
    grid-column: 1 / -1;
    font-size: 0.74rem;
    color: var(--ed-muted);
    margin-top: -3px;
    padding-left: 15px;
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
  }

  .group-planner .gp-pill-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .group-planner .gp-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 0.75rem;
    padding: 3px 8px;
    border: 1px solid var(--ed-rule);
    background: var(--ed-plate);
    color: var(--ed-ink-soft);
  }

  .group-planner .gp-pill--safe {
    color: var(--ed-positive);
    border-color: var(--ed-positive);
  }

  .group-planner .gp-pill--warn {
    color: var(--ed-negative);
    border-color: var(--ed-negative);
  }

  .group-planner .gp-pill--echo {
    color: var(--ed-accent);
    border-color: var(--ed-rule-strong);
  }

  .group-planner .gp-card-foot {
    margin-top: auto;
    padding-top: 10px;
    border-top: 1px solid var(--ed-rule-faint);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 0.84rem;
  }

  .group-planner .gp-card-foot a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--ed-accent);
    text-decoration: none;
    font-weight: 600;
  }

  .group-planner .gp-blueprint-stack {
    display: flex;
    flex-direction: column;
    gap: 18px;
    margin-top: 20px;
  }

  .group-planner .gp-blueprint {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    padding: 22px 22px 20px;
  }

  .group-planner .gp-blueprint__head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px 16px;
    margin-bottom: 10px;
  }

  .group-planner .gp-blueprint__vibe {
    font-size: 0.82rem;
    color: var(--ed-accent);
    border: 1px solid var(--ed-rule-strong);
    padding: 3px 10px;
  }

  .group-planner .gp-check-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin: 14px 0;
  }

  .group-planner .gp-check-cell {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-faint);
    padding: 12px 13px;
  }

  .group-planner .gp-check-cell strong {
    display: block;
    font-size: 0.86rem;
    color: var(--ed-ink);
    margin-bottom: 5px;
  }

  .group-planner .gp-check-cell p {
    margin: 0;
    font-size: 0.85rem;
    color: var(--ed-ink-soft);
    line-height: 1.5;
  }

  .group-planner .gp-dossier-bridge {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-strong);
    padding: 26px 24px;
  }

  .group-planner .gp-dossier-strip {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin: 16px 0 20px;
  }

  .group-planner .gp-dossier-slot {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    padding: 12px 14px;
  }

  .group-planner .gp-dossier-slot__rank {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.76rem;
    color: var(--ed-accent);
    display: block;
    margin-bottom: 3px;
  }

  .group-planner .gp-conversion-split {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
    gap: 20px;
    align-items: start;
    margin-top: 20px;
  }

  .group-planner .gp-scorer-section {
    scroll-margin-top: 84px;
  }

  .group-planner .gp-email-host {
    background: var(--ed-plate);
    border: 1px solid var(--ed-rule-strong);
    padding: 22px 22px 20px;
  }

  .group-planner .gp-email-host .email-summary-card {
    border: none;
    padding: 0;
    margin: 0;
    background: transparent;
  }

  .group-planner .gp-email-host .email-summary-card__title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
  }

  .group-planner .gp-email-host .email-summary-card__title {
    margin: 0;
    font-size: 1.32rem;
  }

  .group-planner .gp-email-host .email-summary-card__lead,
  .group-planner .gp-email-host .email-summary-card__privacy {
    font-size: 0.88rem;
    color: var(--ed-muted);
    line-height: 1.5;
  }

  .group-planner .gp-email-host .email-summary-card__privacy {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    margin: 12px 0 0;
  }

  .group-planner .gp-email-host .email-summary-card__preview {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule-faint);
    padding: 12px 14px;
    margin: 12px 0 14px;
    font-size: 0.88rem;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .group-planner .gp-email-host .email-summary-card__meta-row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    align-items: baseline;
  }

  .group-planner .gp-email-host .email-summary-card__form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .group-planner .gp-email-host .email-summary-card__hp {
    position: absolute;
    left: -9999px;
    width: 1px;
    height: 1px;
    overflow: hidden;
    opacity: 0;
    pointer-events: none;
  }

  .group-planner .gp-email-host .field__label {
    display: block;
    font-size: 0.82rem;
    color: var(--ed-muted);
    margin-bottom: 5px;
  }

  .group-planner .gp-email-host .obs-input {
    width: 100%;
    min-height: 44px;
    padding: 10px 12px;
    background: var(--ed-bg);
    color: var(--ed-ink);
    border: 1px solid var(--ed-rule-strong);
    font-family: var(--font-sans, 'Hanken Grotesk', system-ui, sans-serif);
    font-size: 0.94rem;
  }

  .group-planner .gp-email-host .obs-input:focus-visible {
    outline: 2px solid var(--ed-accent);
    outline-offset: 2px;
  }

  .group-planner .gp-email-host .checkbox-row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    color: var(--ed-ink-soft);
    font-size: 0.86rem;
    line-height: 1.45;
    cursor: pointer;
  }

  .group-planner .gp-email-host .checkbox-row input[type="checkbox"] {
    width: 18px;
    height: 18px;
    margin-top: 2px;
    accent-color: var(--ed-accent);
    flex-shrink: 0;
  }

  .group-planner .gp-email-host .btn--brass {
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

  .group-planner .gp-email-host .btn--brass:hover:not(:disabled) {
    opacity: 0.9;
  }

  .group-planner .gp-email-host .btn--brass:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .group-planner .gp-email-host .btn--brass:focus-visible {
    outline: 2px solid var(--ed-accent);
    outline-offset: 2px;
  }

  .group-planner .gp-email-host .email-summary-card__status {
    margin: 0;
    padding: 10px 12px;
    font-size: 0.86rem;
    line-height: 1.45;
    border: 1px solid var(--ed-rule);
    background: var(--ed-surface);
  }

  .group-planner .gp-email-host .email-summary-card__status--ok {
    color: var(--ed-positive);
    border-color: var(--ed-positive);
  }

  .group-planner .gp-email-host .email-summary-card__status--error {
    color: var(--ed-negative);
    border-color: var(--ed-negative);
  }

  .group-planner .gp-email-host .accent-icon {
    color: var(--ed-accent);
    flex-shrink: 0;
  }

  .group-planner .gp-pricing-card {
    background: var(--ed-surface);
    border: 1px solid var(--ed-rule);
    padding: 22px 22px 20px;
  }

  .group-planner .gp-tier-list {
    display: flex;
    flex-direction: column;
    gap: 13px;
    margin: 14px 0 18px;
  }

  .group-planner .gp-tier-row {
    border-top: 1px solid var(--ed-rule-faint);
    padding-top: 11px;
  }

  .group-planner .gp-tier-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    margin-bottom: 4px;
  }

  .group-planner .gp-tier-price {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.94rem;
    font-weight: 600;
    color: var(--ed-accent);
    white-space: nowrap;
  }

  .group-planner .gp-faq details {
    border-bottom: 1px solid var(--ed-rule-faint);
  }

  .group-planner .gp-faq summary {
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

  .group-planner .gp-faq summary::-webkit-details-marker {
    display: none;
  }

  .group-planner .gp-faq summary::before {
    content: '+';
    display: inline-block;
    width: 22px;
    color: var(--ed-accent);
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 1rem;
    flex-shrink: 0;
  }

  .group-planner .gp-faq details[open] summary::before {
    content: '−';
  }

  .group-planner .gp-faq details p {
    margin: 0 0 18px 22px;
    color: var(--ed-ink-soft);
    font-size: 0.96rem;
    max-width: 68ch;
  }

  .group-planner .gp-mono-num {
    font-family: var(--font-mono, 'Azeret Mono', ui-monospace, monospace);
    font-size: 0.84rem;
    white-space: nowrap;
  }

  .group-planner .gp-scorer__top .gp-mono-num {
    white-space: normal;
    overflow-wrap: anywhere;
    min-width: 0;
    max-width: 100%;
    line-height: 1.45;
  }

  @media (max-width: 880px) {
    .group-planner .gp-hero-grid,
    .group-planner .gp-podium,
    .group-planner .gp-check-grid,
    .group-planner .gp-dossier-strip,
    .group-planner .gp-conversion-split {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 640px) {
    .group-planner .mys-mono-main {
      padding: 34px 18px 72px;
    }

    .group-planner .gp-scorer,
    .group-planner .gp-blueprint,
    .group-planner .gp-dossier-bridge,
    .group-planner .gp-email-host,
    .group-planner .gp-pricing-card {
      padding: 18px 16px;
    }

    .group-planner .gp-field-row {
      grid-template-columns: 1fr;
    }

    .group-planner .mys-mono-table th,
    .group-planner .mys-mono-table td {
      padding: 10px 8px;
      font-size: 0.82rem;
    }
  }
`;

export function GroupTripPlannerPage({ theme = 'nocturne' }: SeoPageProps) {
  const [rosterMode, setRosterMode] = useState<'preset' | 'custom'>('preset');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(SAMPLE_GROUP_PRESETS[0].id);
  const [customRoster, setCustomRoster] = useState<GroupTravelerDraft[]>(() =>
    DEFAULT_CUSTOM_ROSTER.map((item) => ({ ...item, birthInput: { ...item.birthInput } })),
  );

  const [cohort, setCohort] = useState<GroupTripCohort>('all');
  const [region, setRegion] = useState<GroupRegionFilter>('all');
  const [zeroFrictionFirst, setZeroFrictionFirst] = useState<boolean>(true);
  const [initialsOnlyShare, setInitialsOnlyShare] = useState<boolean>(true);
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);

  const activePreset = useMemo(
    () => SAMPLE_GROUP_PRESETS.find((p) => p.id === selectedPresetId) ?? SAMPLE_GROUP_PRESETS[0],
    [selectedPresetId],
  );

  const customRosterValid = useMemo(
    () =>
      customRoster.length >= 2 &&
      customRoster.every((t) =>
        isValidLocalChartInput(t.birthInput.birthDate, t.birthInput.birthTime),
      ),
    [customRoster],
  );

  const activeRoster = useMemo<readonly GroupTravelerDraft[]>(() => {
    if (rosterMode === 'custom' && customRosterValid) {
      return customRoster;
    }
    return activePreset.travelers;
  }, [rosterMode, customRosterValid, customRoster, activePreset]);

  const rankedAll = useMemo(
    () => scoreGroupDestinations(activeRoster, GROUP_CITIES, { zeroFrictionFirst }),
    [activeRoster, zeroFrictionFirst],
  );

  const filteredRanked = useMemo(() => {
    const matching = rankedAll.filter((entry) => {
      const spec = SPEC_BY_ID.get(entry.city.id);
      if (!spec) return false;
      return (
        matchesCohortFilter(entry, spec, cohort) &&
        matchesRegionFilter(entry, spec, region)
      );
    });
    return matching.length >= 3 ? matching : rankedAll;
  }, [rankedAll, cohort, region]);

  const topThree = filteredRanked.slice(0, 3);
  const tableRows = filteredRanked.slice(0, 12);

  // Build anonymized EmailSummaryCard payload from the lead traveler + top group finalists
  const { emailSignature, emailTopCities } = useMemo<{
    emailSignature: ChartSignature | null;
    emailTopCities: CityScoreResult[];
  }>(() => {
    const leadTraveler = activeRoster[0];
    if (!leadTraveler) return { emailSignature: null, emailTopCities: [] };
    try {
      const chart = computeChartFromBirthInput(leadTraveler.birthInput);
      const scored = scoreCities(chart.lines, GROUP_CITIES);
      const byId = new Map(scored.map((s) => [s.city.id, s]));
      const parans = computeParanCrossings(chart.lines);
      const signature = computeChartSignature(chart.lines, scored, parans);
      const orderedTop = topThree
        .map((entry) => {
          const match = byId.get(entry.city.id);
          return match ? { ...match, overallScore: entry.harmonyScore } : null;
        })
        .filter((item): item is CityScoreResult => Boolean(item));
      return {
        emailSignature: signature,
        emailTopCities: orderedTop.length > 0 ? orderedTop : scored.slice(0, 3),
      };
    } catch {
      return { emailSignature: null, emailTopCities: [] };
    }
  }, [activeRoster, topThree]);

  const inviteShareUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://mapyourstars.com';
    const title =
      rosterMode === 'custom'
        ? `Group Trip (${activeRoster.length} travelers)`
        : activePreset.label;
    return buildGroupTripShareUrl(activeRoster, {
      title,
      initialsOnly: initialsOnlyShare,
      origin,
    });
  }, [activeRoster, rosterMode, activePreset.label, initialsOnlyShare]);

  const emailFocusDim =
    cohort === 'offsite' ? 'Career' : cohort === 'retreat' ? 'Peace' : 'Nomad';

  const handleUpdateTraveler = (
    id: string,
    patch: {
      label?: string;
      birthDate?: string;
      birthTime?: string;
      tz?: string;
    },
  ) => {
    setCopiedInvite(false);
    setCustomRoster((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          label: patch.label !== undefined ? patch.label : item.label,
          birthInput: {
            ...item.birthInput,
            birthDate: patch.birthDate !== undefined ? patch.birthDate : item.birthInput.birthDate,
            birthTime: patch.birthTime !== undefined ? patch.birthTime : item.birthInput.birthTime,
            tz: patch.tz !== undefined ? patch.tz : item.birthInput.tz,
          },
        };
      }),
    );
  };

  const handleAddTraveler = () => {
    if (customRoster.length >= 6) return;
    setCopiedInvite(false);
    const nextIdx = customRoster.length;
    const defaultDates = [
      '1991-05-14',
      '1992-09-22',
      '1994-02-09',
      '1993-07-18',
      '1995-11-04',
      '1990-08-29',
    ];
    const defaultTzs = [
      'America/New_York',
      'Europe/London',
      'America/Los_Angeles',
      'Europe/Paris',
      'Asia/Tokyo',
      'Australia/Sydney',
    ];
    setCustomRoster((prev) => [
      ...prev,
      {
        id: `cust-${Date.now().toString(36)}-${nextIdx}`,
        label: `Traveler ${nextIdx + 1}`,
        color: TRAVELER_ORBIT_COLORS[nextIdx % TRAVELER_ORBIT_COLORS.length],
        birthInput: {
          birthDate: defaultDates[nextIdx % defaultDates.length],
          birthTime: '12:00',
          tz: defaultTzs[nextIdx % defaultTzs.length],
          city: `Traveler ${nextIdx + 1}`,
        },
      },
    ]);
  };

  const handleRemoveTraveler = (id: string) => {
    if (customRoster.length <= 2) return;
    setCopiedInvite(false);
    setCustomRoster((prev) =>
      prev
        .filter((item) => item.id !== id)
        .map((item, idx) => ({
          ...item,
          color: TRAVELER_ORBIT_COLORS[idx % TRAVELER_ORBIT_COLORS.length],
        })),
    );
  };

  const handleCopyInvite = async () => {
    const ok = await copyText(inviteShareUrl);
    if (ok) {
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2600);
    }
  };

  return (
    <div className="mys-mono-page group-planner" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + GROUP_PLANNER_CSS}</style>

      <main className="mys-mono-main">
        <article>
          <nav className="gp-breadcrumb" aria-label="Breadcrumb">
            <a href="/">MapYourStars</a>
            <span aria-hidden="true">/</span>
            <a href="/lines/">Planetary lines</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Group astrocartography trip planner</span>
          </nav>

          {/* Editorial Hero & Floor-Protection Formula Ledger */}
          <header className="gp-hero-grid">
            <div>
              <h1>{GROUP_TRIP_HEADLINE}</h1>
              <p className="mys-mono-lead">
                Choosing one destination for a friend reunion, remote team offsite, or digital nomad
                coliving sprint is harder than solo relocation—one person’s dream city can drop
                another traveler straight onto a draining Saturn or Mars line. Score 24 group-ready
                cities across 2 to 6 birth charts locally in your browser with floor-protected
                overlap math.
              </p>

              <div className="gp-actions">
                <a className="mys-mono-btn-primary" href="#group-overlap-scorer">
                  <Users size={15} aria-hidden="true" />
                  Open Group Overlap Scorer
                </a>
                <a className="mys-mono-btn-ghost" href="/?tab=together">
                  <Compass size={15} aria-hidden="true" />
                  Launch 3D Globe Together Mode
                </a>
              </div>

              <p className="mys-mono-muted" style={{ fontSize: '0.86rem', margin: 0 }}>
                <ShieldCheck
                  size={14}
                  aria-hidden="true"
                  style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--ed-accent)' }}
                />
                Deterministic VSOP87 astronomy across all 48 planetary lines runs 100% in your
                browser. Birth dates and times are never uploaded.
              </p>
            </div>

            <aside className="gp-formula-card" aria-label="Group harmony scoring breakdown">
              <h2>Floor-protected harmony model</h2>
              <p className="mys-mono-muted" style={{ margin: '0 0 10px', fontSize: '0.86rem' }}>
                Designed so nobody in a 2–6 person group gets sacrificed for a high average.
              </p>
              <div className="gp-formula-row">
                <span>Group mean score across roster</span>
                <span className="gp-formula-weight">55% weight</span>
              </div>
              <div className="gp-formula-row">
                <span>Lowest traveler score (Group Floor)</span>
                <span className="gp-formula-weight">30% weight</span>
              </div>
              <div className="gp-formula-row">
                <span>Balance symmetry (narrow spread)</span>
                <span className="gp-formula-weight">15% weight</span>
              </div>
              <div className="gp-formula-row">
                <span>Benefic overlap &amp; Echo Planets</span>
                <span className="gp-formula-weight">up to +15</span>
              </div>
              <div className="gp-formula-row">
                <span>Tight Saturn / Mars / Pluto hits</span>
                <span className="gp-formula-weight">−6 to −14 ea</span>
              </div>
            </aside>
          </header>

          {/* Editorial SVG Plate: Raw Average Trap vs. Floor-Protected Group Overlap */}
          <figure className="gp-plate" aria-labelledby="gp-diagram-caption">
            <svg
              viewBox="0 0 760 220"
              role="img"
              aria-label="Comparison showing why a city with a 73 raw average hides one traveler on a 38-point Saturn crucible line, while a floor-protected group overlap city keeps all four travelers between 68 and 82"
            >
              <rect
                x="1"
                y="1"
                width="758"
                height="218"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.16"
              />
              {/* Left panel: Raw Average Trap */}
              <text
                x="24"
                y="30"
                fill="currentColor"
                fontSize="12.5"
                fontWeight="600"
                fontFamily="Hanken Grotesk, system-ui, sans-serif"
              >
                Lopsided pick · Raw average 73 (hides 1 crucible hit)
              </text>
              <line
                x1="24"
                y1="44"
                x2="356"
                y2="44"
                stroke="currentColor"
                strokeOpacity="0.14"
              />
              {/* 42-pt floor warning vertical dashed line */}
              <line
                x1="158"
                y1="52"
                x2="158"
                y2="178"
                stroke="var(--ed-negative)"
                strokeWidth="1"
                strokeDasharray="3 3"
                strokeOpacity="0.8"
              />
              <text
                x="162"
                y="194"
                fill="var(--ed-negative)"
                fontSize="10"
                fontFamily="Azeret Mono, ui-monospace, monospace"
              >
                42-pt floor warning
              </text>

              {[
                { name: 'Maya', val: 88, color: '#E0BE78', note: 'Venus DSC · 64 km', y: 66 },
                { name: 'Liam', val: 84, color: '#82BFC6', note: 'Jupiter ASC · 110 km', y: 98 },
                { name: 'Sora', val: 82, color: 'var(--ed-negative)', note: 'Sun DSC · 142 km', y: 130 },
                { name: 'Elena', val: 38, color: '#9A8CC9', note: 'Saturn IC · 48 km !', y: 162 },
              ].map((row) => (
                <g key={row.name}>
                  <text
                    x="24"
                    y={row.y + 4}
                    fill="currentColor"
                    fillOpacity="0.84"
                    fontSize="11"
                    fontFamily="Hanken Grotesk, system-ui, sans-serif"
                  >
                    {row.name}
                  </text>
                  <rect
                    x="74"
                    y={row.y - 6}
                    width="200"
                    height="11"
                    fill="currentColor"
                    fillOpacity="0.08"
                  />
                  <rect
                    x="74"
                    y={row.y - 6}
                    width={row.val * 2}
                    height="11"
                    fill={row.val < 42 ? 'var(--ed-negative)' : row.color}
                    fillOpacity="0.88"
                  />
                  <text
                    x="282"
                    y={row.y + 3}
                    fill={row.val < 42 ? 'var(--ed-negative)' : 'currentColor'}
                    fontSize="10.5"
                    fontFamily="Azeret Mono, ui-monospace, monospace"
                  >
                    {row.val}
                  </text>
                </g>
              ))}

              {/* Center divider */}
              <line
                x1="380"
                y1="16"
                x2="380"
                y2="204"
                stroke="currentColor"
                strokeOpacity="0.16"
              />

              {/* Right panel: Floor-Protected Group Overlap */}
              <text
                x="404"
                y="30"
                fill="var(--ed-accent)"
                fontSize="12.5"
                fontWeight="600"
                fontFamily="Hanken Grotesk, system-ui, sans-serif"
              >
                Floor-protected pick · Harmony 81 (Zero crucible)
              </text>
              <line
                x1="404"
                y1="44"
                x2="736"
                y2="44"
                stroke="currentColor"
                strokeOpacity="0.14"
              />
              <line
                x1="538"
                y1="52"
                x2="538"
                y2="178"
                stroke="var(--ed-positive)"
                strokeWidth="1"
                strokeDasharray="3 3"
                strokeOpacity="0.7"
              />
              <text
                x="542"
                y="194"
                fill="var(--ed-positive)"
                fontSize="10"
                fontFamily="Azeret Mono, ui-monospace, monospace"
              >
                All 4 above 68 · Echo Jupiter
              </text>

              {[
                { name: 'Maya', val: 78, color: '#E0BE78', y: 66 },
                { name: 'Liam', val: 82, color: '#82BFC6', y: 98 },
                { name: 'Sora', val: 76, color: 'var(--ed-negative)', y: 130 },
                { name: 'Elena', val: 69, color: '#9A8CC9', y: 162 },
              ].map((row) => (
                <g key={row.name}>
                  <text
                    x="404"
                    y={row.y + 4}
                    fill="currentColor"
                    fillOpacity="0.84"
                    fontSize="11"
                    fontFamily="Hanken Grotesk, system-ui, sans-serif"
                  >
                    {row.name}
                  </text>
                  <rect
                    x="454"
                    y={row.y - 6}
                    width="200"
                    height="11"
                    fill="currentColor"
                    fillOpacity="0.08"
                  />
                  <rect
                    x="454"
                    y={row.y - 6}
                    width={row.val * 2}
                    height="11"
                    fill={row.color}
                    fillOpacity="0.9"
                  />
                  <text
                    x="662"
                    y={row.y + 3}
                    fill="currentColor"
                    fontSize="10.5"
                    fontFamily="Azeret Mono, ui-monospace, monospace"
                  >
                    {row.val}
                  </text>
                </g>
              ))}
            </svg>
            <figcaption
              id="gp-diagram-caption"
              className="mys-mono-muted"
              style={{ fontSize: '0.84rem', marginTop: 10 }}
            >
              Why MapYourStars weights 30% on the lowest individual score: a 14-point spread where
              every friend feels supported consistently beats a 50-point spread with one exhausted
              traveler.
            </figcaption>
          </figure>

          {/* Interactive 2–6 Traveler Group City Overlap Scorer */}
          <section
            id="group-overlap-scorer"
            className="mys-mono-section gp-scorer-section"
            aria-labelledby="group-scorer-heading"
          >
            <h2 id="group-scorer-heading">Interactive group city overlap scorer (2–6 travelers)</h2>
            <p className="mys-mono-prose">
              Explore three deterministic crew benchmarks below or switch to{' '}
              <strong>Custom roster</strong> to enter 2 to 6 birth charts locally. Filter by trip
              cohort, region, or budget, and keep <strong>Zero-friction floor first</strong> active
              to surface cities free of tight Saturn, Mars, or Pluto hits.
            </p>

            <div className="gp-scorer">
              <div className="gp-scorer__top">
                <div className="gp-tab-row" role="group" aria-label="Roster input mode">
                  <button
                    type="button"
                    className="gp-tab-btn"
                    aria-pressed={rosterMode === 'preset'}
                    onClick={() => {
                      setRosterMode('preset');
                      setCopiedInvite(false);
                    }}
                  >
                    Curated group presets ({SAMPLE_GROUP_PRESETS.length})
                  </button>
                  <button
                    type="button"
                    className="gp-tab-btn"
                    aria-pressed={rosterMode === 'custom'}
                    onClick={() => {
                      setRosterMode('custom');
                      setCopiedInvite(false);
                    }}
                  >
                    Custom roster (2–6 travelers)
                  </button>
                </div>
                <span className="gp-mono-num mys-mono-muted">
                  {activeRoster.length} travelers · {GROUP_CITIES.length} group-ready cities · 350 km orb
                </span>
              </div>

              {rosterMode === 'preset' ? (
                <div>
                  <div className="gp-chip-row" role="group" aria-label="Choose a curated group preset">
                    {SAMPLE_GROUP_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className="gp-chip"
                        aria-pressed={selectedPresetId === preset.id}
                        onClick={() => {
                          setSelectedPresetId(preset.id);
                          setCopiedInvite(false);
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <p className="mys-mono-muted" style={{ margin: '12px 0 0', fontSize: '0.88rem' }}>
                    {activePreset.subtitle}
                  </p>
                  <div className="gp-roster-strip" aria-label="Active preset travelers">
                    {activePreset.travelers.map((t) => (
                      <span key={t.id} className="gp-roster-pill">
                        <span
                          className="gp-orbit-dot"
                          style={{ backgroundColor: t.color }}
                          aria-hidden="true"
                        />
                        <strong style={{ color: 'var(--ed-ink)' }}>{t.label}</strong>
                        <span className="gp-mono-num" style={{ fontSize: '0.76rem' }}>
                          {t.birthInput.tz.split('/')[1]?.replace('_', ' ') ?? t.birthInput.tz}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="gp-roster-actions">
                    <span className="mys-mono-muted" style={{ fontSize: '0.86rem' }}>
                      Edit 2 to 6 travelers below. All 48 planetary lines recalculate instantly in
                      your browser.
                    </span>
                    <button
                      type="button"
                      className="gp-btn-sm"
                      onClick={handleAddTraveler}
                      disabled={customRoster.length >= 6}
                    >
                      <Plus size={14} aria-hidden="true" />
                      Add traveler ({customRoster.length}/6)
                    </button>
                  </div>

                  <div className="gp-custom-grid">
                    {customRoster.map((traveler, idx) => (
                      <div
                        key={traveler.id}
                        className="gp-traveler-card"
                        style={{ borderTopColor: traveler.color }}
                      >
                        <div className="gp-traveler-head">
                          <div className="gp-traveler-label-wrap">
                            <span
                              className="gp-orbit-dot"
                              style={{ backgroundColor: traveler.color }}
                              aria-hidden="true"
                            />
                            <input
                              type="text"
                              aria-label={`Traveler ${idx + 1} name`}
                              className="gp-input"
                              maxLength={28}
                              value={traveler.label}
                              onChange={(e) =>
                                handleUpdateTraveler(traveler.id, { label: e.target.value })
                              }
                            />
                          </div>
                          <button
                            type="button"
                            className="gp-btn-sm"
                            aria-label={`Remove ${traveler.label}`}
                            onClick={() => handleRemoveTraveler(traveler.id)}
                            disabled={customRoster.length <= 2}
                            title={
                              customRoster.length <= 2
                                ? 'At least 2 travelers are required'
                                : 'Remove traveler'
                            }
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>

                        <div className="gp-field-row">
                          <div className="gp-field">
                            <label htmlFor={`gp-date-${traveler.id}`}>Birth date</label>
                            <input
                              id={`gp-date-${traveler.id}`}
                              type="date"
                              className="gp-input"
                              value={traveler.birthInput.birthDate}
                              onChange={(e) =>
                                handleUpdateTraveler(traveler.id, { birthDate: e.target.value })
                              }
                            />
                          </div>
                          <div className="gp-field">
                            <label htmlFor={`gp-time-${traveler.id}`}>Local time (24h)</label>
                            <input
                              id={`gp-time-${traveler.id}`}
                              type="time"
                              className="gp-input"
                              value={traveler.birthInput.birthTime}
                              onChange={(e) =>
                                handleUpdateTraveler(traveler.id, { birthTime: e.target.value })
                              }
                            />
                          </div>
                        </div>

                        <div className="gp-field">
                          <label htmlFor={`gp-tz-${traveler.id}`}>Birth timezone</label>
                          <select
                            id={`gp-tz-${traveler.id}`}
                            className="gp-select"
                            value={traveler.birthInput.tz}
                            onChange={(e) =>
                              handleUpdateTraveler(traveler.id, { tz: e.target.value })
                            }
                          >
                            {COMMON_TIMEZONES.map((tzOpt) => (
                              <option key={tzOpt.tz} value={tzOpt.tz}>
                                {tzOpt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>

                  {!customRosterValid && (
                    <p
                      role="alert"
                      style={{ color: 'var(--ed-negative)', fontSize: '0.88rem', margin: '0 0 8px' }}
                    >
                      Enter a valid birth date (1900–2027) and 24-hour time for every traveler in
                      your roster; displaying the reference group preset until all fields are valid.
                    </p>
                  )}
                </div>
              )}

              {/* Private Client-Only #trip= Invite Bar */}
              <div className="gp-share-bar">
                <div className="gp-share-bar__left">
                  <Link2 size={15} aria-hidden="true" style={{ color: 'var(--ed-accent)' }} />
                  <span>
                    <strong>Private #trip= invite link</strong> — stays in the URL hash fragment
                    (never logged on servers)
                  </span>
                  <label className="gp-checkbox-inline">
                    <input
                      type="checkbox"
                      checked={initialsOnlyShare}
                      onChange={(e) => {
                        setInitialsOnlyShare(e.target.checked);
                        setCopiedInvite(false);
                      }}
                    />
                    <span>Initials only</span>
                  </label>
                </div>
                <div className="gp-share-bar__right">
                  <button type="button" className="gp-btn-sm" onClick={handleCopyInvite}>
                    {copiedInvite ? (
                      <>
                        <Check size={14} aria-hidden="true" />
                        <span>Copied #trip link</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} aria-hidden="true" />
                        <span>Copy #trip link</span>
                      </>
                    )}
                  </button>
                  <a className="gp-btn-sm" href={inviteShareUrl} style={{ textDecoration: 'none' }}>
                    Open crew in 3D Studio
                  </a>
                </div>
              </div>

              {/* Cohort, Region & Zero-Friction Filters */}
              <div className="gp-filter-stack">
                <div className="gp-filter-row">
                  <div className="gp-filter-group">
                    <span className="gp-filter-label" id="gp-cohort-label">
                      Trip cohort style
                    </span>
                    <div className="gp-chip-row" role="group" aria-labelledby="gp-cohort-label">
                      {COHORT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className="gp-chip"
                          aria-pressed={cohort === opt.id}
                          onClick={() => setCohort(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="gp-checkbox-inline">
                    <input
                      type="checkbox"
                      checked={zeroFrictionFirst}
                      onChange={(e) => setZeroFrictionFirst(e.target.checked)}
                    />
                    <span>Zero-friction floor first (avoid Saturn/Mars/Pluto hits)</span>
                  </label>
                </div>

                <div className="gp-filter-group">
                  <span className="gp-filter-label" id="gp-region-label">
                    Region &amp; practical filter
                  </span>
                  <div className="gp-chip-row" role="group" aria-labelledby="gp-region-label">
                    {REGION_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className="gp-chip"
                        aria-pressed={region === opt.id}
                        onClick={() => setRegion(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Top 3 Group Shortlist Podium Cards with Per-Traveler Orbit Bars */}
              <div className="gp-podium" aria-live="polite">
                {topThree.map((entry, idx) => {
                  const spec = SPEC_BY_ID.get(entry.city.id)!;
                  return (
                    <div
                      key={entry.city.id}
                      className={`gp-city-card ${idx === 0 ? 'gp-city-card--lead' : ''}`}
                    >
                      <div className="gp-city-head">
                        <div>
                          <h3 className="gp-city-name">{entry.city.name}</h3>
                          <span className="gp-city-meta">
                            {entry.city.country} · {spec.seasonHint} · {spec.budgetHint}
                          </span>
                        </div>
                        <span className="gp-score-badge" title="Floor-Protected Group Harmony Score">
                          {entry.harmonyScore}/100
                        </span>
                      </div>

                      <div className="gp-metrics-strip">
                        <div className="gp-metric-cell">
                          <span>Group Floor</span>
                          <strong>{entry.minScore}/100</strong>
                        </div>
                        <div className="gp-metric-cell">
                          <span>Crew Mean</span>
                          <strong>{entry.avgScore}/100</strong>
                        </div>
                        <div className="gp-metric-cell">
                          <span>Symmetry</span>
                          <strong>{entry.balanceScore}%</strong>
                        </div>
                      </div>

                      <div className="gp-orbit-matrix" aria-label={`Per-traveler scores in ${entry.city.name}`}>
                        {entry.memberReads.map((m) => (
                          <div key={m.id} className="gp-orbit-row">
                            <span className="gp-orbit-who">
                              <span
                                className="gp-orbit-dot"
                                style={{ backgroundColor: m.color }}
                                aria-hidden="true"
                              />
                              <span>{m.label}</span>
                            </span>
                            <div className="gp-orbit-track" aria-hidden="true">
                              <span
                                className="gp-orbit-fill"
                                style={{
                                  width: `${m.score}%`,
                                  backgroundColor: m.frictionLine ? 'var(--ed-negative)' : m.color,
                                }}
                              />
                            </div>
                            <span className="gp-orbit-read">{m.score}</span>
                            <span className="gp-orbit-line-sub">
                              {m.leadPlanet && m.leadAngle
                                ? `${PLANET_COLORS[m.leadPlanet].label} ${m.leadAngle}${m.leadKm !== null ? ` · ${m.leadKm} km` : ''}`
                                : 'Open sky (>350 km)'}
                              {m.frictionLine ? ' · caution' : ''}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="gp-pill-row">
                        {entry.isZeroFriction ? (
                          <span className="gp-pill gp-pill--safe">Zero crucible hits</span>
                        ) : (
                          <span className="gp-pill gp-pill--warn">
                            {entry.frictionCount} friction{' '}
                            {entry.frictionCount === 1 ? 'alert' : 'alerts'}
                          </span>
                        )}
                        <span className="gp-pill">
                          {entry.activeMembersCount}/{entry.memberReads.length} inside 350 km
                        </span>
                        {entry.echoPlanets.slice(0, 2).map((echo) => {
                          const isIntenseEcho =
                            echo.planet === 'Saturn' ||
                            echo.planet === 'Mars' ||
                            echo.planet === 'Pluto';
                          return (
                            <span
                              key={echo.planet}
                              className={`gp-pill ${isIntenseEcho ? 'gp-pill--warn' : 'gp-pill--echo'}`}
                            >
                              Echo: {PLANET_COLORS[echo.planet].label} ({echo.travelerCount})
                            </span>
                          );
                        })}
                      </div>

                      <p style={{ margin: 0, fontSize: '0.85rem' }}>{spec.groupFitNote}</p>

                      <div className="gp-card-foot">
                        <a href={`/?city=${entry.city.id}`}>Inspect on 3D Globe</a>
                        <a href="/compare-cities/" style={{ color: 'var(--ed-muted)', fontWeight: 500 }}>
                          Compare pair
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Ranked Group Overlap Matrix Table */}
              <div className="mys-mono-table-wrap">
                <table className="mys-mono-table" aria-label="Group destination overlap rankings">
                  <thead>
                    <tr>
                      <th scope="col">Destination</th>
                      <th scope="col" className="num">
                        Harmony
                      </th>
                      <th scope="col" className="num">
                        Floor
                      </th>
                      <th scope="col" className="num">
                        Mean
                      </th>
                      <th scope="col" className="num">
                        In 350 km
                      </th>
                      <th scope="col">Echo planets</th>
                      <th scope="col">Crucible check</th>
                      <th scope="col">Season &amp; tier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((entry) => {
                      const spec = SPEC_BY_ID.get(entry.city.id)!;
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
                          <td className="num">{entry.harmonyScore}</td>
                          <td className="num">{entry.minScore}</td>
                          <td className="num">{entry.avgScore}</td>
                          <td className="num">
                            {entry.activeMembersCount}/{entry.memberReads.length}
                          </td>
                          <td>
                            {entry.echoPlanets.length > 0
                              ? entry.echoPlanets
                                  .map(
                                    (e) =>
                                      `${PLANET_COLORS[e.planet].label} (×${e.travelerCount})`,
                                  )
                                  .join(', ')
                              : 'Complementary blend'}
                          </td>
                          <td>
                            {entry.isZeroFriction ? (
                              <span style={{ color: 'var(--ed-positive)' }}>Clean floor</span>
                            ) : (
                              <span style={{ color: 'var(--ed-negative)' }}>
                                {entry.frictionCount} tight hit
                                {entry.frictionCount === 1 ? '' : 's'}
                              </span>
                            )}
                          </td>
                          <td>
                            {spec.seasonHint}
                            <div className="mys-mono-muted" style={{ fontSize: '0.78rem' }}>
                              {spec.budgetHint}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="mys-mono-muted" style={{ margin: '10px 0 0', fontSize: '0.84rem' }}>
                Symbolic travel prompts layered onto exact spherical distances—always confirm visa
                rules, flight connections, and seasonal weather before locking group bookings.
              </p>
            </div>
          </section>

          {/* Cohort Planetary Blueprints */}
          <section className="mys-mono-section" aria-labelledby="cohort-blueprints-heading">
            <h2 id="cohort-blueprints-heading">
              Matching planetary lines to your group format
            </h2>
            <p className="mys-mono-prose">
              A milestone friends reunion, an executive planning offsite, and a 30-day digital nomad
              coliving month ask for completely different planetary angles. Use the three cohort
              blueprints below to sanity-check your shortlist before polling the group chat.
            </p>

            <div className="gp-blueprint-stack">
              {GROUP_COHORT_BLUEPRINTS.map((bp) => {
                const pal = PLANET_COLORS[bp.leadPlanet];
                return (
                  <div key={bp.id} className="gp-blueprint">
                    <div className="gp-blueprint__head">
                      <h3 style={{ margin: 0 }}>
                        <span aria-hidden="true" style={{ color: pal.color, marginRight: 8 }}>
                          {pal.glyph}
                        </span>
                        {bp.headline}
                      </h3>
                      <span className="gp-blueprint__vibe">{bp.vibeTag}</span>
                    </div>
                    <p className="mys-mono-prose">{bp.summary}</p>

                    <div className="gp-check-grid">
                      {bp.lineChecks.map((check) => (
                        <div key={check.label} className="gp-check-cell">
                          <strong>{check.label}</strong>
                          <p>{check.detail}</p>
                        </div>
                      ))}
                    </div>

                    <p className="mys-mono-muted" style={{ margin: '0 0 14px', fontSize: '0.9rem' }}>
                      <strong>Group friction watch-out:</strong> {bp.watchOut}
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '10px 18px',
                        fontSize: '0.88rem',
                      }}
                    >
                      <a href={bp.globeHref} style={{ color: 'var(--ed-accent)', fontWeight: 600 }}>
                        Isolate {pal.label} {bp.leadAngle} on 3D Globe
                      </a>
                      <a href={bp.guideHref} style={{ color: 'var(--ed-muted)' }}>
                        Read deeper guide
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* City Comparison & AI 3-City Relocation Dossier Bridge */}
          <section className="mys-mono-section" aria-labelledby="group-ai-dossier-heading">
            <div className="gp-dossier-bridge">
              <h2 id="group-ai-dossier-heading" style={{ marginTop: 0 }}>
                Stress-test your top 3 group finalists with City Compare &amp; the AI 3-City Dossier
              </h2>
              <p className="mys-mono-prose">
                Once your group overlap scorer narrows 24 candidates down to three finalists,
                compare your top two head-to-head in{' '}
                <a href="/compare-cities/" style={{ color: 'var(--ed-accent)' }}>
                  Compare Two Cities
                </a>{' '}
                or launch the zero-PII <strong>AI 3-City Relocation &amp; Travel Dossier</strong> to
                weigh relocated Whole-Sign Rising shifts, active line corridors, and daily pacing
                trade-offs across all three cities—without ever uploading birth dates or names.
              </p>

              <div
                className="gp-dossier-strip"
                aria-label="Current top 3 group finalists ready for dossier"
              >
                {topThree.map((entry, idx) => (
                  <div key={entry.city.id} className="gp-dossier-slot">
                    <span className="gp-dossier-slot__rank">Group Finalist #{idx + 1}</span>
                    <strong
                      style={{ display: 'block', color: 'var(--ed-ink)', fontSize: '1.02rem' }}
                    >
                      {entry.city.name}, {entry.city.country}
                    </strong>
                    <span className="mys-mono-muted" style={{ fontSize: '0.84rem' }}>
                      Harmony {entry.harmonyScore}/100 · Floor {entry.minScore}
                      {entry.echoPlanets[0]
                        ? ` · Echo ${PLANET_COLORS[entry.echoPlanets[0].planet].label}`
                        : ` · ${entry.activeMembersCount}/${entry.memberReads.length} active`}
                    </span>
                  </div>
                ))}
              </div>

              <div className="gp-actions" style={{ margin: '0 0 12px' }}>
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
              <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.84rem' }}>
                Popular head-to-head group debates:{' '}
                <a href="/compare-cities/lisbon-vs-tokyo/" style={{ color: 'var(--ed-accent)' }}>
                  Lisbon vs. Tokyo
                </a>{' '}
                ·{' '}
                <a href="/compare-cities/tokyo-vs-new-york/" style={{ color: 'var(--ed-accent)' }}>
                  Tokyo vs. New York
                </a>
              </p>
            </div>
          </section>

          {/* First-Party Email Capture & Truthful One-Time Pricing Anchor */}
          <section className="mys-mono-section" aria-labelledby="group-save-pricing-heading">
            <h2 id="group-save-pricing-heading">
              Email your group shortlist &amp; explore print-ready PDF editions
            </h2>
            <p className="mys-mono-prose">
              Send your anonymized top three group destinations and active planetary lines straight
              to your inbox to share with your crew—or explore free on the 3D globe before ever
              commissioning a permanent print-ready PDF dossier.
            </p>

            <div className="gp-conversion-split">
              <div className="gp-email-host">
                <EmailSummaryCard
                  focusDim={emailFocusDim}
                  chartSignature={emailSignature}
                  topCities={emailTopCities}
                  visiblePlanets={GROUP_EMAIL_PLANETS}
                  visibleAngles={GROUP_EMAIL_ANGLES}
                />
              </div>

              <aside
                className="gp-pricing-card"
                aria-label="Transparent one-time editions and free atlas scope"
              >
                <h3 style={{ marginTop: 0 }}>Free 3D atlas, optional one-time PDF editions</h3>
                <p style={{ fontSize: '0.92rem', marginBottom: 0 }}>
                  Zero subscriptions and zero account walls. Pay once only if you want archival
                  30-page PDF dossiers.
                </p>

                <div className="gp-tier-list">
                  <div className="gp-tier-row">
                    <div className="gp-tier-head">
                      <strong>Free 3D Globe &amp; 48 Lines</strong>
                      <span className="gp-tier-price">$0 forever</span>
                    </div>
                    <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.86rem' }}>
                      Interactive 3D Earth &amp; 2D Vellum atlas, all 48 lines, Together &amp; Group
                      Trip overlap previews, two-city compare, and free Chapter I monograph plate.
                    </p>
                  </div>

                  <div className="gp-tier-row">
                    <div className="gp-tier-head">
                      <strong>Personal PDF City Dossier</strong>
                      <span className="gp-tier-price">$19 one-time</span>
                    </div>
                    <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.86rem' }}>
                      Full 30-page print-ready PDF city report: 20 Power Sanctuaries, 10 Crucible
                      Avoidance Zones, 2026–2027 Transit Calendar, and ±15m stability audit.
                      Pre-tax subtotal; no subscription.
                    </p>
                  </div>

                  <div className="gp-tier-row">
                    <div className="gp-tier-head">
                      <strong>Couples &amp; Co-Founders Edition</strong>
                      <span className="gp-tier-price">$29 one-time</span>
                    </div>
                    <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.86rem' }}>
                      Two complete 30-page personal monographs plus 20 shared horizon cities and
                      Echo Planet overlays. Pre-tax subtotal; no subscription.
                    </p>
                  </div>

                  <div className="gp-tier-row">
                    <div className="gp-tier-head">
                      <strong>Circle &amp; Group Pack (5 Monographs)</strong>
                      <span className="gp-tier-price">$49 one-time</span>
                    </div>
                    <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.86rem' }}>
                      Five full 30-page PDF monographs, full 6-person Group Trip harmony planner
                      across all 291 destinations, and private #gift= links. Pre-tax subtotal; no
                      subscription.
                    </p>
                  </div>
                </div>

                <div className="gp-actions" style={{ margin: '0 0 12px' }}>
                  <a
                    className="mys-mono-btn-primary"
                    href="/sample-report/#personal"
                    onClick={() =>
                      emitPricingMicroscope(
                        'sample_open',
                        {
                          sku: 'personal',
                          surface: 'group_trip_pricing',
                          source: 'sample_cta',
                        },
                        { path: '/group-astrocartography-trip-planner/', useBeacon: true },
                      )
                    }
                  >
                    Preview $19 Sample PDF Report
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
                  . Optional Birthday Solar Return chapter add-on is $7 one-time.
                </p>
              </aside>
            </div>
          </section>

          {/* FAQs matching FAQPage JSON-LD verbatim */}
          <section className="mys-mono-section gp-faq" aria-labelledby="group-faq-heading">
            <h2 id="group-faq-heading">Frequently asked questions</h2>
            {GROUP_TRIP_FAQS.map((faq) => (
              <details key={faq.question}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </section>

          {/* Related Guides */}
          <section className="mys-mono-section" aria-labelledby="group-related-heading">
            <h2 id="group-related-heading">Continue planning your shared itinerary</h2>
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
                  Overlay 2 to 6 birth charts directly on the living 3D Earth with Echo Planet
                  highlights and private hash invites.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/honeymoon-astrocartography/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    Honeymoon Astrocartography Guide
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Planning for two instead of a crew? Compare Venus, Jupiter, and Sun lines across
                  20 romantic coastal and heritage destinations.
                </p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>
                  <a
                    href="/for-digital-nomads/"
                    style={{ color: 'var(--ed-accent)', textDecoration: 'none' }}
                  >
                    Astrocartography for Digital Nomads
                  </a>
                </h3>
                <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                  Check winter and summer team call hours across remote hubs before committing to a
                  multi-week coliving stay.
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
                  Balance real transfer times and museum schedules alongside planetary line
                  distances on multi-stop trips.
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
          <a href="/honeymoon-astrocartography/">Honeymoon</a>
          <a href="/compare-cities/">Compare Cities</a>
          <a href="/sample-report/">Sample Report</a>
          <a href="/methodology/">Methodology</a>
        </div>
      </footer>
    </div>
  );
}

export default GroupTripPlannerPage;
