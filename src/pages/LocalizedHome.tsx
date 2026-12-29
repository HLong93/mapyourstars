import { HomeLanguages, useLanguageHint } from '../components/HomeLanguages';
import { localizedHomes } from '../data/localizedHomes';
import type { Translation } from '../seo/homeLocales';

// Reuse the atlas texture without booting WebGL or calculating a chart.
function AtlasIllustration() {
  return (
    <div className="atlas-illustration" aria-hidden="true">
      <svg viewBox="0 0 400 400" fill="none" stroke="currentColor">
        <circle cx="200" cy="200" r="188" strokeDasharray="1 5.15" strokeWidth="5" />
        <circle cx="200" cy="200" r="181" />
        <g transform="rotate(18 200 200)">
          <path d="M200 1v398M31 200h338" opacity=".65" />
          <ellipse cx="200" cy="200" rx="86" ry="169" stroke="#98dbe4" />
          <ellipse cx="200" cy="200" rx="169" ry="50" />
          <circle cx="118" cy="156" r="4" fill="currentColor" />
          <circle cx="282" cy="244" r="4" fill="currentColor" />
        </g>
      </svg>
    </div>
  );
}

export function LocalizedHome({ lang }: { lang: Translation }) {
  const copy = localizedHomes[lang];
  const { hint, reset: resetLanguageHint } = useLanguageHint(lang);
  return (
    <div className="localized-home">
      <header className="localized-header">
        <a className="localized-brand" href="/" hrefLang="en" referrerPolicy="no-referrer">MapYourStars</a>
        <HomeLanguages current={lang} />
      </header>
      {hint}
      <main>
        <div className="localized-hero">
          <div>
            <h1 id="home-title" tabIndex={-1}>{copy.headline}</h1>
            <p>{copy.intro}</p>
            <div className="localized-actions">
              <a className="atlas-link" href="/?intent=fresh-start" hrefLang="en">{copy.atlas}</a>
              <a href="/sample-report/" hrefLang="en">{copy.sample}</a>
            </div>
            <small>{copy.english}</small>
          </div>
          <AtlasIllustration />
        </div>
        <section>
          <h2>{copy.featuresTitle}</h2>
          <div className="localized-features">
            {copy.features.map(({ heading, body }) => (
              <div key={heading}><h3>{heading}</h3><p>{body}</p></div>
            ))}
          </div>
        </section>
        <section className="localized-spread">
          <h2>{copy.stepsTitle}</h2>
          <ol>{copy.steps.map(step => <li key={step}>{step}</li>)}</ol>
        </section>
        <section className="localized-spread">
          <h2>{copy.offerTitle}</h2>
          <div>
            <p>{copy.offer}</p>
            <p>{copy.delivery}</p>
            <a className="atlas-link" href="/sample-report/#personal" hrefLang="en">{copy.report}</a>
            <p className="localized-disclaimer">{copy.disclaimer}</p>
          </div>
        </section>
        <section className="localized-spread">
          <h2>{copy.faqTitle}</h2>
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
        <a href="/privacy/" hrefLang="en">{copy.privacy}</a>
        <a href="/terms/" hrefLang="en">{copy.terms}</a>
        <HomeLanguages current={lang} onReset={resetLanguageHint} />
      </footer>
    </div>
  );
}
