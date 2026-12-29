import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import './styles/print.css';
import { App } from './App';
import { installSiteEvents } from './lib/siteEvents';

installSiteEvents();

// Refresh on Ctrl/Cmd+P too, including tabs left open overnight.
function stampPrintDate() {
  const date = new Date().toLocaleDateString('en-GB', { dateStyle: 'long' });
  document.documentElement.style.setProperty('--print-stamp', `"mapyourstars.com · Printed ${date}"`);
}
stampPrintDate();
window.addEventListener('beforeprint', stampPrintDate);
if (!('CSSMarginRule' in window)) document.documentElement.classList.add('print-endnote');

function mount() {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  createRoot(rootEl).render(
    <StrictMode>
      <App />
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
