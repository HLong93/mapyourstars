import { useLanguageHint } from '../components/HomeLanguages';
import { LocalizedAtlasWorkbench } from '../components/LocalizedAtlasWorkbench';
import { LOCALIZED_SUBPAGE_COPY } from '../data/localizedSubpages';
import {
  LOCALIZED_SUBPAGE_CLUSTERS,
  type LocalizedSubpageEntry,
} from '../seo/homeLocales';

function BrandEmblem() {
  return (
    <svg className="localized-brand__emblem" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.15" opacity="0.55" />
      <circle cx="12" cy="12" r="5" stroke="var(--brass)" strokeWidth="1.15" />
      <path d="M12 1.5V22.5M1.5 12H22.5" stroke="var(--brass)" strokeWidth="0.95" opacity="0.72" />
      <circle cx="12" cy="12" r="1.6" fill="var(--brass)" />
    </svg>
  );
}

function SubpageLanguageNav({ subpage }: { subpage: LocalizedSubpageEntry }) {
  const cluster = LOCALIZED_SUBPAGE_CLUSTERS[subpage.kind];
  const items = [
    { lang: 'en', hrefLang: 'en', href: cluster.en, label: 'English', current: false },
    { lang: 'es', hrefLang: 'es', href: cluster.es, label: 'Español', current: subpage.lang === 'es' },
    { lang: 'pt-BR', hrefLang: 'pt-BR', href: cluster.pt, label: 'Português (BR)', current: subpage.lang === 'pt' },
  ];
  return (
    <nav className="home-languages" aria-label="Idioma">
      {items.map((item) => (
        <a
          key={item.hrefLang}
          lang={item.lang}
          hrefLang={item.hrefLang}
          referrerPolicy="no-referrer"
          href={item.href}
          aria-current={item.current ? 'page' : undefined}
        >
          {item.label}
        </a>
      ))}
    </nav>
  );
}

export function LocalizedSubpage({ subpage }: { subpage: LocalizedSubpageEntry }) {
  const copy = LOCALIZED_SUBPAGE_COPY[subpage.id];
  const { hint } = useLanguageHint(subpage.lang);
  const homePath = subpage.lang === 'es' ? '/es/' : '/pt/';
  const privacyLabel = subpage.lang === 'es' ? 'Privacidad' : 'Privacidade';
  const termsLabel = subpage.lang === 'es' ? 'Condiciones y reembolsos' : 'Termos e reembolsos';

  return (
    <div className="localized-home localized-subpage" lang={copy.htmlLang}>
      <header className="localized-header">
        <a
          className="localized-brand"
          href={homePath}
          hrefLang={copy.htmlLang}
          referrerPolicy="no-referrer"
        >
          <BrandEmblem />
          <span>MapYourStars</span>
        </a>
        <SubpageLanguageNav subpage={subpage} />
      </header>
      {hint}

      <main>
        <nav className="localized-breadcrumb" aria-label="Breadcrumb">
          <a href={homePath} hrefLang={copy.htmlLang}>
            {copy.breadcrumbHome}
          </a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{copy.breadcrumbCurrent}</span>
        </nav>

        <header className="localized-subpage-hero">
          <div className="localized-kicker">{copy.kicker}</div>
          <h1 id="home-title" tabIndex={-1}>
            {copy.h1}
          </h1>
          <p className="localized-hero__intro">{copy.lead}</p>
          <div className="localized-actions">
            <a className="atlas-link" href="#calculadora">
              {copy.primaryCta}
            </a>
            <a
              className="sample-link"
              href={copy.globeCtaHref}
              hrefLang="en"
              referrerPolicy="no-referrer"
            >
              {copy.globeCtaLabel}
            </a>
          </div>
          <small className="localized-note">{copy.trustNote}</small>
        </header>

        <section className="localized-section" aria-labelledby="localized-tool-heading">
          <h2 id="localized-tool-heading">{copy.toolHeading}</h2>
          <p>{copy.toolIntro}</p>
          <LocalizedAtlasWorkbench
            lang={subpage.lang}
            mode={subpage.kind}
            pairPresets={copy.pairPresets}
            defaultShowDossier={subpage.kind !== 'compare'}
          />
        </section>

        <section className="localized-section" aria-labelledby="localized-pillars-heading">
          <h2 id="localized-pillars-heading">{copy.pillarsHeading}</h2>
          <div className="localized-features">
            {copy.pillars.map((pillar) => (
              <div className="localized-feature-plate" key={pillar.title}>
                <h3>{pillar.title}</h3>
                <p>{pillar.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="localized-section localized-spread localized-offer-section">
          <div className="localized-spread__lead">
            <h2>{copy.offerTitle}</h2>
          </div>
          <div className="localized-offer-plate">
            <p>{copy.offerBody}</p>
            <div className="localized-offer-actions">
              <a className="atlas-link" href="/sample-report/#personal" hrefLang="en">
                {copy.offerCta}
              </a>
            </div>
            <p className="localized-disclaimer">{copy.disclaimer}</p>
          </div>
        </section>

        <section className="localized-section localized-spread" aria-labelledby="localized-faq-heading">
          <div className="localized-spread__lead">
            <h2 id="localized-faq-heading">{copy.faqHeading}</h2>
          </div>
          <div className="localized-faq">
            {copy.faqs.map(({ question, answer }) => (
              <details key={question}>
                <summary>
                  <h3>{question}</h3>
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="localized-section" aria-labelledby="localized-related-heading">
          <h2 id="localized-related-heading">{copy.relatedHeading}</h2>
          <div className="localized-subpages-grid">
            {copy.relatedLinks.map((item) => (
              <a className="localized-subpage-card" key={item.href} href={item.href} hrefLang={copy.htmlLang}>
                <h3>{item.label}</h3>
                <p>{item.summary}</p>
              </a>
            ))}
          </div>
        </section>
      </main>

      <footer className="localized-footer">
        <div className="localized-footer__legal">
          <a href="/privacy/" hrefLang="en">
            {privacyLabel}
          </a>
          <a href="/terms/" hrefLang="en">
            {termsLabel}
          </a>
        </div>
        <SubpageLanguageNav subpage={subpage} />
      </footer>
    </div>
  );
}
