// One origin-wide UI choice, independent of navigation and analytics consent.
export const LANGUAGE_HINT_KEY = 'mys_locale_bar_dismissed';

export function isLanguageHintDismissed(): boolean {
  try {
    return window.localStorage.getItem(LANGUAGE_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

// Only called by the explicit remember and reset controls, never on mount.
export function saveLanguageHintDismissal(dismissed: boolean): boolean {
  try {
    if (dismissed) window.localStorage.setItem(LANGUAGE_HINT_KEY, '1');
    else window.localStorage.removeItem(LANGUAGE_HINT_KEY);
    return true;
  } catch {
    return false;
  }
}
