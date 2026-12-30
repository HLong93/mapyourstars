// Optional GA4 and Microsoft Clarity on public pages only. Never load in preview builds.
(() => {
  const tag = document.currentScript;
  const key = 'analytics-choice-v2';
  const blocked = () => location.hostname !== 'mapyourstars.com' || location.search || location.hash ||
    /\b(room|invite|report|checkout|profile|account|vault|payment|private|share|compare-cities)\b/i.test(location.pathname) ||
    navigator.globalPrivacyControl || [navigator.doNotTrack, window.doNotTrack, navigator.msDoNotTrack].some(v => /^(1|yes)$/i.test(v)) ||
    window.__SHIPSITE_ANALYTICS_CONSENT__ === false || window.__shipsiteAnalyticsConsent === false;
  if (blocked() || window.clarity || !tag) return;
  let active = false;
  // The template is inert. Read its stream ID and load the tag only through
  // our first-party gateway after consent. Older cached pages use data-ga4.
  const source = document.getElementById('analytics-google-tag')?.content?.querySelector('script[src^="https://www.googletagmanager.com/gtag/js?id="]');
  const stream = source && new URL(source.getAttribute('src')).searchParams.get('id');
  const id = stream === tag.dataset.ga4 ? stream : tag.dataset.ga4;
  function enableGoogle() {
    if (!/^G-[0-9A-Z]{10}$/.test(id) || window.gtag) return;
    const layer = window.dataLayer ||= [];
    function push() { layer.push(arguments); }
    // Only forward known milestones. No form values, page titles, query strings or referrers.
    const safe = {page_location: location.origin + '/', page_title: location.hostname, page_referrer: ''};
    const events = new Set(['task_start', 'task_complete', 'task_error', 'export', 'tool_job']);
    window.gtag = (command, name) => {
      if (active && !blocked() && command === 'event' && events.has(name))
        push('event', name, {...safe, send_to: id});
    };
    push('consent', 'default', {analytics_storage:'granted', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'});
    push('js', new Date());
    push('config', id, {...safe, allow_google_signals:false, allow_ad_personalization_signals:false, allow_enhanced_conversions:false, send_page_view:true});
    // The gateway already sends the initial view. Do not send a second one.
    loadTag(0);
  }
  function loadTag(attempt) {
    if (!active || blocked()) return;
    const loader = document.createElement('script');
    loader.async = true;
    loader.referrerPolicy = 'origin';
    loader.src = '/metrics/';
    if (attempt === 0) loader.onerror = () => window.setTimeout(() => loadTag(1), 1800);
    document.head.append(loader);
  }
  // Match the document, not the visitor's preferred language. Consent rules
  // and the shared choice across the origin are identical in all languages.
  const copy = {
    es: {
      label: 'Analítica opcional', settings: 'Ajustes de analítica', allow: 'Permitir', decline: 'Rechazar',
      prompt: '¿Permites que Google Analytics cuente las visitas y el uso de las herramientas y que Microsoft Clarity registre interacciones con datos ocultos para crear mapas de calor y reproducir sesiones? Ambos usan cookies de analítica. Puedes cambiar tu elección aquí cuando quieras.',
    },
    de: {
      label: 'Optionale Analyse', settings: 'Analyse-Einstellungen', allow: 'Zulassen', decline: 'Ablehnen',
      prompt: 'Darf Google Analytics Besuche und die Nutzung der Tools zählen? Darf Microsoft Clarity Interaktionen mit maskierten Daten für Heatmaps und Sitzungswiedergaben aufzeichnen? Beide nutzen Analyse-Cookies. Sie können Ihre Wahl hier jederzeit ändern.',
    },
    fr: {
      label: 'Analyse facultative', settings: 'Paramètres d’analyse', allow: 'Accepter', decline: 'Refuser',
      prompt: 'Autoriser Google Analytics à mesurer les visites et l’utilisation des outils, et Microsoft Clarity à enregistrer les interactions avec masquage des données pour créer des cartes de chaleur et rejouer les sessions ? Ces deux services utilisent des cookies d’analyse. Vous pouvez modifier votre choix ici à tout moment.',
    },
    ja: {
      label: '任意のアクセス解析', settings: 'アクセス解析の設定', allow: '許可する', decline: '許可しない',
      prompt: 'Google Analyticsによる訪問数やツール利用状況の集計と、Microsoft Clarityによるヒートマップやセッション再生のための操作記録（データをマスク）を許可しますか？ どちらも解析用Cookieを使用します。設定はここでいつでも変更できます。',
    },
    pt: {
      label: 'Análise opcional', settings: 'Configurações de análise', allow: 'Permitir', decline: 'Recusar',
      prompt: 'Permite que o Google Analytics conte visitas e usos das ferramentas e que o Microsoft Clarity registre interações com dados ocultos para gerar mapas de calor e reproduzir sessões? Ambos usam cookies de análise. Você pode mudar sua escolha aqui a qualquer momento.',
    },
  }[document.documentElement?.lang] ?? {
    label: 'Optional analytics', settings: 'Analytics settings', allow: 'Allow', decline: 'Decline',
    prompt: 'Allow Google Analytics to count visits and tool use, and Microsoft Clarity to record masked interactions for heatmaps and replay? Both use analytics cookies. You can change this here anytime.',
  };
  const panel = document.createElement('aside');
  panel.className = 'analytics-choice';
  panel.setAttribute('aria-label', copy.label);
  panel.style.cssText = 'position:fixed;bottom:12px;left:12px;max-width:min(320px,calc(100vw - 24px));box-sizing:border-box;z-index:2147483646;background:#172029;color:#fff;border-radius:10px;font:13px/1.5 system-ui;box-shadow:0 2px 12px #0002';
  function button(label, action) {
    const el = document.createElement('button');
    el.type = 'button';
    el.style.cssText = 'font:inherit;color:inherit;background:transparent;border:1px solid #ffffff50;border-radius:9px;padding:6px 10px;cursor:pointer';
    el.textContent = label;
    el.onclick = action;
    panel.append(el);
  }
  function clearAnalyticsCookies() {
    try {
      for (const part of document.cookie.split(';')) {
        const name = part.split('=')[0].trim();
        if (!/^(?:_ga(?:_[A-Z0-9]+)?|_gid|_gat(?:_[A-Za-z0-9_]+)?|_clck|_clsk)$/.test(name)) continue;
        const expire = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax';
        document.cookie = expire;
        document.cookie = expire + '; Domain=' + location.hostname;
      }
    } catch { /* The browser may disable site storage. */ }
  }
  function choose(allow) {
    try { localStorage.setItem(key, allow ? 'yes' : 'no'); } catch {}
    panel.replaceChildren();
    if (!allow) clearAnalyticsCookies();
    if (allow && !blocked() && !active && !window.clarity) {
      active = true;
      enableGoogle();
      document.body.setAttribute('data-clarity-mask', 'true');
      const queue = window.clarity = function () { (queue.q ||= []).push(arguments); };
      queue('consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' });
      // The app reports page_view once per route. If it ran before consent,
      // mark only the current view now. Do not replay prior actions or send paths.
      const views = window.__shipsiteEvents;
      if (Array.isArray(views) && views.some(e => e?.name === 'page_view' && e.path === location.pathname)) {
        const name = 'page_view';
        window.clarity?.('event', name);
        window.clarity?.('set', 'funnel_step', name);
      }
      const script = document.createElement('script');
      script.async = true;
      script.referrerPolicy = 'origin';
      script.src = tag.dataset.clarity;
      document.head.append(script);
    } else if (!allow && active) {
      active = false;
      window['ga-disable-' + id] = true;
      window.clarity('consentv2', { analytics_Storage: 'denied', ad_Storage: 'denied' });
      window.clarity('stop');
      clearAnalyticsCookies();
      location.reload();
      return;
    }
    button(copy.settings, promptChoice);
  }
  function promptChoice() {
    const p = document.createElement('p');
    p.style.cssText = 'margin:12px;color:inherit;font:inherit';
    p.textContent = copy.prompt;
    panel.replaceChildren(p);
    button(copy.allow, () => choose(true));
    button(copy.decline, () => choose(false));
  }
  document.body.append(panel);
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  if (saved === 'yes' || saved === 'no') choose(saved === 'yes');
  else if (localStorageSafeDecline()) choose(false);
  else promptChoice();
  function localStorageSafeDecline() {
    try { return localStorage.getItem('clarity-choice-v1') === 'no'; } catch { return false; }
  }
  addEventListener('shipsite:analytics-consent', e => { if (e.detail === false) choose(false); });
  addEventListener('storage', e => { if (e.key === key && e.newValue !== 'yes' && active) choose(false); });
})();