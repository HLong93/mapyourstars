import cities from './relocationCities.json';

const prompts = {
  'new-york': 'Compare a Brooklyn apartment with a Queens alternative. Time both trips to the same Manhattan address after a late shift, including the walk from the subway.',
  london: 'Choose one home on each side of the Thames. Compare the fare zones and count how many river crossings your week would require if your usual line closed.',
  tokyo: 'Start at the station nearest your prospective home. Check the last connection back from Shinjuku and walk the final stretch before choosing a neighborhood.',
  'los-angeles': 'Try the trip from the Westside to a job in Downtown LA at your actual start time. Compare a rail route with driving, including parking and the walk to your desk.',
  paris: 'Compare an apartment inside the périphérique with one near a suburban RER stop. Check the door-to-door journey on Sunday as well as on a weekday morning.',
  miami: 'Time a bus ride from Miami Beach across the MacArthur Causeway to Downtown Miami. Compare it with a Metrorail trip from Brickell to the same office, including the walk from the station.',
  singapore: 'Walk from a flat in Tampines to the MRT station and note where the covered path ends. Compare that trip to Raffles Place with a feeder bus on a rainy morning.',
  sydney: 'For a job near Circular Quay, compare the ferry from Manly with the train from North Sydney. Check how you would get home if you missed the last ferry.',
  barcelona: 'Try the uphill walk from Lesseps station to a flat in Gràcia with groceries. Compare it with the walk from a market to a second flat in the Eixample.',
  dubai: 'Trace the walk from a Dubai Marina apartment to the Metro entrance on your side of Sheikh Zayed Road. For a commute to Business Bay, time the last stretch from the station to your office in the afternoon heat.',
} as const;

export const CITY_GUIDES = Object.entries(prompts).map(([id, prompt]) => {
  const city = cities.find(c => c.id === id);
  if (!city) throw new Error(`Missing atlas city: ${id}`);
  return { city, prompt, path: `/cities/${id}` as const,
    headline: `${city.name} astrocartography relocation guide`,
    description: `Explore ${city.name} on the 3D globe, check three planetary lines in a sample UTC window and compare everyday travel before you move.` };
});
export type CityGuide = typeof CITY_GUIDES[number];
