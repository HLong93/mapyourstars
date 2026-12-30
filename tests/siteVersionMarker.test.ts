import { describe, expect, it, vi } from 'vitest';
import { onRequestPost } from '../functions/api/_site/events';
import { VERSION_ID_RE, injectSiteVersionAttr, resolveSiteVersionId } from '../scripts/siteVersion.mjs';

function makeDb() {
  const rows: string[][] = [];
  const db = {
    prepare: vi.fn(() => ({
      bind: vi.fn((...values: string[]) => ({
        run: vi.fn(async () => {
          rows.push(values);
          return { success: true, meta: { changes: 1 } };
        }),
      })),
    })),
  };
  return { db, rows };
}

function makeEventRequest(payload: Record<string, unknown>, ip: string) {
  return new Request('https://mapyourstars.com/api/_site/events', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://mapyourstars.com',
      'cf-connecting-ip': ip,
    },
    body: JSON.stringify(payload),
  });
}

describe('Shipsite site_version_id version marker', () => {
  it('resolves explicit SHIPSITE_VERSION_ID, commit SHA fallback, and dev fallback cleanly', () => {
    expect(resolveSiteVersionId({ SHIPSITE_VERSION_ID: 'ver_mys_20261230_batch2' }, '')).toBe(
      'ver_mys_20261230_batch2',
    );
    expect(
      resolveSiteVersionId(
        { SHIPSITE_VERSION_ID: 'bad value!', CF_PAGES_COMMIT_SHA: '4e017ce9876543210abcdef' },
        '',
      ),
    ).toBe('ver_mys_4e017ce98765');
    expect(
      resolveSiteVersionId({ GITHUB_SHA: 'ABCDEF1234567890' }, ''),
    ).toBe('ver_mys_abcdef123456');
    expect(resolveSiteVersionId({}, '1234567890ab')).toBe('ver_mys_1234567890ab');
    expect(resolveSiteVersionId({}, '')).toBe('ver_mys_dev');
    expect(VERSION_ID_RE.test(resolveSiteVersionId({}, ''))).toBe(true);
  });

  it('stamps and replaces data-shipsite-version-id on the root <html> element', () => {
    const stamped = injectSiteVersionAttr('<!doctype html><html lang="de" data-theme="nocturne">', 'ver_mys_abc123456789');
    expect(stamped).toBe('<!doctype html><html lang="de" data-theme="nocturne" data-shipsite-version-id="ver_mys_abc123456789">');
    const replaced = injectSiteVersionAttr(stamped, 'ver_mys_999999999999');
    expect(replaced).toBe('<!doctype html><html lang="de" data-theme="nocturne" data-shipsite-version-id="ver_mys_999999999999">');
    expect(() => injectSiteVersionAttr('<html lang="en">', 'invalid')).toThrow('Invalid site_version_id');
  });

  it('preserves client-sent site_version_id and falls back to edge env markers when omitted', async () => {
    const { db, rows } = makeDb();

    // 1. Client-provided valid version is preserved over env fallback
    const res1 = await onRequestPost({
      request: makeEventRequest({ name: 'page_view', path: '/', props: { site_version_id: 'ver_mys_client123' }, sid: '' }, '198.51.100.1'),
      env: { DB: db, SHIPSITE_VERSION_ID: 'ver_mys_env999' },
    });
    expect(res1.status).toBe(204);
    expect(JSON.parse(rows[0][3])).toEqual({ site_version_id: 'ver_mys_client123' });

    // 2. Missing client site_version_id falls back to SHIPSITE_VERSION_ID
    const res2 = await onRequestPost({
      request: makeEventRequest({ name: 'page_view', path: '/de/', props: {}, sid: '' }, '198.51.100.2'),
      env: { DB: db, SHIPSITE_VERSION_ID: 'ver_mys_env_batch2' },
    });
    expect(res2.status).toBe(204);
    expect(JSON.parse(rows[1][3])).toEqual({ site_version_id: 'ver_mys_env_batch2' });

    // 3. Missing SHIPSITE_VERSION_ID falls back to CF_PAGES_COMMIT_SHA
    const res3 = await onRequestPost({
      request: makeEventRequest({ name: 'task_complete', path: '/compare-cities', props: {}, sid: '' }, '198.51.100.3'),
      env: { DB: db, CF_PAGES_COMMIT_SHA: 'A1B2C3D4E5F67890' },
    });
    expect(res3.status).toBe(204);
    expect(JSON.parse(rows[2][3])).toEqual({ site_version_id: 'ver_mys_a1b2c3d4e5f6' });

    // 4. Invalid env value is ignored cleanly without breaking event ingestion
    const res4 = await onRequestPost({
      request: makeEventRequest({ name: 'page_view', path: '/es/', props: {}, sid: '' }, '198.51.100.4'),
      env: { DB: db, SHIPSITE_VERSION_ID: 'not a valid marker' },
    });
    expect(res4.status).toBe(204);
    expect(JSON.parse(rows[3][3])).toEqual({});
  });
});
