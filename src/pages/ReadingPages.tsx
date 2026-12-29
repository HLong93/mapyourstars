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
        <a href="/how-to-read-astrocartography-map/">Map reading guide</a>
        <a href="/methodology/">Methodology</a>
        <a href="/terms/">Terms &amp; refunds</a>
        <a href="/privacy/">Privacy</a>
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
      <h1>MapYourStars Help Center</h1>
      <p className="mys-mono-lead">Find an angle on your map, check your birth time or get help with a report.</p>
      <div className="help-search no-print" role="search">
        <label htmlFor="help-search">Search the help center</label>
        <div className="help-field">
          <Search aria-hidden="true" size={19} />
          <input id="help-search" type="search" autoComplete="off" spellCheck={false} maxLength={100} data-clarity-mask="true"
            placeholder="Try “MC”, “birth time” or “refund”" value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <div className="help-filters" role="group" aria-label="Filter by topic">
          {categories.map(topic => (
            <button key={topic} type="button" aria-pressed={category === topic} onClick={() => setCategory(topic)}>{topic}</button>
          ))}
        </div>
        <p className="mys-mono-muted" role="status">{results.length} {results.length === 1 ? 'answer' : 'answers'}</p>
      </div>
      {results.length === 0 && (
        <p>No matching answers. <button className="mys-mono-btn-ghost" type="button" onClick={() => { setQuery(''); setCategory('All'); }}>Clear search and filters</button></p>
      )}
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
      <section className="reading-support">
        <h2>Still need help?</h2>
        <p>Email <a href="mailto:hello@mapyourstars.com">hello@mapyourstars.com</a>. For billing questions, include your order reference. Please leave out card numbers and birth details.</p>
        <a href="/for-digital-nomads/">Compare four cities for remote work</a>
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

function WorkdayComparison() {
  const [hour, setHour] = useState(14);
  const [month, setMonth] = useState(0);
  const meeting = new Date(Date.UTC(2027, month, 15, hour));
  return (
    <section className="city-clock" aria-labelledby="call-heading">
      <h2 id="call-heading">When would your team call land?</h2>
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
      <p className="print-only">Team call: {meeting.toUTCString()}</p>
      <div aria-live="polite" aria-atomic="true">
        {cityNotes.map(({ city, note }) => (
          <div className="clock-row" key={city.id}>
            <h3>{city.name}</h3>
            <time dateTime={meeting.toISOString()}>{meeting.toLocaleString('en-GB', {
              timeZone: city.tz, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
            })}</time>
            <p>{note}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function DigitalNomadsPage({ theme }: SeoPageProps) {
  return (
    <ReadingPage theme={theme}>
      <h1>Astrocartography for digital nomads</h1>
      <p className="mys-mono-lead">Where could you live for six months? Compare a workday in Lisbon, Chiang Mai, Tokyo and Mexico City, then see how the same birth chart reads in each place.</p>
      <a className="mys-mono-btn-primary" href="/?intent=fresh-start">Open the free 3D atlas</a>
      <WorkdayComparison />
      <section className="mys-mono-section">
        <h2>Shortlist a longer stay in three steps</h2>
        <ol className="mys-mono-list">
          <li><strong>Set a baseline.</strong> Enter your birthplace, date and local birth time in the atlas. If the minute is uncertain, check how the lines shift with a ±15 minute change.</li>
          <li><strong>Compare two cities at a time.</strong> Open Compare and pick a pair. Look at the Nomad score alongside Peace and Career. An MC line raises a question about work; an IC line raises one about home.</li>
          <li><strong>Test the ordinary week.</strong> Print the comparison, then add real rent quotes, work permissions and a backup internet plan. Try the routine on a short visit before committing.</li>
        </ol>
        <a href="/sample-report/">Read a sample relocation report</a>
      </section>
      <h2>Questions before you relocate</h2>
      {NOMAD_FAQS.map(({ question, answer }) => (
        <details key={question}><summary>{question}</summary><p>{answer}</p></details>
      ))}
      <div className="reading-support no-print"><a href="/help/">Visit the Help Center</a></div>
    </ReadingPage>
  );
}
