import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isLanguageHintDismissed,
  resetLanguageHintMemory,
  saveLanguageHintDismissal,
} from '../src/lib/languageHint';

describe('zero-storage language suggestion preference (HLO-408 / HLO-504)', () => {
  afterEach(() => {
    resetLanguageHintMemory();
    vi.unstubAllGlobals();
  });

  it('never reads, writes, or removes localStorage on mount or dismissal', () => {
    const storage = { getItem: vi.fn(() => '1'), setItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal('window', { localStorage: storage });

    // Even when a legacy key exists in localStorage, never read it or auto-hide.
    expect(isLanguageHintDismissed()).toBe(false);
    expect(saveLanguageHintDismissal(true)).toBe(true);
    expect(isLanguageHintDismissed()).toBe(true);
    expect(saveLanguageHintDismissal(false)).toBe(true);
    expect(isLanguageHintDismissed()).toBe(false);

    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it('works cleanly when the browser blocks localStorage access completely', () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
    expect(isLanguageHintDismissed()).toBe(false);
    expect(saveLanguageHintDismissal(true)).toBe(true);
    expect(isLanguageHintDismissed()).toBe(true);
    expect(saveLanguageHintDismissal(false)).toBe(true);
    expect(isLanguageHintDismissed()).toBe(false);
  });
});
