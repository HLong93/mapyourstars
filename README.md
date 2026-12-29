# MapYourStars

Deterministic, client-side astrocartography calculator and interactive world observatory map at **mapyourstars.com**. Built for cultural self-reflection and exploratory travel research—100% browser-computed with open astronomical algorithms and open geographic datasets.

## Highlights

- **40 planetary lines** — 10 classical celestial bodies (Sun through Pluto) projected across Midheaven (MC), Imum Coeli (IC), Ascendant (ASC), and Descendant (DSC), cleanly split at the `±180°` antimeridian.
- **5-dimension orb-weighted city scoring** — Ranks 500 balanced global destinations across Career, Love, Wealth, Peace, and Nomad using a smooth raised-cosine orb curve (`0–350 km`).
- **Birth-time sensitivity envelope** — Tests `±5m`, `±15m`, `±30m`, or an unknown-time 6-sample sweep so you can distinguish rock-solid rankings from clock-sensitive cities.
- **Side-by-side & couples comparisons** — Evaluates two destinations head to head or maps shared overlap cities between two natal charts.
- **Editorial guides & printable sample dossier** — Includes `/how-to-read-astrocartography-map`, `/sample-report` (with `@media print` PDF export), and `/methodology`.
- **Privacy by architecture** — Birth dates, times, and coordinates are processed locally in the browser and never stored in a backend database by default.

## Local Development

Prerequisites: Node.js 18+ and npm.

```bash
npm install
npm run dev      # Start Vite dev server
npm test         # Run Vitest unit tests for the astronomy & scoring engine
npm run build    # Type-check with tsc --noEmit and build production bundle to dist/
npm run preview  # Preview the built dist/ bundle locally
```

For HTTP checks use `npx wrangler@4.177.0 pages dev dist --local` after building.
Run `node scripts/check-pages.mjs 8788` with the local server's port in a second terminal.
Vite preview does not run Pages Functions, `_headers` or Pages directory redirects.
The root `404.html` disables Pages' implicit SPA fallback. Prerender marks each public
HTML path in `dist/_headers`; `functions/_middleware.js` checks both request and
response before sending a short CDN TTL. Keep `_routes.json` exclusions limited to
static files. Do not enable a catch-all cache rule: API responses, sessions, query
strings and error pages must not enter shared storage. CDN HIT and latency require
separate verification on Cloudflare.

## Project Layout

```text
MapYourStars/
├── public/
│   ├── 404.html                 # Static Pages not-found document
│   ├── robots.txt               # Crawler directives
│   └── sitemap.xml              # Canonical page sitemap
├── scripts/
│   └── build_geo_data.py        # Reproducible pipeline for GeoNames & Natural Earth JSONs
├── src/
│   ├── data/
│   │   ├── birthplaces.json     # 22,926 global birthplace search tuples (GeoNames CC BY 4.0)
│   │   ├── celebrityPresets.ts  # Public archive historical demonstration charts
│   │   ├── interpretations.ts   # 40 original editorial interpretations & mineral palette
│   │   ├── relocationCities.json# 500 curated cities across 6 regions
│   │   └── worldLand.json       # Lightweight Natural Earth 110m GeoJSON
│   ├── engine/
│   │   ├── astrocartography.ts  # Planetary lines, orb weighting, city & couples scoring
│   │   ├── index.ts             # Public engine barrel
│   │   ├── timezone.ts          # Native Intl.DateTimeFormat DST & pre-1970 inversion
│   │   └── types.ts             # Shared TypeScript contracts
│   └── pages/
│       ├── HowToReadPage.tsx    # /how-to-read-astrocartography-map
│       ├── SampleReportPage.tsx # /sample-report (printable dossier)
│       └── MethodologyPage.tsx  # /methodology
├── tests/
│   └── engine.test.ts           # Deterministic unit tests
├── vite.config.ts
└── wrangler.toml                # Cloudflare Pages deployment config
```

## Data Pipeline

Geographic datasets are generated from real open sources via `scripts/build_geo_data.py`:

```bash
python scripts/build_geo_data.py
```

The script fetches GeoNames (`cities15000.zip`, `countryInfo.txt`, `admin1CodesASCII.txt`) and `world-atlas` (Natural Earth 110m TopoJSON) and outputs compact JSON bundles directly under `src/data/`.

## Open-Source & Data Attributions

- **Planetary ephemeris:** [`astronomy-engine`](https://github.com/cosinekitty/astronomy) (MIT License, VSOP87-based calculations).
- **City & timezone index:** [GeoNames](https://www.geonames.org/) (CC BY 4.0).
- **World land boundaries:** [Natural Earth](https://www.naturalearthdata.com/) via `world-atlas` (Public Domain) and OpenStreetMap-compatible styling with [MapLibre GL JS](https://maplibre.org/) (BSD-3-Clause).
- **UI framework & icons:** React, Vite, TypeScript, and `lucide-react`.
- **Timezone inversion:** Browser-native `Intl.DateTimeFormat` IANA rules. Note that pre-1970 historical timezone rules can be approximate; test `±30m` sensitivity for earlier records.

## Disclaimer & Compliance

MapYourStars is an independent software project built strictly for cultural self-reflection, astronomy appreciation, and exploratory reference. It is not affiliated with any third-party commercial astrology brand and does not provide immigration, legal, medical, psychological, or financial advice.

## License

Proprietary site copy and UI; open-source dependencies remain under their respective licenses listed above.
