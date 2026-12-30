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
        <a
          key={lang}
          lang={lang}
          hrefLang={lang}
          referrerPolicy="no-referrer"
          href={path}
          aria-current={current === lang ? 'page' : undefined}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}

// Strictly zero-storage memory-only language suggestion notice (HLO-408 / HLO-504).
// Never reads or writes localStorage, sessionStorage, or cookies.
export function LanguageHint({ current }: { current: HomeLanguage }) {
  const [language, setLanguage] = useState('');
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const refresh = () => setLanguage(navigator.language);
    refresh();
    window.addEventListener('languagechange', refresh);
    return () => {
      window.removeEventListener('languagechange', refresh);
    };
  }, []);

  const target = suggestedHome(current, language);
  if (!target || dismissed) return null;
  return (
    <aside className="language-hint" lang={target.lang} aria-label={labels[target.lang].nav}>
      <span className="language-hint__dot" aria-hidden="true" />
      <a href={target.path} hrefLang={target.lang} referrerPolicy="no-referrer">{labels[target.lang].switch}</a>
      <button
        type="button"
        className="language-hint__close"
        aria-label={labels[target.lang].close}
        onClick={() => {
          setDismissed(true);
          document.getElementById('home-title')?.focus({ preventScroll: true });
        }}
      >
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  );
}
