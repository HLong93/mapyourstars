import { afterEach, describe, expect, it, vi } from 'vitest';
import { isLanguageHintDismissed, saveLanguageHintDismissal } from '../src/lib/languageHint';

const key = 'mys_locale_bar_dismissed';

describe('language suggestion preference', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([null, '', '0', 'true', '1', '01'])('reads %j without probing, writing or repairing storage', value => {
    const storage = { getItem: vi.fn(() => value), setItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal('window', { localStorage: storage });
    expect(isLanguageHintDismissed()).toBe(value === '1');
    expect(storage.getItem.mock.calls).toEqual([[key]]);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it('saves one constant flag and resets only that key', () => {
    const data = new Map([['unrelated', 'keep']]);
    vi.stubGlobal('window', { localStorage: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
      removeItem: (k: string) => data.delete(k),
    } });
    expect(saveLanguageHintDismissal(true)).toBe(true);
    expect([...data]).toEqual([['unrelated', 'keep'], [key, '1']]);
    expect(isLanguageHintDismissed()).toBe(true);
    expect(saveLanguageHintDismissal(false)).toBe(true);
    expect([...data]).toEqual([['unrelated', 'keep']]);
    expect(isLanguageHintDismissed()).toBe(false);
  });

  it('handles browsers that deny access to the storage object itself', () => {
    vi.stubGlobal('window', { get localStorage() { throw new DOMException('Blocked', 'SecurityError'); } });
    expect(isLanguageHintDismissed()).toBe(false);
    expect(saveLanguageHintDismissal(true)).toBe(false);
    expect(saveLanguageHintDismissal(false)).toBe(false);
  });

  it('reports a failed write rather than retrying or claiming persistence', () => {
    const setItem = vi.fn(() => { throw new DOMException('Full', 'QuotaExceededError'); });
    vi.stubGlobal('window', { localStorage: { setItem } });
    expect(saveLanguageHintDismissal(true)).toBe(false);
    expect(setItem.mock.calls).toEqual([[key, '1']]);
  });
});
