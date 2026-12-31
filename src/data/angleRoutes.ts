import type { Angle, Planet } from '../engine/types';

// Keep the article text and example calculations out of the client router.
export const ANGLE_ROUTES = [
  { path: '/lines/venus-dsc', planet: 'Venus', angle: 'DSC' },
  { path: '/lines/jupiter-asc', planet: 'Jupiter', angle: 'ASC' },
  { path: '/lines/sun-mc', planet: 'Sun', angle: 'MC' },
  { path: '/lines/saturn-ic', planet: 'Saturn', angle: 'IC' },
  { path: '/lines/pluto-mc', planet: 'Pluto', angle: 'MC' },
] as const satisfies readonly { path: `/lines/${string}`; planet: Planet; angle: Angle }[];

export type AngleRoute = typeof ANGLE_ROUTES[number];
