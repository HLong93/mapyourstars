import { useEffect, useState } from 'react';
import { isLanguageHintDismissed, LANGUAGE_HINT_KEY, saveLanguageHintDismissal } from '../lib/languageHint';
import { HOMES, suggestedHome, type HomeLanguage } from '../seo/homeLocales';

const labels = {
  en: {
    nav: 'Language', switch: 'View this page in English', close: 'Close for now', remember: 'Hide on this browser',
    note: 'If you choose ×, MapYourStars saves your choice in localStorage until you reset it in the footer.',
    reset: 'Show language suggestions', error: 'Could not clear the preference. Check your browser settings.',
  },
  es: {
    nav: 'Idioma', switch: 'Ver esta página en español', close: 'Cerrar por ahora', remember: 'Ocultar en este navegador',
    note: 'Si eliges ×, MapYourStars guarda tu elección en localStorage hasta que la restablezcas al pie de la página.',
    reset: 'Mostrar sugerencias de idioma', error: 'No se pudo borrar la preferencia. Revisa los ajustes del navegador.',
  },
  de: {
    nav: 'Sprache', switch: 'Diese Seite auf Deutsch lesen', close: 'Nur hier schließen', remember: 'In diesem Browser ausblenden',
    note: 'Nur mit × speichert MapYourStars Ihre Wahl im localStorage, bis Sie sie in der Fußzeile zurücksetzen.',
    reset: 'Sprachvorschläge anzeigen', error: 'Die Einstellung konnte nicht gelöscht werden. Prüfen Sie Ihre Browsereinstellungen.',
  },
};

export function HomeLanguages({ current, onReset }: { current: HomeLanguage; onReset?: () => boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <nav className="home-languages" aria-label={labels[current].nav}>
      {HOMES.map(({ lang, path, label }) => (
        <a key={lang} lang={lang} hrefLang={lang} referrerPolicy="no-referrer" href={path}
          aria-current={current === lang ? 'page' : undefined}>{label}</a>
      ))}
      {onReset && <button type="button" onClick={() => setFailed(!onReset())}>{labels[current].reset}</button>}
      {onReset && failed && <span role="alert">{labels[current].error}</span>}
    </nav>
  );
}

// The hint and the footer share one preference. Never forward the current URL's
// chart, order or invitation parameters, or infer a choice from a language link.
export function useLanguageHint(current: HomeLanguage) {
  const [language, setLanguage] = useState('');
  const [saved, setSaved] = useState(false);
  const [closedHere, setClosedHere] = useState(false);
  useEffect(() => {
    const refreshLanguage = () => setLanguage(navigator.language);
    const restore = () => setSaved(isLanguageHintDismissed());
    const sync = (event: StorageEvent) => {
      if (event.key === LANGUAGE_HINT_KEY || event.key === null) restore();
    };
    refreshLanguage();
    restore();
    window.addEventListener('languagechange', refreshLanguage);
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('languagechange', refreshLanguage);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', restore);
    };
  }, []);

  function dismiss(remember: boolean) {
    if (remember && saveLanguageHintDismissal(true)) setSaved(true);
    else setClosedHere(true);
    document.getElementById('home-title')?.focus({ preventScroll: true });
  }

  function reset() {
    if (!saveLanguageHintDismissal(false)) return false;
    setSaved(false);
    setClosedHere(false);
    document.getElementById('home-title')?.focus();
    return true;
  }

  const target = suggestedHome(current, language);
  const copy = target && labels[target.lang];
  const hint = target && copy && !saved && !closedHere ? (
    <aside className="language-hint" lang={target.lang} aria-label={copy.nav}>
      <a href={target.path} hrefLang={target.lang} referrerPolicy="no-referrer">{copy.switch}</a>
      <button type="button" onClick={() => dismiss(false)}>{copy.close}</button>
      <button type="button" aria-describedby="language-storage" onClick={() => dismiss(true)}>
        <span aria-hidden="true">×</span> {copy.remember}
      </button>
      <span id="language-storage">{copy.note}</span>
    </aside>
  ) : null;
  return { hint, reset: saved ? reset : undefined };
}
