import cities from './relocationCities.json';

const prompts = {
  'new-york': 'Compare a Brooklyn apartment with a Queens alternative. Time both trips to the same Manhattan address after a late shift, including the walk from the subway.',
  london: 'Choose one home on each side of the Thames. Compare the fare zones and count how many river crossings your week would require if your usual line closed.',
  tokyo: 'Start at the station nearest your prospective home. Check the last connection back from Shinjuku and walk the final stretch before choosing a neighborhood.',
  'los-angeles': 'Try the trip from the Westside to a job in Downtown LA at your actual start time. Compare a rail route with driving, including parking and the walk to your desk.',
  paris: 'Compare an apartment inside the périphérique with one near a suburban RER stop. Check the door-to-door journey on Sunday as well as on a weekday morning.',
} as const;

export const CITY_GUIDES = Object.entries(prompts).map(([id, prompt]) => {
  const city = cities.find(c => c.id === id);
  if (!city) throw new Error(`Missing atlas city: ${id}`);
  return { city, prompt, path: `/cities/${id}` as const,
    headline: `${city.name} astrocartography relocation guide`,
    description: `Explore ${city.name} on the 3D globe, check three planetary lines in a sample UTC window and compare everyday travel before you move.` };
});
export type CityGuide = typeof CITY_GUIDES[number];
