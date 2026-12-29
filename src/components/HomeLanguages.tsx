import { useEffect, useState } from 'react';
import { HOMES, suggestedHome, type HomeLanguage } from '../seo/homeLocales';

const labels = {
  en: { nav: 'Language', switch: 'View this page in English', close: 'Dismiss language suggestion' },
  es: { nav: 'Idioma', switch: 'Ver esta página en español', close: 'Cerrar sugerencia de idioma' },
  de: { nav: 'Sprache', switch: 'Diese Seite auf Deutsch lesen', close: 'Sprachvorschlag schließen' },
  fr: { nav: 'Langue', switch: 'Lire cette page en français', close: 'Masquer la suggestion de langue' },
  ja: { nav: '言語', switch: 'このページを日本語で読む', close: '言語の提案を閉じる' },
  pt: { nav: 'Idioma', switch: 'Ler esta página em português', close: 'Fechar sugestão de idioma' },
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

// Remember only the explicit dismissal, never the language or the current URL.
const hintKey = 'mapyourstars:language-hint-dismissed';
export function LanguageHint({ current }: { current: HomeLanguage }) {
  const [language, setLanguage] = useState('');
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    const refresh = () => {
      try {
        if (localStorage.getItem(hintKey) === '1') setDismissed(true);
      } catch { /* Private browsing may disable storage. */ }
      setLanguage(navigator.language);
    };
    refresh();
    window.addEventListener('languagechange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.removeEventListener('languagechange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);

  const target = suggestedHome(current, language);
  if (!target || dismissed) return null;
  return (
    <aside className="language-hint" lang={target.lang} aria-label={labels[target.lang].nav}>
      <a href={target.path} hrefLang={target.lang} referrerPolicy="no-referrer">{labels[target.lang].switch}</a>
      <button type="button" aria-label={labels[target.lang].close} onClick={() => {
        setDismissed(true);
        try { localStorage.setItem(hintKey, '1'); } catch { /* Dismiss for this page only. */ }
        document.getElementById('home-title')?.focus({ preventScroll: true });
      }}>×</button>
    </aside>
  );
}
