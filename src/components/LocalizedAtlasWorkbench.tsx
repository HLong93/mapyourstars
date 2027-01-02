import { useMemo, useState } from 'react';
import { ArrowLeftRight, Lock, Sparkles } from 'lucide-react';
import { BirthplaceSearch, type SelectedBirthplace } from './BirthplaceSearch';
import { AiRelocationDossierPanel } from './AiRelocationDossier';
import rawCities from '../data/relocationCities.json';
import {
  computeCautionCities,
  computeChartFromBirthInput,
  computeChartSignature,
  computeParanCrossings,
  computePersonalTransits,
  computeRelocatedDiff,
  findParansForLatitude,
  scoreCities,
} from '../engine';
import { birthSky, CORE, pairError, resolveBirth } from '../engine/twoCityScorer';
import type { BirthInput, CityLocation, Dimension, Planet } from '../engine/types';
import { buildSafeDossierPayload, type DossierFocus } from '../lib/aiDossier';
import type { CityPresetPair } from '../data/localizedSubpages';
import type { LocalizedSubpageKind, Wave1Locale } from '../seo/homeLocales';

const ALL_CITIES = rawCities as CityLocation[];
const CURATED_CITIES = ALL_CITIES.filter((c) => c.tier !== 'unfiltered');
const SORTED_CITIES = [...ALL_CITIES].sort((a, b) => a.name.localeCompare(b.name, 'en'));
const CITY_BY_ID = new Map(ALL_CITIES.map((c) => [c.id, c]));

const PLANET_LABELS: Record<Wave1Locale, Record<Planet, string>> = {
  es: {
    Sun: 'Sol',
    Moon: 'Luna',
    Mercury: 'Mercurio',
    Venus: 'Venus',
    Mars: 'Marte',
    Jupiter: 'Júpiter',
    Saturn: 'Saturno',
    Uranus: 'Urano',
    Neptune: 'Neptuno',
    Pluto: 'Plutón',
    Chiron: 'Quirón',
    NorthNode: 'Nodo Norte',
  },
  pt: {
    Sun: 'Sol',
    Moon: 'Lua',
    Mercury: 'Mercúrio',
    Venus: 'Vênus',
    Mars: 'Marte',
    Jupiter: 'Júpiter',
    Saturn: 'Saturno',
    Uranus: 'Urano',
    Neptune: 'Netuno',
    Pluto: 'Plutão',
    Chiron: 'Quíron',
    NorthNode: 'Nodo Norte',
  },
};

const COMPARE_AXES: Record<Wave1Locale, readonly { key: Dimension; label: string }[]> = {
  es: [
    { key: 'Career', label: 'Carrera' },
    { key: 'Wealth', label: 'Estilo de vida' },
    { key: 'Love', label: 'Conexiones' },
    { key: 'Peace', label: 'Estabilidad' },
  ],
  pt: [
    { key: 'Career', label: 'Carreira' },
    { key: 'Wealth', label: 'Estilo de vida' },
    { key: 'Love', label: 'Conexões' },
    { key: 'Peace', label: 'Estabilidade' },
  ],
};

const FOCUS_TABS: Record<Wave1Locale, readonly { id: DossierFocus; label: string }[]> = {
  es: [
    { id: 'Overall', label: 'General' },
    { id: 'Career', label: 'Carrera' },
    { id: 'Love', label: 'Amor' },
    { id: 'Wealth', label: 'Finanzas' },
    { id: 'Peace', label: 'Paz' },
    { id: 'Nomad', label: 'Nómada' },
  ],
  pt: [
    { id: 'Overall', label: 'Geral' },
    { id: 'Career', label: 'Carreira' },
    { id: 'Love', label: 'Amor' },
    { id: 'Wealth', label: 'Finanças' },
    { id: 'Peace', label: 'Paz' },
    { id: 'Nomad', label: 'Nômade' },
  ],
};

const SAMPLE_BIRTH: Record<
  Wave1Locale,
  { birthDate: string; birthTime: string; place: SelectedBirthplace; label: string }
> = {
  es: {
    birthDate: '1993-05-14',
    birthTime: '09:40',
    place: {
      name: 'Mexico City',
      country: 'Mexico',
      lat: 19.4326,
      lon: -99.1332,
      tz: 'America/Mexico_City',
    },
    label: 'Ejemplo demostrativo · Ciudad de México',
  },
  pt: {
    birthDate: '1993-05-14',
    birthTime: '09:40',
    place: {
      name: 'São Paulo',
      country: 'Brazil',
      lat: -23.5505,
      lon: -46.6333,
      tz: 'America/Sao_Paulo',
    },
    label: 'Exemplo demonstrativo · São Paulo',
  },
};

const DEFAULT_PAIRS: Record<Wave1Locale, readonly CityPresetPair[]> = {
  es: [
    {
      id: 'cdmx-madrid',
      label: 'CDMX vs Madrid',
      cityAId: 'mexico-city',
      cityBId: 'madrid',
      note: 'Puente hispano entre Ciudad de México y Madrid.',
    },
    {
      id: 'lisboa-tokio',
      label: 'Lisboa vs Tokio',
      cityAId: 'lisbon',
      cityBId: 'tokyo',
      note: 'Atlántico frente al Pacífico.',
    },
    {
      id: 'sp-lisboa',
      label: 'São Paulo vs Lisboa',
      cityAId: 'sao-paulo',
      cityBId: 'lisbon',
      note: 'Eje sudamericano y Europa atlántica.',
    },
  ],
  pt: [
    {
      id: 'sp-lisboa',
      label: 'São Paulo vs Lisboa',
      cityAId: 'sao-paulo',
      cityBId: 'lisbon',
      note: 'Rota clássica Brasil–Portugal.',
    },
    {
      id: 'lisboa-toquio',
      label: 'Lisboa vs Tóquio',
      cityAId: 'lisbon',
      cityBId: 'tokyo',
      note: 'Atlântico versus Pacífico.',
    },
    {
      id: 'cdmx-madrid',
      label: 'CDMX vs Madrid',
      cityAId: 'mexico-city',
      cityBId: 'madrid',
      note: 'Comparativo internacional nas Américas e Europa.',
    },
  ],
};

const COPY = {
  es: {
    formTitle: 'Tus datos natales (100% en tu navegador)',
    sampleBtn: 'Cargar ejemplo',
    dateLabel: 'Fecha de nacimiento',
    timeLabel: 'Hora local de nacimiento',
    placeLabel: 'Lugar de nacimiento',
    placePlaceholder: 'Escribe tu ciudad de nacimiento…',
    birthplaceStrings: {
      enterCoordinates: 'Ingresar coordenadas',
      searchPlaces: 'Buscar entre 22,926 ciudades',
      placeLabel: 'Nombre del lugar',
      latitudeLabel: 'Latitud',
      longitudeLabel: 'Longitud',
      timezoneLabel: 'Zona horaria IANA',
      applyCoordinates: 'Aplicar coordenadas',
      searchingPlaces: 'Buscando entre 22,926 ciudades…',
      clearLabel: 'Limpiar ciudad de nacimiento',
    },
    calculateBtn: 'Calcular mi mapa ahora',
    privacyLine: 'Tus datos natales nunca se envían a ningún servidor ni se guardan en la URL.',
    sampleBadge: 'Mostrando carta de ejemplo · ingresa tus datos para calcular la tuya',
    personalBadge: 'Calculado con tus datos natales en este navegador',
    errMissingDateTime: 'Ingresa tu fecha y hora local de nacimiento para calcular.',
    errMissingPlace: 'Selecciona una ciudad de nacimiento de la lista o ingresa sus coordenadas.',
    errInvalidBirth: 'Revisa la fecha, hora y zona horaria del lugar de nacimiento.',
    errPairSame: 'Elige dos ciudades distintas para compararlas.',
    focusLabel: 'Enfoque de búsqueda',
    colCity: 'Ciudad',
    colLine: 'Línea planetaria líder',
    colDist: 'Distancia',
    colScore: 'Puntaje',
    presetsLabel: 'Pares rápidos:',
    cityALabel: 'Ciudad A',
    cityBLabel: 'Ciudad B',
    swapLabel: 'Intercambiar',
    compareAxesHeading: 'Cuatro ejes lado a lado (base neutra 45/100)',
    nearestHeading: 'Líneas planetarias más cercanas (orbe activo ≤ 350 km)',
    planetCol: 'Planeta',
    evenLabel: 'Empate',
    dossierToggleOpen: 'Abrir lectura editorial IA en español',
    dossierToggleHide: 'Ocultar lectura editorial IA',
    quickSwitchRank: 'Top 5 ciudades',
    quickSwitchCompare: 'Comparar 2 ciudades',
    goSampleHrefLabel: 'Ver muestra completa de 20 ciudades (US$19)',
    goGlobeLabel: 'Abrir globo 3D gratis',
  },
  pt: {
    formTitle: 'Seus dados de nascimento (100% no navegador)',
    sampleBtn: 'Carregar exemplo',
    dateLabel: 'Data de nascimento',
    timeLabel: 'Horário local de nascimento',
    placeLabel: 'Cidade de nascimento',
    placePlaceholder: 'Digite sua cidade de nascimento…',
    birthplaceStrings: {
      enterCoordinates: 'Inserir coordenadas',
      searchPlaces: 'Buscar entre 22.926 cidades',
      placeLabel: 'Nome do local',
      latitudeLabel: 'Latitude',
      longitudeLabel: 'Longitude',
      timezoneLabel: 'Fuso horário IANA',
      applyCoordinates: 'Aplicar coordenadas',
      searchingPlaces: 'Buscando entre 22.926 cidades…',
      clearLabel: 'Limpar cidade de nascimento',
    },
    calculateBtn: 'Calcular meu mapa agora',
    privacyLine: 'Seus dados de nascimento nunca saem do navegador nem aparecem na URL.',
    sampleBadge: 'Exibindo mapa de demonstração · preencha seus dados para calcular o seu',
    personalBadge: 'Calculado com seu mapa astral diretamente neste navegador',
    errMissingDateTime: 'Informe sua data e horário local de nascimento para calcular.',
    errMissingPlace: 'Escolha uma cidade de nascimento na lista ou informe as coordenadas.',
    errInvalidBirth: 'Confira a data, o horário e o fuso horário da cidade de nascimento.',
    errPairSame: 'Escolha duas cidades diferentes para comparar.',
    focusLabel: 'Dimensão principal',
    colCity: 'Cidade',
    colLine: 'Linha planetária principal',
    colDist: 'Distância',
    colScore: 'Escore',
    presetsLabel: 'Pares prontos:',
    cityALabel: 'Cidade A',
    cityBLabel: 'Cidade B',
    swapLabel: 'Trocar cidades',
    compareAxesHeading: 'Quatro eixos lado a lado (base neutra 45/100)',
    nearestHeading: 'Linhas planetárias mais próximas (orbe ativo ≤ 350 km)',
    planetCol: 'Planeta',
    evenLabel: 'Empate',
    dossierToggleOpen: 'Abrir leitura editorial IA em português',
    dossierToggleHide: 'Ocultar leitura editorial IA',
    quickSwitchRank: 'Top 5 cidades',
    quickSwitchCompare: 'Comparar 2 cidades',
    goSampleHrefLabel: 'Ver exemplo de 20 cidades (US$ 19)',
    goGlobeLabel: 'Abrir globo 3D grátis',
  },
} as const;

export interface LocalizedAtlasWorkbenchProps {
  lang: Wave1Locale;
  mode: LocalizedSubpageKind | 'quick-home';
  pairPresets?: readonly CityPresetPair[];
  /** When false (e.g., on /es/ & /pt/ home pages), AI Dossier panel opens on click so initial SSR keeps zero extra <details> elements. */
  defaultShowDossier?: boolean;
}

export function LocalizedAtlasWorkbench({
  lang,
  mode,
  pairPresets,
  defaultShowDossier = mode !== 'quick-home',
}: LocalizedAtlasWorkbenchProps) {
  const ui = COPY[lang];
  const aiLocale = lang === 'pt' ? 'pt-BR' : 'es';
  const planets = PLANET_LABELS[lang];
  const sample = SAMPLE_BIRTH[lang];
  const presets = pairPresets ?? DEFAULT_PAIRS[lang];

  const [quickTab, setQuickTab] = useState<'rank' | 'compare'>('compare');
  const effectiveMode: LocalizedSubpageKind =
    mode === 'quick-home' ? (quickTab === 'compare' ? 'compare' : 'best-places') : mode;

  const [birthDate, setBirthDate] = useState(sample.birthDate);
  const [birthTime, setBirthTime] = useState(sample.birthTime);
  const [birthPlace, setBirthPlace] = useState<SelectedBirthplace>(sample.place);
  const [placeValid, setPlaceValid] = useState(true);
  const [isSample, setIsSample] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedBirth, setSubmittedBirth] = useState<BirthInput>({
    birthDate: sample.birthDate,
    birthTime: sample.birthTime,
    tz: sample.place.tz,
    lat: sample.place.lat,
    lon: sample.place.lon,
    city: sample.place.name,
    country: sample.place.country,
  });

  const [focus, setFocus] = useState<DossierFocus>(mode === 'love' ? 'Love' : 'Overall');
  const [cityAId, setCityAId] = useState<string>(presets[0]?.cityAId ?? 'lisbon');
  const [cityBId, setCityBId] = useState<string>(presets[0]?.cityBId ?? 'tokyo');
  const [showDossier, setShowDossier] = useState<boolean>(defaultShowDossier);

  const cityA = CITY_BY_ID.get(cityAId) ?? CITY_BY_ID.get('lisbon')!;
  const cityB = CITY_BY_ID.get(cityBId) ?? CITY_BY_ID.get('tokyo')!;

  const computed = useMemo(() => {
    const chart = computeChartFromBirthInput(submittedBirth);
    const allScored = scoreCities(chart.lines, CURATED_CITIES);
    const sortedForFocus = [...allScored].sort((a, b) => {
      if (focus === 'Overall') return b.overallScore - a.overallScore;
      return b.scores[focus] - a.scores[focus] || b.overallScore - a.overallScore;
    });
    const top5 = sortedForFocus.slice(0, 5);
    const top3 = top5.slice(0, 3);
    const parans = computeParanCrossings(chart.lines);
    const signature = computeChartSignature(chart.lines, allScored, parans);
    const cautions = computeCautionCities(
      chart.lines,
      CURATED_CITIES,
      2,
      new Set(top3.map((c) => c.city.id)),
    );
    const transits = computePersonalTransits(submittedBirth, allScored.slice(0, 8), 2026, 2027);
    const diffs = new Map(
      top3.map((c) => [c.city.id, computeRelocatedDiff(submittedBirth, c.city.lat, c.city.lon)]),
    );
    const paranCounts = new Map(
      top3.map((c) => [c.city.id, findParansForLatitude(c.city.lat, parans, 1.25).length]),
    );

    const dossierPayload = buildSafeDossierPayload({
      locale: aiLocale,
      focus,
      intent: focus === 'Love' ? 'love' : focus === 'Career' ? 'career' : 'fresh-start',
      subjectStyle: isSample ? 'sample' : 'personal',
      chartSignature: signature,
      topCities: top3,
      cautionCities: cautions,
      personalTransits: transits,
      relocatedDiffsByCityId: diffs,
      paranCountsByCityId: paranCounts,
    });

    const scorer = birthSky(chart.timezone);
    const samePair = Boolean(pairError(cityA, cityB));
    const comparison = samePair ? null : scorer(cityA, cityB);

    return { top5, dossierPayload, comparison, samePair };
  }, [submittedBirth, focus, aiLocale, isSample, cityA, cityB]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!birthDate || !birthTime) {
      setFormError(ui.errMissingDateTime);
      return;
    }
    if (!placeValid || !birthPlace.tz) {
      setFormError(ui.errMissingPlace);
      return;
    }
    const candidate: BirthInput = {
      birthDate,
      birthTime,
      tz: birthPlace.tz,
      lat: birthPlace.lat,
      lon: birthPlace.lon,
      city: birthPlace.name,
      country: birthPlace.country,
    };
    const resolved = resolveBirth(candidate);
    if (resolved.kind !== 'ready' && resolved.kind !== 'fold') {
      setFormError(ui.errInvalidBirth);
      return;
    }
    setSubmittedBirth(candidate);
    setIsSample(false);
  }

  function handleLoadSample() {
    setBirthDate(sample.birthDate);
    setBirthTime(sample.birthTime);
    setBirthPlace(sample.place);
    setPlaceValid(true);
    setFormError(null);
    setIsSample(true);
    setSubmittedBirth({
      birthDate: sample.birthDate,
      birthTime: sample.birthTime,
      tz: sample.place.tz,
      lat: sample.place.lat,
      lon: sample.place.lon,
      city: sample.place.name,
      country: sample.place.country,
    });
  }

  const scoreForFocus = (row: (typeof computed.top5)[number]) =>
    focus === 'Overall' ? row.overallScore : row.scores[focus];

  return (
    <div className="loc-workbench" id="calculadora">
      {mode === 'quick-home' && (
        <div className="loc-workbench__mode-tabs" role="tablist" aria-label={ui.focusLabel}>
          <button
            type="button"
            role="tab"
            aria-selected={quickTab === 'compare'}
            className={`loc-pill ${quickTab === 'compare' ? 'loc-pill--active' : ''}`}
            onClick={() => setQuickTab('compare')}
          >
            {ui.quickSwitchCompare}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={quickTab === 'rank'}
            className={`loc-pill ${quickTab === 'rank' ? 'loc-pill--active' : ''}`}
            onClick={() => setQuickTab('rank')}
          >
            {ui.quickSwitchRank}
          </button>
        </div>
      )}

      <div className="loc-workbench__grid">
        <form className="loc-workbench__form" onSubmit={handleSubmit} noValidate autoComplete="off">
          <div className="loc-workbench__form-head">
            <h3>{ui.formTitle}</h3>
            <button type="button" className="loc-inline-btn" onClick={handleLoadSample}>
              <Sparkles size={14} aria-hidden="true" />
              <span>{ui.sampleBtn}</span>
            </button>
          </div>

          <div className="loc-field-row">
            <label className="field">
              <span className="field__label">{ui.dateLabel}</span>
              <input
                type="date"
                className="obs-input"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span className="field__label">{ui.timeLabel}</span>
              <input
                type="time"
                className="obs-input"
                value={birthTime}
                onChange={(e) => setBirthTime(e.target.value)}
                required
              />
            </label>
          </div>

          <BirthplaceSearch
            idPrefix={`loc-${lang}-${mode}`}
            value={birthPlace}
            label={ui.placeLabel}
            placeholder={ui.placePlaceholder}
            strings={ui.birthplaceStrings}
            showCoordsMeta={false}
            requireZone
            onTyping={() => setPlaceValid(false)}
            onSelect={(place) => {
              setBirthPlace(place);
              setPlaceValid(true);
            }}
          />

          {effectiveMode === 'compare' && (
            <div className="loc-compare-controls">
              <div className="loc-presets">
                <span className="loc-presets__label">{ui.presetsLabel}</span>
                {presets.map((preset) => {
                  const active = cityAId === preset.cityAId && cityBId === preset.cityBId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`loc-pill loc-pill--sm ${active ? 'loc-pill--active' : ''}`}
                      onClick={() => {
                        setCityAId(preset.cityAId);
                        setCityBId(preset.cityBId);
                      }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="loc-field-row">
                <label className="field">
                  <span className="field__label">{ui.cityALabel}</span>
                  <select
                    className="obs-select"
                    value={cityA.id}
                    onChange={(e) => setCityAId(e.target.value)}
                  >
                    {SORTED_CITIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}, {c.country}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span className="field__label">{ui.cityBLabel}</span>
                  <select
                    className="obs-select"
                    value={cityB.id}
                    onChange={(e) => setCityBId(e.target.value)}
                  >
                    {SORTED_CITIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}, {c.country}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <button
                type="button"
                className="loc-inline-btn"
                onClick={() => {
                  setCityAId(cityB.id);
                  setCityBId(cityA.id);
                }}
              >
                <ArrowLeftRight size={14} aria-hidden="true" />
                <span>{ui.swapLabel}</span>
              </button>
            </div>
          )}

          {formError && (
            <p className="loc-form-error" role="alert">
              {formError}
            </p>
          )}

          <button type="submit" className="atlas-link loc-workbench__submit">
            {ui.calculateBtn}
          </button>

          <p className="loc-privacy-note">
            <Lock size={13} aria-hidden="true" />
            <span>{ui.privacyLine}</span>
          </p>
        </form>

        <div className="loc-workbench__results">
          <div className="loc-status-pill">
            {isSample ? ui.sampleBadge : ui.personalBadge}
          </div>

          {effectiveMode !== 'compare' ? (
            <>
              <div className="loc-focus-bar" role="group" aria-label={ui.focusLabel}>
                {FOCUS_TABS[lang].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={focus === tab.id}
                    className={`loc-pill loc-pill--sm ${focus === tab.id ? 'loc-pill--active' : ''}`}
                    onClick={() => setFocus(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="loc-table-wrap">
                <table className="loc-table">
                  <thead>
                    <tr>
                      <th>{ui.colCity}</th>
                      <th>{ui.colLine}</th>
                      <th>{ui.colDist}</th>
                      <th className="num">{ui.colScore}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computed.top5.map((row, idx) => {
                      const leadInf = row.influences[0] ?? row.closestLine;
                      return (
                        <tr key={row.city.id}>
                          <td>
                            <span className="loc-rank mono">0{idx + 1}</span>{' '}
                            <strong>{row.city.name}</strong>,{' '}
                            <span className="loc-muted">{row.city.country}</span>
                          </td>
                          <td>
                            {leadInf
                              ? `${planets[leadInf.planet]} ${leadInf.angle}`
                              : '—'}
                          </td>
                          <td className="mono">
                            {leadInf ? `${Math.round(leadInf.distanceKm)} km` : '—'}
                          </td>
                          <td className="num mono">
                            <strong>{Math.round(scoreForFocus(row))}</strong>/100
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : computed.samePair || !computed.comparison ? (
            <p className="loc-form-error" role="alert">
              {ui.errPairSame}
            </p>
          ) : (
            <>
              <h4 className="loc-subhead">{ui.compareAxesHeading}</h4>
              <div className="loc-table-wrap">
                <table className="loc-table">
                  <thead>
                    <tr>
                      <th>A · {cityA.name}</th>
                      <th>{ui.focusLabel}</th>
                      <th>B · {cityB.name}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {COMPARE_AXES[lang].map(({ key, label }) => {
                      const valA = computed.comparison!.left.scores[key];
                      const valB = computed.comparison!.right.scores[key];
                      const diff = valA - valB;
                      return (
                        <tr key={key}>
                          <td className={diff > 0 ? 'loc-lead-val mono' : 'mono'}>
                            <strong>{valA}</strong>/100
                          </td>
                          <td>
                            <strong>{label}</strong>{' '}
                            <span className="loc-muted mono">
                              ({diff === 0 ? ui.evenLabel : `${diff > 0 ? '+' : '−'}${Math.abs(diff)}`})
                            </span>
                          </td>
                          <td className={diff < 0 ? 'loc-lead-val mono' : 'mono'}>
                            <strong>{valB}</strong>/100
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <h4 className="loc-subhead">{ui.nearestHeading}</h4>
              <div className="loc-table-wrap">
                <table className="loc-table">
                  <thead>
                    <tr>
                      <th>A · {cityA.name}</th>
                      <th>{ui.planetCol}</th>
                      <th>B · {cityB.name}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CORE.map((planet, idx) => {
                      const leftLine = computed.comparison!.left.nearest[idx];
                      const rightLine = computed.comparison!.right.nearest[idx];
                      return (
                        <tr key={planet}>
                          <td className={`mono ${leftLine.km <= 350 ? 'loc-in-orb' : ''}`}>
                            {Math.round(leftLine.km)} km ({leftLine.angle})
                          </td>
                          <td>
                            <strong>{planets[planet]}</strong>
                          </td>
                          <td className={`mono ${rightLine.km <= 350 ? 'loc-in-orb' : ''}`}>
                            {Math.round(rightLine.km)} km ({rightLine.angle})
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="loc-workbench__actions-row">
            <button
              type="button"
              className="sample-link"
              onClick={() => setShowDossier((prev) => !prev)}
            >
              {showDossier ? ui.dossierToggleHide : ui.dossierToggleOpen}
            </button>
            {mode === 'quick-home' ? (
              <a
                className="loc-inline-link"
                href={
                  quickTab === 'compare'
                    ? lang === 'es'
                      ? '/es/comparar-ciudades/'
                      : '/pt/comparar-cidades/'
                    : lang === 'es'
                      ? '/es/donde-vivir-astrologia/'
                      : '/pt/melhores-cidades-astrologia/'
                }
                hrefLang={lang === 'pt' ? 'pt-BR' : 'es'}
              >
                {quickTab === 'compare' ? ui.quickSwitchCompare : ui.quickSwitchRank} →
              </a>
            ) : (
              <a className="loc-inline-link" href="/?intent=fresh-start" hrefLang="en">
                {ui.goGlobeLabel} →
              </a>
            )}
          </div>
        </div>
      </div>

      {showDossier && (
        <div className="loc-dossier-wrap">
          <AiRelocationDossierPanel
            payload={computed.dossierPayload}
            locale={aiLocale}
            contextLabel={isSample ? sample.label : `${submittedBirth.city}, ${submittedBirth.country}`}
            onChangeFocus={setFocus}
            headingId={`loc-ai-dossier-${lang}-${mode}`}
          />
        </div>
      )}
    </div>
  );
}
