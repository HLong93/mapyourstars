import type { Angle, Planet } from '../engine/types';

export const SCENARIO_ROUTES = [
  { path: '/astrocartography-for-career', planet: 'Sun', angle: 'MC' },
  { path: '/astrocartography-vs-relocation-chart', planet: 'Moon', angle: 'IC' },
  { path: '/astrocartography-for-travel', planet: 'Venus', angle: 'ASC' },
  { path: '/best-cities-for-jupiter-line', planet: 'Jupiter', angle: 'ASC' },
  { path: '/astrocartography-for-education', planet: 'Mercury', angle: 'MC' },
] as const satisfies readonly { path: string; planet: Planet; angle: Angle }[];

export type ScenarioRoute = typeof SCENARIO_ROUTES[number];
