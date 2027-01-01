import type { Angle, Planet } from '../engine/types';

export const ANGLES_EXPLAINED_PATH = '/astrocartography-angles-explained';
export const ANGLES_EXPLAINED_LASTMOD = '2027-01-01';
export const ANGLES_EXPLAINED_TITLE =
  'Astrocartography Angles Explained: AC, DC, MC & IC | MapYourStars';
export const ANGLES_EXPLAINED_HEADLINE =
  'Astrocartography Angles Explained: AC, DC, MC & IC';
export const ANGLES_EXPLAINED_DESCRIPTION =
  'Decode AC, DC, MC, and IC abbreviations on your astrocartography map with real kilometer examples, meridian vs. horizon geometry, and 3D globe links.';
export const ANGLES_EXPLAINED_INSTANTS = [
  '2000-01-01T12:00:00Z',
  '2000-01-01T12:15:00Z',
] as const;

export interface AngleReferenceRow {
  angle: Angle;
  abbreviations: string;
  fullName: string;
  mapShape: string;
  dashArray?: string;
  astronomy: string;
  symbolism: string;
  question: string;
}

export const ANGLE_REFERENCE_ROWS: readonly AngleReferenceRow[] = [
  {
    angle: 'ASC',
    abbreviations: 'AC / ASC',
    fullName: 'Ascendant',
    mapShape: 'Curved eastern horizon (dashed)',
    dashArray: '8 5',
    astronomy:
      'Marks where a body’s center crosses the ideal eastern horizon at the chart instant, rising from below into view.',
    symbolism:
      'Self-presentation, first impressions, physical vitality, and how you step into an unfamiliar city.',
    question: 'How do I show up when nobody knows my backstory yet?',
  },
  {
    angle: 'DSC',
    abbreviations: 'DC / DSC / DS',
    fullName: 'Descendant',
    mapShape: 'Curved western horizon (dotted)',
    dashArray: '2 5',
    astronomy:
      'Marks where a body’s center crosses the ideal western horizon at the chart instant, setting below the observer’s skyline.',
    symbolism:
      'One-to-one partnerships, collaborators, clients, close friendships, and the people who mirror your choices.',
    question: 'Who do I naturally keep meeting twice in this place?',
  },
  {
    angle: 'MC',
    abbreviations: 'MC',
    fullName: 'Medium Coeli (Midheaven)',
    mapShape: 'Vertical upper meridian (solid)',
    astronomy:
      'Joins every latitude where a body reaches upper culmination—crossing the local north–south meridian at its highest point for that rotation.',
    symbolism:
      'Visible work, career trajectory, public reputation, creative output, and civic roles.',
    question: 'What kind of work would feel natural to put my name on here?',
  },
  {
    angle: 'IC',
    abbreviations: 'IC',
    fullName: 'Imum Coeli',
    mapShape: 'Vertical lower meridian (dash-dot)',
    dashArray: '10 4 2 4',
    astronomy:
      'Sits exactly 180° in longitude from the MC, tracing lower transit across the anti-meridian beneath the observer’s feet.',
    symbolism:
      'Home life, private routines, family history, emotional restoration, and the texture of quiet evenings.',
    question: 'Does this neighborhood help me recover between big chapters?',
  },
] as const;

export interface BenchmarkPlanetCase {
  planet: Planet;
  angle: Angle;
  label: string;
  cityId: string;
  guideHref: string;
  note: string;
}

export const BENCHMARK_PLANET_CASES: readonly BenchmarkPlanetCase[] = [
  {
    planet: 'Sun',
    angle: 'MC',
    label: 'Sun MC',
    cityId: 'london',
    guideHref: '/lines/sun-mc/',
    note: 'Local apparent solar noon falls just west of London and shifts away by roughly 260 km in 15 minutes.',
  },
  {
    planet: 'Venus',
    angle: 'DSC',
    label: 'Venus DC / DSC',
    cityId: 'stockholm',
    guideHref: '/lines/venus-dsc/',
    note: 'A curved setting line where latitude and southern declination bend the track across northern Europe.',
  },
  {
    planet: 'Jupiter',
    angle: 'ASC',
    label: 'Jupiter AC / ASC',
    cityId: 'windhoek',
    guideHref: '/lines/jupiter-asc/',
    note: 'Curved rising line crossing southern Africa; a 15-minute clock shift moves the closest approach by over 300 km.',
  },
  {
    planet: 'Saturn',
    angle: 'IC',
    label: 'Saturn IC',
    cityId: 'halifax',
    guideHref: '/lines/saturn-ic/',
    note: 'Straight lower-meridian line 180° opposite Saturn MC—quietest astronomically because Saturn lies far below the horizon.',
  },
  {
    planet: 'Pluto',
    angle: 'MC',
    label: 'Pluto MC',
    cityId: 'recife',
    guideHref: '/lines/pluto-mc/',
    note: 'Vertical upper meridian near Brazil’s Atlantic coast; illustrates how outer bodies sweep at the same longitudinal rate as the Sun.',
  },
] as const;

export const INSPECTOR_PLANETS: readonly Planet[] = [
  'Sun',
  'Venus',
  'Jupiter',
  'Saturn',
  'Moon',
] as const;

export const SUN_ANGLE_ASTRONOMY: Record<Angle, string> = {
  ASC: 'Sunrise line: observers on this curve see the Sun crossing the ideal eastern horizon.',
  DSC: 'Sunset line: observers on this curve see the Sun dropping past the ideal western horizon.',
  MC: 'Local solar noon meridian: the Sun reaches its highest elevation on the local north–south arc.',
  IC: 'Local solar midnight meridian: the Sun sits directly opposite noon, below the horizon at lower transit.',
};

export interface AnglesFaqItem {
  question: string;
  answer: string;
}

export const ANGLES_EXPLAINED_FAQS: readonly AnglesFaqItem[] = [
  {
    question: 'Do AC and ASC (or DC, DS, and DSC) mean the same line?',
    answer:
      'Yes. AC and ASC both label the Ascendant (eastern rising horizon). DC, DS, and DSC all label the Descendant (western setting horizon). Classic printed maps often save space with two-letter tags (AC/DC/MC/IC), while digital calculators and relocated tables often display ASC and DSC. MapYourStars URLs accept both forms and normalize them to the same curve.',
  },
  {
    question: 'Why are MC and IC straight vertical lines while AC and DC curve?',
    answer:
      'Upper culmination (MC) and lower transit (IC) depend only on right ascension and Greenwich apparent sidereal time, so every latitude on the same meridian crosses at once. Rising (AC) and setting (DC) solve for zero altitude on the horizon, which depends on both the body’s declination and the observer’s latitude. As you move poleward, horizon curves bend sharply—and near the poles a body may never rise or set at all.',
  },
  {
    question: 'How close in kilometers do I need to be to feel a planetary angle?',
    answer:
      'There is no universal physical boundary, because planetary lines are symbolic prompts overlaid on exact astronomy. For consistent comparisons, MapYourStars uses a 350 km raised-cosine orb window: weight is 100% directly on the line, 50% at 175 km, and 0% at or beyond 350 km. Always compare exact kilometer distances alongside city practicality and birth-time accuracy.',
  },
  {
    question: 'How far does an angle line move if my birth time is off by 15 minutes?',
    answer:
      'Earth rotates 1° every 4 minutes, so a 15-minute error shifts MC and IC meridians by 3.75° of longitude. That equals roughly 417 km at the equator, about 320 km at 40° latitude, and around 260 km near London (51.5°N). Horizon lines (AC/DC) shift laterally by a comparable amount while also tilting slightly with declination. Check ±15 minutes before favoring one city over another.',
  },
  {
    question: 'Are astrocartography angle meanings scientific predictions?',
    answer:
      'No. The longitude of a meridian, the curve of a horizon line, and every surface distance in kilometers are deterministic astronomical geometry computed locally with VSOP87 equations. Associating MC with career visibility, IC with home, AC with self-expression, or DC with partnership is a symbolic tradition meant for reflection—never a guarantee of jobs, relationships, or safety.',
  },
  {
    question: 'How do I compare multiple angle lines across three candidate cities?',
    answer:
      'Single-angle maps help you recognize one theme at a time, while real moves rarely happen on one line alone. After isolating your key AC, DC, MC, or IC curve on the 3D globe, open the free zero-PII AI 3-City Relocation Dossier to weigh exact kilometer distances, relocated house shifts, and everyday trade-offs side by side without uploading personal birth dates.',
  },
] as const;
