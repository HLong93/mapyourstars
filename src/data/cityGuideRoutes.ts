export const CITY_GUIDE_IDS = [
  'new-york',
  'london',
  'tokyo',
  'los-angeles',
  'paris',
  'miami',
  'singapore',
  'sydney',
  'barcelona',
  'dubai',
] as const;

export type CityGuideId = (typeof CITY_GUIDE_IDS)[number];

export const CITY_GUIDE_ROUTES = CITY_GUIDE_IDS.map((id) => ({
  id,
  path: `/cities/${id}` as const,
}));
