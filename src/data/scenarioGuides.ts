import type { ScenarioRoute } from './scenarioRoutes';

type Guide = {
  headline: string; description: string; cta: string; question: string; practice: string;
  links: [string, string][];
} & ({ task: 'compare' | 'tools'; stops: [string, string][] } | { task: 'nearest' });

export const SCENARIO_GUIDES: Record<ScenarioRoute['path'], Guide> = {
  '/astrocartography-for-career': {
    headline: 'Astrocartography for Career Moves',
    description: 'Compare two job locations on a Sun MC map, then weigh the commute, role and people behind each offer.',
    cta: 'Compare job locations on Sun MC', question: 'Which offer gives you a chance to show your work?',
    task: 'compare', stops: [
      ['new-york', 'Who presents your work to clients? Try the commute at the hour your team starts.'],
      ['london', 'Ask who reviews your projects and confirm work authorization before setting a start date.'],
    ],
    practice: 'Ask both managers for an example of a recent project and who got credit for it. Compare their answers alongside the days you would spend in the office. A smaller Sun MC distance cannot tell you how likely you are to get promoted.',
    links: [['/lines/sun-mc/', 'How the Sun MC line is drawn'], ['/compare-cities/', 'Compare two cities']],
  },
  '/astrocartography-vs-relocation-chart': {
    headline: 'Astrocartography vs. a Relocation Chart',
    description: 'Use a world map to shortlist places, then switch to a relocation chart to examine one city at the same birth moment.',
    cta: 'Start with Moon IC in 3D', question: 'Are you still choosing a city, or looking closely at one?',
    task: 'tools', stops: [['lisbon', 'Start here and note the distance to Moon IC.'], ['tokyo', 'Keep the same UTC instant and compare the distance.']],
    practice: 'If Tokyo is already your destination, open the calculator and select Tokyo. Compare its Ascendant and house placements with Lisbon’s using the same birth instant. The globe link selects a line only; it does not select either city.',
    links: [['/relocation-chart-calculator/', 'Open the relocation chart calculator'], ['/lines/moon-line/', 'Read the Moon line guide']],
  },
  '/astrocartography-for-travel': {
    headline: 'Astrocartography for Travel Planning',
    description: 'Compare stops on a short trip with a Venus ASC map. Keep travel time and your plans beside the line distances.',
    cta: 'Explore Venus ASC in 3D', question: 'How much time will you actually have at each stop?',
    task: 'compare', stops: [
      ['paris', 'Museum day: check the last entry time against your arrival.'],
      ['barcelona', 'Walking day: trace a route from your lodging and mark a shorter return path.'],
      ['lisbon', 'Rest day: leave the first morning free after the transfer.'],
    ],
    practice: 'Check door-to-door travel times before booking. If a late arrival costs you a museum visit, move the visit rather than sorting the trip by Venus ASC distance. The kilometers below measure the gap to a line, not the journey between stops.',
    links: [
      ['/group-astrocartography-trip-planner/', 'Plan a group or team trip for 2–6 travelers'],
      ['/honeymoon-astrocartography/', 'Plan a honeymoon by Venus, Jupiter and Sun lines'],
      ['/lines/venus-line/', 'Read the Venus line guide'],
      ['/for-digital-nomads/', 'Plan a longer remote stay'],
    ],
  },
  '/best-cities-for-jupiter-line': {
    headline: 'How to Find Cities Near Your Jupiter Line',
    description: 'See which cities fall closest to Jupiter ASC on a sample map, then repeat the comparison on your own globe.',
    cta: 'Find Jupiter ASC in 3D', question: 'Closest to Jupiter ASC in this example', task: 'nearest',
    practice: 'Which of these cities would you actually consider? Start with a place that fits your budget and daily routine. On your own globe, check that Jupiter ASC is selected before comparing distances. Changing the birth time or switching to Jupiter MC can change the shortlist. Proximity to one line does not rank overall suitability.',
    links: [['/lines/jupiter-asc/', 'See how Jupiter ASC shifts with time'], ['/lines/jupiter-line/', 'Compare all four Jupiter angles']],
  },
  '/astrocartography-for-education': {
    headline: 'Astrocartography for Studying Abroad',
    description: 'Compare study destinations on a Mercury MC map, then check course fit, language requirements and housing.',
    cta: 'View Mercury MC in 3D', question: 'Which exchange program fits your degree calendar?',
    task: 'compare', stops: [
      ['toronto', 'Confirm the teaching language and whether your required courses accept exchange students.'],
      ['sydney', 'Compare residence move-in dates with orientation and check the trip to campus.'],
      ['singapore', 'Match the last exam date to the start of your next term at home.'],
    ],
    practice: 'Repeat all three checks for each campus. Ask your home department to confirm credit transfer in writing. Mercury MC distance cannot predict admission or resolve a clash between two semesters.',
    links: [['/lines/mercury-line/', 'Read the Mercury line guide'], ['/compare-cities/', 'Compare two study destinations']],
  },
};
