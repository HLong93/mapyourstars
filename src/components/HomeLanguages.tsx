import { useEffect, useState } from 'react';
import { HOMES, suggestedHome, type HomeLanguage } from '../seo/homeLocales';

const labels = {
  en: { nav: 'Language', switch: 'View this page in English', close: 'Dismiss language suggestion' },
  es: { nav: 'Idioma', switch: 'Ver esta página en español', close: 'Cerrar sugerencia de idioma' },
  de: { nav: 'Sprache', switch: 'Diese Seite auf Deutsch lesen', close: 'Sprachvorschlag schließen' },
};

export function HomeLanguages({ current }: { current: HomeLanguage }) {
  return (
    <nav className="home-languages" aria-label={labels[current].nav}>
      {HOMES.map(({ lang, path, label }) => (
        <a key={lang} lang={lang} hrefLang={lang} referrerPolicy="no-referrer" href={path}
          aria-current={current === lang ? 'page' : undefined}>{label}</a>
      ))}
    </nav>
  );
}

// A suggestion is optional, not a routing instruction. No storage, cookies
// or forwarding of the current URL's chart, order or invitation parameters.
export function LanguageHint({ current }: { current: HomeLanguage }) {
  const [language, setLanguage] = useState('');
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    const refresh = () => setLanguage(navigator.language);
    refresh();
    window.addEventListener('languagechange', refresh);
    return () => window.removeEventListener('languagechange', refresh);
  }, []);

  const target = suggestedHome(current, language);
  if (!target || dismissed) return null;
  return (
    <aside className="language-hint" lang={target.lang} aria-label={labels[target.lang].nav}>
      <a href={target.path} hrefLang={target.lang} referrerPolicy="no-referrer">{labels[target.lang].switch}</a>
      <button type="button" aria-label={labels[target.lang].close} onClick={() => {
        setDismissed(true);
        document.getElementById('home-title')?.focus({ preventScroll: true });
      }}>×</button>
    </aside>
  );
}
