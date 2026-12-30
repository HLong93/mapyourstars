import { useEffect, useState } from 'react';
import { isLanguageHintDismissed, saveLanguageHintDismissal } from '../lib/languageHint';
import { HOMES, suggestedHome, type HomeLanguage } from '../seo/homeLocales';

const labels = {
  en: { nav: 'Language', switch: 'View this page in English', close: 'Dismiss language suggestion' },
  es: { nav: 'Idioma', switch: 'Ver esta página en español', close: 'Cerrar sugerencia de idioma' },
  de: { nav: 'Sprache', switch: 'Diese Seite auf Deutsch lesen', close: 'Sprachvorschlag schließen' },
  fr: { nav: 'Langue', switch: 'Lire cette page en français', close: 'Masquer la suggestion de langue' },
  ja: { nav: '言語', switch: 'このページを日本語で読む', close: '言語の提案を閉じる' },
  pt: { nav: 'Idioma', switch: 'Ler esta página em português', close: 'Fechar sugestão de idioma' },
};

export function HomeLanguages({ current }: { current: HomeLanguage; onReset?: () => boolean }) {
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
// Never reads or writes localStorage, sessionStorage, or cookies, never forwards
// chart, order or invitation query parameters, and never redirects automatically.
export function useLanguageHint(current: HomeLanguage) {
  const [language, setLanguage] = useState('');
  const [closedHere, setClosedHere] = useState(() => isLanguageHintDismissed());

  useEffect(() => {
    const refreshLanguage = () => setLanguage(navigator.language);
    refreshLanguage();
    window.addEventListener('languagechange', refreshLanguage);
    return () => {
      window.removeEventListener('languagechange', refreshLanguage);
    };
  }, []);

  function dismiss() {
    saveLanguageHintDismissal(true);
    setClosedHere(true);
    document.getElementById('home-title')?.focus({ preventScroll: true });
  }

  const target = suggestedHome(current, language);
  const copy = target && labels[target.lang];
  const hint = target && copy && !closedHere ? (
    <aside className="language-hint" lang={target.lang} aria-label={copy.nav}>
      <span className="language-hint__dot" aria-hidden="true" />
      <a href={target.path} hrefLang={target.lang} referrerPolicy="no-referrer">{copy.switch}</a>
      <button type="button" className="language-hint__close" aria-label={copy.close} onClick={dismiss}>
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  ) : null;

  return { hint, reset: undefined };
}
