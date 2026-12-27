import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Link2,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  BirthInput,
  CityLocation,
  CityScoreResult,
  LineInfluence,
  Planet,
} from '../engine/types';
import {
  computePlanetaryLines,
  localToUtc,
  scoreCities,
} from '../engine';
import { CELEBRITY_PRESETS } from '../data/celebrityPresets';
import { PLANET_COLORS, PLANET_GLYPHS } from '../data/interpretations';
import { BirthplaceSearch, type SelectedBirthplace } from './BirthplaceSearch';
import type { DossierTierId } from '../lib/checkout';

export interface GroupTravelerInput {
  id: string;
  label: string;
  birthInput: BirthInput;
}

export interface GroupTripModalProps {
  open: boolean;
  onClose: () => void;
  primaryLabel: string;
  primaryBirthInput: BirthInput;
  initialCompanions: GroupTravelerInput[];
  cities: CityLocation[];
  onApplyTravelers?: (travelers: GroupTravelerInput[]) => void;
  onSelectCity: (city: CityLocation) => void;
  isUnlocked: boolean;
  onRequestUnlock: (tier?: DossierTierId) => void;
}

export interface CompactTripTraveler {
  l: string;
  d: string;
  t: string;
  z: string;
  la?: number;
  lo?: number;
  c?: string;
}

export interface GroupTripPayload {
  v: 5;
  title?: string;
  selfFill?: boolean;
  p: CompactTripTraveler[];
}

export interface GiftMonographPayload {
  v: 5;
  from?: string;
  to?: string;
  note?: string;
  tier?: DossierTierId;
}

const MAX_COMPANIONS = 5; // Primary + 5 companions = 6 total travelers

const TRAVELER_DOT_COLORS = [
  '#E0BE78',
  '#82BFC6',
  '#D48A9A',
  '#9A8CC9',
  '#7EC4A8',
  '#D98C7A',
] as const;

const BENEFIC_PLANETS = new Set<Planet>(['Venus', 'Jupiter', 'Sun']);
const FRICTION_PLANETS = new Set<Planet>(['Saturn', 'Mars', 'Pluto']);

type TripVibeFilter = 'all' | 'warm' | 'coastal' | 'value' | 'walkable';

function encodeUrlSafeBase64(obj: unknown): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeUrlSafeBase64<T>(encoded: string): T | null {
  try {
    const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

function toCompactLabel(label: string, initialsOnly: boolean): string {
  const clean = label.trim() || 'Traveler';
  if (!initialsOnly) return clean.slice(0, 28);
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function encodeGroupTripHash(payload: GroupTripPayload): string {
  return `#trip=${encodeUrlSafeBase64(payload)}`;
}

export function decodeGroupTripHash(hash: string): GroupTripPayload | null {
  const match = hash.match(/trip=([A-Za-z0-9_-]+)/);
  if (!match) return null;
  const parsed = decodeUrlSafeBase64<GroupTripPayload>(match[1]);
  if (!parsed || !Array.isArray(parsed.p) || parsed.p.length === 0) return null;
  const validTravelers = parsed.p.slice(0, 6).filter((item) => item && item.d && item.t && item.z);
  if (validTravelers.length === 0) return null;
  return {
    v: 5,
    title: typeof parsed.title === 'string' ? parsed.title.slice(0, 60) : undefined,
    selfFill: parsed.selfFill !== false,
    p: validTravelers,
  };
}

export function buildGroupTripInviteUrl(
  travelers: { label: string; birthInput: BirthInput }[],
  options?: { title?: string; initialsOnly?: boolean },
): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://mapyourstars.com';
  const payload: GroupTripPayload = {
    v: 5,
    title: options?.title?.trim() ? options.title.trim().slice(0, 60) : undefined,
    selfFill: true,
    p: travelers.slice(0, 6).map((t) => ({
      l: toCompactLabel(t.label, Boolean(options?.initialsOnly)),
      d: t.birthInput.birthDate,
      t: t.birthInput.birthTime,
      z: t.birthInput.tz,
      la: t.birthInput.lat,
      lo: t.birthInput.lon,
      c: t.birthInput.city,
    })),
  };
  return `${origin}/${encodeGroupTripHash(payload)}`;
}

export function encodeGiftHash(payload: GiftMonographPayload): string {
  return `#gift=${encodeUrlSafeBase64(payload)}`;
}

export function decodeGiftHash(hash: string): GiftMonographPayload | null {
  const match = hash.match(/gift=([A-Za-z0-9_-]+)/);
  if (!match) return null;
  const parsed = decodeUrlSafeBase64<GiftMonographPayload>(match[1]);
  if (!parsed || typeof parsed !== 'object') return null;
  return {
    v: 5,
    from: typeof parsed.from === 'string' ? parsed.from.slice(0, 40) : undefined,
    to: typeof parsed.to === 'string' ? parsed.to.slice(0, 40) : undefined,
    note: typeof parsed.note === 'string' ? parsed.note.slice(0, 180) : undefined,
    tier:
      parsed.tier === 'personal' || parsed.tier === 'couples' || parsed.tier === 'circle'
        ? parsed.tier
        : 'personal',
  };
}

export function buildGiftMonographUrl(payload: Omit<GiftMonographPayload, 'v'>): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://mapyourstars.com';
  return `${origin}/${encodeGiftHash({
    v: 5,
    from: payload.from?.trim() ? payload.from.trim().slice(0, 40) : undefined,
    to: payload.to?.trim() ? payload.to.trim().slice(0, 40) : undefined,
    note: payload.note?.trim() ? payload.note.trim().slice(0, 180) : undefined,
    tier: payload.tier ?? 'personal',
  })}`;
}

async function copyTextSafely(text: string): Promise<boolean> {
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

interface MemberHighlight {
  travelerId: string;
  label: string;
  dotColor: string;
  line: LineInfluence;
}

interface RankedGroupDestination {
  city: CityLocation;
  harmonyScore: number;
  avgScore: number;
  minScore: number;
  maxScore: number;
  memberResults: {
    id: string;
    label: string;
    dotColor: string;
    score: number;
    isCrucible: boolean;
  }[];
  beneficHits: MemberHighlight[];
  frictionHits: MemberHighlight[];
  isZeroFriction: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function isBirthInputComplete(input: BirthInput): boolean {
  return Boolean(input.birthDate && input.birthTime && input.tz);
}

const GROUP_MODAL_STYLES = `
.mys-group-dialog {
  width: 100%;
  max-width: 980px;
  max-height: calc(100dvh - 24px);
  display: flex;
  flex-direction: column;
  background-color: var(--bg-panel-solid);
  background-image: var(--surface-sheen);
  border: 1px solid var(--border-brass-strong);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-modal), var(--glass-specular-strong);
  overflow: hidden;
}

.mys-group-head {
  flex-shrink: 0;
  padding: 15px 22px 13px;
  border-bottom: 0.5px solid var(--border-brass);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.mys-group-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--brass);
}

.mys-group-title {
  margin: 4px 0 0;
  font-family: var(--font-display);
  font-size: 21.5px;
  font-weight: 500;
  line-height: 1.15;
  color: var(--ink-primary);
}

.mys-group-sub {
  margin: 4px 0 0;
  font-size: 12.6px;
  color: var(--ink-muted);
}

.mys-group-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 22px 20px;
  display: grid;
  grid-template-columns: 330px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.mys-group-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.mys-group-card {
  padding: 13px 14px;
  border-radius: var(--radius-sm);
  border: 0.5px solid var(--border-brass);
  background: var(--bg-surface);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mys-group-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.mys-group-card__title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 16.5px;
  font-weight: 500;
  color: var(--ink-primary);
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.mys-group-roster {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.mys-group-member {
  padding: 9px 10px;
  border-radius: var(--radius-xs);
  border: 0.5px solid var(--border-hairline);
  background: var(--bg-panel-solid);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mys-group-member__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.mys-group-member__left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.mys-group-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.mys-group-member__name {
  font-size: 12.8px;
  font-weight: 500;
  color: var(--ink-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mys-group-member__meta {
  font-size: 10.8px;
  color: var(--ink-muted);
}

.mys-group-member__btns {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.mys-group-icon-btn {
  width: 26px;
  height: 26px;
  border-radius: var(--radius-xs);
  border: 0.5px solid var(--border-subtle);
  background: transparent;
  color: var(--ink-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.mys-group-icon-btn:hover {
  border-color: var(--border-brass-strong);
  color: var(--ink-primary);
}

.mys-group-quick {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 6px;
  border-top: 0.5px solid var(--border-hairline);
}

.mys-group-quick__label {
  font-size: 10.5px;
  color: var(--ink-muted);
}

.mys-group-quick__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.mys-group-pill {
  height: 26px;
  padding: 0 9px;
  border-radius: var(--radius-pill);
  border: 0.5px solid var(--border-subtle);
  background: var(--bg-panel-solid);
  color: var(--ink-secondary);
  font-size: 11px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: border-color 140ms ease, color 140ms ease, background-color 140ms ease;
}

.mys-group-pill:hover {
  border-color: var(--brass);
  color: var(--ink-primary);
}

.mys-group-pill--active {
  border-color: var(--brass);
  background: var(--bg-active);
  color: var(--brass);
}

.mys-group-editor {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding-top: 8px;
  border-top: 0.5px solid var(--border-hairline);
}

.mys-group-share-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.mys-group-url-box {
  padding: 8px 10px;
  border-radius: var(--radius-xs);
  border: 0.5px solid var(--border-subtle);
  background: var(--bg-input);
  font-size: 10.5px;
  color: var(--ink-secondary);
  word-break: break-all;
  max-height: 54px;
  overflow: hidden;
}

.mys-group-results-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.mys-group-dest-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mys-group-dest {
  padding: 13px 14px;
  border-radius: var(--radius-sm);
  border: 0.5px solid var(--border-subtle);
  background: var(--bg-surface);
  display: flex;
  flex-direction: column;
  gap: 9px;
  transition: border-color 150ms ease, background-color 150ms ease;
}

.mys-group-dest:hover {
  border-color: var(--border-brass-strong);
}

.mys-group-dest--lead {
  background: var(--lead-card-bg);
  border-color: var(--border-brass-strong);
}

.mys-group-dest__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.mys-group-dest__title-btn {
  background: transparent;
  border: 0;
  padding: 0;
  text-align: left;
  cursor: pointer;
  display: flex;
  align-items: baseline;
  gap: 8px;
  color: var(--ink-primary);
}

.mys-group-dest__title-btn:hover .mys-group-dest__city {
  color: var(--brass);
}

.mys-group-dest__rank {
  font-size: 11px;
  font-weight: 600;
  color: var(--brass);
}

.mys-group-dest__city {
  font-family: var(--font-serif);
  font-size: 18px;
  font-weight: 500;
  transition: color 130ms ease;
}

.mys-group-dest__country {
  font-size: 11.5px;
  color: var(--ink-muted);
}

.mys-group-harmony {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.mys-group-harmony__pct {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  line-height: 1;
  color: var(--brass);
}

.mys-group-harmony__meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 10px;
  color: var(--ink-muted);
}

.mys-group-signals {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mys-group-signal-row {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  flex-wrap: wrap;
  font-size: 11.4px;
}

.mys-group-signal-lbl {
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding-top: 2px;
  min-width: 78px;
}

.mys-group-signal-lbl--good {
  color: var(--tone-stable);
}

.mys-group-signal-lbl--warn {
  color: var(--tone-sensitive);
}

.mys-group-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  font-size: 11px;
}

.mys-group-chip--good {
  background: var(--tone-stable-bg);
  border: 0.5px solid rgba(126, 196, 168, 0.34);
  color: var(--ink-primary);
}

.mys-group-chip--warn {
  background: var(--tone-sensitive-bg);
  border: 0.5px solid var(--tone-sensitive-border);
  color: var(--ink-primary);
}

.mys-group-members-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 7px;
  border-top: 0.5px solid var(--border-hairline);
}

.mys-group-member-scores {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 11.2px;
  color: var(--ink-secondary);
}

.mys-group-member-score {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.mys-group-upsell {
  padding: 13px 15px;
  border-radius: var(--radius-sm);
  background: var(--monograph-cover-bg);
  border: 1px solid var(--monograph-foil);
  color: #f7f1e6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.mys-group-upsell__text {
  margin: 0;
  font-size: 12.2px;
  line-height: 1.46;
  color: rgba(247, 241, 230, 0.86);
  flex: 1 1 240px;
}

@media (max-width: 860px) {
  .mys-group-body {
    grid-template-columns: 1fr;
    gap: 14px;
  }
}

@media (max-width: 560px) {
  .mys-group-head {
    padding: 12px 14px 10px;
  }

  .mys-group-title {
    font-size: 18px;
  }

  .mys-group-body {
    padding: 12px 14px 16px;
  }
}
`;

export function GroupTripModal({
  open,
  onClose,
  primaryLabel,
  primaryBirthInput,
  initialCompanions,
  cities,
  onApplyTravelers,
  onSelectCity,
  isUnlocked,
  onRequestUnlock,
}: GroupTripModalProps) {
  const [companions, setCompanions] = useState<GroupTravelerInput[]>(() =>
    initialCompanions.slice(0, MAX_COMPANIONS),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [vibeFilter, setVibeFilter] = useState<TripVibeFilter>('all');
  const [zeroFrictionFirst, setZeroFrictionFirst] = useState(true);

  // Share link tab: #trip= vs #gift=
  const [shareMode, setShareMode] = useState<'trip' | 'gift'>('trip');
  const [tripTitle, setTripTitle] = useState('');
  const [initialsOnly, setInitialsOnly] = useState(false);
  const [giftTo, setGiftTo] = useState('');
  const [giftNote, setGiftNote] = useState(
    'Your birth sky on a living 3D Earth—go see where your next chapter opens up.',
  );
  const [copiedKey, setCopiedKey] = useState<'trip' | 'gift' | null>(null);

  // Sync companions when modal opens
  useEffect(() => {
    if (!open) return;
    setCompanions(initialCompanions.slice(0, MAX_COMPANIONS));
    setEditingId(null);
    setCopiedKey(null);
  }, [open, initialCompanions]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const commitCompanions = (next: GroupTravelerInput[]) => {
    const bounded = next.slice(0, MAX_COMPANIONS);
    setCompanions(bounded);
    onApplyTravelers?.(bounded);
  };

  const allTravelers = useMemo(() => {
    const primary: GroupTravelerInput & { dotColor: string; isPrimary: boolean } = {
      id: 'primary',
      label: primaryLabel || 'You',
      birthInput: primaryBirthInput,
      dotColor: TRAVELER_DOT_COLORS[0],
      isPrimary: true,
    };
    const rest = companions.map((c, idx) => ({
      ...c,
      dotColor: TRAVELER_DOT_COLORS[(idx + 1) % TRAVELER_DOT_COLORS.length],
      isPrimary: false,
    }));
    return [primary, ...rest];
  }, [primaryLabel, primaryBirthInput, companions]);

  // Compute each valid traveler's 291-city score map deterministically
  const travelerScoreMaps = useMemo(() => {
    if (!open || cities.length === 0) return [];
    const results: {
      id: string;
      label: string;
      dotColor: string;
      map: Map<string, CityScoreResult>;
    }[] = [];

    for (const traveler of allTravelers) {
      if (!isBirthInputComplete(traveler.birthInput)) continue;
      try {
        const tz = localToUtc(
          traveler.birthInput.birthDate,
          traveler.birthInput.birthTime,
          traveler.birthInput.tz,
        );
        const lines = computePlanetaryLines(tz.utcDate);
        const scored = scoreCities(lines, cities);
        const map = new Map<string, CityScoreResult>();
        for (const item of scored) {
          map.set(item.city.id, item);
        }
        results.push({
          id: traveler.id,
          label: traveler.label,
          dotColor: traveler.dotColor,
          map,
        });
      } catch {
        // Skip invalid date/timezone gracefully while user is editing
      }
    }
    return results;
  }, [open, cities, allTravelers]);

  // Rank all 291 destinations for balanced group harmony so nobody gets wrecked
  const rankedDestinations = useMemo((): RankedGroupDestination[] => {
    if (!open || travelerScoreMaps.length < 2) return [];

    const filteredCities = cities.filter((city) => {
      if (vibeFilter === 'warm') return city.climateGroup === 'warm';
      if (vibeFilter === 'coastal') return city.terrain === 'coastal';
      if (vibeFilter === 'value') return city.costTier === 'value';
      if (vibeFilter === 'walkable') return Boolean(city.walkableSafe);
      return true;
    });

    const ranked: RankedGroupDestination[] = [];

    for (const city of filteredCities) {
      const memberResults: RankedGroupDestination['memberResults'] = [];
      const beneficHits: MemberHighlight[] = [];
      const frictionHits: MemberHighlight[] = [];

      let sum = 0;
      let minScore = 100;
      let maxScore = 0;
      let floorPenalty = 0;

      for (const t of travelerScoreMaps) {
        const res = t.map.get(city.id);
        if (!res) continue;
        const score = res.overallScore;
        const isCrucible = Boolean(res.isCrucible);

        sum += score;
        if (score < minScore) minScore = score;
        if (score > maxScore) maxScore = score;

        memberResults.push({
          id: t.id,
          label: t.label,
          dotColor: t.dotColor,
          score,
          isCrucible,
        });

        // Best Venus / Jupiter / Sun hit within orb
        const bestBenefic = res.influences.find((inf) => BENEFIC_PLANETS.has(inf.planet));
        if (bestBenefic) {
          beneficHits.push({
            travelerId: t.id,
            label: t.label,
            dotColor: t.dotColor,
            line: bestBenefic,
          });
        }

        // Tight Saturn / Mars / Pluto hit within 220 km or flagged crucible
        const worstFriction = res.influences.find(
          (inf) => FRICTION_PLANETS.has(inf.planet) && (inf.distanceKm <= 220 || isCrucible),
        );
        if (worstFriction) {
          frictionHits.push({
            travelerId: t.id,
            label: t.label,
            dotColor: t.dotColor,
            line: worstFriction,
          });
          if (isCrucible || worstFriction.distanceKm <= 105) {
            floorPenalty += 14;
          } else {
            floorPenalty += 6;
          }
        } else if (score < 42) {
          floorPenalty += 9;
        }
      }

      if (memberResults.length < 2) continue;
      const avgScore = sum / memberResults.length;
      const spread = maxScore - minScore;
      const balanceFactor = Math.max(0, 100 - spread * 1.45);
      const beneficBonus = Math.min(12, beneficHits.length * 3);

      const harmonyScore = Math.round(
        clamp(
          0.55 * avgScore + 0.3 * minScore + 0.15 * balanceFactor + beneficBonus - floorPenalty,
          0,
          100,
        ),
      );

      ranked.push({
        city,
        harmonyScore,
        avgScore: Math.round(avgScore),
        minScore,
        maxScore,
        memberResults,
        beneficHits,
        frictionHits,
        isZeroFriction: frictionHits.length === 0,
      });
    }

    ranked.sort((a, b) => {
      if (zeroFrictionFirst && a.isZeroFriction !== b.isZeroFriction) {
        return a.isZeroFriction ? -1 : 1;
      }
      return (
        b.harmonyScore - a.harmonyScore ||
        b.minScore - a.minScore ||
        a.city.name.localeCompare(b.city.name)
      );
    });

    return ranked;
  }, [open, cities, travelerScoreMaps, vibeFilter, zeroFrictionFirst]);

  const tripInviteUrl = useMemo(
    () =>
      buildGroupTripInviteUrl(
        allTravelers.filter((t) => isBirthInputComplete(t.birthInput)),
        { title: tripTitle, initialsOnly },
      ),
    [allTravelers, tripTitle, initialsOnly],
  );

  const giftUrl = useMemo(
    () =>
      buildGiftMonographUrl({
        from: primaryLabel,
        to: giftTo,
        note: giftNote,
        tier: 'personal',
      }),
    [primaryLabel, giftTo, giftNote],
  );

  if (!open) return null;

  const canAddMore = companions.length < MAX_COMPANIONS;
  const visibleLimit = isUnlocked ? 20 : 5;
  const displayedDestinations = rankedDestinations.slice(0, visibleLimit);

  const handleAddBlankCompanion = () => {
    if (!canAddMore) return;
    const id = `trip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const nextNumber = companions.length + 2;
    const newCompanion: GroupTravelerInput = {
      id,
      label: `Traveler ${nextNumber}`,
      birthInput: {
        birthDate: '1993-06-21',
        birthTime: '12:00',
        tz: 'Europe/London',
        lat: 51.5074,
        lon: -0.1278,
        city: 'London',
        country: 'United Kingdom',
      },
    };
    commitCompanions([...companions, newCompanion]);
    setEditingId(id);
  };

  const handleQuickAddPreset = (presetId: string) => {
    if (!canAddMore) return;
    const preset = CELEBRITY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const id = `preset-${preset.id}-${Date.now().toString(36)}`;
    const nextComp: GroupTravelerInput = {
      id,
      label: preset.name,
      birthInput: {
        birthDate: preset.birthDate,
        birthTime: preset.birthTime,
        tz: preset.tz,
        lat: preset.lat,
        lon: preset.lon,
        city: preset.city,
        country: preset.country,
      },
    };
    commitCompanions([...companions, nextComp]);
  };

  const handleRemoveCompanion = (id: string) => {
    if (editingId === id) setEditingId(null);
    commitCompanions(companions.filter((c) => c.id !== id));
  };

  const handleUpdateCompanion = (
    id: string,
    updater: (prev: GroupTravelerInput) => GroupTravelerInput,
  ) => {
    commitCompanions(companions.map((c) => (c.id === id ? updater(c) : c)));
  };

  const handleCopy = async (kind: 'trip' | 'gift', url: string) => {
    const ok = await copyTextSafely(url);
    if (ok) {
      setCopiedKey(kind);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === kind ? null : curr));
      }, 2400);
    }
  };

  const alreadyUsedPresets = new Set(
    allTravelers.map((t) => `${t.birthInput.birthDate}|${t.birthInput.birthTime}`),
  );

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-trip-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{GROUP_MODAL_STYLES}</style>
      <div className="mys-group-dialog">
        {/* Header */}
        <header className="mys-group-head">
          <div style={{ minWidth: 0 }}>
            <div className="mys-group-eyebrow mono">
              <Users size={11} aria-hidden="true" />
              <span>Group Trip Planner · 2–6 Travelers · 291 Curated Destinations</span>
            </div>
            <h2 id="group-trip-title" className="mys-group-title">
              Find a City Where Nobody in Your Group Gets Wrecked.
            </h2>
            <p className="mys-group-sub">
              Compare up to 6 birth skies simultaneously—highlighting who hits Venus, Jupiter, or
              Sun and catching hidden Saturn, Mars, or Pluto friction before anyone books flights.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-label="Close Group Trip Planner"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        {/* Two-Column Body: Left = Roster + #trip=/#gift= Links | Right = Balanced Group Cities */}
        <div className="mys-group-body obs-scroll">
          {/* Left Column */}
          <div className="mys-group-col">
            {/* Roster Card */}
            <section className="mys-group-card" aria-label="Trip travelers">
              <div className="mys-group-card__head">
                <h3 className="mys-group-card__title">
                  <Users size={15} className="accent-icon" aria-hidden="true" />
                  <span>
                    Travelers ({allTravelers.length} / 6)
                  </span>
                </h3>
                <button
                  type="button"
                  className="btn btn--brass btn--sm"
                  disabled={!canAddMore}
                  onClick={handleAddBlankCompanion}
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>Add Traveler</span>
                </button>
              </div>

              <div className="mys-group-roster">
                {/* Primary Chart */}
                <div className="mys-group-member">
                  <div className="mys-group-member__row">
                    <div className="mys-group-member__left">
                      <span
                        className="mys-group-dot"
                        style={{ backgroundColor: TRAVELER_DOT_COLORS[0] }}
                        aria-hidden="true"
                      />
                      <div style={{ minWidth: 0 }}>
                        <div className="mys-group-member__name">
                          {primaryLabel || 'Your Sky'} (Primary)
                        </div>
                        <div className="mys-group-member__meta mono tabular">
                          {primaryBirthInput.birthDate || 'Set date'} ·{' '}
                          {primaryBirthInput.birthTime || '--:--'}
                          {primaryBirthInput.city ? ` · ${primaryBirthInput.city}` : ''}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Up to 5 Editable Companions */}
                {companions.map((comp, idx) => {
                  const dotColor = TRAVELER_DOT_COLORS[(idx + 1) % TRAVELER_DOT_COLORS.length];
                  const isEditing = editingId === comp.id;
                  const birthplaceVal: SelectedBirthplace = {
                    name: comp.birthInput.city ?? '',
                    country: comp.birthInput.country ?? '',
                    lat: comp.birthInput.lat ?? 51.5074,
                    lon: comp.birthInput.lon ?? -0.1278,
                    tz: comp.birthInput.tz || 'UTC',
                  };

                  return (
                    <div key={comp.id} className="mys-group-member">
                      <div className="mys-group-member__row">
                        <div className="mys-group-member__left">
                          <span
                            className="mys-group-dot"
                            style={{ backgroundColor: dotColor }}
                            aria-hidden="true"
                          />
                          <div style={{ minWidth: 0 }}>
                            <div className="mys-group-member__name">{comp.label}</div>
                            <div className="mys-group-member__meta mono tabular">
                              {comp.birthInput.birthDate} · {comp.birthInput.birthTime}
                              {comp.birthInput.city ? ` · ${comp.birthInput.city}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="mys-group-member__btns">
                          <button
                            type="button"
                            className="mys-group-icon-btn"
                            aria-label={`Edit ${comp.label}`}
                            onClick={() => setEditingId(isEditing ? null : comp.id)}
                          >
                            <SlidersHorizontal size={12} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="mys-group-icon-btn"
                            aria-label={`Remove ${comp.label}`}
                            onClick={() => handleRemoveCompanion(comp.id)}
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mys-group-editor">
                          <div className="field field--compact">
                            <label className="field__label" htmlFor={`gt-name-${comp.id}`}>
                              Name or Initials
                            </label>
                            <input
                              id={`gt-name-${comp.id}`}
                              type="text"
                              className="obs-input"
                              value={comp.label}
                              onChange={(e) =>
                                handleUpdateCompanion(comp.id, (prev) => ({
                                  ...prev,
                                  label: e.target.value,
                                }))
                              }
                            />
                          </div>
                          <div className="field-row">
                            <div className="field field--compact">
                              <label className="field__label" htmlFor={`gt-date-${comp.id}`}>
                                Birth date
                              </label>
                              <input
                                id={`gt-date-${comp.id}`}
                                type="date"
                                className="obs-input mono tabular"
                                value={comp.birthInput.birthDate}
                                onChange={(e) =>
                                  handleUpdateCompanion(comp.id, (prev) => ({
                                    ...prev,
                                    birthInput: { ...prev.birthInput, birthDate: e.target.value },
                                  }))
                                }
                              />
                            </div>
                            <div className="field field--compact">
                              <label className="field__label" htmlFor={`gt-time-${comp.id}`}>
                                Birth time
                              </label>
                              <input
                                id={`gt-time-${comp.id}`}
                                type="time"
                                className="obs-input mono tabular"
                                value={comp.birthInput.birthTime}
                                onChange={(e) =>
                                  handleUpdateCompanion(comp.id, (prev) => ({
                                    ...prev,
                                    birthInput: { ...prev.birthInput, birthTime: e.target.value },
                                  }))
                                }
                              />
                            </div>
                          </div>
                          <BirthplaceSearch
                            idPrefix={`gt-place-${comp.id}`}
                            value={birthplaceVal}
                            compact
                            showCoordsMeta={false}
                            placeholder="Search birthplace…"
                            onSelect={(place) =>
                              handleUpdateCompanion(comp.id, (prev) => ({
                                ...prev,
                                birthInput: {
                                  ...prev.birthInput,
                                  city: place.name,
                                  country: place.country,
                                  lat: place.lat,
                                  lon: place.lon,
                                  tz: place.tz,
                                },
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="btn btn--sm"
                            onClick={() => setEditingId(null)}
                          >
                            Done Editing
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* 1-Click Quick-Add Archive Presets for Instant Testing */}
              {canAddMore && (
                <div className="mys-group-quick">
                  <span className="mys-group-quick__label">
                    Quick-add archive chart to test group balance:
                  </span>
                  <div className="mys-group-quick__pills">
                    {CELEBRITY_PRESETS.map((preset) => {
                      const alreadyIn = alreadyUsedPresets.has(
                        `${preset.birthDate}|${preset.birthTime}`,
                      );
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          className="mys-group-pill"
                          disabled={alreadyIn}
                          style={alreadyIn ? { opacity: 0.45, cursor: 'default' } : undefined}
                          onClick={() => handleQuickAddPreset(preset.id)}
                        >
                          <Plus size={10} aria-hidden="true" />
                          <span>{preset.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Client-Side #trip= Invite & #gift= Dedication Link Studio */}
            <section className="mys-group-card" aria-label="Private share links">
              <div className="mys-group-share-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={shareMode === 'trip'}
                  className={`mys-group-pill ${shareMode === 'trip' ? 'mys-group-pill--active' : ''}`}
                  style={{ justifyContent: 'center', height: '30px' }}
                  onClick={() => setShareMode('trip')}
                >
                  <Link2 size={12} aria-hidden="true" />
                  <span>#trip= Self-Fill Invite</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={shareMode === 'gift'}
                  className={`mys-group-pill ${shareMode === 'gift' ? 'mys-group-pill--active' : ''}`}
                  style={{ justifyContent: 'center', height: '30px' }}
                  onClick={() => setShareMode('gift')}
                >
                  <Ticket size={12} aria-hidden="true" />
                  <span>#gift= Monograph Link</span>
                </button>
              </div>

              {shareMode === 'trip' ? (
                <>
                  <p className="sync-box__copy">
                    Send one private link so friends or your partner can fill in their own birth
                    sky locally. Everything encodes in the URL fragment—never stored on a server.
                  </p>
                  <div className="field field--compact">
                    <label className="field__label" htmlFor="gt-trip-title">
                      Optional trip label
                    </label>
                    <input
                      id="gt-trip-title"
                      type="text"
                      className="obs-input"
                      placeholder="e.g. Autumn Reunion 2026"
                      value={tripTitle}
                      onChange={(e) => setTripTitle(e.target.value)}
                    />
                  </div>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      fontSize: '11.5px',
                      color: 'var(--ink-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      style={{ accentColor: 'var(--brass)' }}
                      checked={initialsOnly}
                      onChange={(e) => setInitialsOnly(e.target.checked)}
                    />
                    <span>Use initials only in shared link</span>
                  </label>
                  <div className="mys-group-url-box mono">{tripInviteUrl}</div>
                  <button
                    type="button"
                    className="btn btn--brass btn--sm btn--full"
                    onClick={() => void handleCopy('trip', tripInviteUrl)}
                  >
                    {copiedKey === 'trip' ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        <span>Copied #trip= Self-Fill Link</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} aria-hidden="true" />
                        <span>Copy Private #trip= Invite Link</span>
                      </>
                    )}
                  </button>
                </>
              ) : (
                <>
                  <p className="sync-box__copy">
                    Create a personalized dedication link to gift a Celestial Monograph edition to a
                    partner, sibling, or best friend—100% client-side, zero account needed.
                  </p>
                  <div className="field field--compact">
                    <label className="field__label" htmlFor="gt-gift-to">
                      Recipient name
                    </label>
                    <input
                      id="gt-gift-to"
                      type="text"
                      className="obs-input"
                      placeholder="e.g. Clara"
                      value={giftTo}
                      onChange={(e) => setGiftTo(e.target.value)}
                    />
                  </div>
                  <div className="field field--compact">
                    <label className="field__label" htmlFor="gt-gift-note">
                      Dedication note
                    </label>
                    <input
                      id="gt-gift-note"
                      type="text"
                      className="obs-input"
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                    />
                  </div>
                  <div className="mys-group-url-box mono">{giftUrl}</div>
                  <button
                    type="button"
                    className="btn btn--brass btn--sm btn--full"
                    onClick={() => void handleCopy('gift', giftUrl)}
                  >
                    {copiedKey === 'gift' ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        <span>Copied #gift= Monograph Link</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} aria-hidden="true" />
                        <span>Copy #gift= Dedication Link</span>
                      </>
                    )}
                  </button>
                  {!isUnlocked && (
                    <button
                      type="button"
                      className="btn btn--sm btn--full"
                      onClick={() => {
                        onClose();
                        onRequestUnlock('circle');
                      }}
                    >
                      <Ticket size={13} aria-hidden="true" />
                      <span>Commission Circle 5-Pack ($49)</span>
                    </button>
                  )}
                </>
              )}
            </section>
          </div>

          {/* Right Column: Balanced Group Destinations */}
          <div className="mys-group-col">
            <div className="mys-group-results-bar">
              <div className="mys-group-quick__pills" role="group" aria-label="Filter trip destinations">
                {(
                  [
                    { id: 'all', label: 'All 291' },
                    { id: 'warm', label: 'Warm' },
                    { id: 'coastal', label: 'Coastal' },
                    { id: 'value', label: 'High Value' },
                    { id: 'walkable', label: 'Walkable' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`mys-group-pill ${
                      vibeFilter === item.id ? 'mys-group-pill--active' : ''
                    }`}
                    aria-pressed={vibeFilter === item.id}
                    onClick={() => setVibeFilter(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className={`mys-group-pill ${zeroFrictionFirst ? 'mys-group-pill--active' : ''}`}
                aria-pressed={zeroFrictionFirst}
                onClick={() => setZeroFrictionFirst((prev) => !prev)}
              >
                <ShieldCheck size={11} aria-hidden="true" />
                <span>Zero-Crucible First</span>
              </button>
            </div>

            {travelerScoreMaps.length < 2 ? (
              <div className="mys-group-card">
                <h3 className="mys-group-card__title">
                  <Sparkles size={15} className="accent-icon" aria-hidden="true" />
                  <span>Add at least one travel companion</span>
                </h3>
                <p className="sync-box__copy">
                  Add a friend, partner, or co-founder on the left—or tap any archive chart for
                  instant testing—to rank all 291 destinations for balanced group harmony.
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn--brass btn--sm"
                    onClick={handleAddBlankCompanion}
                  >
                    <Plus size={13} aria-hidden="true" />
                    <span>Add Companion</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => handleQuickAddPreset(CELEBRITY_PRESETS[1].id)}
                  >
                    <span>Try with {CELEBRITY_PRESETS[1].name}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mys-group-dest-list">
                {displayedDestinations.map((dest, idx) => (
                  <article
                    key={dest.city.id}
                    className={`mys-group-dest ${idx === 0 ? 'mys-group-dest--lead' : ''}`}
                  >
                    <div className="mys-group-dest__top">
                      <div>
                        <button
                          type="button"
                          className="mys-group-dest__title-btn"
                          onClick={() => {
                            onSelectCity(dest.city);
                            onClose();
                          }}
                        >
                          <span className="mys-group-dest__rank mono tabular">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="mys-group-dest__city">{dest.city.name}</span>
                        </button>
                        <div className="mys-group-dest__country">
                          {dest.city.country}
                          {dest.city.climateGroup ? ` · ${dest.city.climateGroup}` : ''}
                          {dest.city.terrain ? ` · ${dest.city.terrain}` : ''}
                        </div>
                      </div>

                      <div className="mys-group-harmony">
                        <div className="mys-group-harmony__meta mono tabular">
                          <span>Group Harmony</span>
                          <span>
                            Floor {dest.minScore} · Avg {dest.avgScore}
                          </span>
                        </div>
                        <span className="mys-group-harmony__pct tabular">
                          {dest.harmonyScore}%
                        </span>
                      </div>
                    </div>

                    {/* Benefic Boosts vs Malefic Friction Transparency */}
                    <div className="mys-group-signals">
                      <div className="mys-group-signal-row">
                        <span className="mys-group-signal-lbl mys-group-signal-lbl--good mono">
                          Shines
                        </span>
                        {dest.beneficHits.length > 0 ? (
                          dest.beneficHits.map((hit) => (
                            <span
                              key={`${hit.travelerId}-${hit.line.lineId}`}
                              className="mys-group-chip mys-group-chip--good"
                            >
                              <span
                                className="mys-group-dot"
                                style={{ backgroundColor: hit.dotColor }}
                                aria-hidden="true"
                              />
                              <span>
                                <strong>{hit.label}</strong> · {PLANET_GLYPHS[hit.line.planet]}{' '}
                                {PLANET_COLORS[hit.line.planet].label} {hit.line.angle} (
                                {Math.round(hit.line.distanceKm)} km)
                              </span>
                            </span>
                          ))
                        ) : (
                          <span style={{ color: 'var(--ink-muted)', fontSize: '11.4px' }}>
                            Balanced neutral canvas across the group (no tight angular spikes)
                          </span>
                        )}
                      </div>

                      <div className="mys-group-signal-row">
                        <span
                          className={`mys-group-signal-lbl mono ${
                            dest.isZeroFriction
                              ? 'mys-group-signal-lbl--good'
                              : 'mys-group-signal-lbl--warn'
                          }`}
                        >
                          {dest.isZeroFriction ? 'Safety' : 'Friction'}
                        </span>
                        {dest.isZeroFriction ? (
                          <span className="mys-group-chip mys-group-chip--good">
                            <ShieldCheck size={11} aria-hidden="true" />
                            <span>
                              Zero Saturn, Mars, or Pluto friction for anyone in the group
                            </span>
                          </span>
                        ) : (
                          dest.frictionHits.map((hit) => (
                            <span
                              key={`${hit.travelerId}-${hit.line.lineId}`}
                              className="mys-group-chip mys-group-chip--warn"
                            >
                              <AlertTriangle size={11} aria-hidden="true" />
                              <span>
                                <strong>{hit.label}</strong> · {PLANET_GLYPHS[hit.line.planet]}{' '}
                                {PLANET_COLORS[hit.line.planet].label} {hit.line.angle} (
                                {Math.round(hit.line.distanceKm)} km)
                              </span>
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Per-Member Score Row + Fly Action */}
                    <div className="mys-group-members-strip">
                      <div className="mys-group-member-scores mono tabular">
                        {dest.memberResults.map((m) => (
                          <span key={m.id} className="mys-group-member-score">
                            <span
                              className="mys-group-dot"
                              style={{ backgroundColor: m.dotColor }}
                              aria-hidden="true"
                            />
                            <span>
                              {m.label}: <strong>{m.score}</strong>
                            </span>
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="inline-action"
                        onClick={() => {
                          onSelectCity(dest.city);
                          onClose();
                        }}
                      >
                        <MapPin size={11} aria-hidden="true" />
                        <span>Inspect on 3D Earth</span>
                      </button>
                    </div>
                  </article>
                ))}

                {!isUnlocked && rankedDestinations.length > 5 && (
                  <div className="mys-group-upsell">
                    <p className="mys-group-upsell__text">
                      <strong style={{ color: '#f4dca6' }}>
                        Showing Top 5 of {Math.min(20, rankedDestinations.length)} balanced group
                        horizons.
                      </strong>{' '}
                      Commission {allTravelers.length > 2 ? 'Circle 5-Pack ($49)' : 'Couples Edition ($29)'}{' '}
                      to reveal all 20 shared cities and bind full monographs for your group.
                    </p>
                    <button
                      type="button"
                      className="btn btn--brass btn--sm"
                      onClick={() => {
                        onClose();
                        onRequestUnlock(allTravelers.length > 2 ? 'circle' : 'couples');
                      }}
                    >
                      <Lock size={12} aria-hidden="true" />
                      <span>
                        Unlock All 20 ({allTravelers.length > 2 ? '$49' : '$29'})
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default GroupTripModal;
