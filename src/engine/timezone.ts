import type { LocalTimeInZone, TimezoneResolution } from './types';

interface WallClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = formatterCache.get(timeZone);
  if (!fmt) {
    // Throws RangeError for invalid IANA timezone names.
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, fmt);
  }
  return fmt;
}

/**
 * Extracts wall-clock date/time components for a UTC instant in the target IANA timezone.
 */
function getWallClockParts(date: Date, timeZone: string): WallClockParts {
  const parts = getFormatter(timeZone).formatToParts(date);
  let year = 0;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const part of parts) {
    switch (part.type) {
      case 'year':
        year = Number(part.value);
        break;
      case 'month':
        month = Number(part.value);
        break;
      case 'day':
        day = Number(part.value);
        break;
      case 'hour':
        // Guard against engines returning "24" for midnight even with h23.
        hour = Number(part.value) % 24;
        break;
      case 'minute':
        minute = Number(part.value);
        break;
      case 'second':
        second = Number(part.value);
        break;
      default:
        break;
    }
  }

  return { year, month, day, hour, minute, second };
}

function partsToEpochMs(parts: WallClockParts): number {
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
}

/**
 * Computes timezone offset in milliseconds at UTC instant `utcMs`:
 * positive east of Greenwich (e.g. +09:00 = +32_400_000 ms), negative west.
 */
function getOffsetMs(utcMs: number, timeZone: string): number {
  const wall = getWallClockParts(new Date(utcMs), timeZone);
  // Truncate sub-second precision so offsets are exact to whole seconds.
  const roundedUtcMs = Math.floor(utcMs / 1000) * 1000;
  return partsToEpochMs(wall) - roundedUtcMs;
}

/**
 * Parses a local date string `YYYY-MM-DD` and time string `HH:mm` (optionally `HH:mm:ss`).
 */
export function parseLocalDateTime(birthDate: string, birthTime: string): WallClockParts {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate.trim());
  if (!dateMatch) {
    throw new Error(`Invalid birthDate "${birthDate}". Expected YYYY-MM-DD.`);
  }
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(birthTime.trim());
  if (!timeMatch) {
    throw new Error(`Invalid birthTime "${birthTime}". Expected HH:mm (24-hour).`);
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = timeMatch[3] ? Number(timeMatch[3]) : 0;

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`Calendar date out of range: "${birthDate}".`);
  }
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    throw new Error(`Clock time out of range: "${birthTime}".`);
  }

  const check = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: "${birthDate}".`);
  }

  return { year, month, day, hour, minute, second };
}

/**
 * Formats a UTC offset in minutes into `UTC±HH:mm`.
 */
export function formatUtcOffset(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(offsetMinutes));
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

/**
 * Checks whether an IANA timezone identifier is recognized by this runtime.
 */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    getFormatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

const MS_PER_DAY = 86_400_000;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function pad4(n: number): string {
  return String(n).padStart(4, '0');
}

/**
 * Formats an exact UTC instant into a destination's local wall-clock calendar date
 * (YYYY-MM-DD), 24-hour time (HH:mm), active UTC offset (respecting DST/STD rules),
 * and explicit calendar-day shift relative to the UTC date.
 *
 * Strictly independent of the host/device timezone. When `timeZone` is missing or
 * invalid, returns UTC-only fields with `hasValidTimeZone: false` instead of falling
 * back to the user's device timezone.
 */
export function formatUtcInTimeZone(
  utcInstant: Date,
  timeZone?: string | null,
): LocalTimeInZone {
  const utcMs = utcInstant.getTime();
  if (Number.isNaN(utcMs)) {
    throw new Error('Invalid UTC Date provided to formatUtcInTimeZone.');
  }

  const utcY = utcInstant.getUTCFullYear();
  const utcMo = utcInstant.getUTCMonth() + 1;
  const utcD = utcInstant.getUTCDate();
  const utcH = utcInstant.getUTCHours();
  const utcMin = utcInstant.getUTCMinutes();

  const utcDate = `${pad4(utcY)}-${pad2(utcMo)}-${pad2(utcD)}`;
  const utcTime = `${pad2(utcH)}:${pad2(utcMin)}`;
  const utcDateTime = `${utcDate} ${utcTime} UTC`;

  const trimmedTz = typeof timeZone === 'string' ? timeZone.trim() : '';
  if (!trimmedTz || !isValidTimeZone(trimmedTz)) {
    return {
      hasValidTimeZone: false,
      timeZone: null,
      utcDate,
      utcTime,
      utcDateTime,
      localDate: null,
      localTime: null,
      localDateTime: null,
      offsetMinutes: null,
      offsetLabel: null,
      dayOffsetFromUtc: null,
      dayShiftLabel: null,
    };
  }

  const wall = getWallClockParts(utcInstant, trimmedTz);
  const localDate = `${pad4(wall.year)}-${pad2(wall.month)}-${pad2(wall.day)}`;
  const localTime = `${pad2(wall.hour)}:${pad2(wall.minute)}`;
  const localDateTime = `${localDate} ${localTime}`;

  const offsetMinutes = Math.round(getOffsetMs(utcMs, trimmedTz) / 60_000);
  const offsetLabel = formatUtcOffset(offsetMinutes);

  const utcDayNum = Math.floor(Date.UTC(utcY, utcMo - 1, utcD) / MS_PER_DAY);
  const localDayNum = Math.floor(Date.UTC(wall.year, wall.month - 1, wall.day) / MS_PER_DAY);
  const dayOffsetFromUtc = localDayNum - utcDayNum;

  let dayShiftLabel: string;
  if (dayOffsetFromUtc === 0) {
    dayShiftLabel = 'Same UTC day';
  } else if (dayOffsetFromUtc === -1) {
    dayShiftLabel = 'Day before UTC (-1d)';
  } else if (dayOffsetFromUtc === 1) {
    dayShiftLabel = 'Next day vs UTC (+1d)';
  } else {
    dayShiftLabel = `${dayOffsetFromUtc > 0 ? `+${dayOffsetFromUtc}d` : `${dayOffsetFromUtc}d`} vs UTC`;
  }

  return {
    hasValidTimeZone: true,
    timeZone: trimmedTz,
    utcDate,
    utcTime,
    utcDateTime,
    localDate,
    localTime,
    localDateTime,
    offsetMinutes,
    offsetLabel,
    dayOffsetFromUtc,
    dayShiftLabel,
  };
}

/**
 * Converts a local wall-clock birth date/time in an IANA timezone into an exact UTC Date
 * using native `Intl.DateTimeFormat` iterative inversion (zero geo-tz bundle overhead).
 *
 * Explicitly detects and reports:
 * - `isDstAmbiguous`: fall-back repeated hour (returns earlier occurrence by default)
 * - `isDstNonExistent`: spring-forward skipped hour (advances to valid post-transition instant)
 * - `isPre1970`: historical birth years prior to 1970 where tzdb rules may be approximate
 */
export function localToUtc(
  birthDate: string,
  birthTime: string,
  timeZone: string,
  options: { preferEarlierDst?: boolean } = {},
): TimezoneResolution {
  if (!timeZone || !isValidTimeZone(timeZone)) {
    throw new Error(`Invalid IANA timezone "${timeZone}".`);
  }

  const preferEarlierDst = options.preferEarlierDst ?? true;
  const target = parseLocalDateTime(birthDate, birthTime);
  const targetWallMs = partsToEpochMs(target);
  const isPre1970 = target.year < 1970;

  // Sample offsets across a ±24h window around the nominal target wall time
  // to reliably catch every DST transition (including Southern Hemisphere & Lord Howe 30m shifts).
  const probeDeltasHours = [-24, -6, -3, -2, -1, 0, 1, 2, 3, 6, 24];
  const distinctOffsets = new Set<number>();
  for (const h of probeDeltasHours) {
    const off = getOffsetMs(targetWallMs + h * 3_600_000, timeZone);
    distinctOffsets.add(off);
  }

  const exactCandidates: { utcMs: number; offsetMs: number }[] = [];
  const seenUtc = new Set<number>();

  // Test every distinct nearby offset plus a 3-pass fixed-point iteration from targetWallMs.
  for (const offsetMs of distinctOffsets) {
    const candidateMs = targetWallMs - offsetMs;
    if (seenUtc.has(candidateMs)) continue;
    const actualOffset = getOffsetMs(candidateMs, timeZone);
    if (candidateMs + actualOffset === targetWallMs) {
      seenUtc.add(candidateMs);
      exactCandidates.push({ utcMs: candidateMs, offsetMs: actualOffset });
    }
  }

  if (exactCandidates.length === 0) {
    let guessMs = targetWallMs;
    for (let i = 0; i < 4; i++) {
      const off = getOffsetMs(guessMs, timeZone);
      const next = targetWallMs - off;
      if (next === guessMs) break;
      guessMs = next;
    }
    const verifyOff = getOffsetMs(guessMs, timeZone);
    if (guessMs + verifyOff === targetWallMs && !seenUtc.has(guessMs)) {
      exactCandidates.push({ utcMs: guessMs, offsetMs: verifyOff });
    }
  }

  exactCandidates.sort((a, b) => a.utcMs - b.utcMs);

  let chosenUtcMs: number;
  let chosenOffsetMs: number;
  let isDstAmbiguous = false;
  let isDstNonExistent = false;
  let ambiguousOffsetsMinutes: [number, number] | undefined;
  let ambiguousUtcCandidates: [string, string] | undefined;
  const notes: string[] = [];

  if (exactCandidates.length === 1) {
    chosenUtcMs = exactCandidates[0].utcMs;
    chosenOffsetMs = exactCandidates[0].offsetMs;
  } else if (exactCandidates.length >= 2) {
    isDstAmbiguous = true;
    const earlier = exactCandidates[0];
    const later = exactCandidates[exactCandidates.length - 1];
    ambiguousOffsetsMinutes = [
      Math.round(earlier.offsetMs / 60_000),
      Math.round(later.offsetMs / 60_000),
    ];
    ambiguousUtcCandidates = [
      new Date(earlier.utcMs).toISOString(),
      new Date(later.utcMs).toISOString(),
    ];
    const selected = preferEarlierDst ? earlier : later;
    chosenUtcMs = selected.utcMs;
    chosenOffsetMs = selected.offsetMs;
    notes.push(
      `Local time ${birthDate} ${birthTime} occurred twice in ${timeZone} due to a fall-back DST change (${formatUtcOffset(ambiguousOffsetsMinutes[0])} and ${formatUtcOffset(ambiguousOffsetsMinutes[1])}). Using the ${preferEarlierDst ? 'earlier' : 'later'} occurrence.`,
    );
  } else {
    // Non-existent spring-forward time: find the pre-transition offset and map forward
    // so the elapsed wall-clock minutes past midnight stay aligned with standard clocks.
    isDstNonExistent = true;
    const preOff = getOffsetMs(targetWallMs - 12 * 3_600_000, timeZone);
    const postOff = getOffsetMs(targetWallMs + 12 * 3_600_000, timeZone);
    // Standard convention: anchor against the pre-transition (smaller) offset, landing after the gap.
    const anchorOff = Math.min(preOff, postOff);
    chosenUtcMs = targetWallMs - anchorOff;
    chosenOffsetMs = getOffsetMs(chosenUtcMs, timeZone);
    const adjustedWall = getWallClockParts(new Date(chosenUtcMs), timeZone);
    const adjustedStr = `${String(adjustedWall.hour).padStart(2, '0')}:${String(adjustedWall.minute).padStart(2, '0')}`;
    notes.push(
      `Local time ${birthDate} ${birthTime} did not exist in ${timeZone} due to a spring-forward DST shift. Adjusted to ${adjustedStr} (${formatUtcOffset(chosenOffsetMs / 60_000)}).`,
    );
  }

  if (isPre1970) {
    notes.push(
      'Birth year is before 1970. Historical timezone and DST boundaries may be approximate; consider testing ±30m birth-time sensitivity.',
    );
  }

  const utcDate = new Date(chosenUtcMs);
  return {
    utcDate,
    utcIso: utcDate.toISOString(),
    offsetMinutes: Math.round(chosenOffsetMs / 60_000),
    isDstAmbiguous,
    isDstNonExistent,
    isPre1970,
    ...(ambiguousOffsetsMinutes ? { ambiguousOffsetsMinutes } : {}),
    ...(ambiguousUtcCandidates ? { ambiguousUtcCandidates } : {}),
    notes,
  };
}
