import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BirthdayMapPanel } from '../src/components/BirthdayMapPanel';
import { CELEBRITY_PRESETS } from '../src/data/celebrityPresets';
import rawCities from '../src/data/relocationCities.json';
import {
  computeBirthdayCities,
  computeSolarReturnUtc,
  formatUtcInTimeZone,
  localToUtc,
  type CityLocation,
} from '../src/engine';
import { ToolLandingPage, type ToolLandingPageProps } from '../src/pages/ToolLandingPage';

const ALL_CITIES = rawCities as CityLocation[];
const TAYLOR = CELEBRITY_PRESETS[0];
const TAYLOR_NATAL_UTC = localToUtc(TAYLOR.birthDate, TAYLOR.birthTime, TAYLOR.tz).utcDate;

describe('HLO-788: formatUtcInTimeZone local Solar Return formatter', () => {
  it('formats 2026 specimen instant for Thessaloníki, Luang Prabang, and Honolulu cross-day fixture', () => {
    const sr2026 = computeSolarReturnUtc(TAYLOR_NATAL_UTC, 2026);
    expect(sr2026.returnUtcIso).toBe('2026-12-13T09:44:39.125Z');

    const thessaloniki = formatUtcInTimeZone(sr2026.returnUtc, 'Europe/Athens');
    expect(thessaloniki).toEqual({
      hasValidTimeZone: true,
      timeZone: 'Europe/Athens',
      utcDate: '2026-12-13',
      utcTime: '09:44',
      utcDateTime: '2026-12-13 09:44 UTC',
      localDate: '2026-12-13',
      localTime: '11:44',
      localDateTime: '2026-12-13 11:44',
      offsetMinutes: 120,
      offsetLabel: 'UTC+02:00',
      dayOffsetFromUtc: 0,
      dayShiftLabel: 'Same UTC day',
    });

    const luangPrabang = formatUtcInTimeZone(sr2026.returnUtc, 'Asia/Vientiane');
    expect(luangPrabang).toEqual({
      hasValidTimeZone: true,
      timeZone: 'Asia/Vientiane',
      utcDate: '2026-12-13',
      utcTime: '09:44',
      utcDateTime: '2026-12-13 09:44 UTC',
      localDate: '2026-12-13',
      localTime: '16:44',
      localDateTime: '2026-12-13 16:44',
      offsetMinutes: 420,
      offsetLabel: 'UTC+07:00',
      dayOffsetFromUtc: 0,
      dayShiftLabel: 'Same UTC day',
    });

    // Cross-day fixture (previous calendar day relative to UTC), not a ranking commitment
    const honolulu = formatUtcInTimeZone(sr2026.returnUtc, 'Pacific/Honolulu');
    expect(honolulu).toEqual({
      hasValidTimeZone: true,
      timeZone: 'Pacific/Honolulu',
      utcDate: '2026-12-13',
      utcTime: '09:44',
      utcDateTime: '2026-12-13 09:44 UTC',
      localDate: '2026-12-12',
      localTime: '23:44',
      localDateTime: '2026-12-12 23:44',
      offsetMinutes: -600,
      offsetLabel: 'UTC-10:00',
      dayOffsetFromUtc: -1,
      dayShiftLabel: 'Day before UTC (-1d)',
    });
  });

  it('handles next-day shifts, year boundaries, DST vs standard time (North & South), and midnight 00:xx', () => {
    // Next UTC day (+1d)
    const sr2027 = computeSolarReturnUtc(TAYLOR_NATAL_UTC, 2027);
    const tokyo2027 = formatUtcInTimeZone(sr2027.returnUtc, 'Asia/Tokyo');
    expect(tokyo2027.hasValidTimeZone).toBe(true);
    expect(tokyo2027.utcDate).toBe('2027-12-13');
    expect(tokyo2027.localDate).toBe('2027-12-14');
    expect(tokyo2027.localTime).toBe('00:35');
    expect(tokyo2027.offsetLabel).toBe('UTC+09:00');
    expect(tokyo2027.dayOffsetFromUtc).toBe(1);
    expect(tokyo2027.dayShiftLabel).toBe('Next day vs UTC (+1d)');

    // Year boundaries forward & backward
    const nyeTokyo = formatUtcInTimeZone(new Date('2026-12-31T20:15:00.000Z'), 'Asia/Tokyo');
    expect(nyeTokyo.localDateTime).toBe('2027-01-01 05:15');
    expect(nyeTokyo.dayOffsetFromUtc).toBe(1);

    const nydHonolulu = formatUtcInTimeZone(
      new Date('2027-01-01T02:15:00.000Z'),
      'Pacific/Honolulu',
    );
    expect(nydHonolulu.localDateTime).toBe('2026-12-31 16:15');
    expect(nydHonolulu.dayOffsetFromUtc).toBe(-1);

    // Northern Hemisphere DST vs Standard Time flipping calendar day vs UTC
    const nySummer = formatUtcInTimeZone(new Date('2026-07-15T04:30:00.000Z'), 'America/New_York');
    expect(nySummer.localDateTime).toBe('2026-07-15 00:30');
    expect(nySummer.offsetLabel).toBe('UTC-04:00');
    expect(nySummer.dayOffsetFromUtc).toBe(0);

    const nyWinter = formatUtcInTimeZone(new Date('2026-01-15T04:30:00.000Z'), 'America/New_York');
    expect(nyWinter.localDateTime).toBe('2026-01-14 23:30');
    expect(nyWinter.offsetLabel).toBe('UTC-05:00');
    expect(nyWinter.dayOffsetFromUtc).toBe(-1);

    const athensSummer = formatUtcInTimeZone(new Date('2026-07-15T21:15:00.000Z'), 'Europe/Athens');
    expect(athensSummer.localDateTime).toBe('2026-07-16 00:15');
    expect(athensSummer.offsetLabel).toBe('UTC+03:00');
    expect(athensSummer.dayOffsetFromUtc).toBe(1);

    const athensWinter = formatUtcInTimeZone(new Date('2026-01-15T21:15:00.000Z'), 'Europe/Athens');
    expect(athensWinter.localDateTime).toBe('2026-01-15 23:15');
    expect(athensWinter.offsetLabel).toBe('UTC+02:00');
    expect(athensWinter.dayOffsetFromUtc).toBe(0);

    // Southern Hemisphere DST (Dec = AEDT +11:00, Jul = AEST +10:00)
    const sydneySummer = formatUtcInTimeZone(
      new Date('2026-12-13T13:30:00.000Z'),
      'Australia/Sydney',
    );
    expect(sydneySummer.localDateTime).toBe('2026-12-14 00:30');
    expect(sydneySummer.offsetLabel).toBe('UTC+11:00');
    expect(sydneySummer.dayOffsetFromUtc).toBe(1);

    const sydneyWinter = formatUtcInTimeZone(
      new Date('2026-07-15T13:30:00.000Z'),
      'Australia/Sydney',
    );
    expect(sydneyWinter.localDateTime).toBe('2026-07-15 23:30');
    expect(sydneyWinter.offsetLabel).toBe('UTC+10:00');
    expect(sydneyWinter.dayOffsetFromUtc).toBe(0);

    // Non-integer offset & exact midnight (never 24:00)
    const kolkataMidnight = formatUtcInTimeZone(
      new Date('2026-07-15T18:30:00.000Z'),
      'Asia/Kolkata',
    );
    expect(kolkataMidnight.localDateTime).toBe('2026-07-16 00:00');
    expect(kolkataMidnight.offsetLabel).toBe('UTC+05:30');
    expect(kolkataMidnight.dayOffsetFromUtc).toBe(1);
  });

  it('falls back cleanly to UTC-only for missing, blank, or invalid timezones without throwing', () => {
    const instant = new Date('2026-12-13T09:44:39.125Z');
    for (const badTz of [undefined, null, '', '   ', 'Mars/Olympus', 'Invalid/Zone']) {
      const res = formatUtcInTimeZone(instant, badTz);
      expect(res.hasValidTimeZone).toBe(false);
      expect(res.timeZone).toBeNull();
      expect(res.utcDate).toBe('2026-12-13');
      expect(res.utcTime).toBe('09:44');
      expect(res.utcDateTime).toBe('2026-12-13 09:44 UTC');
      expect(res.localDate).toBeNull();
      expect(res.localTime).toBeNull();
      expect(res.localDateTime).toBeNull();
      expect(res.offsetMinutes).toBeNull();
      expect(res.offsetLabel).toBeNull();
      expect(res.dayOffsetFromUtc).toBeNull();
      expect(res.dayShiftLabel).toBeNull();
    }
  });

  it('resolves all 291 relocationCities entries deterministically with valid 24h local times', () => {
    const sr2026 = computeSolarReturnUtc(TAYLOR_NATAL_UTC, 2026);
    expect(ALL_CITIES).toHaveLength(291);
    for (const city of ALL_CITIES) {
      const formatted = formatUtcInTimeZone(sr2026.returnUtc, city.tz);
      expect(formatted.hasValidTimeZone, `Invalid tz on ${city.id}: ${city.tz}`).toBe(true);
      expect(formatted.localDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(formatted.localTime).toMatch(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
      expect(formatted.offsetLabel).toMatch(/^UTC[+-]\d{2}:\d{2}$/);
      expect([-1, 0, 1]).toContain(formatted.dayOffsetFromUtc);
    }
  });
});

describe('HLO-788: Public /birthday-solar-return-map/ specimen rendering', () => {
  it('preserves UTC, displays local date/24h time/IANA tz/day-shift, and keeps /?mode=birthday entry', () => {
    const html = renderToStaticMarkup(
      createElement<ToolLandingPageProps>(ToolLandingPage, {
        toolSlug: 'birthday-solar-return-map',
      }),
    );

    // Preserves exact UTC instant and entry CTA
    expect(html).toContain('2026-12-13T09:44:39.125Z');
    expect(html).toContain('href="/?mode=birthday"');
    expect(html).toContain('Local Return Time');

    // Specimen cities Thessaloníki (11:44) & Luang Prabang (16:44)
    expect(html).toContain('Thessaloníki');
    expect(html).toContain('2026-12-13 11:44');
    expect(html).toContain('Europe/Athens');
    expect(html).toContain('(UTC+02:00)');

    expect(html).toContain('Luang Prabang');
    expect(html).toContain('2026-12-13 16:44');
    expect(html).toContain('Asia/Vientiane');
    expect(html).toContain('(UTC+07:00)');
    expect(html).toContain('Same UTC day');

    // Verify specimen table contains the exact top 5 ranked cities without altering scores/order
    const sr2026 = computeSolarReturnUtc(TAYLOR_NATAL_UTC, 2026);
    const expectedTop5 = computeBirthdayCities(
      sr2026,
      ALL_CITIES.filter((c) => c.tier !== 'unfiltered'),
      'overall',
    ).slice(0, 5);
    let lastPos = -1;
    for (const row of expectedTop5) {
      const pos = html.indexOf(row.city.name);
      expect(pos).toBeGreaterThan(lastPos);
      lastPos = pos;
      const expectedLocal = formatUtcInTimeZone(sr2026.returnUtc, row.city.tz);
      expect(html).toContain(expectedLocal.localDateTime!);
      expect(html).toContain(expectedLocal.timeZone!);
      expect(html).toContain(`(${expectedLocal.offsetLabel})`);
    }

    // Privacy & reflection-only framing: no birth input collection on public landing page
    expect(html).not.toContain('<input');
    expect(html.toLowerCase()).toContain('self-reflection');
  });
});

describe('HLO-788: Anonymous BirthdayMapPanel rendering, sync, cross-day & fallback', () => {
  it('renders UTC plus local date, 24h time, IANA tz and day-shift for top 5 cities and syncs on year/focus change', () => {
    const sr2026 = computeSolarReturnUtc(TAYLOR_NATAL_UTC, 2026);
    const overall2026 = computeBirthdayCities(sr2026, ALL_CITIES, 'overall');
    const html2026 = renderToStaticMarkup(
      createElement(BirthdayMapPanel, {
        open: true,
        onClose: () => {},
        natalUtc: TAYLOR_NATAL_UTC,
        chartLabel: 'Taylor Swift',
        cities: ALL_CITIES,
        selectedYear: 2026,
        onChangeYear: () => {},
        focus: 'overall',
        onChangeFocus: () => {},
        solarReturn: sr2026,
        birthdayCities: overall2026,
        showingSolarLinesOnGlobe: false,
        onToggleSolarLinesOnGlobe: () => {},
        onSelectBirthdayCity: () => {},
      }),
    );

    expect(html2026).toContain('2026-12-13 09:44 UTC');
    for (const row of overall2026.slice(0, 5)) {
      const expected = formatUtcInTimeZone(sr2026.returnUtc, row.city.tz);
      expect(html2026).toContain(row.city.name);
      expect(html2026).toContain(expected.localDateTime!);
      expect(html2026).toContain(expected.timeZone!);
      expect(html2026).toContain(`(${expected.offsetLabel})`);
      expect(html2026).toContain(expected.dayShiftLabel!);
    }

    // Switch year to 2027 and focus to career — verify synchronous updates
    const sr2027 = computeSolarReturnUtc(TAYLOR_NATAL_UTC, 2027);
    const career2027 = computeBirthdayCities(sr2027, ALL_CITIES, 'career');
    const html2027 = renderToStaticMarkup(
      createElement(BirthdayMapPanel, {
        open: true,
        onClose: () => {},
        natalUtc: TAYLOR_NATAL_UTC,
        chartLabel: 'Taylor Swift',
        cities: ALL_CITIES,
        selectedYear: 2027,
        onChangeYear: () => {},
        focus: 'career',
        onChangeFocus: () => {},
        solarReturn: sr2027,
        birthdayCities: career2027,
        showingSolarLinesOnGlobe: false,
        onToggleSolarLinesOnGlobe: () => {},
        onSelectBirthdayCity: () => {},
      }),
    );

    expect(html2027).toContain('2027-12-13 15:35 UTC');
    expect(html2027).not.toContain('2026-12-13 09:44 UTC');
    for (const row of career2027.slice(0, 5)) {
      const expected = formatUtcInTimeZone(sr2027.returnUtc, row.city.tz);
      expect(html2027).toContain(expected.localDateTime!);
      expect(html2027).toContain(expected.timeZone!);
      expect(html2027).toContain(`(${expected.offsetLabel})`);
      expect(html2027).toContain(expected.dayShiftLabel!);
    }
  });

  it('renders cross-day (-1d Honolulu, +1d Tokyo) and unknown-tz UTC-only fallback cleanly', () => {
    const sr2026 = computeSolarReturnUtc(TAYLOR_NATAL_UTC, 2026);
    const honoluluCity = ALL_CITIES.find((c) => c.id === 'honolulu')!;
    const missingTzCity: CityLocation = {
      id: 'unknown-tz-city',
      name: 'Null Island',
      country: 'Test',
      lat: 0,
      lon: 0,
    };
    const invalidTzCity: CityLocation = {
      id: 'bad-tz-city',
      name: 'Bad Zone City',
      country: 'Test',
      lat: 10,
      lon: 10,
      tz: 'Invalid/Zone',
    };

    const fixtureCities = computeBirthdayCities(
      sr2026,
      [honoluluCity, missingTzCity, invalidTzCity],
      'overall',
    );
    const htmlPrev = renderToStaticMarkup(
      createElement(BirthdayMapPanel, {
        open: true,
        onClose: () => {},
        natalUtc: TAYLOR_NATAL_UTC,
        chartLabel: 'Fixture',
        cities: [honoluluCity, missingTzCity, invalidTzCity],
        selectedYear: 2026,
        onChangeYear: () => {},
        focus: 'overall',
        onChangeFocus: () => {},
        solarReturn: sr2026,
        birthdayCities: fixtureCities,
        showingSolarLinesOnGlobe: false,
        onToggleSolarLinesOnGlobe: () => {},
        onSelectBirthdayCity: () => {},
      }),
    );

    // Honolulu previous-day fixture
    expect(htmlPrev).toContain('2026-12-13 09:44 UTC');
    expect(htmlPrev).toContain('2026-12-12 23:44');
    expect(htmlPrev).toContain('Pacific/Honolulu');
    expect(htmlPrev).toContain('(UTC-10:00)');
    expect(htmlPrev).toContain('Day before UTC (-1d)');

    // Unknown/invalid tz retains UTC only
    expect(htmlPrev).toContain('Null Island');
    expect(htmlPrev).toContain('Bad Zone City');
    expect(htmlPrev).toContain('UTC only');
    expect(htmlPrev).not.toContain('Invalid/Zone');

    // Next-day fixture (+1d Tokyo on 2027 solar return)
    const sr2027 = computeSolarReturnUtc(TAYLOR_NATAL_UTC, 2027);
    const tokyoCity = ALL_CITIES.find((c) => c.id === 'tokyo')!;
    const tokyoFixture = computeBirthdayCities(sr2027, [tokyoCity], 'overall');
    const htmlNext = renderToStaticMarkup(
      createElement(BirthdayMapPanel, {
        open: true,
        onClose: () => {},
        natalUtc: TAYLOR_NATAL_UTC,
        chartLabel: 'Fixture',
        cities: [tokyoCity],
        selectedYear: 2027,
        onChangeYear: () => {},
        focus: 'overall',
        onChangeFocus: () => {},
        solarReturn: sr2027,
        birthdayCities: tokyoFixture,
        showingSolarLinesOnGlobe: false,
        onToggleSolarLinesOnGlobe: () => {},
        onSelectBirthdayCity: () => {},
      }),
    );
    expect(htmlNext).toContain('2027-12-13 15:35 UTC');
    expect(htmlNext).toContain('2027-12-14 00:35');
    expect(htmlNext).toContain('Asia/Tokyo');
    expect(htmlNext).toContain('(UTC+09:00)');
    expect(htmlNext).toContain('Next day vs UTC (+1d)');
  });
});
