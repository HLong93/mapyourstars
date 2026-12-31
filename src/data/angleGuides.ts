import type { AngleRoute } from './angleRoutes';

interface GuideCopy {
  headline: string;
  description: string;
  lead: string;
  geometry: string;
  cities: [string, string];
  observation: string;
  question: string;
  practice: string;
}

export const ANGLE_GUIDES: Record<AngleRoute['path'], GuideCopy> = {
  '/lines/venus-dsc': {
    headline: 'Venus DSC Line: Where Venus Sets',
    description: 'Trace the Venus Descendant line from Stockholm to Port Louis, compare two chart times and explore the relationship symbolism on a 3D map.',
    lead: 'The Venus Descendant line marks places where Venus was setting at the instant of your chart. You may see it written as Venus DC or DS. Both mean DSC, the western horizon.',
    geometry: 'Follow the curve from Sweden toward Mauritius. Venus has a southerly declination in this example. At Stockholm’s northern latitude it spends less time above the horizon than at Port Louis, so the two places can see it set at nearly the same instant despite their different longitudes.',
    cities: ['stockholm', 'port-louis'],
    observation: 'Port Louis starts closer. Move the clock forward fifteen minutes and Stockholm is closer instead. A list of permanent “Venus cities” would miss that reversal.',
    question: 'What makes it easy to meet someone twice?',
    practice: 'Astrologers associate Venus with affection and taste, and the Descendant with one-to-one encounters. If you are comparing neighborhoods, look for a recurring activity you would attend even on your own. A weekly choir rehearsal gives you a different chance to build friendships than a single concert. The curve cannot predict a relationship.',
  },
  '/lines/jupiter-asc': {
    headline: 'Jupiter ASC Line: Where Jupiter Rises',
    description: 'See why the Jupiter Ascendant line curves between Namibia and France. Check its distance from Windhoek and Marseille, then isolate it on the globe.',
    lead: 'Jupiter ASC, also called Jupiter AC, is the rising line. Stand on it at the chart instant and Jupiter’s center is crossing the eastern horizon, even if daylight makes it invisible.',
    geometry: 'Jupiter lies north of the celestial equator in this example. At Marseille it rises more than six sidereal hours before upper transit; at Windhoek it rises less than six hours before transit. That difference bends the rising line westward as you travel north between these cities.',
    cities: ['windhoek', 'marseille'],
    observation: 'Both cities start within 15 km of the rising curve, even though they sit in different hemispheres. At 12:15 UTC both distances exceed 300 km. Try the same time check before comparing two close matches on your own chart.',
    question: 'What would you try as a newcomer?',
    practice: 'In astrology, Jupiter often represents learning and the Ascendant describes how you approach a new situation. Pick one thing you would like to learn, then check who teaches it locally, which language they use and whether you can join mid-term. Proximity to the line says nothing about admission or success.',
  },
  '/lines/sun-mc': {
    headline: 'Sun MC Line: Finding the Solar Midheaven',
    description: 'Find the Sun MC line at local solar noon, compare London with Paris and see how a small change in chart time shifts the meridian on a 3D map.',
    lead: 'A Sun MC line joins places experiencing local apparent solar noon at the same moment. The Sun is at its upper passage across the local meridian. It need not be directly overhead, and the clocks need not read noon.',
    geometry: 'London and Paris use different civil clocks, but their longitudes differ by only a few degrees. At this January instant the Sun is south of the celestial equator. An observer in London sees the Sun low in the southern sky at culmination, not at the zenith.',
    cities: ['london', 'paris'],
    observation: 'The meridian lies between London and Paris at the first instant. Fifteen minutes later it has moved west of both. Paris is then farther away by nearly another 275 km, even though neither city has moved on the map.',
    question: 'Where would your work be visible?',
    practice: 'A common symbolic reading pairs the Sun with self-expression and the Midheaven with public roles. Decide whose attention matters to you. A designer seeking peer feedback might compare open studio nights rather than count large employers. The meridian cannot forecast recognition or a promotion.',
  },
  '/lines/saturn-ic': {
    headline: 'Saturn IC Line: The Lower Meridian and Home',
    description: 'Locate Saturn at lower transit, compare Halifax and Córdoba at two UTC times and learn how the IC differs from Saturn rising or setting.',
    lead: 'Saturn IC marks lower transit. The initials stand for Imum Coeli, the end of the meridian opposite the Midheaven. This is a crossing of the meridian, not the moment Saturn disappears below the horizon.',
    geometry: 'Start at the longitude where Saturn is on the upper meridian and turn the globe halfway around. The resulting IC longitude is the same in Canada and Argentina. Latitude still affects how far below the horizon Saturn appears; lower transit does not mean directly underfoot.',
    cities: ['halifax', 'cordoba'],
    observation: 'Halifax is almost equally far from the line at both times because the meridian passes from one side of the city to the other. Córdoba ends up closer. Two similar distances can hide a change in direction.',
    question: 'Which routines could you sustain at home?',
    practice: 'Astrologers often read Saturn as responsibility and the IC as private life. Before a long stay, sketch an ordinary week: include care duties, shopping and the trip home after work. Check the actual timetable and lease terms. A Saturn IC line cannot tell you whether a home will feel secure or lonely.',
  },
  '/lines/pluto-mc': {
    headline: 'Pluto MC Line: Reading Pluto at Upper Transit',
    description: 'Compare Pluto’s Midheaven distance from Reykjavík and Recife, distinguish the MC from the IC and open a 3D map filtered to Pluto MC.',
    lead: 'A Pluto line can mean four different things. Pluto MC selects only the places where Pluto crosses the upper meridian. Its opposite line, Pluto IC, describes lower transit at the same instant.',
    geometry: 'Pluto moves slowly against the stars, yet its Midheaven line can cross several degrees of longitude in minutes because Earth rotates. The example meridian runs through the Atlantic. A degree of longitude spans less ground near Reykjavík than near Recife, so compare kilometers rather than counting grid squares.',
    cities: ['reykjavik', 'recife'],
    observation: 'At first Reykjavík is nearer. A quarter hour later Recife is the nearer city. The change comes mainly from Earth’s rotation, not a sudden shift in Pluto’s orbit.',
    question: 'Who makes decisions in a public role?',
    practice: 'Astrological readings of Pluto MC often focus on authority and changes in responsibility. For a prospective job, ask who sets priorities, who controls the budget and how disagreements get resolved. The chart cannot establish whether an organization is safe or predict a career upheaval.',
  },
};
