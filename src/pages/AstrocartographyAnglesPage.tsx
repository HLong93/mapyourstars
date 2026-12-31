import { EDITORIAL_THEME_CSS, handleEditorialRoute, type SeoPageProps } from './HowToReadPage';
import readingStyles from './reading.css?inline';

export function AstrocartographyAnglesPage(props: SeoPageProps = {}) {
  return (
    <div className="mys-mono-page reading-page" data-theme={props.theme}>
      <style>{EDITORIAL_THEME_CSS + readingStyles}</style>
      <main className="mys-mono-main">
        <article>
          <nav className="reading-breadcrumb no-print" aria-label="Breadcrumb">
            <a href="/" onClick={e => handleEditorialRoute('/', props, e)}>MapYourStars</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Astrocartography angles</span>
          </nav>

          <header className="reading-header">
            <h1>Astrocartography angles explained: ASC, DSC, MC and IC</h1>
            <p className="mys-mono-lead">
              Look at the letters after the planet’s name on your map. ASC (also called AC)
              means rising, DSC (or DC) means setting, MC marks the upper meridian crossing
              and IC marks the lower one. Each line shows where that happened at the moment
              of your birth.
            </p>
            <nav className="mys-mono-toc" aria-label="Guide contents">
              <a href="#angle-key">Map abbreviations</a>
              <a href="#geometry">Horizon and meridian</a>
              <a href="#sun-lines">Four Sun lines</a>
              <a href="#distance">City distances</a>
              <a href="#sources">Astronomy sources</a>
            </nav>
          </header>

          <section className="mys-mono-section" aria-labelledby="angle-key">
            <div className="mys-mono-prose">
              <h2 id="angle-key">What do the letters on a line mean?</h2>
              <p>
                MapYourStars uses ASC, DSC, MC and IC in the <strong>Planets &amp; Angles</strong>
                {' '}controls. If another chart says AC or DC, you can match it to ASC or DSC
                here. The shorter spellings do not add two more lines.
              </p>
            </div>
            <div className="mys-mono-grid-2">
              <div className="mys-mono-rule-item">
                <h3>ASC or AC: Ascendant</h3>
                <p><strong>Sky position:</strong> The body is rising through the eastern half of the local horizon.</p>
                <p className="mys-mono-muted"><strong>Symbolic reading:</strong> Self-expression, first impressions and how you take the initiative.</p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>DSC or DC: Descendant</h3>
                <p><strong>Sky position:</strong> The body is setting through the western half of the local horizon.</p>
                <p className="mys-mono-muted"><strong>Symbolic reading:</strong> One-to-one relationships, collaboration and what you notice in a partner.</p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>MC: Midheaven (Medium Coeli)</h3>
                <p><strong>Sky position:</strong> The body crosses the local meridian at its upper culmination, the higher of its two daily crossings.</p>
                <p className="mys-mono-muted"><strong>Symbolic reading:</strong> Public responsibilities, professional identity and what you want to be known for.</p>
              </div>
              <div className="mys-mono-rule-item">
                <h3>IC: Imum Coeli</h3>
                <p><strong>Sky position:</strong> The body crosses the local meridian at its lower culmination, opposite the upper crossing in hour angle.</p>
                <p className="mys-mono-muted"><strong>Symbolic reading:</strong> Home, family roots and the private routines that help you feel settled.</p>
              </div>
            </div>
            <div className="mys-mono-prose">
              <p>
                The position tells you which line you are looking at. The symbolic reading
                is an astrological convention for reflection, not a prediction. If you need
                to look up the planet rather than the angle, use the{' '}
                <a href="/lines/">planetary lines index</a>.
              </p>
            </div>
          </section>

          <section className="mys-mono-section" aria-labelledby="geometry">
            <div className="mys-mono-prose">
              <h2 id="geometry">Why two lines follow the horizon and two follow the meridian</h2>
              <p>
                Imagine standing at a point on a line. Your <strong>horizon</strong> separates
                the sky above you from the part below. On an ASC line the body is crossing
                that boundary upward. On a DSC line it is crossing downward. The map uses
                a geometric horizon, ignoring hills, buildings and the bending of light by
                the atmosphere.
              </p>
              <p>
                Your <strong>local meridian</strong> is an imaginary circle through the
                celestial poles and the point directly above you. A body crosses this circle
                at upper and lower culmination. On the flat map, the MC and IC lines for
                the same body follow longitudes 180° apart. The rising and setting lines
                generally curve as latitude changes.
              </p>
              <h3>Does MC mean directly overhead?</h3>
              <p>
                No. The zenith is the single point straight above you, and the nadir is the
                point directly below. MC and IC describe meridian crossings, not those two
                points. Think of the winter Sun at local solar noon: it can be low in the
                sky even at its upper crossing. Likewise, a lower crossing need not put the
                Sun directly under your feet.
              </p>
            </div>
          </section>

          <section className="mys-mono-section" aria-labelledby="sun-lines">
            <div className="mys-mono-prose">
              <h2 id="sun-lines">One Sun, four different questions</h2>
              <p>
                Suppose you are a photographer considering a move. Keep the Sun’s symbolic
                theme of identity and creative expression the same. Change only the angle
                to see which part of your life the question addresses.
              </p>
            </div>
            <div className="mys-mono-table-wrap" tabIndex={0} role="region" aria-label="Four Sun lines compared">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th scope="col">Map label</th>
                    <th scope="col">Focus</th>
                    <th scope="col">Question to ask</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Sun ASC</th>
                    <td>First impressions</td>
                    <td>When I introduce myself to a new group, how do I describe the photographs I make?</td>
                  </tr>
                  <tr>
                    <th scope="row">Sun DSC</th>
                    <td>Partnership</td>
                    <td>What kind of collaborator helps me express my own ideas while making room for theirs?</td>
                  </tr>
                  <tr>
                    <th scope="row">Sun MC</th>
                    <td>Public work</td>
                    <td>Which project would I want a local gallery to know me for?</td>
                  </tr>
                  <tr>
                    <th scope="row">Sun IC</th>
                    <td>Private life</td>
                    <td>What would I need at home to enjoy making photographs even when nobody sees them?</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="mys-mono-prose">
              <p>
                Notice the difference between ASC and MC. Introducing yourself at a
                neighborhood gathering is a question about personal expression. Choosing
                work for a public exhibition is a question about reputation. Both involve
                being seen, but by whom and in what role?
              </p>
              <p>
                For more on the common theme behind these examples, read the{' '}
                <a href="/lines/sun-line/">Sun line guide</a>.
              </p>
            </div>
          </section>

          <section className="mys-mono-section" aria-labelledby="distance">
            <div className="mys-mono-prose">
              <h2 id="distance">How to read the distance beside an angle</h2>
              <p>
                Imagine one city is <strong>40 km from your Sun MC line</strong> and another
                is <strong>40 km from your Sun IC line</strong>. These are hypothetical
                distances. In each case, the number is the shortest distance over the
                spherical Earth from the city’s coordinates to that particular line.
              </p>
              <p>
                The cities are equally close to their respective lines. The angle changes
                the question: would you like more opportunities to exhibit your work, or
                more space to make it at home? The distance does not tell you which city
                offers either one. The example is not a cutoff for an effect.
              </p>
              <p>
                If you are comparing <a href="/best-places-to-live-astrology/">places to live</a>,
                turn each question into something you can investigate. Look up local
                exhibition opportunities in the first city and the cost of renting a home
                with a spare room in the second.
              </p>
            </div>
          </section>

          <section className="mys-mono-section" aria-labelledby="sources">
            <div className="mys-mono-prose">
              <h2 id="sources">Astronomy sources</h2>
              <p>
                These references describe sky positions and calculations. They do not
                establish the symbolic associations or predict what a move will bring.
              </p>
              <ul className="mys-mono-list">
                <li>
                  U.S. Naval Observatory, Astronomical Applications Department,{' '}
                  <a href="https://aa.usno.navy.mil/faq/RST_defs">Rise, Set, and Twilight Definitions</a>.
                  See the definitions of rising, setting and transit, and the role of
                  atmospheric refraction in published sunrise and sunset times.
                </li>
                <li>
                  U.S. Naval Observatory, Astronomical Applications Department,{' '}
                  <a href="https://aa.usno.navy.mil/faq/alt_az">Computing Altitude and Azimuth from Greenwich Apparent Sidereal Time</a>.
                  The altitude formula shows how the height of a body depends on the
                  observer’s latitude, the body’s declination and its local hour angle.
                </li>
                <li>
                  Don Cross,{' '}
                  <a href="https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md#SearchHourAngle">Astronomy Engine JavaScript reference: SearchHourAngle</a>.
                  The function documentation describes upper culmination at hour angle
                  zero and lower culmination at 12 hours.
                </li>
              </ul>
            </div>
          </section>

          <div className="mys-mono-cta">
            <div className="mys-mono-prose" style={{ maxWidth: '46ch' }}>
              <h2>Compare the angles on your map</h2>
              <p className="mys-mono-muted" style={{ margin: 0 }}>
                Open Layers, then Planets &amp; Angles. Leave the Sun selected, turn off
                the other bodies and switch between ASC, DSC, MC and IC without changing
                your birth time.
              </p>
            </div>
            <a href="/" className="mys-mono-btn-primary" onClick={e => handleEditorialRoute('/', props, e)}>
              Open the interactive map
            </a>
          </div>
        </article>
      </main>
      <footer className="mys-mono-footer">
        <span>© {new Date().getFullYear()} MapYourStars</span>
        <div className="reading-footer-links">
          <a href="/how-to-read-astrocartography-map/" onClick={e => handleEditorialRoute('/how-to-read-astrocartography-map', props, e)}>Map reading guide</a>
          <a href="/methodology/" onClick={e => handleEditorialRoute('/methodology', props, e)}>Methodology</a>
          <a href="/terms/">Terms &amp; refunds</a>
          <a href="/privacy/">Privacy</a>
        </div>
      </footer>
    </div>
  );
}

export default AstrocartographyAnglesPage;
