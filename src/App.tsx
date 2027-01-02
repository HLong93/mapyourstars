import {useBilling, refreshBilling} from './billing';
import {saveDraft, updateDraft, forgetDraft} from './lib/handoff';
import { parseRoute, planetFilter, TOOL_SLUG_SET } from './lib/appRoute';
import { CITY_GUIDE_ROUTES } from './data/cityGuideRoutes';
import { SCENARIO_ROUTES } from './data/scenarioRoutes';
import { ANGLE_ROUTES } from './data/angleRoutes';
import { getCityPairSlugByPath, getWhitelistedPairQuery } from './data/cityPairRoutes';
import {loadEdition, validBirth, type EditionDraft} from './lib/edition';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { preload } from 'react-dom';
import { CalendarClock, Clock, RotateCcw, X } from 'lucide-react';
import {
  finishAtlasTask,
  finishJob,
  isScopedNoTelemetryRoute,
  pageView,
  startAtlasTask,
} from './lib/siteEvents';
import type {
  Angle,
  BirthInput,
  CityLocation,
  CityScoreResult,
  DeltaMinutes,
  Dimension,
  Planet,
} from './engine/types';
import {
  DIMENSIONS,
  compareCities,
  computeBirthdayCities,
  computeCautionCities,
  computeChartSignature,
  computeLocalSpaceLines,
  computeParanCrossings,
  computePersonalTransits,
  computePlanetaryLines,
  computeRelocatedChart,
  computeRelocatedDiff,
  computeSolarReturnUtc,
  computeSolarTerminator,
  computeTimeSensitivity,
  computeTimingHighlights,
  computeTransitLines,
  findParansForLatitude,
  formatUtcOffset,
  haversineKm,
  localToUtc,
  scoreCities,
  scoreCity,
  scoreCouples,
} from './engine';
import {
  loadSavedUnlock,
  saveUnlockState,
  type DossierTierId,
} from './lib/checkout';
import { CELEBRITY_PRESETS } from './data/celebrityPresets';
import { LIFE_LENS_PRESETS, type ChapterIntentId, type LifeLensId } from './data/lenses';
import { ArrivalGlobeBackdrop } from './components/ArrivalGlobeBackdrop';
import type {
  AtlasProjection,
  JourneyArc,
  LifeMapPin,
  MapFocusCommand,
} from './components/CelestialGlobe';
import {
  TopBar,
  type AppRoute,
  type AtlasMode,
  type GlobeStyle,
  type StudioTheme,
} from './components/TopBar';
import { ArrivalHero } from './components/ArrivalHero';
import type {
  CompanionProfile,
  ContinentFilter,
  DossierTab,
  FocusDimension,
  FolioDetail,
  GroupCityResult,
  LifeMapEntry,
} from './components/PlaceDossier';
import {
  BirthplaceSearch,
  formatCoordinate,
  type SelectedBirthplace,
} from './components/BirthplaceSearch';
import type { PosterEdition } from './components/PosterExportModal';
import { buildSafeDefaultCardTitle } from './components/posterPrivacy';
import { buildSafeDossierPayload } from './lib/aiDossier';
import { captureModalReturnFocus } from './lib/useModalDialog';
import {
  isAudioEnabled,
  playCityLock,
  playDialTick,
  playGlobeSpin,
  playLensSwitch,
  playRevealChord,
  toggleAudio,
} from './lib/observatoryAudio';

const CelestialGlobe = lazy(() => {
  const globe = import('./components/CelestialGlobe');
  // Start the maps alongside Three.js, after the form's critical resources.
  // Match the anonymous requests made by Three's TextureLoader.
  const clouds = window.innerWidth < 768 ? 'clouds-mobile' : 'clouds';
  for (const name of ['water', 'night', 'topology', clouds]) {
    preload('/textures/earth-' + name + '.webp', {
      as: 'image', crossOrigin: 'anonymous', fetchPriority: 'low',
    });
  }
  return globe.then((m) => ({ default: m.CelestialGlobe }));
});

function studioLoadFailed(error: unknown): never {
  finishAtlasTask('studio_load');
  throw error;
}
// Fetch results only after form interaction. The lazy components own error reporting.
function prepareStudio() {
  void import('./components/CelestialGlobe').catch(() => {});
  void loadRelocationCities().catch(() => {});
  void import('./components/StudioHUD').catch(() => {});
  void import('./components/PlaceDossier').catch(() => {});
}

const StudioHUD = lazy(() =>
  import('./components/StudioHUD').then((m) => ({ default: m.StudioHUD })).catch(studioLoadFailed),
);
const PlaceDossier = lazy(() =>
  import('./components/PlaceDossier').then((m) => ({ default: m.PlaceDossier })).catch(studioLoadFailed),
);
const PosterExportModal = lazy(() =>
  import('./components/PosterExportModal').then((m) => ({ default: m.PosterExportModal })),
);
const UnlockModal = lazy(() =>
  import('./components/UnlockModal').then((m) => ({ default: m.UnlockModal })),
);
const MonographReader = lazy(() => import('./components/MonographReader'));
const AiRelocationDossierModal = lazy(() =>
  import('./components/AiRelocationDossier').then((m) => ({
    default: m.AiRelocationDossierModal,
  })),
);
const BirthdayMapPanel = lazy(() => import('./components/BirthdayMapPanel'));
const GroupTripModal = lazy(() => import('./components/GroupTripModal'));
const HowToReadPage = lazy(() => import('./pages/HowToReadPage'));
const AnglesExplainedPage = lazy(() => import('./pages/AnglesExplainedPage'));
const HoneymoonAstrocartographyPage = lazy(
  () => import('./pages/HoneymoonAstrocartographyPage'),
);
const GroupTripPlannerPage = lazy(
  () => import('./pages/GroupTripPlannerPage'),
);
const HelpPage = lazy(() => import('./pages/ReadingPages').then(m => ({ default: m.HelpPage })));
const DigitalNomadsPage = lazy(() => import('./pages/ReadingPages').then(m => ({ default: m.DigitalNomadsPage })));
const SampleReportPage = lazy(() => import('./pages/SampleReportPage'));
const MethodologyPage = lazy(() => import('./pages/MethodologyPage'));
const AstroComparisonPage = lazy(() => import('./pages/AstroComparisonPage'));
const AstroSeekComparisonPage = lazy(() => import('./pages/AstroSeekComparisonPage'));
const LinesHubPage = lazy(() => import('./pages/LinesHubPage'));
const PlanetLineGuidePage = lazy(() => import('./pages/PlanetLineGuidePage'));
const CityGuidePage = lazy(() => import('./pages/CityGuidePage'));
const ScenarioGuidePage = lazy(() => import('./pages/ScenarioGuidePage'));
const AngleGuidePage = lazy(() => import('./pages/AngleGuidePage'));
const ToolLandingPage = lazy(() => import('./pages/ToolLandingPage'));
const CompareCitiesPage = lazy(() => import('./pages/CompareCitiesPage'));
const CityPairPage = lazy(() => import('./pages/CityPairPage'));
const CelebritiesHubPage = lazy(() => import('./pages/CelebritiesHubPage'));
const CelebrityStoryPage = lazy(() => import('./pages/CelebrityStoryPage'));

let cachedRelocationCities: CityLocation[] | null = null;
let relocationCitiesPromise: Promise<CityLocation[]> | null = null;
function loadRelocationCities(): Promise<CityLocation[]> {
  if (cachedRelocationCities) return Promise.resolve(cachedRelocationCities);
  if (!relocationCitiesPromise) {
    relocationCitiesPromise = import('./data/relocationCities.json').then((m) => {
      cachedRelocationCities = (m.default ?? m) as unknown as CityLocation[];
      return cachedRelocationCities;
    });
  }
  return relocationCitiesPromise;
}

const DEFAULT_PRESET = CELEBRITY_PRESETS[0]; // Taylor Swift (post-1970, clean first load)
const DEFAULT_COMPANION_PRESET = CELEBRITY_PRESETS[3] ?? CELEBRITY_PRESETS[1];
const TRANSIT_2027_DATE = new Date('2027-06-15T12:00:00Z');
const LIFEMAP_STORAGE_KEY = 'mapyourstars_lifemap_v2';
const GLOBE_STYLE_STORAGE_KEY = 'mapyourstars_globe_style_v4';
const THEME_STORAGE_KEY = 'mapyourstars_theme_v3';

const GROUP_COLORS = ['#82BFC6', '#D48A9A', '#9A8CC9'];

function presetToBirthInput(preset: (typeof CELEBRITY_PRESETS)[number]): BirthInput {
  return {
    birthDate: preset.birthDate,
    birthTime: preset.birthTime,
    tz: preset.tz,
    lat: preset.lat,
    lon: preset.lon,
    city: preset.city,
    country: preset.country,
  };
}

function shiftLocalTimeLabel(baseTime: string, offsetMinutes: number): string {
  const [hStr, mStr] = baseTime.split(':');
  const baseMin = (Number(hStr) || 0) * 60 + (Number(mStr) || 0);
  const total = baseMin + offsetMinutes;
  const dayShift = Math.floor(total / 1440);
  const wrapped = ((total % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  if (dayShift > 0) return `${hh}:${mm} +${dayShift}d`;
  if (dayShift < 0) return `${hh}:${mm} ${dayShift}d`;
  return `${hh}:${mm}`;
}

function loadSavedLifeMap(): LifeMapEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LIFEMAP_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is LifeMapEntry =>
        x &&
        typeof x.id === 'string' &&
        typeof x.name === 'string' &&
        typeof x.lat === 'number' &&
        typeof x.lon === 'number',
    );
  } catch {
    return [];
  }
}

function loadSavedGlobeStyle(): GlobeStyle {
  if (typeof window === 'undefined') return 'cosmos';
  try {
    const raw = window.localStorage.getItem(GLOBE_STYLE_STORAGE_KEY);
    if (raw === 'cosmos' || raw === 'orbit' || raw === 'atelier') return raw;
    const legacy = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (legacy === 'parchment') return 'atelier';
  } catch {
    // ignore storage failures
  }
  return 'cosmos';
}

function toInitials(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface SyncTravelerCompact {
  l: string;
  d: string;
  t: string;
  z: string;
  la?: number;
  lo?: number;
  c?: string;
}

function encodeSyncFragment(travelers: SyncTravelerCompact[]): string {
  const json = JSON.stringify({ v: 2, p: travelers });
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeSyncFragment(hash: string): SyncTravelerCompact[] | null {
  const match = hash.match(/sync=([A-Za-z0-9_-]+)/);
  if (!match) return null;
  try {
    const b64 = match[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      v?: number;
      p?: SyncTravelerCompact[];
    };
    if (!parsed || !Array.isArray(parsed.p) || parsed.p.length < 2) return null;
    return parsed.p.slice(0, 4).filter((t) => t && t.d && t.t && t.z);
  } catch {
    return null;
  }
}

export function App({ initialRoute }: { initialRoute?: AppRoute } = {}) {
  const [route, setRoute] = useState<AppRoute | null>(() =>
    initialRoute ?? (typeof window !== 'undefined' ? parseRoute(window.location.pathname) : '/'),
  );
  const cityGuideRoute = CITY_GUIDE_ROUTES.find(g => g.path === route);
  const scenarioGuide = SCENARIO_ROUTES.find(guide => guide.path === route);
  const angleGuide = ANGLE_ROUTES.find(guide => guide.path === route);
  const [globeStyle, setGlobeStyle] = useState<GlobeStyle>(loadSavedGlobeStyle);
  const lastDarkStyleRef = useRef<'cosmos' | 'orbit'>(
    globeStyle === 'orbit' ? 'orbit' : 'cosmos',
  );
  const theme: StudioTheme = globeStyle === 'atelier' ? 'parchment' : 'nocturne';
  const [audioOn, setAudioOn] = useState<boolean>(() => isAudioEnabled());

  // Single persistent 3D Earth across Stage A ('arrival') -> Stage B ('studio')
  const [draft] = useState(loadEdition);
  const [remember, setRemember] = useState(!!draft);
  const [monographOpen, setMonographOpen] = useState(false);
  const [profile, setProfile] = useState(draft?.profile ?? 0);
  const [atlasMode, setAtlasMode] = useState<AtlasMode>(draft ? 'studio' : 'arrival');
  const [arrivalMounted, setArrivalMounted] = useState(true);
  const [globeHydrated, setGlobeHydrated] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth >= 768 ||
      Boolean(draft) ||
      Boolean(window.location.search) ||
      Boolean(window.location.hash)
    );
  });
  const [relocationCities, setRelocationCities] = useState<CityLocation[]>(
    () => cachedRelocationCities ?? [],
  );
  const [projection, setProjection] = useState<AtlasProjection>('globe');

  useEffect(() => {
    if (atlasMode === 'studio') setGlobeHydrated(true);
  }, [atlasMode]);

  useEffect(() => {
    if (globeHydrated || typeof window === 'undefined') return;
    const onResize = () => {
      if (window.innerWidth >= 768) setGlobeHydrated(true);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [globeHydrated]);

  // Primary Birth Chart (Clean blank self-owned form on arrival; ambient preset powers globe backdrop until user submits)
  const [activePresetId, setActivePresetId] = useState<string | null>(draft?.activePresetId ?? null);
  const [birthInput, setBirthInput] = useState<BirthInput>(() => draft?.birthInput ?? ({
    birthDate: '',
    birthTime: '',
    tz: 'UTC',
    city: '',
    country: '',
  }));
  const [selectedIntent, setSelectedIntent] = useState<ChapterIntentId | null>(null);
  const [initialPastCityPrompt, setInitialPastCityPrompt] = useState(false);
  const [preferEarlierDst, setPreferEarlierDst] = useState(draft?.preferEarlierDst ?? true);
  const [editPopoverOpen, setEditPopoverOpen] = useState(false);

  const [companions, setCompanions] = useState<CompanionProfile[]>(() => draft?.companions.length ? draft.companions : [
    {
      id: 'comp-1',
      label: DEFAULT_COMPANION_PRESET.name,
      birthInput: presetToBirthInput(DEFAULT_COMPANION_PRESET),
    },
  ]);
  // The reader's profile is independent from the Together globe overlay.
  const readerCompanions = useMemo(() => companions.filter(c => validBirth(c.birthInput) &&
    !(c.id === 'comp-1' && c.label === DEFAULT_COMPANION_PRESET.name &&
      c.birthInput.birthDate === DEFAULT_COMPANION_PRESET.birthDate &&
      c.birthInput.birthTime === DEFAULT_COMPANION_PRESET.birthTime &&
      c.birthInput.city === DEFAULT_COMPANION_PRESET.city)), [companions]);
  const billing = useBilling();
  const capacity = billing.access.includes('circle') ? 5 : billing.access.includes('couples') ? 2 : 1;
  const activeIndex = profile < capacity && profile <= readerCompanions.length ? profile : 0;
  const readerProfile = monographOpen && activeIndex > 0 ? readerCompanions[activeIndex-1] : null;
  const canReadBirth = useMemo(() => validBirth(birthInput), [birthInput]);
  const hasPersonalBirthInput = Boolean(
    birthInput.birthDate && birthInput.birthTime && birthInput.city,
  );
  const effectiveBirthInput: BirthInput = useMemo(
    () => readerProfile?.birthInput ?? (hasPersonalBirthInput ? birthInput : presetToBirthInput(DEFAULT_PRESET)),
    [hasPersonalBirthInput, birthInput, readerProfile],
  );

  // Life Lens & Custom Planet/Angle Visibility (DEFAULT: Best Fit / Highlights)
  const defaultLens = LIFE_LENS_PRESETS[0];
  const [activeLensId, setActiveLensId] = useState<LifeLensId | 'custom'>('highlights');
  const [visiblePlanets, setVisiblePlanets] = useState<Set<Planet>>(
    () => new Set(defaultLens.planets),
  );
  const [visibleAngles, setVisibleAngles] = useState<Set<Angle>>(
    () => new Set(defaultLens.angles),
  );

  // 60 FPS Decoupled Horological Time Scrubber:
  // live `timeOffsetMinutes` drives CelestialGlobe curves & terminator immediately;
  // `settledTimeOffset` debounces 120ms so 291-city scoring, parans, signature & Right Folio
  // perform ZERO heavy recomputes mid-drag!
  const [timeOffsetMinutes, setTimeOffsetMinutes] = useState(0);
  const [settledTimeOffset, setSettledTimeOffset] = useState(0);

  useEffect(() => {
    if (timeOffsetMinutes === settledTimeOffset) return;
    const timer = window.setTimeout(() => {
      setSettledTimeOffset(timeOffsetMinutes);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [timeOffsetMinutes, settledTimeOffset]);
  const [sweep24h, setSweep24h] = useState(false);
  const [deltaMinutes, setDeltaMinutes] = useState<DeltaMinutes>(draft?.deltaMinutes ?? 0);
  const [showTerminator, setShowTerminator] = useState(true);
  const [showParans, setShowParans] = useState(false);
  const [showLocalSpace, setShowLocalSpace] = useState(false);
  const [showTransits, setShowTransits] = useState(false);
  const [showSensitivityBands, setShowSensitivityBands] = useState(false);

  // Unified Right Folio (4 Clean Tabs + Slide-In Reading Detail Surface)
  const [dossierOpen, setDossierOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [dossierTab, setDossierTab] = useState<DossierTab>('destinies');
  const [folioDetail, setFolioDetail] = useState<FolioDetail | null>(null);
  const [continentFilter, setContinentFilter] = useState<ContinentFilter>('All');
  const [focusDim, setFocusDim] = useState<FocusDimension>('Overall');

  // Active Place, Coordinate Pin, Line Selection, Spin & Compare State
  const [activePlaceCity, setActivePlaceCity] = useState<CityLocation | null>(null);
  const [clickedPin, setClickedPin] = useState<{
    lat: number;
    lon: number;
    label?: string;
  } | null>(null);
  const [inspectedLineId, setInspectedLineId] = useState<string | null>(null);
  const [focusCommand, setFocusCommand] = useState<MapFocusCommand | null>(null);
  const [spinNonce, setSpinNonce] = useState(0);
  const [spinTarget, setSpinTarget] = useState<{
    lat: number;
    lon: number;
    label?: string;
  } | null>(null);

  const [compareCityAId, setCompareCityAId] = useState<string | null>(null);
  const [compareCityBId, setCompareCityBId] = useState<string | null>(null);

  // My Life Map (persisted in localStorage)
  const [lifeMapEntries, setLifeMapEntries] = useState<LifeMapEntry[]>(loadSavedLifeMap);

  // Together Mode (2-4 Travelers + #sync= URL fragment)
  const [showTogetherLines, setShowTogetherLines] = useState(true);
  const [importedSyncNotice, setImportedSyncNotice] = useState<string | null>(null);

  // Modals (Collectible Posters + Unlock Monograph Dossier + 30-Page Monograph + Birthday Map + Group Trip)
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [posterInitialEdition, setPosterInitialEdition] = useState<PosterEdition>('nocturne');
  const [posterInitialCityId, setPosterInitialCityId] = useState<string | null>(null);
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockInitialTier, setUnlockInitialTier] = useState<DossierTierId>('personal');
  const initialSavedUnlock = useMemo(() => import.meta.env.DEV ? loadSavedUnlock() : null, []);
  const [isDemoUnlocked, setIsDemoUnlocked] = useState<boolean>(
    () => initialSavedUnlock?.unlocked ?? false,
  );
  const [unlockedTier, setUnlockedTier] = useState<DossierTierId | null>(
    () => initialSavedUnlock?.tier ?? null,
  );
  const [hasBirthdayAddon, setHasBirthdayAddon] = useState<boolean>(
    () => initialSavedUnlock?.birthdayAddon ?? false,
  );
  const openedPurchase = useRef(false);
  useEffect(() => {
    if (billing.phase !== 'loaded') return;
    const tier = (['circle','couples','personal'] as const).find(t => billing.access.includes(t));
    setIsDemoUnlocked(Boolean(tier));
    setUnlockedTier(tier ?? null);
    setHasBirthdayAddon(billing.grants.some(g => g.endsWith('_birthday')));
    if (route !== '/compare-cities' && tier && canReadBirth && !openedPurchase.current && (draft || billing.receiptStatus === 'confirmed')) {
      openedPurchase.current = true;
      modalReturnFocusRef.current = null;
      setAiDossierOpen(false);
      setUnlockModalOpen(false);
      setPosterModalOpen(false);
      setGroupTripModalOpen(false);
      setEditPopoverOpen(false);
      setBirthdayPanelOpen(false);
      setMonographInitialChapter(0);
      setMonographOpen(true);
    }
  }, [billing, draft, canReadBirth, route]);
  const [monographInitialChapter, setMonographInitialChapter] = useState<number>(0);
  const [birthdayPanelOpen, setBirthdayPanelOpen] = useState(false);
  const [birthdayYear, setBirthdayYear] = useState<number>(draft?.birthdayYear ?? 2027);
  const [birthdayFocus, setBirthdayFocus] = useState<
    'overall' | 'love' | 'career' | 'abundance' | 'peace'
  >(draft?.birthdayFocus ?? 'overall');
  const handoff = useMemo<EditionDraft>(() => ({
    birthInput, activePresetId, preferEarlierDst, birthdayYear, birthdayFocus, deltaMinutes,
    companions:readerCompanions, profile:activeIndex,
  }), [birthInput, activePresetId, preferEarlierDst, birthdayYear, birthdayFocus, deltaMinutes, readerCompanions, activeIndex]);
  useEffect(() => {
    if (remember && canReadBirth && billing.access.length) {
      try { if (!updateDraft(handoff)) setRemember(false); } catch { setRemember(false); }
    }
  }, [remember, handoff, canReadBirth, billing.access.length]);
  const clearDetails = () => {
    forgetDraft();
    setRemember(false);
    setProfile(0);
    modalReturnFocusRef.current = null;
    setMonographOpen(false);
    setActivePresetId(null);
    setBirthInput({birthDate:'', birthTime:'', tz:'UTC', city:'', country:''});
    setCompanions([{id:'comp-1',label:DEFAULT_COMPANION_PRESET.name, birthInput:presetToBirthInput(DEFAULT_COMPANION_PRESET)}]);
    setAtlasMode('arrival');
    setEditPopoverOpen(false);
    setImportedSyncNotice(null);
    setTimeOffsetMinutes(0);
    setSettledTimeOffset(0);
  };
  const [showingSolarLinesOnGlobe, setShowingSolarLinesOnGlobe] = useState(false);
  const [groupTripModalOpen, setGroupTripModalOpen] = useState(false);
  const [aiDossierOpen, setAiDossierOpen] = useState(false);
  const modalReturnFocusRef = useRef<HTMLElement | null>(null);

  const editPopoverRef = useRef<HTMLDivElement>(null);
  const lastTickRef = useRef<number>(0);

  // Smooth dissolve unmount for Arrival overlay once transitioned into Studio
  useEffect(() => {
    if (atlasMode === 'arrival') {
      setArrivalMounted(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setArrivalMounted(false);
    }, 390);
    return () => window.clearTimeout(timer);
  }, [atlasMode]);

  // Apply the loaded style on mount, but don't write defaults or re-save loaded data.
  const previousStyle = useRef(globeStyle);
  const previousLifeMap = useRef(lifeMapEntries);
  useEffect(() => {
    if (globeStyle === 'cosmos' || globeStyle === 'orbit') {
      lastDarkStyleRef.current = globeStyle;
    }
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'parchment' ? '#F4ECE0' : '#050914');
    }
    if (previousStyle.current === globeStyle) return;
    previousStyle.current = globeStyle;
    try {
      window.localStorage.setItem(GLOBE_STYLE_STORAGE_KEY, globeStyle);
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [globeStyle, theme]);

  // Persist Life Map entries only after an edit, including removing the last one.
  useEffect(() => {
    if (previousLifeMap.current === lifeMapEntries) return;
    previousLifeMap.current = lifeMapEntries;
    try {
      window.localStorage.setItem(LIFEMAP_STORAGE_KEY, JSON.stringify(lifeMapEntries));
    } catch {
      // ignore
    }
  }, [lifeMapEntries]);

  // Decode client-only #sync=... invite fragment on mount
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.hash) return;
    const decoded = decodeSyncFragment(window.location.hash);
    if (!decoded || decoded.length < 2) return;

    const [first, ...rest] = decoded;
    setActivePresetId(null);
    setBirthInput({
      birthDate: first.d,
      birthTime: first.t,
      tz: first.z,
      lat: first.la ?? 40.7128,
      lon: first.lo ?? -74.006,
      city: first.c || first.l || 'Traveler 1',
      country: '',
    });
    setCompanions(
      rest.map((item, idx) => ({
        id: `sync-comp-${idx + 1}`,
        label: item.l || `Traveler ${idx + 2}`,
        birthInput: {
          birthDate: item.d,
          birthTime: item.t,
          tz: item.z,
          lat: item.la ?? 51.5074,
          lon: item.lo ?? -0.1278,
          city: item.c || `City ${idx + 2}`,
          country: '',
        },
      })),
    );
    setAtlasMode('studio');
    setArrivalMounted(false);
    setDossierOpen(true);
    setDossierTab('together');
    setFolioDetail(null);
    setShowTogetherLines(true);
    setImportedSyncNotice(
      `Loaded ${decoded.length}-traveler shared map locally from your #sync link.`,
    );
  }, []);

  // Decode client-only #trip=... or #gift=... invite fragments lazily on mount
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.hash) return;
    const hash = window.location.hash;
    if (!hash.includes('trip=') && !hash.includes('gift=')) return;
    void import('./components/GroupTripModal').then((mod) => {
      if (hash.includes('trip=')) {
        const tripPayload = mod.decodeGroupTripHash(hash);
        if (tripPayload && tripPayload.p.length > 0) {
          const [first, ...rest] = tripPayload.p;
          setActivePresetId(null);
          setBirthInput({
            birthDate: first.d,
            birthTime: first.t,
            tz: first.z,
            lat: first.la ?? 40.7128,
            lon: first.lo ?? -74.006,
            city: first.c || first.l || 'Traveler 1',
            country: '',
          });
          if (rest.length > 0) {
            setCompanions(
              rest.slice(0, 5).map((item, idx) => ({
                id: `trip-comp-${idx + 1}`,
                label: item.l || `Traveler ${idx + 2}`,
                birthInput: {
                  birthDate: item.d,
                  birthTime: item.t,
                  tz: item.z,
                  lat: item.la ?? 51.5074,
                  lon: item.lo ?? -0.1278,
                  city: item.c || `City ${idx + 2}`,
                  country: '',
                },
              })),
            );
          }
          setAtlasMode('studio');
          setArrivalMounted(false);
          modalReturnFocusRef.current = null;
          setAiDossierOpen(false);
          setMonographOpen(false);
          setUnlockModalOpen(false);
          setPosterModalOpen(false);
          setEditPopoverOpen(false);
          setBirthdayPanelOpen(false);
          setGroupTripModalOpen(true);
          setImportedSyncNotice(
            `Loaded ${tripPayload.p.length}-traveler group trip locally from your invite link.`,
          );
        }
      } else if (hash.includes('gift=')) {
        const gift = mod.decodeGiftHash(hash);
        if (gift) {
          setImportedSyncNotice(
            'Gift dedication from ' + (gift.from || 'a friend') + (gift.note ? ' — ' + gift.note : '') +
            '. Ask the sender for your printed or PDF monograph. Purchases stay in the original browser.',
          );
        }
      }
    });
  }, []);

  // Deep-link URL query params from SEO guides & tool pages (?planet=Venus, ?lens=love, ?mode=birthday, ?preset=taylor-swift, ?intent=past-city, ?tab=together)
  const applyQueryParams = useCallback((search: string) => {
    if (!search) return;
    const params = new URLSearchParams(search);
    const filter = planetFilter(params);
    const lensParam = params.get('lens') as LifeLensId | null;
    const modeParam = params.get('mode');
    const presetParam = params.get('preset');
    const intentParam = params.get('intent') as ChapterIntentId | null;
    const tabParam = params.get('tab');

    let shouldEnterStudio = false;
    const rawCityParam = params.get('city')?.trim().toLowerCase() ?? '';
    const cityParam = /^[a-z0-9-]+$/.test(rawCityParam) ? rawCityParam : null;
    if (cityParam) {
      const applyCity = (cities: CityLocation[]) => {
        const city = cities.find(c => c.id === cityParam);
        if (!city) return;
        setProjection('globe');
        setActivePlaceCity(city);
        setClickedPin(null);
        setDossierOpen(false);
        setFocusCommand({ nonce: Date.now(), kind: 'point', lat: city.lat, lon: city.lon, zoom: 4.1 });
        setAtlasMode('studio');
        setArrivalMounted(false);
      };
      if (cachedRelocationCities) {
        applyCity(cachedRelocationCities);
      } else {
        void loadRelocationCities().then((cities) => {
          setRelocationCities(cities);
          applyCity(cities);
        });
      }
      if (CITY_GUIDE_ROUTES.some(g => g.id === cityParam)) {
        shouldEnterStudio = true;
      }
    }

    if (presetParam) {
      const preset = CELEBRITY_PRESETS.find((p) => p.id === presetParam);
      if (preset) {
        setActivePresetId(preset.id);
        setBirthInput(presetToBirthInput(preset));
        shouldEnterStudio = true;
      }
    }

    if (filter) {
      setActiveLensId('custom');
      setVisiblePlanets(new Set([filter.planet]));
      setVisibleAngles(new Set(filter.angles));
      if (filter.angles.length === 1) {
        setProjection('globe');
        setInspectedLineId(null);
        setShowTransits(false);
        setShowingSolarLinesOnGlobe(false);
      }
      shouldEnterStudio = true;
    } else if (lensParam) {
      const found = LIFE_LENS_PRESETS.find((l) => l.id === lensParam);
      if (found) {
        setActiveLensId(found.id);
        setVisiblePlanets(new Set(found.planets));
        setVisibleAngles(new Set(found.angles));
        shouldEnterStudio = true;
      }
    }

    if (
      intentParam &&
      (intentParam === 'fresh-start' ||
        intentParam === 'love' ||
        intentParam === 'career' ||
        intentParam === 'abundance' ||
        intentParam === 'past-city')
    ) {
      setSelectedIntent(intentParam);
      if (intentParam === 'past-city') setInitialPastCityPrompt(true);
    }

    if (modeParam === 'birthday') {
      setBirthdayPanelOpen(true);
      shouldEnterStudio = true;
    }

    if (modeParam === 'ai-dossier') {
      setAiDossierOpen(true);
      shouldEnterStudio = true;
    }

    if (tabParam === 'together') {
      setDossierTab('together');
      setDossierOpen(true);
      setShowTogetherLines(true);
      shouldEnterStudio = true;
    }

    if (shouldEnterStudio) {
      setAtlasMode('studio');
      setArrivalMounted(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.search) return;
    applyQueryParams(window.location.search);
  }, [applyQueryParams]);

  // Browser history navigation sync
  useEffect(() => {
    const onPopState = () => {
      const next = parseRoute(window.location.pathname);
      if (next) setRoute(next);
      const params = new URLSearchParams(window.location.search);
      if (next === '/' && (params.has('planet') || params.has('city') || params.has('mode') || params.has('tab'))) {
        applyQueryParams(window.location.search);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyQueryParams]);

  useEffect(() => {
    if (!route) return;
    pageView(route);
    const expected = route === '/' ? '/' : route + '/';
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    // First paint already has the correct head from the static export.
    if (!import.meta.env.DEV && canonical && new URL(canonical.href).pathname === expected) return;
    let current = true;
    void import('./seo/updatePageMeta').then(({ updatePageMeta }) => {
      if (current) updatePageMeta(route);
    });
    return () => { current = false; };
  }, [route]);

  // Close Edit Birth Record popover on Escape or outside click
  useEffect(() => {
    if (!editPopoverOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditPopoverOpen(false);
    };
    const onOutside = (e: MouseEvent) => {
      if (editPopoverRef.current && !editPopoverRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement | null;
        if (target?.closest('.birth-signature')) return;
        setEditPopoverOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [editPopoverOpen]);

  const navigate = useCallback(
    (nextTarget: string) => {
      const parsed = parseRoute(nextTarget);
      if (!parsed || nextTarget.includes('#')) {
        if (nextTarget.startsWith('/') && !nextTarget.startsWith('//')) {
          window.location.assign(nextTarget);
        }
        return false;
      }
      const queryIndex = nextTarget.indexOf('?');
      const search = queryIndex < 0 ? '' : nextTarget.slice(queryIndex);
      const publicPath = parsed === '/' ? parsed : parsed + '/';
      const fullUrl = publicPath + search;
      // Isolate the calculator and scoped comparison/sample routes from inherited third-party
      // analytics scripts, and restore normal site consent handling when navigating out.
      // Forward only a whitelisted ?pair= slug when entering /compare-cities/ so unverified params never pass.
      const currentParsed = parseRoute(window.location.pathname);
      const comparing = parsed === '/compare-cities';
      if (comparing !== (currentParsed === '/compare-cities')) {
        const compareTarget = publicPath + getWhitelistedPairQuery(search);
        window.location.assign(comparing ? compareTarget : fullUrl);
        return true;
      }
      const scopedNoTelemetry = isScopedNoTelemetryRoute(parsed);
      if (scopedNoTelemetry !== isScopedNoTelemetryRoute(currentParsed)) {
        window.location.assign(fullUrl);
        return true;
      }
      if (typeof window !== 'undefined' && `${window.location.pathname}${window.location.search}` !== fullUrl) {
        window.history.pushState({}, '', fullUrl);
      }
      setRoute(parsed);
      setEditPopoverOpen(false);
      if (search) applyQueryParams(search);
      if (parsed !== '/') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      return true;
    },
    [applyQueryParams],
  );

  const handleChangeGlobeStyle = useCallback((nextStyle: GlobeStyle) => {
    setGlobeStyle(nextStyle);
    playLensSwitch();
  }, []);

  const handleToggleTheme = useCallback(() => {
    setGlobeStyle((prev) => (prev === 'atelier' ? lastDarkStyleRef.current : 'atelier'));
    playLensSwitch();
  }, []);

  // 1. Primary UTC resolution & LIVE horological scrubber (60 FPS WebGL globe path)
  const { baseTimezone, timezoneFallback } = useMemo(() => {
    try {
      const baseTimezone = localToUtc(
        effectiveBirthInput.birthDate,
        effectiveBirthInput.birthTime,
        effectiveBirthInput.tz,
        {
          preferEarlierDst,
        },
      );
      return { baseTimezone, timezoneFallback: false };
    } catch {
      const fb = presetToBirthInput(DEFAULT_PRESET);
      return { baseTimezone: localToUtc(fb.birthDate, fb.birthTime, fb.tz), timezoneFallback: true };
    }
  }, [
    effectiveBirthInput.birthDate,
    effectiveBirthInput.birthTime,
    effectiveBirthInput.tz,
    preferEarlierDst,
  ]);

  // The landing globe needs the sky and its three city pins, not a full report.
  const shouldMountGlobe = route === '/' && (globeHydrated || atlasMode === 'studio');
  const inStudio = route === '/' && atlasMode === 'studio';
  const needReport = inStudio || monographOpen || unlockModalOpen;
  const needChart = shouldMountGlobe || needReport || posterModalOpen || groupTripModalOpen;
  const shouldLoadCities =
    globeHydrated ||
    inStudio ||
    needReport ||
    posterModalOpen ||
    groupTripModalOpen ||
    birthdayPanelOpen ||
    aiDossierOpen ||
    (typeof window !== 'undefined' && Boolean(window.location.search || window.location.hash));

  useEffect(() => {
    if (!shouldLoadCities || relocationCities.length > 0) return;
    let active = true;
    void loadRelocationCities().then((cities) => {
      if (active) setRelocationCities(cities);
    });
    return () => { active = false; };
  }, [shouldLoadCities, relocationCities.length]);
  const scoringUtcDate = useMemo(
    () => new Date(baseTimezone.utcDate.getTime() + (monographOpen ? 0 : settledTimeOffset) * 60_000),
    [baseTimezone.utcDate, settledTimeOffset, monographOpen],
  );
  const scoringLines = useMemo(
    () => (needChart ? computePlanetaryLines(scoringUtcDate) : []),
    [needChart, scoringUtcDate],
  );
  const liveUtcDate = useMemo(
    () => new Date(baseTimezone.utcDate.getTime() + timeOffsetMinutes * 60_000),
    [baseTimezone.utcDate, timeOffsetMinutes],
  );
  const liveLines = useMemo(
    () => (!needChart || liveUtcDate.getTime() === scoringUtcDate.getTime()
      ? scoringLines
      : computePlanetaryLines(liveUtcDate)),
    [needChart, liveUtcDate, scoringUtcDate, scoringLines],
  );
  const solarTerminator = useMemo(
    () => (needChart ? computeSolarTerminator(liveUtcDate) : null),
    [needChart, liveUtcDate],
  );
  const parans = useMemo(
    () => (needReport ? computeParanCrossings(scoringLines) : []),
    [needReport, scoringLines],
  );

  // 5. Local Space Rays
  const localSpaceRays = useMemo(() => {
    if (!showLocalSpace) return [];
    const lat = activePlaceCity?.lat ?? effectiveBirthInput.lat ?? 40.3356;
    const lon = activePlaceCity?.lon ?? effectiveBirthInput.lon ?? -75.9269;
    return computeLocalSpaceLines(liveUtcDate, lat, lon);
  }, [showLocalSpace, liveUtcDate, activePlaceCity, effectiveBirthInput.lat, effectiveBirthInput.lon]);

  const transitLines = useMemo(
    () => (needReport ? computeTransitLines(TRANSIT_2027_DATE) : []),
    [needReport],
  );

  // 7. Sensitivity Bands (also lazily computed when MonographReader opens for Chapter V audit table)
  const sensitivityResult = useMemo(() => {
    if ((!(inStudio && showSensitivityBands) && !monographOpen) || relocationCities.length === 0) return null;
    const effectiveDelta: DeltaMinutes = deltaMinutes === 0 ? 15 : deltaMinutes;
    return computeTimeSensitivity(effectiveBirthInput, relocationCities, effectiveDelta);
  }, [inStudio, showSensitivityBands, monographOpen, effectiveBirthInput, deltaMinutes, relocationCities]);

  // 7b. Relocated Solar Return ("Birthday Map") — computed lazily for BirthdayMapPanel, Monograph Ch VI, or globe overlay
  const solarReturn = useMemo(() => {
    if (!birthdayPanelOpen && !monographOpen && !showingSolarLinesOnGlobe) return null;
    try {
      return computeSolarReturnUtc(baseTimezone.utcDate, birthdayYear);
    } catch {
      return null;
    }
  }, [birthdayPanelOpen, monographOpen, showingSolarLinesOnGlobe, baseTimezone.utcDate, birthdayYear]);

  const birthdayCities = useMemo(() => {
    if (!solarReturn || relocationCities.length === 0) return [];
    return computeBirthdayCities(solarReturn, relocationCities, birthdayFocus);
  }, [solarReturn, birthdayFocus, relocationCities]);

  const natalRisingSign = useMemo(() => {
    if (!posterModalOpen) return undefined;
    if (effectiveBirthInput.lat === undefined || effectiveBirthInput.lon === undefined) {
      return undefined;
    }
    try {
      return computeRelocatedChart(
        scoringUtcDate,
        effectiveBirthInput.lat,
        effectiveBirthInput.lon,
      ).ascSign;
    } catch {
      return undefined;
    }
  }, [posterModalOpen, scoringUtcDate, effectiveBirthInput.lat, effectiveBirthInput.lon]);

  // 8. Score all 291 curated cities & apply Region + Focus filters (DEFERRED)
  // Score the default preview after its renderer exists. A filled-in form,
  // direct result link or modal must always have all scores synchronously.
  const [previewReady, setPreviewReady] = useState(false);
  const showPreviewPins = useCallback(() => {
    const run = () => setPreviewReady(true);
    const win = typeof window !== 'undefined'
      ? (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
      : null;
    if (win && typeof win.requestIdleCallback === 'function') {
      win.requestIdleCallback(run, { timeout: 600 });
    } else {
      globalThis.setTimeout(run, 150);
    }
  }, []);
  const needScores = needChart && relocationCities.length > 0 && (previewReady || hasPersonalBirthInput || needReport ||
    posterModalOpen || groupTripModalOpen);
  const allRankedCities = useMemo(
    () => (needScores ? scoreCities(scoringLines, relocationCities) : []),
    [needScores, scoringLines, relocationCities],
  );

  const filteredRankedCities = useMemo(() => {
    const subset = allRankedCities.filter((item) => {
      const c = item.city;
      if (c.tier === 'unfiltered') return false;
      if (continentFilter !== 'All' && c.continent !== continentFilter) {
        return false;
      }
      return true;
    });

    if (focusDim === 'Overall') return subset;
    return [...subset].sort(
      (a, b) =>
        b.scores[focusDim] - a.scores[focusDim] ||
        b.overallScore - a.overallScore ||
        a.city.name.localeCompare(b.city.name),
    );
  }, [allRankedCities, continentFilter, focusDim]);

  // 9. V4 Conversion Astro-Intelligence: Caution Cities (never duplicating Top 10),
  // Cosmic Signature & Spoiler-Safe 2026–2027 Timing Highlights
  const top10CityIds = useMemo(
    () => new Set(allRankedCities.slice(0, 10).map((item) => item.city.id)),
    [allRankedCities],
  );

  const cautionCities = useMemo(
    () => ((needReport || posterModalOpen) && relocationCities.length > 0
      ? computeCautionCities(scoringLines, relocationCities, 10, top10CityIds)
      : []),
    [needReport, posterModalOpen, scoringLines, top10CityIds, relocationCities],
  );

  const chartSignature = useMemo(
    () => (needReport ? computeChartSignature(scoringLines, allRankedCities, parans) : null),
    [needReport, scoringLines, allRankedCities, parans],
  );

  const personalTransits = useMemo(
    () => (inStudio || monographOpen
      ? computePersonalTransits(effectiveBirthInput, allRankedCities.slice(0, 10), 2026, 2027)
      : []),
    [inStudio, monographOpen, effectiveBirthInput, allRankedCities],
  );

  const timingHighlights = useMemo(() => {
    if (!needReport) return [];
    const eligible = isDemoUnlocked
      ? allRankedCities.slice(0, 10)
      : allRankedCities.slice(0, 3);
    return computeTimingHighlights(transitLines, eligible, effectiveBirthInput);
  }, [needReport, transitLines, allRankedCities, isDemoUnlocked, effectiveBirthInput]);

  // Only expose revealed caution city pin(s) on the globe so locked caution zones stay unspoiled
  const globeCautionPins = useMemo(() => {
    if (atlasMode !== 'studio') return [];
    const revealed = isDemoUnlocked ? cautionCities : cautionCities.slice(0, 1);
    return revealed.map((item) => ({
      city: item.city,
      label: item.city.name,
    }));
  }, [atlasMode, cautionCities, isDemoUnlocked]);

  // 10. Birthplace reading
  const birthplaceCity: CityLocation | null = useMemo(() => {
    if (effectiveBirthInput.lat === undefined || effectiveBirthInput.lon === undefined) return null;
    return {
      id: '__birthplace__',
      name: effectiveBirthInput.city || 'Birthplace',
      country: effectiveBirthInput.country || '',
      lat: effectiveBirthInput.lat,
      lon: effectiveBirthInput.lon,
      tz: effectiveBirthInput.tz,
    };
  }, [
    effectiveBirthInput.city,
    effectiveBirthInput.country,
    effectiveBirthInput.lat,
    effectiveBirthInput.lon,
    effectiveBirthInput.tz,
  ]);

  const birthplaceScore = useMemo(
    () => (inStudio && birthplaceCity ? scoreCity(scoringLines, birthplaceCity) : null),
    [inStudio, scoringLines, birthplaceCity],
  );

  // 11. Active Place Story score & Natal -> Relocated Diff
  const activePlaceScore: CityScoreResult | null = useMemo(() => {
    if (!inStudio) return null;
    const target = activePlaceCity ?? filteredRankedCities[0]?.city ?? allRankedCities[0]?.city;
    if (!target) return null;
    return scoreCity(scoringLines, target);
  }, [inStudio, activePlaceCity, filteredRankedCities, allRankedCities, scoringLines]);

  const activeRelocatedDiff = useMemo(() => {
    if (!activePlaceScore) return null;
    try {
      return computeRelocatedDiff(
        effectiveBirthInput,
        activePlaceScore.city.lat,
        activePlaceScore.city.lon,
      );
    } catch {
      return null;
    }
  }, [effectiveBirthInput, activePlaceScore]);

  // 12. Compare 2-City Duel
  const compareCityA = useMemo(() => {
    if (compareCityAId) {
      const hit = relocationCities.find((c) => c.id === compareCityAId);
      if (hit) return hit;
    }
    return filteredRankedCities[0]?.city ?? allRankedCities[0]?.city ?? relocationCities[0] ?? null;
  }, [compareCityAId, filteredRankedCities, allRankedCities, relocationCities]);

  const compareCityB = useMemo(() => {
    if (compareCityBId) {
      const hit = relocationCities.find((c) => c.id === compareCityBId);
      if (hit) return hit;
    }
    return filteredRankedCities[1]?.city ?? allRankedCities[1]?.city ?? relocationCities[1] ?? null;
  }, [compareCityBId, filteredRankedCities, allRankedCities, relocationCities]);

  const comparison = useMemo(
    () => (inStudio && compareCityA && compareCityB ? compareCities(scoringLines, compareCityA, compareCityB) : null),
    [inStudio, scoringLines, compareCityA, compareCityB],
  );

  // 13. Together Mode — STRICTLY scoped to active Together tab so partner lines NEVER leak or lag!
  const isTogetherTabActive = inStudio && dossierTab === 'together';
  const isTogetherOverlayActive = isTogetherTabActive && showTogetherLines;

  const companionCharts = useMemo(() => {
    if (!isTogetherTabActive) return [];
    return companions.map((comp, idx) => {
      try {
        const tz = localToUtc(
          comp.birthInput.birthDate,
          comp.birthInput.birthTime,
          comp.birthInput.tz,
        );
        return {
          id: comp.id,
          label: comp.label,
          color: GROUP_COLORS[idx % GROUP_COLORS.length],
          timezone: tz,
          lines: computePlanetaryLines(tz.utcDate),
        };
      } catch {
        return {
          id: comp.id,
          label: comp.label,
          color: GROUP_COLORS[idx % GROUP_COLORS.length],
          timezone: baseTimezone,
          lines: scoringLines,
        };
      }
    });
  }, [isTogetherTabActive, companions, baseTimezone, scoringLines]);

  const rankedCoupleCities = useMemo(() => {
    if (!isTogetherTabActive || companionCharts.length !== 1 || relocationCities.length === 0) return [];
    return scoreCouples(scoringLines, companionCharts[0].lines, relocationCities);
  }, [isTogetherTabActive, scoringLines, companionCharts, relocationCities]);

  const sharedReport = useMemo(() => {
    if (!monographOpen || capacity < 2 || activeIndex > 1 || !readerCompanions.length || !canReadBirth || relocationCities.length === 0) return null;
    const other = activeIndex === 0 ? readerCompanions[0].birthInput : birthInput;
    const zone = localToUtc(other.birthDate, other.birthTime, other.tz, {preferEarlierDst});
    return scoreCouples(scoringLines, computePlanetaryLines(zone.utcDate), relocationCities);
  }, [monographOpen,capacity,activeIndex,readerCompanions,birthInput,scoringLines,canReadBirth,preferEarlierDst,relocationCities]);

  const rankedGroupCities: GroupCityResult[] = useMemo(() => {
    if (!isTogetherTabActive || companionCharts.length < 2 || relocationCities.length === 0) return [];
    const primaryLabelShort = activePresetId
      ? CELEBRITY_PRESETS.find((p) => p.id === activePresetId)?.name.split(' ')[0] ?? 'You'
      : 'You';

    const allScoreMaps = [
      { id: 'primary', label: primaryLabelShort, list: allRankedCities },
      ...companionCharts.map((ch) => ({
        id: ch.id,
        label: ch.label.split(' ')[0] || ch.label,
        list: scoreCities(ch.lines, relocationCities),
      })),
    ];

    const byCity = new Map<string, CityScoreResult[]>();
    for (const s of allScoreMaps) {
      for (const item of s.list) {
        let arr = byCity.get(item.city.id);
        if (!arr) {
          arr = [];
          byCity.set(item.city.id, arr);
        }
        arr.push(item);
      }
    }

    const results: GroupCityResult[] = [];
    for (const city of relocationCities) {
      const scores = byCity.get(city.id);
      if (!scores || scores.length < 2) continue;
      const overalls = scores.map((s) => s.overallScore);
      const mean = overalls.reduce((a, b) => a + b, 0) / overalls.length;
      const minVal = Math.min(...overalls);
      const maxVal = Math.max(...overalls);
      const balanceScore = Math.max(0, Math.round(100 - (maxVal - minVal) * 1.6));
      const groupScore = Math.round(mean * 0.72 + minVal * 0.28);

      const dims = {} as Record<Dimension, number>;
      for (const d of DIMENSIONS) {
        dims[d] = Math.round(
          scores.reduce((acc, s) => acc + s.scores[d], 0) / scores.length,
        );
      }

      const planetCounts = new Map<Planet, number>();
      for (const s of scores) {
        const seen = new Set(s.influences.map((inf) => inf.planet));
        for (const p of seen) planetCounts.set(p, (planetCounts.get(p) ?? 0) + 1);
      }
      const echoPlanets = [...planetCounts.entries()]
        .filter(([, count]) => count >= 2)
        .map(([p]) => p);

      results.push({
        city,
        groupScore,
        balanceScore,
        scores: dims,
        travelerScores: scores.map((s, i) => ({
          id: allScoreMaps[i].id,
          label: allScoreMaps[i].label,
          overall: s.overallScore,
        })),
        echoPlanets,
      });
    }

    return results.sort(
      (a, b) =>
        b.groupScore - a.groupScore ||
        b.balanceScore - a.balanceScore ||
        a.city.name.localeCompare(b.city.name),
    );
  }, [isTogetherTabActive, companionCharts, allRankedCities, activePresetId]);

  // 14. Life Map Globe Overlays
  const lifeMapPins: LifeMapPin[] = useMemo(
    () =>
      lifeMapEntries.map((e) => ({
        id: e.id,
        name: e.name,
        lat: e.lat,
        lon: e.lon,
        kind: e.kind,
      })),
    [lifeMapEntries],
  );

  const journeyArcs: JourneyArc[] = useMemo(() => {
    if (lifeMapEntries.length < 2) return [];
    const arcs: JourneyArc[] = [];
    for (let i = 1; i < lifeMapEntries.length; i++) {
      const prev = lifeMapEntries[i - 1];
      const curr = lifeMapEntries[i];
      arcs.push({
        id: `${prev.id}->${curr.id}`,
        from: { lat: prev.lat, lon: prev.lon, name: prev.name },
        to: { lat: curr.lat, lon: curr.lon, name: curr.name },
        kind: curr.kind,
        label: `${prev.name} → ${curr.name}`,
      });
    }
    return arcs;
  }, [lifeMapEntries]);

  // 15. Top 3 Map Markers
  const mapTopCities = useMemo(() => {
    if (isTogetherOverlayActive && companionCharts.length === 1 && rankedCoupleCities.length > 0) {
      return rankedCoupleCities.slice(0, 3).map((item, idx) => ({
        city: item.city,
        rank: idx + 1,
        score: item.coupleScore,
      }));
    }
    return filteredRankedCities.slice(0, 3).map((item, idx) => ({
      city: item.city,
      rank: idx + 1,
      score: focusDim === 'Overall' ? item.overallScore : item.scores[focusDim],
    }));
  }, [
    isTogetherOverlayActive,
    companionCharts.length,
    rankedCoupleCities,
    filteredRankedCities,
    focusDim,
  ]);

  // Active Chart Label for TopBar Signature & Monograph Cover
  const activePreset = useMemo(
    () =>
      activePresetId
        ? CELEBRITY_PRESETS.find((p) => p.id === activePresetId) ?? null
        : null,
    [activePresetId],
  );

  const activeChartLabel = activePreset
    ? activePreset.name
    : birthInput.city || 'Personal Chart';

  // Relocated chart for PosterExportModal (when Boarding Pass is opened)
  const posterRelocatedChart = useMemo(() => {
    if (!posterModalOpen) return null;
    const city =
      (posterInitialCityId &&
        relocationCities.find((c) => c.id === posterInitialCityId)) ||
      activePlaceCity ||
      filteredRankedCities[0]?.city;
    if (!city) return null;
    try {
      return computeRelocatedChart(scoringUtcDate, city.lat, city.lon);
    } catch {
      return null;
    }
  }, [
    posterModalOpen,
    posterInitialCityId,
    activePlaceCity,
    filteredRankedCities,
    scoringUtcDate,
  ]);

  // =========================================================================
  // Event Handlers
  // =========================================================================

  const handleSelectPreset = (presetId: string) => {
    prepareStudio();
    const preset = CELEBRITY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setBirthInput(presetToBirthInput(preset));
    setTimeOffsetMinutes(0);
    setSettledTimeOffset(0);
    setCompareCityAId(null);
    setCompareCityBId(null);
    setActivePlaceCity(null);
    setClickedPin(null);
    setInspectedLineId(null);
    setFolioDetail(null);
    playLensSwitch();
  };

  const handleChangeBirthInput = (next: BirthInput) => {
    setActivePresetId(null);
    setBirthInput(next);
  };

  const closeAllModals = useCallback(() => {
    setAiDossierOpen(false);
    setMonographOpen(false);
    setUnlockModalOpen(false);
    setPosterModalOpen(false);
    setGroupTripModalOpen(false);
    setEditPopoverOpen(false);
    setBirthdayPanelOpen(false);
  }, []);

  const handleOpenAiDossier = useCallback(() => {
    modalReturnFocusRef.current = captureModalReturnFocus();
    closeAllModals();
    setAiDossierOpen(true);
  }, [closeAllModals]);

  const handleCloseAiDossier = useCallback(() => {
    setAiDossierOpen(false);
  }, []);

  const handleCloseMonograph = useCallback(() => {
    setMonographOpen(false);
  }, []);

  const handleOpenGroupTrip = useCallback(() => {
    modalReturnFocusRef.current = null;
    closeAllModals();
    setGroupTripModalOpen(true);
  }, [closeAllModals]);

  const openMonograph = useCallback(
    (chapter = 1, preserveReturnFocus = false) => {
      if (billing.access.length && !canReadBirth) {
        modalReturnFocusRef.current = null;
        closeAllModals();
        setAtlasMode('arrival');
        setImportedSyncNotice('Enter a valid date, time and birthplace to read your purchased edition.');
        window.scrollTo({ top: 0 });
        return;
      }
      if (!preserveReturnFocus) {
        modalReturnFocusRef.current = captureModalReturnFocus();
      }
      closeAllModals();
      setMonographInitialChapter(chapter);
      setMonographOpen(true);
      playLensSwitch();
    },
    [canReadBirth, billing.access.length, closeAllModals],
  );

  const handleOpenMonograph = useCallback(
    (chapter = 1) => {
      openMonograph(chapter, false);
    },
    [openMonograph],
  );

  const handleOpenFullMonographFromAiDossier = useCallback(() => {
    openMonograph(1, true);
  }, [openMonograph]);

  const handleRequestUnlock = useCallback((tier?: DossierTierId) => {
    if (tier && billing.access.includes(tier)) {
      handleOpenMonograph(1);
      return;
    }
    if (tier) setUnlockInitialTier(tier);
    modalReturnFocusRef.current = null;
    closeAllModals();
    setUnlockModalOpen(true);
  }, [billing.access, handleOpenMonograph, closeAllModals]);

  const handleDemoUnlockWithTier = useCallback(
    (tier: DossierTierId, birthdayAddon: boolean) => {
      setIsDemoUnlocked(true);
      setUnlockedTier(tier);
      setHasBirthdayAddon(birthdayAddon);
      saveUnlockState({
        unlocked: true,
        tier,
        birthdayAddon,
        unlockedAtIso: new Date().toISOString(),
        source: 'preview',
      });
      modalReturnFocusRef.current = null;
      closeAllModals();
      setMonographInitialChapter(0);
      setMonographOpen(true);
      playRevealChord();
    },
    [closeAllModals],
  );

  const handleSelectIntent = (intent: ChapterIntentId) => {
    setSelectedIntent(intent);
    if (intent === 'love') {
      handleSelectLens('love');
      setFocusDim('Love');
      setInitialPastCityPrompt(false);
    } else if (intent === 'career') {
      handleSelectLens('career');
      setFocusDim('Career');
      setInitialPastCityPrompt(false);
    } else if (intent === 'abundance') {
      handleSelectLens('luck');
      setFocusDim('Wealth');
      setInitialPastCityPrompt(false);
    } else if (intent === 'fresh-start') {
      handleSelectLens('peace');
      setFocusDim('Peace');
      setInitialPastCityPrompt(false);
    } else if (intent === 'past-city') {
      handleSelectLens('highlights');
      setFocusDim('Overall');
      setInitialPastCityPrompt(true);
    }
  };

  const handleEnterStudio = () => {
    if (atlasMode === 'studio') return;
    if (!activePresetId && hasPersonalBirthInput) {
      startAtlasTask();
      if (timezoneFallback) finishAtlasTask('timezone_error');
      else if (!liveLines.length || !allRankedCities.length) finishAtlasTask('no_result');
    }
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'auto' });
    prepareStudio();
    setAtlasMode('studio');
    setEditPopoverOpen(false);
    playRevealChord();
    const top = filteredRankedCities[0]?.city ?? birthplaceCity;
    if (top) {
      setFocusCommand({
        nonce: Date.now(),
        kind: 'point',
        lat: Math.max(-30, Math.min(42, top.lat * 0.72)),
        lon: top.lon,
        zoom: 0.1,
      });
    }
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setDossierOpen(true);
    } else {
      setDossierOpen(false);
    }
  };

  const handleSelectLens = (lensId: LifeLensId) => {
    const preset = LIFE_LENS_PRESETS.find((l) => l.id === lensId);
    if (!preset) return;
    setActiveLensId(lensId);
    setVisiblePlanets(new Set(preset.planets));
    setVisibleAngles(new Set(preset.angles));
    playLensSwitch();
  };

  const handleTogglePlanet = (planet: Planet) => {
    setActiveLensId('custom');
    setVisiblePlanets((prev) => {
      const next = new Set(prev);
      if (next.has(planet)) next.delete(planet);
      else next.add(planet);
      return next;
    });
  };

  const handleToggleAngle = (angle: Angle) => {
    setActiveLensId('custom');
    setVisibleAngles((prev) => {
      const next = new Set(prev);
      if (next.has(angle)) next.delete(angle);
      else next.add(angle);
      return next;
    });
  };

  const handleChangeTimeOffset = (minutes: number) => {
    if (minutes !== timeOffsetMinutes) finishJob('adjust');
    setTimeOffsetMinutes(minutes);
    const now = Date.now();
    if (now - lastTickRef.current > 65) {
      lastTickRef.current = now;
      playDialTick();
    }
  };

  const handleFlyToCity = useCallback((city: CityLocation) => {
    setActivePlaceCity(city);
    setClickedPin(null);
    setFocusCommand({
      nonce: Date.now(),
      kind: 'point',
      lat: city.lat,
      lon: city.lon,
      zoom: 4.1,
    });
    playCityLock();
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setDossierOpen(false);
    }
  }, []);

  const handleSelectPlaceForDeepRead = useCallback((city: CityLocation) => {
    finishJob('play');
    setActivePlaceCity(city);
    setClickedPin(null);
    setInspectedLineId(null);
    setDossierOpen(true);
    setFolioDetail({ kind: 'place' });
    setFocusCommand({
      nonce: Date.now(),
      kind: 'point',
      lat: city.lat,
      lon: city.lon,
      zoom: 3.85,
    });
    playCityLock();
  }, []);

  const handleSelectCityById = useCallback((cityId: string) => {
    const hit = relocationCities.find((c) => c.id === cityId);
    if (!hit) return;
    finishJob('play');
    setActivePlaceCity(hit);
    setClickedPin(null);
    setInspectedLineId(null);
    setDossierOpen(true);
    setFolioDetail({ kind: 'place' });
    playCityLock();
  }, [relocationCities]);

  const handleInspectLineFromGlobe = useCallback((lineId: string | null) => {
    setInspectedLineId(lineId);
    if (lineId) {
      setDossierOpen(true);
      setFolioDetail({ kind: 'line', lineId, returnToPlace: false });
      playLensSwitch();
    } else {
      setFolioDetail((prev) => (prev?.kind === 'line' ? null : prev));
    }
  }, []);

  const handleInspectLineFromPlace = useCallback((lineId: string) => {
    setInspectedLineId(lineId);
    setDossierOpen(true);
    setFolioDetail({ kind: 'line', lineId, returnToPlace: true });
    playLensSwitch();
  }, []);

  const handleCloseDetail = useCallback(() => {
    setFolioDetail((prev) => {
      if (prev?.kind === 'line' && prev.returnToPlace) {
        setInspectedLineId(null);
        return { kind: 'place' };
      }
      setInspectedLineId(null);
      return null;
    });
  }, []);

  const handleOpenLifeMap = useCallback(() => {
    setDossierOpen(true);
    setDossierTab('lifemap');
    setFolioDetail(null);
    setInspectedLineId(null);
    playLensSwitch();
  }, []);

  const handleGlobeClick = useCallback((coords: { lat: number; lon: number }) => {
    finishJob('play');
    let nearest: CityLocation | null = null;
    let nearestDist = Infinity;
    for (const c of relocationCities) {
      const d = haversineKm(coords.lat, coords.lon, c.lat, c.lon);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = c;
      }
    }

    if (nearest && nearestDist <= 55) {
      setActivePlaceCity(nearest);
      setClickedPin(null);
    } else if (nearest && nearestDist <= 180) {
      const label = `Near ${nearest.name}`;
      const customCity: CityLocation = {
        id: `__coord_${coords.lat.toFixed(2)}_${coords.lon.toFixed(2)}`,
        name: label,
        country: `${Math.round(nearestDist)} km from ${nearest.name}, ${nearest.country}`,
        lat: Number(coords.lat.toFixed(3)),
        lon: Number(coords.lon.toFixed(3)),
      };
      setActivePlaceCity(customCity);
      setClickedPin({ lat: customCity.lat, lon: customCity.lon, label });
    } else {
      const coordLabel = formatCoordinate(coords.lat, coords.lon, 1);
      const label = `Open Horizon · ${coordLabel}`;
      const customCity: CityLocation = {
        id: `__coord_${coords.lat.toFixed(2)}_${coords.lon.toFixed(2)}`,
        name: label,
        country: 'Open Earth',
        lat: Number(coords.lat.toFixed(3)),
        lon: Number(coords.lon.toFixed(3)),
      };
      setActivePlaceCity(customCity);
      setClickedPin({ lat: customCity.lat, lon: customCity.lon, label: 'Open Horizon' });
    }
    setInspectedLineId(null);
    setDossierOpen(true);
    setFolioDetail({ kind: 'place' });
    playCityLock();
  }, [relocationCities]);

  const handleSpinGlobe = () => {
    const pool = filteredRankedCities
      .slice(0, 24)
      .filter((item) => item.city.id !== activePlaceCity?.id);
    const list = pool.length > 0 ? pool : allRankedCities.slice(0, 20);
    if (list.length === 0) return;
    const pick = list[Math.floor(Math.random() * list.length)].city;
    setActivePlaceCity(pick);
    setClickedPin(null);
    setInspectedLineId(null);
    setSpinTarget({ lat: pick.lat, lon: pick.lon, label: pick.name });
    setSpinNonce((n) => n + 1);
    setDossierOpen(true);
    setFolioDetail({ kind: 'place' });
    playGlobeSpin();
  };

  const handleCompareWithCity = useCallback(
    (city: CityLocation) => {
      if (!compareCityB || city.id !== compareCityB.id) {
        setCompareCityAId(city.id);
      } else {
        if (compareCityA) setCompareCityBId(compareCityA.id);
        setCompareCityAId(city.id);
      }
      setFolioDetail(null);
      setInspectedLineId(null);
      setDossierOpen(true);
      setDossierTab('compare');
    },
    [compareCityA, compareCityB],
  );

  const handleFrameCompareOnMap = useCallback(() => {
    if (!compareCityA || !compareCityB) return;
    const minLon = Math.min(compareCityA.lon, compareCityB.lon);
    const maxLon = Math.max(compareCityA.lon, compareCityB.lon);
    const minLat = Math.min(compareCityA.lat, compareCityB.lat);
    const maxLat = Math.max(compareCityA.lat, compareCityB.lat);
    setFocusCommand({
      nonce: Date.now(),
      kind: 'bounds',
      bounds: [
        [minLon, minLat],
        [maxLon, maxLat],
      ],
    });
  }, [compareCityA, compareCityB]);

  const handleFrameLifeMapOnGlobe = useCallback(
    (entriesOverride?: LifeMapEntry[]) => {
      const list = entriesOverride ?? lifeMapEntries;
      if (list.length < 2) return;
      let minLon = Infinity;
      let maxLon = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;
      for (const e of list) {
        if (e.lon < minLon) minLon = e.lon;
        if (e.lon > maxLon) maxLon = e.lon;
        if (e.lat < minLat) minLat = e.lat;
        if (e.lat > maxLat) maxLat = e.lat;
      }
      setFocusCommand({
        nonce: Date.now(),
        kind: 'bounds',
        bounds: [
          [minLon, minLat],
          [maxLon, maxLat],
        ],
      });
    },
    [lifeMapEntries],
  );

  const handleUpsertLifeMap = useCallback(
    (
      city: Pick<CityLocation, 'id' | 'name' | 'country' | 'lat' | 'lon'>,
      kind: 'lived' | 'visited' | 'dream',
      note?: string,
    ) => {
      setLifeMapEntries((prev) => {
        const existing = prev.find((e) => e.cityId === city.id);
        const next = existing
          ? prev.map((e) =>
              e.cityId === city.id
                ? { ...e, kind, note: note !== undefined ? note : e.note }
                : e,
            )
          : [
              ...prev,
              {
                id: `lm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                cityId: city.id,
                name: city.name,
                country: city.country,
                lat: city.lat,
                lon: city.lon,
                kind,
                note: note ?? '',
                addedAt: Date.now(),
              },
            ];
        if (!existing && next.length >= 2) {
          handleFrameLifeMapOnGlobe(next);
        }
        return next;
      });
      playCityLock();
    },
    [handleFrameLifeMapOnGlobe],
  );

  const handleRemoveLifeMap = useCallback((entryId: string) => {
    setLifeMapEntries((prev) => prev.filter((e) => e.id !== entryId));
  }, []);

  const handleAddCompanion = useCallback(() => {
    setCompanions((prev) => {
      if (prev.length >= 3) return prev;
      const presetIdx = (prev.length + 1) % CELEBRITY_PRESETS.length;
      const preset = CELEBRITY_PRESETS[presetIdx];
      return [
        ...prev,
        {
          id: `comp-${Date.now()}`,
          label: `Traveler ${prev.length + 2}`,
          birthInput: presetToBirthInput(preset),
        },
      ];
    });
  }, []);

  const handleRemoveCompanion = useCallback((id: string) => {
    setCompanions((prev) => (prev.length <= 1 ? prev : prev.filter((c) => c.id !== id)));
  }, []);

  const handleUpdateCompanion = useCallback((id: string, patch: Partial<CompanionProfile>) => {
    setCompanions((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);

  const handleBuildSyncUrl = useCallback(
    (initialsOnly: boolean): string => {
      const list: SyncTravelerCompact[] = [
        {
          l: initialsOnly ? toInitials(activeChartLabel) : activeChartLabel,
          d: birthInput.birthDate,
          t: birthInput.birthTime,
          z: birthInput.tz,
          la: birthInput.lat,
          lo: birthInput.lon,
          c: initialsOnly ? undefined : birthInput.city,
        },
        ...companions.map((c) => ({
          l: initialsOnly ? toInitials(c.label) : c.label,
          d: c.birthInput.birthDate,
          t: c.birthInput.birthTime,
          z: c.birthInput.tz,
          la: c.birthInput.lat,
          lo: c.birthInput.lon,
          c: initialsOnly ? undefined : c.birthInput.city,
        })),
      ];
      const encoded = encodeSyncFragment(list);
      const origin =
        typeof window !== 'undefined' ? window.location.origin : 'https://mapyourstars.com';
      return `${origin}/#sync=${encoded}`;
    },
    [activeChartLabel, birthInput, companions],
  );

  const handleOpenPoster = useCallback(
    (edition?: PosterEdition, cityId?: string | null) => {
      modalReturnFocusRef.current = null;
      closeAllModals();
      setPosterInitialEdition(edition ?? 'nocturne');
      setPosterInitialCityId(cityId ?? activePlaceCity?.id ?? null);
      setPosterModalOpen(true);
    },
    [activePlaceCity?.id, closeAllModals],
  );

  const handleOpenBoardingPass = useCallback(
    (city: CityLocation) => {
      setActivePlaceCity(city);
      handleOpenPoster('boarding-pass', city.id);
    },
    [handleOpenPoster],
  );

  const handleToggleDossierOpen = useCallback(() => {
    setDossierOpen((prev) => !prev);
  }, []);

  const handleChangeDossierTab = useCallback(
    (tab: DossierTab) => {
      setDossierTab(tab);
      setFolioDetail(null);
      setInspectedLineId(null);
      if (tab === 'lifemap' && lifeMapEntries.length >= 2) {
        handleFrameLifeMapOnGlobe();
      }
    },
    [lifeMapEntries.length, handleFrameLifeMapOnGlobe],
  );

  const handleToggleParans = useCallback(() => setShowParans((v) => !v), []);
  const handleToggleTransits = useCallback(() => setShowTransits((v) => !v), []);
  const handleToggleTogetherLines = useCallback(() => setShowTogetherLines((v) => !v), []);
  const handleOpenUnlock = useCallback(() => {
    const tier = isTogetherTabActive ? (companions.length > 1 ? 'circle' : 'couples') : 'personal';
    if (billing.access.includes(tier)) handleOpenMonograph(1);
    else { modalReturnFocusRef.current = null; closeAllModals(); setUnlockInitialTier(tier); setUnlockModalOpen(true); }
  }, [billing.access, handleOpenMonograph, isTogetherTabActive, companions.length, closeAllModals]);
  const handleOpenSampleReport = useCallback(() => navigate('/sample-report'), [navigate]);

  const handleChangeCompareA = useCallback((city: CityLocation) => setCompareCityAId(city.id), []);
  const handleChangeCompareB = useCallback((city: CityLocation) => setCompareCityBId(city.id), []);
  const handleSwapCompare = useCallback(() => {
    if (!compareCityA || !compareCityB) return;
    const a = compareCityA.id;
    const b = compareCityB.id;
    setCompareCityAId(b);
    setCompareCityBId(a);
  }, [compareCityA, compareCityB]);

  const defaultPosterTitle = buildSafeDefaultCardTitle({
    couplesMode: isTogetherOverlayActive && companions.length >= 1,
  });

  const birthplaceForMap = useMemo(
    () =>
      birthplaceCity
        ? {
            name: birthplaceCity.name,
            country: birthplaceCity.country,
            lat: birthplaceCity.lat,
            lon: birthplaceCity.lon,
          }
        : null,
    [birthplaceCity],
  );

  const birthplacePickerValue: SelectedBirthplace = {
    name: birthInput.city || 'Reading, PA',
    country: birthInput.country || 'United States',
    lat: birthInput.lat ?? 40.3356,
    lon: birthInput.lon ?? -75.9269,
    tz: birthInput.tz,
  };

  const effectiveLocalTimeLabel = shiftLocalTimeLabel(
    birthInput.birthTime,
    timeOffsetMinutes,
  );

  const isStudioDesktopInset = atlasMode === 'studio' && dossierOpen ? 404 : 0;

  // Strictly avoid double reticles when an open-coordinate pin is active
  const globeSelectedCity =
    atlasMode === 'studio' && activePlaceCity && !activePlaceCity.id.startsWith('__coord_')
      ? activePlaceCity
      : null;

  const activePartnerLines =
    isTogetherOverlayActive && companionCharts.length === 1
      ? companionCharts[0].lines
      : null;

  const activeGroupLines = useMemo(
    () =>
      isTogetherOverlayActive && companionCharts.length >= 2
        ? companionCharts.map((c) => ({
            id: c.id,
            label: c.label,
            color: c.color,
            lines: c.lines,
          }))
        : null,
    [isTogetherOverlayActive, companionCharts],
  );

  const topMatchEntry = filteredRankedCities[0] ?? allRankedCities[0] ?? null;

  // Suspense commits this node only once the interactive result is available.
  // A restored chart or sample has no pending visitor-initiated task.
  const onStudioReady = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    if (document.activeElement === document.body) node.focus({ preventScroll: true });
    finishAtlasTask();
  }, []);

  if (!route) {
    return <main><h1>Page not found</h1><a href="/">Back to MapYourStars</a></main>;
  }

  return (
    <div
      className={`app-shell ${
        route === '/' && atlasMode === 'studio' && !arrivalMounted ? 'app-shell--studio' : ''
      }`}
      data-theme={theme}
    >
      <TopBar
        currentRoute={route}
        atlasMode={atlasMode}
        onNavigate={navigate}
        onReturnToArrival={() => {
          setAtlasMode('arrival');
          setEditPopoverOpen(false);
          setFolioDetail(null);
          setInspectedLineId(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenPoster={() => handleOpenPoster()}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        globeStyle={globeStyle}
        onChangeGlobeStyle={handleChangeGlobeStyle}
        audioEnabled={audioOn}
        onToggleAudio={() => setAudioOn(toggleAudio())}
        activeChartLabel={activeChartLabel}
        birthInput={birthInput}
        deltaMinutes={deltaMinutes}
        editPopoverOpen={editPopoverOpen}
        onToggleEditPopover={() => setEditPopoverOpen((prev) => !prev)}
      />

      {route === '/' && !aiDossierOpen && !monographOpen && !unlockModalOpen && !groupTripModalOpen && !posterModalOpen && (
        billing.returning || billing.receiptStatus === 'unknown' || billing.phase === 'failed' || (billing.access.length > 0 && !inStudio)
      ) && (
        <aside
          className={`mys-paid-status no-print${inStudio ? ' mys-paid-status--studio' : ''}${
            inStudio && dossierOpen ? ' mys-paid-status--dossier-open' : ''
          }`}
          role="status"
        >
          <span className="mys-paid-status__text">
            {billing.returning ? 'Waiting for payment confirmation. Keep this tab open and avoid paying again.'
              : billing.phase === 'failed' ? 'Unable to check purchases.'
              : billing.receiptStatus === 'unknown' ? 'Check your original browser or contact us with your receipt.'
              : canReadBirth ? 'Your purchase is available here.' : 'Your edition is unlocked. Fill in your birth record to read it.'}
          </span>
          <span className="mys-paid-status__actions">
            {(billing.returning || billing.phase === 'failed' || billing.receiptStatus === 'unknown') &&
              <><button type="button" className="btn" onClick={refreshBilling}>Check again</button>
                <a href="mailto:hello@mapyourstars.com">Receipt help</a></>}
            {billing.access.length > 0 && canReadBirth &&
              <button type="button" className="btn btn--brass" onClick={() => handleOpenMonograph(1)}>Read My Monograph</button>}
          </span>
        </aside>
      )}
      {/* Sleek Slide-Down Edit Birth Record Popover (Studio mode) */}
      {route === '/' && atlasMode === 'studio' && editPopoverOpen && (
        <div
          ref={editPopoverRef}
          className="birth-popover"
          role="dialog"
          aria-label="Edit active birth chart"
        >
          <div className="birth-popover__head">
            <div className="birth-popover__title">
              <CalendarClock size={15} className="accent-icon" aria-hidden="true" />
              <span>Birth Record</span>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              aria-label="Close birth record editor"
              onClick={() => setEditPopoverOpen(false)}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="birth-popover__body">
            <div className="field-row">
              <div className="field">
                <label className="field__label" htmlFor="pop-birth-date">
                  Birth date
                </label>
                <input
                  id="pop-birth-date"
                  type="date"
                  className="obs-input mono tabular"
                  value={birthInput.birthDate}
                  onChange={(e) =>
                    handleChangeBirthInput({ ...birthInput, birthDate: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="pop-birth-time">
                  Birth time
                </label>
                <input
                  id="pop-birth-time"
                  type="time"
                  className="obs-input mono tabular"
                  value={birthInput.birthTime}
                  onChange={(e) =>
                    handleChangeBirthInput({ ...birthInput, birthTime: e.target.value })
                  }
                />
              </div>
            </div>

            <BirthplaceSearch
              idPrefix="popover"
              label="Birthplace"
              value={birthplacePickerValue}
              compact
              onSelect={(place) =>
                handleChangeBirthInput({
                  ...birthInput,
                  city: place.name,
                  country: place.country,
                  lat: place.lat,
                  lon: place.lon,
                  tz: place.tz,
                })
              }
            />

            <div className="popover-utc mono tabular">
              <Clock size={12} className="accent-icon" aria-hidden="true" />
              <span>
                UTC {baseTimezone.utcIso.slice(0, 16).replace('T', ' ')} (
                {formatUtcOffset(baseTimezone.offsetMinutes)})
              </span>
            </div>

            {baseTimezone.isDstAmbiguous && baseTimezone.ambiguousOffsetsMinutes && (
              <div className="arrival-tz-notice">
                <span>DST overlap:</span>
                <div className="arrival-tz-notice__actions">
                  <button
                    type="button"
                    className={`pill-btn ${preferEarlierDst ? 'pill-btn--active' : ''}`}
                    onClick={() => setPreferEarlierDst(true)}
                  >
                    Earlier ({formatUtcOffset(baseTimezone.ambiguousOffsetsMinutes[0])})
                  </button>
                  <button
                    type="button"
                    className={`pill-btn ${!preferEarlierDst ? 'pill-btn--active' : ''}`}
                    onClick={() => setPreferEarlierDst(false)}
                  >
                    Later ({formatUtcOffset(baseTimezone.ambiguousOffsetsMinutes[1])})
                  </button>
                </div>
              </div>
            )}

            <div>
              <span className="popover-presets__label">Switch documented sky</span>
              <div className="popover-presets__row">
                {CELEBRITY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`story-link ${activePresetId === preset.id ? 'story-link--active' : ''}`}
                    onClick={() => handleSelectPreset(preset.id)}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="popover-footer">
              <button
                type="button"
                className="inline-action"
                onClick={() => {
                  setEditPopoverOpen(false);
                  setAtlasMode('arrival');
                }}
              >
                <RotateCcw size={12} aria-hidden="true" /> Return to arrival story
              </button>
              <button
                type="button"
                className="btn btn--brass btn--sm"
                onClick={() => setEditPopoverOpen(false)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MAIN ROUTE VIEW: ONE PERSISTENT <CelestialGlobe /> + ARRIVAL / STUDIO LAYERS
         ===================================================================== */}
      {route === '/' ? (
        <>
          {/* Persistent 3D Planetarium — zero-WebGL backdrop on mobile Arrival; lazy-hydrated on Desktop or Studio entry */}
          <div className="globe-persistent-stage">
            {shouldMountGlobe ? (
              <Suspense
                fallback={
                  <ArrivalGlobeBackdrop
                    globeStyle={globeStyle}
                    className="globe-persistent-stage__canvas"
                  />
                }
              >
                <CelestialGlobe
                className="globe-persistent-stage__canvas"
                lines={
                  showingSolarLinesOnGlobe && solarReturn ? solarReturn.lines : liveLines
                }
                timeOffsetMinutes={showingSolarLinesOnGlobe ? 0 : timeOffsetMinutes}
                partnerLines={activePartnerLines}
                groupLines={activeGroupLines}
                sensitivity={atlasMode === 'studio' ? sensitivityResult : null}
                showSensitivityBands={atlasMode === 'studio' && showSensitivityBands}
                visiblePlanets={visiblePlanets}
                visibleAngles={visibleAngles}
                onRendererModeChange={showPreviewPins}
                topCities={mapTopCities}
                cautionCities={globeCautionPins}
                birthplace={birthplaceForMap}
                selectedCity={globeSelectedCity}
                compareCityA={compareCityA}
                compareCityB={compareCityB}
                showCompare={
                  atlasMode === 'studio' &&
                  dossierOpen &&
                  dossierTab === 'compare' &&
                  folioDetail === null
                }
                inspectedLineId={atlasMode === 'studio' ? inspectedLineId : null}
                onInspectLine={
                  atlasMode === 'studio' ? handleInspectLineFromGlobe : () => {}
                }
                onSelectCity={atlasMode === 'studio' ? handleSelectCityById : () => {}}
                onGlobeClick={atlasMode === 'studio' ? handleGlobeClick : undefined}
                focusCommand={atlasMode === 'studio' ? focusCommand : null}
                theme={theme}
                globeStyle={globeStyle}
                projection={atlasMode === 'studio' ? projection : 'globe'}
                onProjectionChange={setProjection}
                mode={atlasMode}
                spinNonce={atlasMode === 'studio' ? spinNonce : 0}
                spinTarget={atlasMode === 'studio' ? spinTarget : null}
                solarTerminator={solarTerminator}
                showTerminator={atlasMode === 'arrival' ? true : showTerminator}
                parans={atlasMode === 'studio' ? parans : []}
                showParans={atlasMode === 'studio' && showParans}
                localSpaceRays={atlasMode === 'studio' ? localSpaceRays : []}
                showLocalSpace={atlasMode === 'studio' && showLocalSpace}
                transitLines={atlasMode === 'studio' ? transitLines : []}
                showTransits={atlasMode === 'studio' && showTransits}
                journeyArcs={atlasMode === 'studio' ? journeyArcs : []}
                lifeMapPins={atlasMode === 'studio' ? lifeMapPins : []}
                showNightLights={globeStyle === 'cosmos'}
                rightInsetPx={isStudioDesktopInset}
                clickedPin={atlasMode === 'studio' ? clickedPin : null}
              />
              </Suspense>
            ) : (
              <ArrivalGlobeBackdrop
                globeStyle={globeStyle}
                className="globe-persistent-stage__canvas"
              />
            )}
          </div>

          {/* Stage A: Monumental Arrival Layer (smooth dissolve into Studio, ZERO remount) */}
          {arrivalMounted && (
            <main
              className={`arrival-page ${
                atlasMode === 'studio' ? 'arrival-page--exiting' : ''
              }`}
              inert={atlasMode === 'studio'}
            >
              <ArrivalHero
                birthInput={birthInput}
                onChangeBirthInput={handleChangeBirthInput}
                activePresetId={activePresetId}
                onSelectPreset={handleSelectPreset}
                timezone={baseTimezone}
                preferEarlierDst={preferEarlierDst}
                onChangePreferEarlierDst={setPreferEarlierDst}
                deltaMinutes={deltaMinutes}
                onChangeDeltaMinutes={(next) => {
                  setDeltaMinutes(next);
                  setShowSensitivityBands(next !== 0);
                }}
                onToggleUnsureTime={() => {
                  setDeltaMinutes((prev) => {
                    const next = prev === 0 ? 15 : 0;
                    setShowSensitivityBands(next !== 0);
                    return next;
                  });
                }}
                onEnterStudio={handleEnterStudio}
                onNavigate={navigate}
                  hasPurchase={billing.grants.length > 0}
                  onOpenUnlock={billing.grants.length ? () => handleOpenMonograph(1) : handleOpenUnlock}
                selectedIntent={selectedIntent}
                onSelectIntent={handleSelectIntent}
                isUsingPersonalForm={!activePresetId}
                onPrepareStudio={prepareStudio}
              />
            </main>
          )}

          {/* Stage B: Serene Studio HUD & Unified Right Folio (lazy-loaded on studio entry) */}
          {inStudio && chartSignature && comparison && compareCityA && compareCityB && relocationCities.length > 0 && (
            <Suspense fallback={<div className="studio-loading" role="status">Opening your map…</div>}>
              <main ref={onStudioReady} tabIndex={-1} className="studio-overlay" aria-label="Interactive Celestial Studio">
                <StudioHUD
                theme={theme}
                globeStyle={globeStyle}
                onChangeGlobeStyle={handleChangeGlobeStyle}
                allCities={relocationCities}
                onVerifyCity={handleSelectPlaceForDeepRead}
                onOpenLifeMap={handleOpenLifeMap}
                onSpinGlobe={handleSpinGlobe}
                activeLensId={activeLensId}
                onSelectLens={handleSelectLens}
                visiblePlanets={visiblePlanets}
                onTogglePlanet={handleTogglePlanet}
                visibleAngles={visibleAngles}
                onToggleAngle={handleToggleAngle}
                projection={projection}
                onChangeProjection={setProjection}
                showTerminator={showTerminator}
                onToggleTerminator={() => setShowTerminator((v) => !v)}
                showParans={showParans}
                onToggleParans={handleToggleParans}
                showLocalSpace={showLocalSpace}
                onToggleLocalSpace={() => setShowLocalSpace((v) => !v)}
                showTransits={showTransits}
                onToggleTransits={handleToggleTransits}
                showSensitivityBands={showSensitivityBands}
                onToggleSensitivityBands={() => {
                  setShowSensitivityBands((prev) => {
                    const next = !prev;
                    if (next && deltaMinutes === 0) setDeltaMinutes(15);
                    return next;
                  });
                }}
                timeOffsetMinutes={timeOffsetMinutes}
                onChangeTimeOffset={handleChangeTimeOffset}
                sweep24h={sweep24h}
                onToggleSweep24h={() => {
                  setSweep24h((prev) => {
                    const next = !prev;
                    if (!next) {
                      setTimeOffsetMinutes((m) => Math.max(-30, Math.min(30, m)));
                    }
                    return next;
                  });
                }}
                  effectiveLocalTimeLabel={effectiveLocalTimeLabel}
                  dossierOpen={dossierOpen}
                  audioEnabled={audioOn}
                  onToggleAudio={() => setAudioOn(toggleAudio())}
                />

              <PlaceDossier
                open={dossierOpen}
                onToggleOpen={handleToggleDossierOpen}
                theme={theme}
                activeTab={dossierTab}
                onChangeTab={handleChangeDossierTab}
                detailView={folioDetail}
                onCloseDetail={handleCloseDetail}
                continentFilter={continentFilter}
                onChangeContinentFilter={setContinentFilter}
                focusDim={focusDim}
                onChangeFocusDim={setFocusDim}
                chartSignature={chartSignature}
                cautionCities={cautionCities}
                timingHighlights={timingHighlights}
                birthplaceScore={birthplaceScore}
                rankedCities={filteredRankedCities}
                allCities={relocationCities}
                activePlaceScore={activePlaceScore}
                effectiveUtcDate={scoringUtcDate}
                primaryLines={scoringLines}
                visiblePlanets={visiblePlanets}
                visibleAngles={visibleAngles}
                parans={parans}
                transitLines={transitLines}
                showParans={showParans}
                onToggleParans={handleToggleParans}
                showTransits={showTransits}
                onToggleTransits={handleToggleTransits}
                onFlyToCity={handleFlyToCity}
                onSelectPlaceForDeepRead={handleSelectPlaceForDeepRead}
                onInspectLineFromPlace={handleInspectLineFromPlace}
                onCompareWithCity={handleCompareWithCity}
                onOpenBoardingPass={handleOpenBoardingPass}
                lifeMapEntries={lifeMapEntries}
                onUpsertLifeMap={handleUpsertLifeMap}
                onRemoveLifeMap={handleRemoveLifeMap}
                onFrameLifeMapOnGlobe={handleFrameLifeMapOnGlobe}
                birthplaceCity={birthplaceCity}
                compareCityA={compareCityA}
                compareCityB={compareCityB}
                onChangeCompareA={handleChangeCompareA}
                onChangeCompareB={handleChangeCompareB}
                onSwapCompare={handleSwapCompare}
                onFrameCompareOnMap={handleFrameCompareOnMap}
                comparison={comparison}
                primaryLabel={activeChartLabel}
                companions={companions}
                onAddCompanion={handleAddCompanion}
                onRemoveCompanion={handleRemoveCompanion}
                onUpdateCompanion={handleUpdateCompanion}
                showTogetherLines={showTogetherLines}
                onToggleTogetherLines={handleToggleTogetherLines}
                rankedCoupleCities={rankedCoupleCities}
                rankedGroupCities={rankedGroupCities}
                onBuildSyncUrl={handleBuildSyncUrl}
                importedSyncNotice={importedSyncNotice}
                isUnlocked={isTogetherTabActive ? capacity >= (companions.length > 1 ? 5 : 2) : isDemoUnlocked}
                onOpenUnlock={handleOpenUnlock}
                onOpenSampleReport={handleOpenSampleReport}
                personalTransits={personalTransits}
                activeRelocatedDiff={activeRelocatedDiff}
                deltaMinutes={deltaMinutes}
                initialPastCityPrompt={initialPastCityPrompt}
                onOpenMonograph={handleOpenMonograph}
                onOpenAiDossier={handleOpenAiDossier}
                onOpenBirthdayMap={() => setBirthdayPanelOpen((v) => !v)}
                onOpenGroupTrip={handleOpenGroupTrip}
              />
              </main>
            </Suspense>
          )}

          {atlasMode === 'studio' && birthdayPanelOpen && (
            <Suspense fallback={null}>
              <BirthdayMapPanel
                open={birthdayPanelOpen}
                onClose={() => setBirthdayPanelOpen(false)}
                natalUtc={baseTimezone.utcDate}
                chartLabel={activeChartLabel}
                cities={relocationCities}
                selectedYear={birthdayYear}
                onChangeYear={setBirthdayYear}
                focus={birthdayFocus}
                onChangeFocus={setBirthdayFocus}
                solarReturn={solarReturn}
                birthdayCities={birthdayCities}
                showingSolarLinesOnGlobe={showingSolarLinesOnGlobe}
                onToggleSolarLinesOnGlobe={() =>
                  setShowingSolarLinesOnGlobe((prev) => !prev)
                }
                onSelectBirthdayCity={(city) => {
                  handleSelectPlaceForDeepRead(city);
                }}
                onOpenMonographBirthday={() => {
                  setBirthdayPanelOpen(false);
                  handleOpenMonograph(6);
                }}
              />
            </Suspense>
          )}
        </>
      ) : (
        <main
          className="editorial-page-wrap"
          onClick={(e) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const anchor = (e.target as Element).closest('a');
            if (!anchor || (anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return;
            const href = anchor.getAttribute('href');
            if (!href || route === '/compare-cities' || !parseRoute(href)) return;
            if (navigate(href)) e.preventDefault();
          }}
        >
          <Suspense
            fallback={
              <div className="editorial-fallback">
                <h1>Loading observatory monograph…</h1>
              </div>
            }
          >
            {route === '/help' && <HelpPage theme={theme} />}
            {route === '/for-digital-nomads' && <DigitalNomadsPage theme={theme} />}
            {route === '/how-to-read-astrocartography-map' && (
              <HowToReadPage
                onLaunchMap={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onBackToAtlas={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onNavigate={(r) => navigate(r)}
                theme={theme}
              />
            )}
            {route === '/astrocartography-angles-explained' && (
              <AnglesExplainedPage theme={theme} />
            )}
            {route === '/honeymoon-astrocartography' && (
              <HoneymoonAstrocartographyPage theme={theme} />
            )}
            {route === '/group-astrocartography-trip-planner' && (
              <GroupTripPlannerPage theme={theme} />
            )}
            {route === '/sample-report' && (
              <SampleReportPage
                onLaunchMap={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onBackToAtlas={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onNavigate={(r) => navigate(r)}
                theme={theme}
              />
            )}
            {route === '/vs-astro-com' && <AstroComparisonPage theme={theme} />}
            {route === '/vs-astro-seek' && <AstroSeekComparisonPage theme={theme} />}
            {route === '/methodology' && (
              <MethodologyPage
                onLaunchMap={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onBackToAtlas={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onNavigate={(r) => navigate(r)}
                theme={theme}
              />
            )}
            {route === '/lines' && (
              <LinesHubPage
                onLaunchMap={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onBackToAtlas={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onNavigate={(r) => navigate(r)}
                theme={theme}
              />
            )}
            {cityGuideRoute && <CityGuidePage cityId={cityGuideRoute.id} theme={theme} />}
            {scenarioGuide && <ScenarioGuidePage guide={scenarioGuide} theme={theme} />}
            {angleGuide && <AngleGuidePage guide={angleGuide} theme={theme} />}
            {!angleGuide && route.startsWith('/lines/') && (
              <PlanetLineGuidePage
                slug={route.slice('/lines/'.length) as
                  | 'sun-line'
                  | 'moon-line'
                  | 'mercury-line'
                  | 'venus-line'
                  | 'mars-line'
                  | 'jupiter-line'
                  | 'saturn-line'
                  | 'uranus-line'
                  | 'neptune-line'
                  | 'pluto-line'
                  | 'chiron-line'
                  | 'north-node-line'}
                onLaunchMap={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onBackToAtlas={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onNavigate={(r) => navigate(r)}
                theme={theme}
              />
            )}
            {route === '/celebrities' && (
              <CelebritiesHubPage
                onLaunchMap={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onBackToAtlas={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onNavigate={(r) => navigate(r)}
                theme={theme}
              />
            )}
            {route.startsWith('/celebrities/') && (
              <CelebrityStoryPage
                celebrityId={route.slice('/celebrities/'.length) as
                  | 'taylor-swift'
                  | 'albert-einstein'
                  | 'princess-diana'
                  | 'frida-kahlo'}
                onLaunchMap={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onBackToAtlas={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onNavigate={(r) => navigate(r)}
                theme={theme}
              />
            )}
            {route === '/compare-cities' && <CompareCitiesPage ownsReport={billing.access.includes('personal')} />}
            {route.startsWith('/compare-cities/') && (() => {
              const pairSlug = getCityPairSlugByPath(route);
              return pairSlug ? (
                <CityPairPage
                  key={pairSlug}
                  slug={pairSlug}
                  onLaunchMap={() => {
                    setAtlasMode('studio');
                    navigate('/');
                  }}
                  onBackToAtlas={() => {
                    setAtlasMode('studio');
                    navigate('/');
                  }}
                  onNavigate={(r) => navigate(r)}
                  theme={theme}
                />
              ) : null;
            })()}
            {TOOL_SLUG_SET.has(route.slice(1)) && (
              <ToolLandingPage
                toolSlug={route.slice(1) as
                  | 'relocation-chart-calculator'
                  | 'birthday-solar-return-map'
                  | 'astrocartography-for-love'
                  | 'couples-astrocartography'
                  | 'best-places-to-live-astrology'}
                onLaunchMap={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onBackToAtlas={() => {
                  setAtlasMode('studio');
                  navigate('/');
                }}
                onNavigate={(r) => navigate(r)}
                theme={theme}
              />
            )}
          </Suspense>
        </main>
      )}

      {posterModalOpen && (
        <Suspense fallback={null}>
          <PosterExportModal
            open={posterModalOpen}
            onClose={() => setPosterModalOpen(false)}
            defaultTitle={defaultPosterTitle}
            birthInput={effectiveBirthInput}
            timezone={baseTimezone}
            lines={scoringLines}
            visiblePlanets={visiblePlanets}
            visibleAngles={visibleAngles}
            topCities={filteredRankedCities.length > 0 ? filteredRankedCities : allRankedCities}
            couplesMode={isTogetherOverlayActive && companions.length === 1}
            partnerInput={
              isTogetherOverlayActive && companions.length === 1
                ? companions[0].birthInput
                : undefined
            }
            partnerLines={
              isTogetherOverlayActive && companionCharts.length === 1
                ? companionCharts[0].lines
                : undefined
            }
            topCoupleCities={rankedCoupleCities}
            initialEdition={posterInitialEdition}
            initialCityId={posterInitialCityId}
            theme={theme}
            solarTerminator={solarTerminator}
            relocatedChart={posterRelocatedChart}
            cautionCities={cautionCities}
            lifeMapEntries={lifeMapEntries}
            natalRisingSign={natalRisingSign}
            isUnlocked={isDemoUnlocked}
            onOpenUnlock={handleRequestUnlock}
            onOpenMonograph={handleOpenMonograph}
          />
        </Suspense>
      )}

      {unlockModalOpen && chartSignature && (
        <Suspense fallback={null}>
          <UnlockModal
            open={unlockModalOpen}
            prepareCheckout={canReadBirth ? () => saveDraft(handoff) : undefined}
            onEnterDetails={() => {
              setUnlockModalOpen(false);
              setAtlasMode('arrival');
              window.scrollTo({top:0});
            }}
            onClose={() => setUnlockModalOpen(false)}
            onOpenSampleReport={handleOpenSampleReport}
            onDemoUnlock={() => handleDemoUnlockWithTier(unlockInitialTier, false)}
            onDemoUnlockWithTier={handleDemoUnlockWithTier}
            onOpenFreeChapter={() => {
              setUnlockModalOpen(false);
              handleOpenMonograph(1);
            }}
            onOpenGiftLink={handleOpenGroupTrip}
            initialTier={unlockInitialTier}
            unlockedTier={unlockedTier}
            isDemoUnlocked={isDemoUnlocked}
            couplesMode={isTogetherOverlayActive && companions.length >= 1}
            chartLabel={activeChartLabel}
            birthDate={effectiveBirthInput.birthDate}
            birthCity={effectiveBirthInput.city || ''}
            partnerCity={isTogetherOverlayActive ? companions[0]?.birthInput.city : undefined}
            topScore={topMatchEntry?.overallScore ?? 81}
            topCityName={topMatchEntry?.city.name ?? 'Top Match'}
            chartSignature={chartSignature}
            timingHighlights={timingHighlights}
          />
        </Suspense>
      )}

      {monographOpen && (
        <Suspense fallback={null}>
          <MonographReader
            open={monographOpen}
            key={activeIndex}
            profiles={billing.access.length && canReadBirth ? {
              capacity,
              names:[activeChartLabel,...readerCompanions.slice(0,capacity-1).map(c => c.label || c.birthInput.city || 'Companion')],
              selected:activeIndex,
              onSelect:i => {setMonographInitialChapter(0);setProfile(i);},
              onAdd:next => {
                setCompanions([...readerCompanions, next]);
                setMonographInitialChapter(0);
                setProfile(readerCompanions.length + 1);
                setRemember(true);
              },
              onClear:clearDetails,
              onEdit:() => {
                modalReturnFocusRef.current = null;
                setMonographOpen(false);
                setAtlasMode('studio');
                if (capacity > 1 && readerCompanions.length) setGroupTripModalOpen(true);
                else setEditPopoverOpen(true);
              },
            } : undefined}
            onClose={handleCloseMonograph}
            returnFocusRef={modalReturnFocusRef}
            initialChapter={monographInitialChapter}
            chartLabel={readerProfile?.label || readerProfile?.birthInput.city || activeChartLabel}
            birthInput={effectiveBirthInput}
            timezone={baseTimezone}
            lines={scoringLines}
            scoredCities={allRankedCities}
            cautionCities={cautionCities}
            parans={parans}
            personalTransits={personalTransits}
            sensitivityResult={sensitivityResult}
            solarReturn={solarReturn}
            birthdayCities={birthdayCities}
            coupleResults={sharedReport ?? (!isDemoUnlocked && rankedCoupleCities.length ? rankedCoupleCities : undefined)}
            partnerLabel={activeIndex === 0 ? readerCompanions[0]?.label : activeChartLabel}
            isUnlocked={isDemoUnlocked}
            unlockedTier={unlockedTier}
            hasBirthdayAddon={hasBirthdayAddon}
            onRequestUnlock={handleRequestUnlock}
          />
        </Suspense>
      )}

      {aiDossierOpen && (
        <Suspense fallback={null}>
          {(() => {
            const top3Cities = (
              filteredRankedCities.length > 0 ? filteredRankedCities : allRankedCities
            ).slice(0, 3);
            const relocatedDiffsByCityId = new Map<string, ReturnType<typeof computeRelocatedDiff>>();
            const paranCountsByCityId = new Map<string, number>();
            for (const entry of top3Cities) {
              try {
                relocatedDiffsByCityId.set(
                  entry.city.id,
                  computeRelocatedDiff(effectiveBirthInput, entry.city.lat, entry.city.lon),
                );
              } catch {
                // Keep dossier resilient even if relocated diff cannot resolve
              }
              paranCountsByCityId.set(
                entry.city.id,
                findParansForLatitude(entry.city.lat, parans, 1.25).length,
              );
            }
            const isPersonalSky = !activePresetId && hasPersonalBirthInput;
            const dossierPayload = buildSafeDossierPayload({
              focus: focusDim,
              intent: selectedIntent,
              subjectStyle: isPersonalSky ? 'personal' : 'sample',
              chartSignature,
              topCities: top3Cities,
              cautionCities: isDemoUnlocked ? cautionCities.slice(0, 2) : cautionCities.slice(0, 1),
              personalTransits,
              relocatedDiffsByCityId,
              paranCountsByCityId,
              sensitivityResult,
            });
            return (
              <AiRelocationDossierModal
                open={aiDossierOpen}
                onClose={handleCloseAiDossier}
                payload={dossierPayload}
                contextLabel={
                  isPersonalSky
                    ? 'Your Current Observatory Chart'
                    : `Documented Archive · ${activeChartLabel}`
                }
                onChangeFocus={setFocusDim}
                onOpenFullMonograph={handleOpenFullMonographFromAiDossier}
                returnFocusRef={modalReturnFocusRef}
              />
            );
          })()}
        </Suspense>
      )}

      {groupTripModalOpen && (
        <Suspense fallback={null}>
          <GroupTripModal
            open={groupTripModalOpen}
            onClose={() => setGroupTripModalOpen(false)}
            primaryLabel={activeChartLabel}
            primaryBirthInput={effectiveBirthInput}
            initialCompanions={companions}
            cities={relocationCities}
            onApplyTravelers={(nextTravelers) => {
              setCompanions(nextTravelers.slice(0, 5));
            }}
            onSelectCity={(city) => {
              setGroupTripModalOpen(false);
              handleSelectPlaceForDeepRead(city);
            }}
            isUnlocked={capacity >= (companions.length > 1 ? 5 : 2)}
            onRequestUnlock={handleRequestUnlock}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
