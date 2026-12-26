import { useEffect, useMemo, useRef, useState } from 'react';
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

let cachedIndexPromise: Promise<IndexedPlace[]> | null = null;

function loadBirthplacesIndex(): Promise<IndexedPlace[]> {
  if (!cachedIndexPromise) {
    cachedIndexPromise = import('../data/birthplaces.json').then((mod) => {
      const raw = (mod.default ?? mod) as BirthplaceTuple[];
      return raw.map((tuple) => {
        const [name, admin1, countryCode] = tuple;
        const displayLabel = admin1
          ? `${name}, ${admin1}, ${countryCode}`
          : `${name}, ${countryCode}`;
        return {
          tuple,
          nameLower: name.toLowerCase(),
          searchKey: `${name} ${admin1} ${countryCode}`.toLowerCase(),
          displayLabel,
        };
      });
    });
  }
  return cachedIndexPromise;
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

interface BirthplaceSearchProps {
  idPrefix: string;
  value: SelectedBirthplace;
  onSelect: (place: SelectedBirthplace) => void;
  label?: string;
  compact?: boolean;
  showCoordsMeta?: boolean;
}

export function BirthplaceSearch({
  idPrefix,
  value,
  onSelect,
  label = 'Birthplace',
  compact = false,
  showCoordsMeta = true,
}: BirthplaceSearchProps) {
  const [query, setQuery] = useState(
    value.country ? `${value.name}, ${value.country}` : value.name,
  );
  const [isOpen, setIsOpen] = useState(false);
  const [index, setIndex] = useState<IndexedPlace[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [showManual, setShowManual] = useState(false);

  const [manualName, setManualName] = useState(value.name);
  const [manualLat, setManualLat] = useState(String(value.lat));
  const [manualLon, setManualLon] = useState(String(value.lon));
  const [manualTz, setManualTz] = useState(value.tz);
  const [manualError, setManualError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const formatted = value.country ? `${value.name}, ${value.country}` : value.name;
    setQuery(formatted);
    setManualName(value.name);
    setManualLat(String(value.lat));
    setManualLon(String(value.lon));
    setManualTz(value.tz);
  }, [value.name, value.country, value.lat, value.lon, value.tz]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const ensureLoaded = () => {
    if (index || loading) return;
    setLoading(true);
    loadBirthplacesIndex()
      .then((loaded) => {
        setIndex(loaded);
      })
      .finally(() => setLoading(false));
  };

  const matches = useMemo(() => {
    if (!index) return [];
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return index.slice(0, 8);

    const prefixHits: IndexedPlace[] = [];
    const containsHits: IndexedPlace[] = [];
    const limit = 8;

    for (let i = 0; i < index.length; i++) {
      const item = index[i];
      if (item.nameLower.startsWith(trimmed)) {
        prefixHits.push(item);
        if (prefixHits.length >= limit) break;
      } else if (containsHits.length < limit && item.searchKey.includes(trimmed)) {
        containsHits.push(item);
      }
    }

    return [...prefixHits, ...containsHits].slice(0, limit);
  }, [index, query]);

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
    if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      setManualError('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lonNum) || lonNum < -180 || lonNum > 180) {
      setManualError('Longitude must be between -180 and 180.');
      return;
    }
    const cleanTz = manualTz.trim();
    if (!cleanTz || !isValidTimeZone(cleanTz)) {
      setManualError('Enter a valid IANA timezone such as Europe/London or America/New_York.');
      return;
    }
    setManualError(null);
    onSelect({
      name: manualName.trim() || 'Custom Location',
      country: cleanTz,
      lat: Number(latNum.toFixed(4)),
      lon: Number(lonNum.toFixed(4)),
      tz: cleanTz,
    });
    setShowManual(false);
    setIsOpen(false);
  };

  return (
    <div className={`field ${compact ? 'field--compact' : ''}`} ref={containerRef}>
      <div className="field__head">
        <label className="field__label" htmlFor={`${idPrefix}-birthplace`}>
          {label}
        </label>
        <button
          type="button"
          className="inline-action"
          onClick={() => {
            setShowManual((prev) => !prev);
            setIsOpen(false);
          }}
        >
          {showManual ? 'Search 22,926 towns' : 'Enter coordinates'}
        </button>
      </div>

      {!showManual ? (
        <div className="search-wrap">
          <div className="search-input-box">
            <Search size={14} className="search-input-box__icon" aria-hidden="true" />
            <input
              id={`${idPrefix}-birthplace`}
              type="text"
              className="obs-input"
              value={query}
              placeholder="Search 22,926 global cities or towns…"
              autoComplete="off"
              role="combobox"
              aria-expanded={isOpen}
              aria-controls={`${idPrefix}-listbox`}
              onFocus={() => {
                ensureLoaded();
                setIsOpen(true);
                setActiveIdx(0);
              }}
              onChange={(e) => {
                ensureLoaded();
                setQuery(e.target.value);
                setIsOpen(true);
                setActiveIdx(0);
              }}
              onKeyDown={(e) => {
                if (!isOpen) return;
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActiveIdx((prev) => Math.min(prev + 1, Math.max(0, matches.length - 1)));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActiveIdx((prev) => Math.max(0, prev - 1));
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
                aria-label="Clear birthplace search"
                onClick={() => {
                  setQuery('');
                  ensureLoaded();
                  setIsOpen(true);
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
              {loading && !index && (
                <div className="search-empty">Indexing 22,926 global towns…</div>
              )}
              {!loading && matches.length === 0 && (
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
            </div>
          )}

          {showCoordsMeta && (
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
              Place label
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
                Latitude
              </label>
              <input
                id={`${idPrefix}-m-lat`}
                className="obs-input mono tabular"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={`${idPrefix}-m-lon`}>
                Longitude
              </label>
              <input
                id={`${idPrefix}-m-lon`}
                className="obs-input mono tabular"
                value={manualLon}
                onChange={(e) => setManualLon(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label className="field__label" htmlFor={`${idPrefix}-m-tz`}>
              IANA timezone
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
          </div>
          {manualError && <div className="manual-coords-error">{manualError}</div>}
          <button type="button" className="btn btn--brass btn--sm" onClick={applyManual}>
            Apply coordinates
          </button>
        </div>
      )}
    </div>
  );
}
