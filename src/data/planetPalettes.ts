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
