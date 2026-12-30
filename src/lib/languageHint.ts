// Strictly zero-storage (in-memory only) language suggestion dismissal for the current document.
// Never reads or writes localStorage, sessionStorage, or cookies before or after consent (ePrivacy / HLO-408 / HLO-504).
export const LANGUAGE_HINT_KEY = 'mys_locale_bar_dismissed';

let dismissedInMemory = false;

export function isLanguageHintDismissed(): boolean {
  return dismissedInMemory;
}

export function saveLanguageHintDismissal(dismissed: boolean): boolean {
  dismissedInMemory = Boolean(dismissed);
  return true;
}

export function resetLanguageHintMemory(): void {
  dismissedInMemory = false;
}
