import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import './styles/print.css';
import { App } from './App';
import './styles/localized-home.css';
import { installSiteEvents, pageView } from './lib/siteEvents';
import { installErrorTelemetry } from './lib/telemetry';
import { parseRoute } from './lib/appRoutes';
import { translatedHome, translatedSubpage } from './seo/homeLocales';

installSiteEvents();
installErrorTelemetry();

// Refresh on Ctrl/Cmd+P too, including tabs left open overnight.
function stampPrintDate() {
  const date = new Date().toLocaleDateString('en-GB', { dateStyle: 'long' });
  document.documentElement.style.setProperty('--print-stamp', `"mapyourstars.com · Printed ${date}"`);
}
const winIdle = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
if (typeof winIdle.requestIdleCallback === 'function') {
  winIdle.requestIdleCallback(stampPrintDate, { timeout: 2000 });
} else {
  globalThis.setTimeout(stampPrintDate, 1000);
}
window.addEventListener('beforeprint', stampPrintDate);
if (!('CSSMarginRule' in window)) document.documentElement.classList.add('print-endnote');

async function mount() {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  const home = translatedHome(location.pathname);
  if (home) {
    const { LocalizedHome } = await import('./pages/LocalizedHome');
    const page = <LocalizedHome lang={home.lang} />;
    if (rootEl.hasChildNodes()) {
      hydrateRoot(rootEl, page);
    } else {
      // The development server has no prerendered document.
      const { updatePageMeta } = await import('./seo/updatePageMeta');
      updatePageMeta(home.path);
      createRoot(rootEl).render(page);
    }
    pageView(home.path);
    return;
  }
  const subpage = translatedSubpage(location.pathname);
  if (subpage) {
    const { LocalizedSubpage } = await import('./pages/LocalizedSubpage');
    const page = <LocalizedSubpage subpage={subpage} />;
    if (rootEl.hasChildNodes()) {
      hydrateRoot(rootEl, page);
    } else {
      const { updatePageMeta } = await import('./seo/updatePageMeta');
      updatePageMeta(subpage.path);
      createRoot(rootEl).render(page);
    }
    pageView(subpage.path);
    return;
  }
  const route = parseRoute(location.pathname);
  if (!route) return;
  createRoot(rootEl).render(
    <StrictMode>
      <App initialRoute={route} />
    </StrictMode>,
  );
}

// Keep the styled, pre-rendered page readable until the interactive CSS
// arrives. Other routes and the development server use normal stylesheets.
const styles = document.querySelector<HTMLLinkElement>('link[data-app-styles]');
if (styles) {
  styles.onload = styles.onerror = () => {
    styles.onload = styles.onerror = null;
    mount();
  };
  styles.rel = 'stylesheet';
} else {
  mount();
}
