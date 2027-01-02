import { useEffect, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { HELP_ARTICLES, NOMAD_FAQS } from '../data/readingFaqs';
import cities from '../data/relocationCities.json';
import { searchHelp } from '../lib/helpSearch';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';
import readingStyles from './reading.css?inline';

function ReadingPage({ theme, children }: SeoPageProps & { children: ReactNode }) {
  return (
    <div className="mys-mono-page reading-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + readingStyles}</style>
      <article className="mys-mono-main">{children}</article>
      <footer className="mys-mono-footer">
        <span>© {new Date().getFullYear()} MapYourStars</span>
        <div className="reading-footer-links">
          <a href="/how-to-read-astrocartography-map/">Map reading guide</a>
          <a href="/methodology/">Methodology</a>
          <a href="/terms/">Terms &amp; refunds</a>
          <a href="/privacy/">Privacy</a>
        </div>
      </footer>
    </div>
  );
}

const categories = ['All', ...new Set(HELP_ARTICLES.map(article => article.category))];

export function HelpPage({ theme }: SeoPageProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const results = searchHelp(query, category);

  // Don't leave a shareable fragment pointing at an article hidden by the filters.
  useEffect(() => {
    const hash = window.location.hash;
    if (hash && HELP_ARTICLES.some(item => `#${item.id}` === hash) && !document.getElementById(hash.slice(1))) {
      history.replaceState(history.state, '', location.pathname + location.search);
    }
  }, [query, category]);

  useEffect(() => {
    let frame: number;
    function revealHash() {
      cancelAnimationFrame(frame);
      const article = HELP_ARTICLES.find(item => `#${item.id}` === window.location.hash);
      if (!article) return;
      setQuery('');
      setCategory('All');
      // The target may be filtered out or not yet mounted on a cold lazy load.
      frame = requestAnimationFrame(() => {
        const target = document.getElementById(article.id) as HTMLDetailsElement | null;
        if (!target) return;
        target.open = true;
        target.querySelector('summary')?.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start' });
      });
    }
    revealHash();
    window.addEventListener('hashchange', revealHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', revealHash);
    };
  }, []);

  return (
    <ReadingPage theme={theme}>
      <nav className="reading-breadcrumb no-print" aria-label="Breadcrumb">
        <a href="/">MapYourStars</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Help Center</span>
      </nav>
      <header className="reading-header">
        <h1>MapYourStars Help Center</h1>
        <p className="mys-mono-lead">Find an angle on your map, check your birth time or get help with a report.</p>
      </header>
      <div className="help-search no-print" role="search">
        <label htmlFor="help-search">Search the help center</label>
        <div className="help-field">
          <Search aria-hidden="true" size={18} />
          <input id="help-search" type="search" autoComplete="off" spellCheck={false} maxLength={100} data-clarity-mask="true"
            placeholder="Try “MC”, “birth time” or “refund”" value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <div className="help-toolbar">
          <div className="help-filters" role="group" aria-label="Filter by topic">
            {categories.map(topic => (
              <button key={topic} type="button" aria-pressed={category === topic} onClick={() => setCategory(topic)}>{topic}</button>
            ))}
          </div>
          <p className="help-count" role="status">{results.length} {results.length === 1 ? 'answer' : 'answers'}</p>
        </div>
      </div>
      {results.length === 0 && (
        <div className="help-empty">
          <p>No matching answers. <button className="mys-mono-btn-ghost" type="button" onClick={() => { setQuery(''); setCategory('All'); }}>Clear search and filters</button></p>
        </div>
      )}
      <div className="reading-accordion">
        {results.map(({ id, question, answer }) => (
          <details key={id} id={id} onToggle={({ currentTarget }) => {
            // Only publish known article IDs. Search text never leaves component state.
            if (currentTarget.open) history.replaceState(history.state, '', `#${id}`);
            else if (location.hash === `#${id}`) history.replaceState(history.state, '', location.pathname + location.search);
          }}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
      <section className="reading-support">
        <div className="reading-support__body">
          <h2>Still need help?</h2>
          <p>Email <a href="mailto:hello@mapyourstars.com">hello@mapyourstars.com</a>. For billing questions, include your order reference. Please leave out card numbers and birth details.</p>
        </div>
        <div className="reading-support__action no-print">
          <a className="mys-mono-btn-ghost" href="/for-digital-nomads/">Compare four cities for remote work</a>
        </div>
      </section>
    </ReadingPage>
  );
}

const cityNotes = [
  ['lisbon', 'Lisbon changes clocks. Check both winter and summer calls before signing a lease.'],
  ['chiang-mai', 'Try a week of evening calls. Check seasonal air quality for the months you plan to stay.'],
  ['tokyo', 'If meetings run late, test the trip home from your workspace after the last train.'],
  ['mexico-city', 'Try your morning commute at call time and check street noise from the room you would rent.'],
].map(([id, note]) => ({ city: cities.find(city => city.id === id)!, note }));

function localHourInfo(date: Date, timeZone: string) {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  const localHour = Number(hourStr) % 24;
  if (localHour >= 8 && localHour < 18) return { localHour, band: 'Workday', tone: 'day' as const };
  if (localHour >= 18 && localHour < 22) return { localHour, band: 'Evening', tone: 'eve' as const };
  if (localHour >= 6 && localHour < 8) return { localHour, band: 'Early', tone: 'eve' as const };
  return { localHour, band: 'Late night', tone: 'night' as const };
}

function WorkdayComparison() {
  const [hour, setHour] = useState(14);
  const [month, setMonth] = useState(0);
  const meeting = new Date(Date.UTC(2027, month, 15, hour));
  return (
    <section className="city-clock" aria-labelledby="call-heading">
      <div className="city-clock__head">
        <div>
          <h2 id="call-heading">When would your team call land?</h2>
          <p className="city-clock__sub">Shift the UTC meeting slot or season to inspect winter and summer clock drift across four remote bases.</p>
        </div>
        <div className="clock-controls no-print">
          <label>Call time (UTC)
            <select value={hour} onChange={event => setHour(Number(event.target.value))}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
            </select>
          </label>
          <label>Example date
            <select value={month} onChange={event => setMonth(Number(event.target.value))}>
              <option value={0}>15 Jan 2027</option><option value={6}>15 Jul 2027</option>
            </select>
          </label>
        </div>
      </div>
      <p className="print-only">Team call: {meeting.toUTCString()}</p>
      <div className="clock-list" aria-live="polite" aria-atomic="true">
        {cityNotes.map(({ city, note }) => {
          const { localHour, band, tone } = localHourInfo(meeting, city.tz);
          const pct = ((localHour + 0.5) / 24) * 100;
          return (
            <div className="clock-row" key={city.id}>
              <div className="clock-city">
                <h3>{city.name}</h3>
                <span className="clock-tz">{city.tz.replace('_', ' ')}</span>
              </div>
              <div className="clock-readout">
                <time dateTime={meeting.toISOString()}>{meeting.toLocaleString('en-GB', {
                  timeZone: city.tz, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                })}</time>
                <span className={`clock-band clock-band--${tone}`}>{band}</span>
                <div className="clock-dial-bar no-print" aria-hidden="true" title={`Local hour ${String(localHour).padStart(2, '0')}:00`}>
                  <span className="clock-dial-bar__day" />
                  <i style={{ left: `${pct}%` }} />
                </div>
              </div>
              <p className="clock-note">{note}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function DigitalNomadsPage({ theme }: SeoPageProps) {
  return (
    <ReadingPage theme={theme}>
      <nav className="reading-breadcrumb no-print" aria-label="Breadcrumb">
        <a href="/">MapYourStars</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">For digital nomads</span>
      </nav>
      <header className="reading-header">
        <h1>Astrocartography for digital nomads</h1>
        <p className="mys-mono-lead">Where could you live for six months? Compare a workday in Lisbon, Chiang Mai, Tokyo and Mexico City, then see how the same birth chart reads in each place.</p>
        <div className="reading-hero-actions no-print">
          <a className="mys-mono-btn-primary" href="/?intent=fresh-start">Open the free 3D atlas</a>
          <a className="mys-mono-btn-ghost" href="/group-astrocartography-trip-planner/">Plan a group or coliving trip (2–6)</a>
          <a className="mys-mono-btn-ghost" href="/sample-report/">Read a sample relocation report</a>
        </div>
      </header>
      <WorkdayComparison />
      <section className="mys-mono-section">
        <h2>Shortlist a longer stay in three steps</h2>
        <ol className="nomad-steps">
          <li><strong>Set a baseline.</strong> Enter your birthplace, date and local birth time in the atlas. If the minute is uncertain, check how the lines shift with a ±15 minute change.</li>
          <li><strong>Compare two cities at a time.</strong> Open Compare and pick a pair. Look at the Nomad score alongside Peace and Career. An MC line raises a question about work; an IC line raises one about home.</li>
          <li><strong>Test the ordinary week.</strong> Print the comparison, then add real rent quotes, work permissions and a backup internet plan. Try the routine on a short visit before committing.</li>
        </ol>
      </section>
      <section className="mys-mono-section" aria-labelledby="nomad-faq-heading">
        <h2 id="nomad-faq-heading">Questions before you relocate</h2>
        <div className="reading-accordion">
          {NOMAD_FAQS.map(({ question, answer }) => (
            <details key={question}><summary>{question}</summary><p>{answer}</p></details>
          ))}
        </div>
      </section>
      <section className="reading-support no-print">
        <div className="reading-support__body">
          <h2>Questions on birth time, lines or print reports?</h2>
          <p>Browse searchable answers on angular lines, orb calculations, and billing in the Help Center.</p>
        </div>
        <div className="reading-support__action">
          <a className="mys-mono-btn-ghost" href="/help/">Visit the Help Center</a>
        </div>
      </section>
    </ReadingPage>
  );
}
