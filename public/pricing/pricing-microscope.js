// HLO-1442: CSP-safe first-party micro-funnel & 1-tap exit hesitation survey for /pricing/.
// Cookie-free, zero PII, DNT/GPC aware, posts strictly to /api/events.
(() => {
  'use strict';

  const ENDPOINT = '/api/events';
  const STORAGE_KEY = 'mys_pricing_exit_survey_v1';
  const MIN_DWELL_MS = 15000;
  const VALID_REASONS = new Set([
    'too_expensive',
    'want_sample',
    'no_google_login',
    'one_time_only',
    'just_browsing',
  ]);
  const HEADLESS_UA_RE =
    /(headlesschrome|playwright|puppeteer|selenium|webdriver|phantomjs|lighthouse|\bbot\b|crawler|spider|curl\/|wget\/)/i;

  const TIER_PRICES = {
    personal: { base: 19, addon: 26, label: 'Personal' },
    couples: { base: 29, addon: 36, label: 'Couples' },
    circle: { base: 49, addon: 56, label: 'Circle 5-Pack' },
  };

  let includeBirthdayAddon = false;
  let liveProducts = [];
  let ownedAccess = [];
  let planLoaded = false;
  let checkoutClicked = false;
  let surveyOpen = false;
  let surveySubmitted = false;
  let hideTimer;
  const mountedAt = Date.now();

  function isPrivacyOptedOut() {
    if (
      window.__SHIPSITE_ANALYTICS_CONSENT__ === false ||
      window.__shipsiteAnalyticsConsent === false ||
      window.__shipsiteConsent === false
    ) {
      return true;
    }
    if (navigator.globalPrivacyControl) return true;
    const signals = [navigator.doNotTrack, navigator.msDoNotTrack, window.doNotTrack];
    return signals.some((v) => /^(1|yes)$/i.test(String(v ?? '')));
  }

  function isProbeClient() {
    if (navigator.webdriver) return true;
    if (HEADLESS_UA_RE.test(String(navigator.userAgent || ''))) return true;
    const host = String(window.location.hostname || '').toLowerCase();
    return Boolean(host && host !== 'mapyourstars.com' && host !== 'www.mapyourstars.com');
  }

  function emit(name, props, useBeacon) {
    if (isPrivacyOptedOut()) return false;
    const payloadProps = Object.assign({}, props);
    if (isProbeClient()) payloadProps.probe = 1;
    const body = JSON.stringify({
      name,
      path: '/pricing/',
      props: payloadProps,
    });
    try {
      if (useBeacon && typeof navigator.sendBeacon === 'function' && typeof Blob !== 'undefined') {
        if (navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }))) {
          return true;
        }
      }
      void fetch(ENDPOINT, {
        method: 'POST',
        mode: 'same-origin',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body,
      }).catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  function isSessionConsumed() {
    try {
      const val = window.sessionStorage.getItem(STORAGE_KEY);
      return val === 'shown' || val === 'submitted' || val === 'dismissed';
    } catch {
      return false;
    }
  }

  function markSessionConsumed(state) {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, state);
    } catch {
      // Private mode or blocked storage still uses in-memory guards.
    }
  }

  function activeSkuFor(tier) {
    return includeBirthdayAddon ? `${tier}_birthday` : tier;
  }

  function syncTierCards() {
    Object.keys(TIER_PRICES).forEach((tier) => {
      const info = TIER_PRICES[tier];
      const price = includeBirthdayAddon ? info.addon : info.base;
      const sku = activeSkuFor(tier);
      const priceEl = document.querySelector(`[data-tier-price="${tier}"]`);
      const taxEl = document.querySelector(`[data-tier-tax="${tier}"]`);
      const btn = document.querySelector(`[data-checkout-tier="${tier}"]`);

      if (priceEl) priceEl.textContent = `$${price}`;
      if (taxEl) {
        taxEl.textContent = includeBirthdayAddon
          ? `$${info.base} + $7 Birthday Solar Return · USD before tax`
          : 'USD before tax · Next: Google sign-in → Waffo';
      }
      if (btn) {
        if (ownedAccess.includes(sku)) {
          btn.textContent = 'Already Unlocked — Open Atlas';
        } else {
          btn.textContent = `Commission ${info.label} — $${price}`;
        }
      }
    });
  }

  const addonToggle = document.getElementById('birthday-addon-toggle');
  if (addonToggle) {
    addonToggle.checked = false;
    addonToggle.addEventListener('change', () => {
      includeBirthdayAddon = Boolean(addonToggle.checked);
      syncTierCards();
    });
  }

  const statusEl = document.getElementById('pricing-status');

  // Verify live Waffo SKU availability cleanly (fail-closed if unavailable).
  void fetch('/api/pay/plan', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data || !Array.isArray(data.products)) return;
      planLoaded = true;
      liveProducts = data.products;
      ownedAccess = Array.isArray(data.access) ? data.access : Array.isArray(data.grants) ? data.grants : [];
      syncTierCards();
    })
    .catch(() => {
      planLoaded = false;
    });

  // Step 1: pricing_view on page entry
  emit('pricing_view', {
    sku: 'personal',
    surface: 'pricing_page',
    source: 'pricing_page',
  });

  // Step 2: sample_open on any sample monograph trigger
  document.querySelectorAll('[data-sample-trigger]').forEach((link) => {
    link.addEventListener('click', () => {
      emit(
        'sample_open',
        {
          sku: activeSkuFor('personal'),
          surface: 'pricing_page',
          source: 'sample_cta',
        },
        true,
      );
    });
  });

  // Step 3: checkout_click on any edition CTA
  document.querySelectorAll('[data-checkout-tier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tier = btn.getAttribute('data-checkout-tier') || 'personal';
      const sku = activeSkuFor(tier);
      checkoutClicked = true;
      closeSurvey();

      if (ownedAccess.includes(sku)) {
        window.location.assign('/?intent=fresh-start');
        return;
      }

      emit(
        'checkout_click',
        {
          sku,
          surface: 'pricing_page',
          source: 'pricing_page',
        },
        true,
      );

      if (planLoaded && liveProducts.includes(sku)) {
        window.location.assign(`/api/pay/account?sku=${encodeURIComponent(sku)}`);
        return;
      }
      if (statusEl) {
        statusEl.textContent = 'Opening the observatory studio so you can prepare your birth chart first…';
      }
      window.location.assign('/?intent=fresh-start');
    });
  });

  // Step 6: 1-tap exit hesitation survey bubble
  const surveyEl = document.getElementById('pricing-exit-survey');
  const closeBtn = document.getElementById('pricing-exit-close');
  const pillsWrap = document.getElementById('pricing-exit-pills');
  const thanksEl = document.getElementById('pricing-exit-thanks');

  function closeSurvey() {
    window.clearTimeout(hideTimer);
    surveyOpen = false;
    if (surveyEl) surveyEl.hidden = true;
  }

  function tryShowSurvey() {
    if (!surveyEl || surveyOpen || surveySubmitted || checkoutClicked) return;
    if (Date.now() - mountedAt < MIN_DWELL_MS) return;
    if (isSessionConsumed()) return;
    markSessionConsumed('shown');
    surveyOpen = true;
    surveyEl.hidden = false;
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      markSessionConsumed('dismissed');
      closeSurvey();
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && surveyOpen) {
      markSessionConsumed('dismissed');
      closeSurvey();
    }
  });

  if (pillsWrap) {
    pillsWrap.querySelectorAll('[data-exit-reason]').forEach((pill) => {
      pill.addEventListener('click', () => {
        if (surveySubmitted) return;
        const reason = pill.getAttribute('data-exit-reason') || '';
        if (!VALID_REASONS.has(reason)) return;
        surveySubmitted = true;
        markSessionConsumed('submitted');
        emit('pricing_exit_survey', {
          sku: activeSkuFor('personal'),
          surface: 'pricing_page',
          source: 'pricing_exit_bubble',
          reason,
        });
        pillsWrap.hidden = true;
        if (thanksEl) thanksEl.hidden = false;
        hideTimer = window.setTimeout(closeSurvey, 1500);
      });
    });
  }

  // Desktop exit-intent (pointer leaving top edge)
  document.addEventListener('mouseout', (event) => {
    if (!event.relatedTarget && event.clientY <= 12) tryShowSurvey();
  });
  document.addEventListener('mouseleave', (event) => {
    if (event.clientY <= 12) tryShowSurvey();
  });

  // Mobile upward scroll return intent
  let maxScrollY = window.scrollY || 0;
  let lastScrollY = maxScrollY;
  let upwardBurstPx = 0;

  window.addEventListener(
    'scroll',
    () => {
      const currentScrollY = window.scrollY || 0;
      if (currentScrollY > maxScrollY) maxScrollY = currentScrollY;
      if (currentScrollY < lastScrollY) {
        upwardBurstPx += lastScrollY - currentScrollY;
        if (maxScrollY >= 200 && (upwardBurstPx >= 120 || currentScrollY <= 80)) {
          tryShowSurvey();
        }
      } else if (currentScrollY > lastScrollY) {
        upwardBurstPx = 0;
      }
      lastScrollY = currentScrollY;
    },
    { passive: true },
  );

  syncTierCards();
})();
