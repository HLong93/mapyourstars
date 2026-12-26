# MapYourStars — Visual Architecture & Design Specification

## Subject & Editorial Identity

**Subject**: Deterministic locational astronomy (*astrocartography*) workbench computing 40 planetary horizon and meridian lines from VSOP87 ephemerides across a live world observatory chart.

**Audience**: Globally curious travelers, remote creatives, couples exploring shared relocation geographies, and readers seeking a calm, mathematically transparent alternative to cluttered horoscope portals.

**Primary Job**: Open directly into an immediate, legible celestial world map where a visitor sees planetary lines sweeping across continents within the first second, can enter any birthplace on Earth (22,926 towns), interrogate birth-time sensitivity honestly, compare two cities side-by-side, and export a museum-grade 9:16 chart poster.

**Visual Soul**: *18th-century celestial copperplate atlas × Swiss observatory precision instrument × 60fps dark nautical WebGL chart.*

---

## Pass 1 — Initial Design Plan

### 1. Color System (Strict 5-Color Base + Classical Mineral Lines)

| Token | Hex / Value | Role |
| --- | --- | --- |
| `--bg-canvas` | `#080D18` | Deep observatory indigo-navy ocean & viewport floor |
| `--bg-panel` | `#101829` | Translucent chart-slate instrument panels & ledger drawer |
| `--ink-primary` | `#F2EDE2` | Warm ivory parchment ink for headlines, city names, and coordinates |
| `--brass` | `#D4AE6A` | Matte astronomical brass for hairline borders, compass marks, active indicators |
| `--ink-muted` | `#8C9BB5` | Starlight slate-blue for secondary prose, axis labels, and quiet metadata |

**Derived Structural Hairlines & Surface Elevations** (strictly tinted from the 5-color core):
- `--bg-panel-glass`: `rgba(16, 24, 41, 0.88)` with `backdrop-filter: blur(12px)`
- `--bg-land`: `#0F182B` (subtle elevation above ocean `#080D18` so landmasses stay calm behind planetary lines)
- `--border-brass`: `rgba(212, 174, 106, 0.22)` (primary engraved rule)
- `--border-brass-strong`: `rgba(212, 174, 106, 0.48)` (focused input, active tab, selected reticle)
- `--border-subtle`: `rgba(140, 155, 181, 0.14)` (internal table hairlines)

**Planetary Line Pigments** (read-only from `src/data/interpretations.ts` `PLANET_COLORS`):
10 desaturated classical mineral tones (`#D4A857` Antique Ochre Gold through `#9B6E7B` Aged Garnet), paired with `ANGLE_STYLES` stroke conventions (`MC` solid, `IC` dotted, `ASC` dashed, `DSC` dash-dot).

**Semantic Stability Indicators** (muted observatory signals, never neon):
- High stability: `#7AA896` (patina sage)
- Medium stability: `#D4AE6A` (matte brass)
- Sensitive: `#C47A6C` (terracotta rose)

### 2. Typography & Scale

| Role | Typeface | Weight & Treatment |
| --- | --- | --- |
| Display, brand wordmark, city & line titles | `Cormorant Garamond`, Georgia, serif | 500–600, tight optical tracking (`-0.01em`), natural sentence case |
| UI controls, body prose, explanations | `DM Sans`, system-ui, sans-serif | 400–500, crisp legibility, line length `< 72ch` |
| Coordinates, km orbs, scores, rank ranges, UTC | `DM Sans` with `font-variant-numeric: tabular-nums` | Strictly aligned columns without monospace cliché |

**Type Scale** (restraint first — clear hierarchy without theatrical billboard sizes):
- Wordmark: `20px` (`1.25rem`), Cormorant Garamond 600
- Drawer / modal titles: `24px` (`1.5rem`), Cormorant Garamond 500
- City & line headings: `19px` (`1.1875rem`), Cormorant Garamond 600
- Body & interpretation prose: `13.5px`–`14.5px`, DM Sans 400, `line-height: 1.55`
- Instrument controls & tabular data: `12.5px`–`13px`, DM Sans 500
- Colophon & coordinate datum: `11.5px`, DM Sans 400

### 3. Spatial Layout Concept & ASCII Wireframes

**Alignment**: Left-aligned editorial prose and form controls; right-aligned numeric values in tables and dimension gauges so digits scan vertically along a clean ruler.

**Desktop Viewport (`>= 1024px`, Canvas-First `100dvh`)**:

```text
+---------------------------------------------------------------------------------------------------+
| MapYourStars        Atlas   How to Read   Sample Report   Methodology       [Export 9:16 Poster]  | 48px
+---------------------------------------------------------------------------------------------------+
| +-------------------------+                                         +---------------------------+ |
| | Birth Record            |                                         | Top Cities | Compare |    | |
| | [Earhart][Mozart][Woolf]|                                         | Sensitivity          [x]  | |
| | Date        Time        |         FULL-BLEED DARK WEBG/2D         +---------------------------+ |
| | Birthplace (22,926)     |        OBSERVATORY MAP CANVAS           | Focus: Overall / Career.. | |
| | UTC & DST Truth Notice  |                                         |                           | |
| |                         |    * 177-country offline coastline      | Birthplace Reading (Free) | |
| | > Compare with partner  |    * 15° brass graticule                | Atchison, KS — 62 pts     | |
| |                         |    * 40 mineral planetary lines         +---------------------------+ |
| | Celestial Bodies (10)   |    * Optional ±Δ sensitivity bands      | #1  Lisbon          84    | |
| | Horizon/Meridian (4)    |    * Interactive city markers & hover   |     Venus DSC · 42 km     | |
| |                         |                                         |     [5-dim hairline bars] | |
| | Birth Time Sensitivity  |        +-----------------------+        | #2  Kyoto           81    | |
| | [Exact][±5][±15][±30][?]|        | Line Inspector (click)|        | #3  Montreal        78    | |
| +-------------------------+        +-----------------------+        +---------------------------+ |
|                                                                     | #4–#20 Full Dossier Gate  | |
|                                                                     +---------------------------+ |
+---------------------------------------------------------------------------------------------------+
| 39.56° N, 95.12° W   VSOP87 · WebGL    Locational astronomy visualization for personal reflection | 28px
+---------------------------------------------------------------------------------------------------+
```

**Mobile Viewport (`< 1024px`)**:

```text
+--------------------------------------+
| MapYourStars    [Menu]  [Poster]     | 48px
+--------------------------------------+
|                                      |
|       INTERACTIVE MAP CANVAS         |
|       (pan, pinch, tap lines)        |
|                                      |
|  [Controls]              [Ledger]    | floating bottom brass pills
+--------------------------------------+
|    SLIDE-UP SHEET (Controls OR       |
|    Top Cities / Compare / Sens.)     |
+--------------------------------------+
```

### 4. Signature Principles

1. **Immediate Map Presence**: Default-load Amelia Earhart's public archive chart on first paint so visitors immediately witness 40 sweeping planetary lines across a dark copperplate world map—zero empty states, zero blocking onboarding modals.
2. **Spend Boldness in One Place**: The map canvas is the sole spectacle (luminous mineral trajectories, meridian vs. horizon line signatures, translucent birth-time uncertainty bands, crisp crosshair readouts). Surrounding panels behave like calm, thin-ruled observatory instruments.
3. **Honest Free Value & Epistemic Transparency**: Top 3 cities, birthplace reading, 1-on-1 city comparison, and birth-time sensitivity are fully legible without blurring or teasing tricks. Pre-1970 and DST anomalies are surfaced candidly rather than hidden.
4. **Offline Determinism**: Zero external map tiles, zero external image assets for poster export, and automatic HiDPI 2D Canvas fallback if WebGL is unavailable.

---

## Pass 2 — Anti-Template Critique & Deliberate Revisions

Reviewing Pass 1 rigorously against generic generated-UI tells and the design brief:

1. **Critique: Risk of card-within-card SaaS clutter inside the right Observatory Ledger.**
   - *Revision*: Eliminate nested rounded cards and grey drop shadows inside the right drawer. Structure `#1`, `#2`, `#3` cities and sensitivity rows as a continuous astronomical ledger separated by `1px solid var(--border-brass)` engraved horizontal hairlines, crisp `2px` instrument edges, and tabular numeric columns. No `border-radius: 12px` card walls anywhere.
2. **Critique: Temptation to put ALL-CAPS tracked-out eyebrows above every section (`BIRTH DATA`, `PLANETARY FILTERS`, `TOP DESTINATIONS`) and fake `01 / 02 / 03` section numerals.**
   - *Revision*: Strip all ALL-CAPS eyebrows and decorative numerals. Use calm sentence-case Cormorant Garamond or medium DM Sans section titles (`Birth record`, `Celestial bodies`, `Sensitivity window`, `Compare two cities`). Reserve `#1`, `#2`, `#3` strictly for actual ranked city standings.
3. **Critique: Temptation to append `→` arrows to buttons, join metadata with `·` everywhere, or italicize/recolor a single word in titles.**
   - *Revision*: Keep every heading uniform in color and style. Use plain active-voice button copy (`Export 9:16 poster`, `Compare cities`, `View sample report`, `Unlock full 20-city dossier`) without trailing arrows or em-dash slogans. Use structured columns or subtle spacing instead of dot-separated chains.
4. **Critique: Floating panels covering too much of the map on 1280px–1440px laptop screens.**
   - *Revision*: Keep the left Control Deck narrow (`300px`, collapsible via a dedicated brass rail handle) and the right Observatory Ledger compact (`356px`, collapsible) with subtle breathing room around both panels (`12px` inset from viewport edges) so the ocean, continents, and planetary curves visibly flow behind and around them.
5. **Critique: Ambiguous visual distinction between Partner A, Partner B, and Sensitivity Uncertainty Bands on the map.**
   - *Revision*: Primary natal lines render at full pigment saturation (`opacity 0.88`) with subtle luminous under-stroke; sensitivity offsets render as hushed translucent ribbons (`opacity 0.22`) plus fine ghost curves (`opacity 0.34`); Partner B lines in Couples mode render in desaturated pearl-brass echo strokes with a distinct subtle halo so intersections read cleanly without visual mud.
6. **Critique: Unnecessary motion.**
   - *Revision*: Zero ambient floating animations, zero pulsing badges, zero card-hover elevation jumps. Motion is restricted strictly to user-triggered state changes: drawer collapse/expand (`180ms ease-out`), map camera `easeTo` when selecting a city, and crisp border/opacity highlights on line hover. Respect `@media (prefers-reduced-motion: reduce)`.
