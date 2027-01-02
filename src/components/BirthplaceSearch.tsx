import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import type { BirthplaceTuple } from '../engine/types';
import { isValidTimeZone } from '../engine';

export function formatCoordinate(lat: number, lon: number, decimals = 2): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(decimals)}° ${ns}, ${Math.abs(lon).toFixed(decimals)}° ${ew}`;
}

export interface SelectedBirthplace {
  name: string;
  country: string;
  lat: number;
  lon: number;
  tz: string;
}

interface IndexedPlace {
  tuple: BirthplaceTuple;
  nameLower: string;
  searchKey: string;
  displayLabel: string;
}

let cachedIndex: IndexedPlace[] | null = null;
let cachedIndexPromise: Promise<IndexedPlace[]> | null = null;
let prefetchAttempted = false;

declare const __PRIORITY_PLACES__: BirthplaceTuple[];
let priorityIndex: IndexedPlace[] | null = null;

function indexPlace(tuple: BirthplaceTuple): IndexedPlace {
  const [name, admin1, countryCode] = tuple;
  const nameLower = name.toLowerCase();
  return {
    tuple,
    nameLower,
    searchKey: admin1
      ? [nameLower, admin1.toLowerCase(), countryCode.toLowerCase()].join(' ')
      : [nameLower, countryCode.toLowerCase()].join(' '),
    displayLabel: [name, admin1, countryCode].filter(Boolean).join(', '),
  };
}

function buildIndexNonBlocking(raw: BirthplaceTuple[]): Promise<IndexedPlace[]> {
  const total = raw.length;
  const out = new Array<IndexedPlace>(total);
  const CHUNK_SIZE = 4600;

  return new Promise((resolve) => {
    let cursor = 0;

    const processSlice = () => {
      const startTime = typeof performance !== 'undefined' ? performance.now() : 0;

      while (cursor < total) {
        const end = Math.min(cursor + CHUNK_SIZE, total);
        for (let i = cursor; i < end; i++) {
          out[i] = indexPlace(raw[i]);
        }
        cursor = end;

        // Yield once per frame budget on slower devices so typing never stutters
        if (
          cursor < total &&
          typeof performance !== 'undefined' &&
          performance.now() - startTime > 9
        ) {
          window.setTimeout(processSlice, 0);
          return;
        }
      }

      cachedIndex = out;
      resolve(out);
    };

    processSlice();
  });
}

function loadBirthplacesIndex(): Promise<IndexedPlace[]> {
  if (cachedIndex) return Promise.resolve(cachedIndex);
  if (!cachedIndexPromise) {
    cachedIndexPromise = import('../data/birthplaces.json').then((mod) => {
      const raw = (mod.default ?? mod) as BirthplaceTuple[];
      return buildIndexNonBlocking(raw);
    });
  }
  return cachedIndexPromise;
}

// Overlap the download with date/time entry, never with an untouched page.
export function prefetchBirthplacesIndex(): void {
  if (cachedIndex || cachedIndexPromise || prefetchAttempted) return;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return;
  prefetchAttempted = true;
  void loadBirthplacesIndex().catch(() => {
    // Allow one on-demand attempt in the search field, never one per keystroke.
    cachedIndexPromise = null;
  });
}

const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Mexico_City',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Vienna',
  'Europe/Lisbon',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Hong_Kong',
  'Asia/Singapore',
  'Asia/Seoul',
  'Asia/Bangkok',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Pacific/Auckland',
  'Africa/Johannesburg',
];

export interface BirthplaceSearchStrings {
  enterCoordinates?: string;
  searchPlaces?: string;
  placeLabel?: string;
  latitudeLabel?: string;
  longitudeLabel?: string;
  timezoneLabel?: string;
  applyCoordinates?: string;
  searchingPlaces?: string;
  clearLabel?: string;
}

interface BirthplaceSearchProps {
  idPrefix: string;
  value: SelectedBirthplace;
  onSelect: (place: SelectedBirthplace) => void;
  onTyping?: () => void;
  destination?: boolean;
  requireZone?: boolean;
  label?: string;
  compact?: boolean;
  showCoordsMeta?: boolean;
  placeholder?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  invalid?: boolean;
  strings?: BirthplaceSearchStrings;
}

function formatPlaceInputValue(value: SelectedBirthplace): string {
  const name = value.name?.trim() ?? '';
  if (!name) return '';
  const country = value.country?.trim() ?? '';
  return country ? `${name}, ${country}` : name;
}

export function BirthplaceSearch({
  idPrefix,
  value,
  onSelect,
  onTyping,
  destination = false,
  requireZone = false,
  label = 'Birthplace',
  compact = false,
  showCoordsMeta = true,
  placeholder = 'Type your birth city…',
  inputRef,
  invalid = false,
  strings,
}: BirthplaceSearchProps) {
  const [query, setQuery] = useState(() => formatPlaceInputValue(value));
  const [isOpen, setIsOpen] = useState(false);
  const [index, setIndex] = useState<IndexedPlace[] | null>(() => cachedIndex);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [showManual, setShowManual] = useState(false);

  const [manualName, setManualName] = useState(value.name);
  const [manualLat, setManualLat] = useState(
    value.name ? String(value.lat) : '',
  );
  const [manualLon, setManualLon] = useState(
    value.name ? String(value.lon) : '',
  );
  const defaultZone = requireZone ? '' : 'UTC';
  const [manualTz, setManualTz] = useState(value.tz || defaultZone);
  const [manualError, setManualError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const localInputRef = useRef<HTMLInputElement>(null);
  const activeInputRef = inputRef ?? localInputRef;

  const ensureLoaded = useCallback(() => {
    if (cachedIndex) {
      setIndex((prev) => prev ?? cachedIndex);
      setLoading(false);
      return;
    }
    setLoadFailed(false);
    setLoading(true);
    void loadBirthplacesIndex()
      .then((loaded) => {
        setIndex(loaded);
      })
      .catch(() => setLoadFailed(true))
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // Sync from already-loaded module cache without eager network download on cold mount.
  // The 22,926-place index loads strictly on hover/focus/typing so initial `/` stays lean.
  useEffect(() => {
    if (cachedIndex) {
      setIndex(cachedIndex);
    }
  }, []);

  useEffect(() => {
    setQuery(formatPlaceInputValue(value));
    setManualName(value.name);
    setManualLat(value.name ? String(value.lat) : '');
    setManualLon(value.name ? String(value.lon) : '');
    setManualTz(value.tz || defaultZone);
  }, [value.name, value.country, value.lat, value.lon, value.tz, defaultZone]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Prefix-prioritized, multi-token tolerant search across 22,926 places (<1ms)
  const matches = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return index?.slice(0, 8) ?? [];
    if (!index && (!isOpen || trimmed.length < 2)) return [];
    const available = index ?? (priorityIndex ??= __PRIORITY_PLACES__.map(indexPlace));

    const normalized = trimmed.replace(/,\s*/g, ' ').replace(/\s+/g, ' ');
    const tokens = normalized.split(' ').filter(Boolean);
    const primaryToken = tokens[0] ?? normalized;
    const isMultiToken = tokens.length > 1;
    const limit = 8;

    const exactHits: IndexedPlace[] = [];
    const prefixHits: IndexedPlace[] = [];
    const wordHits: IndexedPlace[] = [];
    const containsHits: IndexedPlace[] = [];

    for (let i = 0; i < available.length; i++) {
      const item = available[i];
      const nameLower = item.nameLower;
      if (!index && !nameLower.startsWith(primaryToken)) continue;

      if (!isMultiToken) {
        if (nameLower === normalized) {
          exactHits.push(item);
        } else if (nameLower.startsWith(normalized)) {
          prefixHits.push(item);
          if (exactHits.length + prefixHits.length >= limit + 4) break;
        } else if (wordHits.length < limit && item.searchKey.includes(` ${normalized}`)) {
          wordHits.push(item);
        } else if (containsHits.length < limit && item.searchKey.includes(normalized)) {
          containsHits.push(item);
        }
      } else {
        // Multi-token query such as "Austin, TX" or "Reading US"
        let allMatch = true;
        for (let t = 0; t < tokens.length; t++) {
          if (!item.searchKey.includes(tokens[t])) {
            allMatch = false;
            break;
          }
        }
        if (!allMatch) continue;

        if (nameLower === primaryToken || nameLower === normalized) {
          exactHits.push(item);
        } else if (nameLower.startsWith(primaryToken)) {
          prefixHits.push(item);
          if (exactHits.length + prefixHits.length >= limit + 4) break;
        } else if (containsHits.length < limit) {
          containsHits.push(item);
        }
      }
    }

    return [...exactHits, ...prefixHits, ...wordHits, ...containsHits].slice(0, limit);
  }, [index, query, isOpen]);

  const choosePlace = (item: IndexedPlace) => {
    const [name, admin1, countryCode, lat, lon, tz] = item.tuple;
    const countryLabel = admin1 ? `${admin1}, ${countryCode}` : countryCode;
    onSelect({ name, country: countryLabel, lat, lon, tz });
    setQuery(item.displayLabel);
    setIsOpen(false);
    setShowManual(false);
  };

  const applyManual = () => {
    const latNum = Number(manualLat);
    const lonNum = Number(manualLon);
    if (!manualLat.trim() || !Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      setManualError('Latitude must be between -90 and 90.');
      return;
    }
    if (!manualLon.trim() || !Number.isFinite(lonNum) || lonNum < -180 || lonNum > 180) {
      setManualError('Longitude must be between -180 and 180.');
      return;
    }
    const cleanTz = destination ? 'UTC' : manualTz.trim();
    if (!cleanTz || (requireZone && /^[+-]/.test(cleanTz)) || !isValidTimeZone(cleanTz)) {
      setManualError('Enter a valid IANA timezone such as Europe/London or America/New_York.');
      return;
    }
    setManualError(null);
    const place = {
      name: manualName.trim() || 'Custom Location',
      country: destination ? 'Custom coordinates' : cleanTz,
      lat: destination ? latNum : Number(latNum.toFixed(4)),
      lon: destination ? (lonNum === 180 ? -180 : lonNum) : Number(lonNum.toFixed(4)),
      tz: cleanTz,
    };
    setQuery(formatPlaceInputValue(place));
    onSelect(place);
    setShowManual(false);
    setIsOpen(false);
  };

  const hasSelectedCoords =
    showCoordsMeta &&
    Boolean(value.name?.trim()) &&
    Number.isFinite(value.lat) &&
    Number.isFinite(value.lon);

  const isLoadingPlaces = loading && !index;

  return (
    <div
      className={`field ${compact ? 'field--compact' : ''}`}
      ref={containerRef}
      onPointerEnter={prefetchBirthplacesIndex}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
    >
      <div className="field__head">
        <label className="field__label" htmlFor={`${idPrefix}-birthplace`}>
          {label}
        </label>
        <button
          type="button"
          className="inline-action"
          onClick={() => {
            if (requireZone) onTyping?.();
            setShowManual((prev) => !prev);
            setIsOpen(false);
          }}
        >
          {showManual
            ? (strings?.searchPlaces ?? 'Search 22,926 places')
            : (strings?.enterCoordinates ?? 'Enter coordinates')}
        </button>
      </div>

      {!showManual ? (
        <div className="search-wrap">
          <div className="search-input-box">
            <Search size={14} className="search-input-box__icon" aria-hidden="true" />
            <input
              ref={activeInputRef}
              id={`${idPrefix}-birthplace`}
              type="text"
              className="obs-input"
              style={
                invalid
                  ? { borderBottomColor: 'var(--tone-sensitive)', borderColor: 'var(--tone-sensitive)' }
                  : undefined
              }
              value={query}
              placeholder={placeholder}
              autoComplete="off"
              role="combobox"
              aria-expanded={isOpen}
              aria-controls={isOpen ? `${idPrefix}-listbox` : undefined}
              aria-activedescendant={isOpen && matches[activeIdx] ? `${idPrefix}-option-${activeIdx}` : undefined}
              aria-invalid={invalid || undefined}
              onFocus={() => {
                ensureLoaded();
                setIsOpen(true);
                setActiveIdx(0);
              }}
              onChange={(e) => {
                ensureLoaded();
                onTyping?.();
                setQuery(e.target.value);
                setIsOpen(true);
                setActiveIdx(0);
              }}
              onKeyDown={(e) => {
                if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                  e.preventDefault();
                  setIsOpen(true);
                  setActiveIdx(0);
                  return;
                }
                if (!isOpen) return;
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  const step = e.key === 'ArrowDown' ? 1 : -1;
                  const next = Math.max(0, Math.min(activeIdx + step, matches.length - 1));
                  setActiveIdx(next);
                  document.getElementById(`${idPrefix}-option-${next}`)?.scrollIntoView({ block: 'nearest' });
                } else if (e.key === 'Enter' && matches[activeIdx]) {
                  e.preventDefault();
                  choosePlace(matches[activeIdx]);
                } else if (e.key === 'Escape') {
                  setIsOpen(false);
                }
              }}
            />
            {query && (
              <button
                type="button"
                className="search-input-box__clear"
                aria-label={
                  strings?.clearLabel ??
                  (destination ? `Clear ${label}` : 'Clear birthplace search')
                }
                onClick={() => {
                  onTyping?.();
                  setQuery('');
                  ensureLoaded();
                  setIsOpen(true);
                  activeInputRef.current?.focus();
                }}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          {isOpen && (
            <div
              id={`${idPrefix}-listbox`}
              role="listbox"
              className="search-dropdown folio-scroll"
            >
              {!isLoadingPlaces && index && matches.length === 0 && (
                <div className="search-empty">
                  No town matched “{query}”. Switch to Enter coordinates above to type latitude
                  and longitude directly.
                </div>
              )}
              {matches.map((item, idx) => {
                const [, , , lat, lon, tz] = item.tuple;
                return (
                  <button
                    key={`${item.displayLabel}-${lat}-${lon}`}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    onMouseDown={e => e.preventDefault()}
                    id={`${idPrefix}-option-${idx}`}
                    aria-selected={idx === activeIdx}
                    className={`search-option ${idx === activeIdx ? 'search-option--active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => choosePlace(item)}
                  >
                    <span className="search-option__primary">{item.displayLabel}</span>
                    <span className="search-option__secondary mono tabular">
                      {formatCoordinate(lat, lon)} · {tz}
                    </span>
                  </button>
                );
              })}
              {isLoadingPlaces && (
                <div
                  className="search-empty search-loading-pill"
                  role="status"
                  aria-live="polite"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    color: 'var(--brass)',
                    fontSize: '12px',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '999px',
                      backgroundColor: 'var(--brass)',
                      opacity: 0.85,
                      flexShrink: 0,
                    }}
                  />
                  <span>{strings?.searchingPlaces ?? 'Searching all 22,926 places…'}</span>
                </div>
              )}
              {loadFailed && !index && (
                <div className="search-empty" role="status">
                  Couldn’t load the full city list. Reload the page or choose Enter coordinates above.
                </div>
              )}
            </div>
          )}

          {hasSelectedCoords && (
            <div className="field__meta mono tabular">
              <MapPin size={11} className="field__meta-icon" aria-hidden="true" />
              <span>
                {formatCoordinate(value.lat, value.lon)} · {value.tz}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="manual-coords-box">
          <div className="field">
            <label className="field__label" htmlFor={`${idPrefix}-m-name`}>
              {strings?.placeLabel ?? 'Place label'}
            </label>
            <input
              id={`${idPrefix}-m-name`}
              className="obs-input"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="e.g. Reykjavik"
            />
          </div>
          <div className="field-row">
            <div className="field">
              <label className="field__label" htmlFor={`${idPrefix}-m-lat`}>
                {strings?.latitudeLabel ?? 'Latitude'}
              </label>
              <input
                id={`${idPrefix}-m-lat`}
                className="obs-input mono tabular"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                placeholder="40.7128"
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={`${idPrefix}-m-lon`}>
                {strings?.longitudeLabel ?? 'Longitude'}
              </label>
              <input
                id={`${idPrefix}-m-lon`}
                className="obs-input mono tabular"
                value={manualLon}
                onChange={(e) => setManualLon(e.target.value)}
                placeholder="-74.0060"
              />
            </div>
          </div>
          {!destination && <div className="field">
            <label className="field__label" htmlFor={`${idPrefix}-m-tz`}>
              {strings?.timezoneLabel ?? 'IANA timezone'}
            </label>
            <input
              id={`${idPrefix}-m-tz`}
              className="obs-input"
              list={`${idPrefix}-tz-list`}
              value={manualTz}
              onChange={(e) => setManualTz(e.target.value)}
              placeholder="Europe/London"
            />
            <datalist id={`${idPrefix}-tz-list`}>
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz} />
              ))}
            </datalist>
          </div>}
          {manualError && <div className="manual-coords-error" role="alert">{manualError}</div>}
          <button type="button" className="btn btn--brass btn--sm" onClick={applyManual}>
            {strings?.applyCoordinates ?? 'Apply coordinates'}
          </button>
        </div>
      )}
    </div>
  );
}
