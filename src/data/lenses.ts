import type { Angle, Planet } from '../engine/types';

export type ChapterIntentId =
  | 'fresh-start'
  | 'love'
  | 'career'
  | 'abundance'
  | 'past-city';

export type LifeLensId =
  | 'highlights'
  | 'love'
  | 'career'
  | 'luck'
  | 'peace'
  | 'healing'
  | 'soul-path'
  | 'all';

export interface LifeLensPreset {
  id: LifeLensId;
  label: string;
  subtitle: string;
  planets: Planet[];
  angles: Angle[];
}

const ALL_PLANETS: Planet[] = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
  'Chiron',
  'NorthNode',
];

const ALL_ANGLES: Angle[] = ['MC', 'IC', 'ASC', 'DSC'];

/**
 * Curated viewing lenses that declutter the map into intentional stories.
 * Extracted into a lightweight module so the initial `/` bundle does not pull
 * the full 48-line editorial prose library before entering Studio.
 */
export const LIFE_LENS_PRESETS: readonly LifeLensPreset[] = [
  {
    id: 'highlights',
    label: 'Signature Story',
    subtitle: 'Sun, Moon, Venus & Jupiter across MC and complete horizon curves',
    planets: ['Sun', 'Moon', 'Venus', 'Jupiter'],
    angles: ['MC', 'ASC', 'DSC'],
  },
  {
    id: 'love',
    label: 'Love & Connection',
    subtitle: 'Venus, Moon & Sun along complete relationship horizons',
    planets: ['Venus', 'Moon', 'Sun', 'Jupiter'],
    angles: ['DSC', 'ASC', 'IC'],
  },
  {
    id: 'career',
    label: 'Career & Calling',
    subtitle: 'Sun, Jupiter, Saturn & Mars along public meridians and horizons',
    planets: ['Sun', 'Jupiter', 'Saturn', 'Mars', 'Mercury'],
    angles: ['MC', 'ASC', 'DSC'],
  },
  {
    id: 'luck',
    label: 'Growth & Opportunity',
    subtitle: 'Jupiter, Sun & Venus for expansive horizons',
    planets: ['Jupiter', 'Sun', 'Venus', 'Uranus'],
    angles: ['MC', 'ASC', 'DSC', 'IC'],
  },
  {
    id: 'peace',
    label: 'Calm & Sanctuary',
    subtitle: 'Moon, Venus, Neptune & Jupiter on home roots and horizons',
    planets: ['Moon', 'Venus', 'Neptune', 'Jupiter'],
    angles: ['IC', 'ASC', 'DSC'],
  },
  {
    id: 'healing',
    label: 'Healing & Renewal',
    subtitle: 'Chiron, Moon & Neptune across roots and emotional horizons',
    planets: ['Chiron', 'Moon', 'Neptune'],
    angles: ['IC', 'ASC', 'DSC', 'MC'],
  },
  {
    id: 'soul-path',
    label: 'Soul Path',
    subtitle: 'North Node, Sun & Jupiter along calling meridians and horizons',
    planets: ['NorthNode', 'Sun', 'Jupiter'],
    angles: ['MC', 'ASC', 'DSC', 'IC'],
  },
  {
    id: 'all',
    label: 'All 48',
    subtitle: 'All 12 celestial bodies across all 4 angles',
    planets: [...ALL_PLANETS],
    angles: [...ALL_ANGLES],
  },
] as const;
