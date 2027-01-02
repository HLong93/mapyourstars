import { HomeLanguages, useLanguageHint } from '../components/HomeLanguages';
import { LocalizedAtlasWorkbench } from '../components/LocalizedAtlasWorkbench';
import { localizedHomes } from '../data/localizedHomes';
import { htmlLangFor, type Translation } from '../seo/homeLocales';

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

// Reuse the local atlas globe texture without booting WebGL or calculating a chart.
function AtlasIllustration() {
  return (
    <div className="atlas-illustration" aria-hidden="true">
      <svg viewBox="0 0 420 420" fill="none" stroke="currentColor">
        <circle cx="210" cy="210" r="201" strokeWidth="0.75" opacity=".32" />
        <circle cx="210" cy="210" r="194" strokeDasharray="1 5.1" strokeWidth="4.5" opacity=".68" />
        <circle cx="210" cy="210" r="184" strokeWidth="0.9" opacity=".52" />
        <g transform="rotate(18 210 210)">
          <path d="M210 12v396M26 210h368" strokeWidth="0.75" opacity=".4" />
          <ellipse cx="210" cy="210" rx="134" ry="173" strokeWidth="0.7" opacity=".24" />
          <ellipse cx="210" cy="210" rx="86" ry="173" stroke="#72D6E8" strokeWidth="1.45" strokeDasharray="6 4" opacity=".88" />
          <ellipse cx="210" cy="210" rx="173" ry="52" stroke="#F4C86A" strokeWidth="1.5" opacity=".92" />
          <path d="M62 126 C 148 168, 266 244, 358 292" stroke="#F08CA8" strokeWidth="1.35" strokeDasharray="7 3 1.5 3" opacity=".86" />
          <circle cx="128" cy="166" r="4.2" fill="#F4C86A" stroke="#050914" strokeWidth="1.4" />
          <circle cx="292" cy="254" r="4.2" fill="#72D6E8" stroke="#050914" strokeWidth="1.4" />
          <circle cx="236" cy="222" r="3.4" fill="#F08CA8" stroke="#050914" strokeWidth="1.2" />
        </g>
        <g className="atlas-illustration__deg" stroke="none" fill="currentColor" textAnchor="middle">
          <text x="210" y="9">MC</text>
          <text x="210" y="418">IC</text>
          <text x="9" y="213">ASC</text>
          <text x="409" y="213">DSC</text>
        </g>
      </svg>
    </div>
  );
}

function FeatureGlyph({ index, count }: { index: number; count: number }) {
  if (count === 4) {
    const rot = [0, 180, -90, 90][index] ?? 0;
    return (
      <svg className="localized-feature-glyph" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="16" cy="16" r="12" strokeWidth="1" opacity=".48" />
        <path d="M16 4v24M4 16h24" strokeWidth="0.85" opacity=".45" />
        <circle cx="16" cy="4" r="2.8" fill="currentColor" stroke="none" transform={`rotate(${rot} 16 16)`} />
      </svg>
    );
  }
  if (index === 0) {
    return (
      <svg className="localized-feature-glyph" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="16" cy="16" r="12.5" strokeWidth="1" opacity=".45" />
        <path d="M16 3.5V28.5" strokeWidth="1.4" />
        <path d="M7 9.5C12.5 13 19.5 19 25 22.5" stroke="#F08CA8" strokeWidth="1.3" strokeDasharray="3 2.5" />
        <circle cx="16" cy="16" r="2.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg className="localized-feature-glyph" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="11" cy="16" r="7.5" strokeWidth="1.2" />
        <circle cx="21" cy="16" r="7.5" stroke="#72D6E8" strokeWidth="1.2" strokeDasharray="3 2" />
        <circle cx="11" cy="16" r="1.8" fill="currentColor" stroke="none" />
        <circle cx="21" cy="16" r="1.8" fill="#72D6E8" stroke="none" />
      </svg>
    );
  }
  return (
    <svg className="localized-feature-glyph" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="16" cy="16" r="12.5" strokeWidth="1.1" />
      <circle cx="16" cy="16" r="6.5" strokeWidth="0.9" opacity=".55" />
      <path d="M16 3.5v25M3.5 16h25M7.2 7.2l17.6 17.6M24.8 7.2L7.2 24.8" strokeWidth="0.8" opacity=".5" />
      <circle cx="16" cy="3.5" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function LocalizedHome({ lang }: { lang: Translation }) {
  const copy = localizedHomes[lang];
  const { hint } = useLanguageHint(lang);
  const htmlLang = htmlLangFor(lang);
  const isWave1 = lang === 'es' || lang === 'pt';

  return (
    <div className="localized-home" lang={htmlLang}>
      <header className="localized-header">
        <a className="localized-brand" href="/" hrefLang="en" referrerPolicy="no-referrer">
          <BrandEmblem />
          <span>MapYourStars</span>
        </a>
        <HomeLanguages current={lang} />
      </header>
      {hint}
      <main>
        <div className="localized-hero">
          <div className="localized-hero__copy">
            <h1 id="home-title" tabIndex={-1}>{copy.headline}</h1>
            <p className="localized-hero__intro">{copy.intro}</p>
            <div className="localized-actions">
              <a className="atlas-link" href="/?intent=fresh-start" hrefLang="en" referrerPolicy="no-referrer">{copy.atlas}</a>
              <a className="sample-link" href="/sample-report/" hrefLang="en">{copy.sample}</a>
            </div>
            <small className="localized-note">{copy.english}</small>
          </div>
          <AtlasIllustration />
        </div>

        {isWave1 && 'subpages' in copy && copy.subpages && (
          <section className="localized-section" aria-labelledby="localized-subpages-heading">
            <h2 id="localized-subpages-heading">{copy.subpagesTitle}</h2>
            <p>{copy.subpagesIntro}</p>
            <div className="localized-subpages-grid">
              {copy.subpages.map((item) => (
                <a className="localized-subpage-card" key={item.href} href={item.href} hrefLang={htmlLang}>
                  <span className="localized-kicker">{item.badge}</span>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </a>
              ))}
            </div>
            <LocalizedAtlasWorkbench lang={lang} mode="quick-home" defaultShowDossier={false} />
          </section>
        )}

        <section className="localized-section">
          <h2>{copy.featuresTitle}</h2>
          <div className="localized-features">
            {copy.features.map(({ heading, body }, index) => (
              <div className="localized-feature-plate" key={heading}>
                <FeatureGlyph index={index} count={copy.features.length} />
                <h3>{heading}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="localized-section localized-spread">
          <div className="localized-spread__lead">
            <h2>{copy.stepsTitle}</h2>
          </div>
          <ol className="localized-steps">
            {copy.steps.map(step => <li key={step}>{step}</li>)}
          </ol>
        </section>

        <section className="localized-section localized-spread localized-offer-section">
          <div className="localized-spread__lead">
            <h2>{copy.offerTitle}</h2>
          </div>
          <div className="localized-offer-plate">
            <p>{copy.offer}</p>
            <p>{copy.delivery}</p>
            <div className="localized-offer-actions">
              <a className="atlas-link" href="/sample-report/#personal" hrefLang="en">{copy.report}</a>
            </div>
            <p className="localized-disclaimer">{copy.disclaimer}</p>
          </div>
        </section>

        <section className="localized-section localized-spread">
          <div className="localized-spread__lead">
            <h2>{copy.faqTitle}</h2>
          </div>
          <div className="localized-faq">
            {copy.faqs.map(({ question, answer }) => (
              <details key={question}>
                <summary><h3>{question}</h3></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="localized-footer">
        <div className="localized-footer__legal">
          <a href="/privacy/" hrefLang="en">{copy.privacy}</a>
          <a href="/terms/" hrefLang="en">{copy.terms}</a>
        </div>
        <HomeLanguages current={lang} />
      </footer>
    </div>
  );
}
