import type { Planet } from '../engine/types';

/**
 * Curated Jewel-Tone Celestial Palette for Cosmos & Orbit dark globes (12 bodies).
 * Extracted into a zero-WebGL data module so lightweight components (RelocatedWheel,
 * SampleReportPage, SEO guides) never pull Three.js into their bundle.
 */
export const SILK_PLANET_COLORS: Record<Planet, string> = {
  Sun: '#F4C86A',
  Venus: '#F08CA8',
  Mercury: '#72D6E8',
  Moon: '#C2D6F2',
  Jupiter: '#E3A956',
  Mars: '#E87461',
  Saturn: '#B79CE8',
  Uranus: '#5CD6C2',
  Neptune: '#7FA6F0',
  Pluto: '#C98FB8',
  Chiron: '#D98C7A',
  NorthNode: '#74C7B8',
};

/**
 * Rich archival mineral-ink palette calibrated for Atelier hand-pressed ivory vellum (12 bodies).
 */
export const ATELIER_PLANET_COLORS: Record<Planet, string> = {
  Sun: '#9A630A',
  Venus: '#A83A5A',
  Mercury: '#196D7C',
  Moon: '#485E7A',
  Jupiter: '#8A5616',
  Mars: '#B03B28',
  Saturn: '#5B448A',
  Uranus: '#146F61',
  Neptune: '#2E5296',
  Pluto: '#753564',
  Chiron: '#8A4535',
  NorthNode: '#256B62',
};

/**
 * Standard astronomical glyphs for compact canvas labels and chart legends.
 * Pair with accessible text labels in interactive controls.
 */
export const PLANET_GLYPHS: Record<Planet, string> = {
  Sun: '☉',
  Moon: '☽',
  Mercury: '☿',
  Venus: '♀',
  Mars: '♂',
  Jupiter: '♃',
  Saturn: '♄',
  Uranus: '♅',
  Neptune: '♆',
  Pluto: '♇',
  Chiron: '⚷',
  NorthNode: '☊',
};

export interface PlanetPaletteEntry {
  planet: Planet;
  /** Desaturated classical mineral hex color suited to dark observatory maps */
  color: string;
  /** Muted tint for badges, legends, and subtle highlights */
  tint: string;
  /** Mineral pigment name for editorial tooltips */
  pigment: string;
  /** Astronomical Unicode glyph */
  glyph: string;
  /** Concise symbolic motif */
  motif: string;
  /** Human-readable display label (e.g. 'North Node') */
  label: string;
  /** Editorial archetype subtitle */
  archetype: string;
}

/**
 * Classical desaturated mineral palette designed for dark slate observatory maps.
 * Intentionally avoids harsh neon hues so overlapping lines remain legible and serene.
 */
export const PLANET_COLORS: Record<Planet, PlanetPaletteEntry> = {
  Sun: {
    planet: 'Sun',
    color: '#D4A857',
    tint: 'rgba(212, 168, 87, 0.16)',
    pigment: 'Antique Ochre Gold',
    glyph: '☉',
    motif: 'Vitality & visibility',
    label: 'Sun',
    archetype: 'Vitality & Unmistakable Presence',
  },
  Moon: {
    planet: 'Moon',
    color: '#C9CDD4',
    tint: 'rgba(201, 205, 212, 0.14)',
    pigment: 'Pearl Silver',
    glyph: '☽',
    motif: 'Belonging & pulse',
    label: 'Moon',
    archetype: 'Belonging & Emotional Rhythm',
  },
  Mercury: {
    planet: 'Mercury',
    color: '#7FB2B8',
    tint: 'rgba(127, 178, 184, 0.15)',
    pigment: 'Celadon Slate',
    glyph: '☿',
    motif: 'Voice & movement',
    label: 'Mercury',
    archetype: 'Voice, Wit & Live Exchange',
  },
  Venus: {
    planet: 'Venus',
    color: '#C98A95',
    tint: 'rgba(201, 138, 149, 0.16)',
    pigment: 'Dusty Rose Quartz',
    glyph: '♀',
    motif: 'Beauty & magnetism',
    label: 'Venus',
    archetype: 'Beauty, Ease & Magnetism',
  },
  Mars: {
    planet: 'Mars',
    color: '#B86A5E',
    tint: 'rgba(184, 106, 94, 0.16)',
    pigment: 'Burnt Terracotta',
    glyph: '♂',
    motif: 'Drive & nerve',
    label: 'Mars',
    archetype: 'Initiative, Nerve & Heat',
  },
  Jupiter: {
    planet: 'Jupiter',
    color: '#6E93B8',
    tint: 'rgba(110, 147, 184, 0.16)',
    pigment: 'Lapis Horizon',
    glyph: '♃',
    motif: 'Breadth & tailwind',
    label: 'Jupiter',
    archetype: 'Expansion, Luck & Open Sky',
  },
  Saturn: {
    planet: 'Saturn',
    color: '#8E939C',
    tint: 'rgba(142, 147, 156, 0.15)',
    pigment: 'Pewter Graphite',
    glyph: '♄',
    motif: 'Spine & endurance',
    label: 'Saturn',
    archetype: 'Spine, Mastery & Time',
  },
  Uranus: {
    planet: 'Uranus',
    color: '#6AA89E',
    tint: 'rgba(106, 168, 158, 0.15)',
    pigment: 'Oxidized Verdigris',
    glyph: '♅',
    motif: 'Originality & rupture',
    label: 'Uranus',
    archetype: 'Originality & Sudden Awakening',
  },
  Neptune: {
    planet: 'Neptune',
    color: '#8A86B5',
    tint: 'rgba(138, 134, 181, 0.16)',
    pigment: 'Twilight Amethyst',
    glyph: '♆',
    motif: 'Atmosphere & reverie',
    label: 'Neptune',
    archetype: 'Imagination, Fog & Wonder',
  },
  Pluto: {
    planet: 'Pluto',
    color: '#9B6E7B',
    tint: 'rgba(155, 110, 123, 0.16)',
    pigment: 'Aged Garnet',
    glyph: '♇',
    motif: 'Depth & alchemy',
    label: 'Pluto',
    archetype: 'Truth, Power & Shedding Skin',
  },
  Chiron: {
    planet: 'Chiron',
    color: '#D98C7A',
    tint: 'rgba(217, 140, 122, 0.16)',
    pigment: 'Warm Rose Copper',
    glyph: '⚷',
    motif: 'Honest repair',
    label: 'Chiron',
    archetype: 'Honest Repair & Earned Wisdom',
  },
  NorthNode: {
    planet: 'NorthNode',
    color: '#74C7B8',
    tint: 'rgba(116, 199, 184, 0.16)',
    pigment: 'Celestial Pearl Teal',
    glyph: '☊',
    motif: 'Calling & trajectory',
    label: 'North Node',
    archetype: 'Future Calling & Uncharted Pull',
  },
};
