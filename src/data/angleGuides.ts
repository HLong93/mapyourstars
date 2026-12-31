import type { Angle, Planet } from '../engine/types';

export const ANGLE_GUIDES = [
  { path: '/venus-mc-line', planet: 'Venus', angle: 'MC', name: 'Venus MC Line',
    title: 'Venus MC Line: Reputation, Creative Work & Collaboration',
    description: 'Find where Venus culminates on your map. Compare the Venus Midheaven with Venus rising and test how a time shift changes the nearest cities.',
    reading: 'A designer might ask which city puts her work in front of the right collaborators. Venus on the Midheaven is traditionally read through public taste: who commissions the work, whose introductions matter and what people recommend you for. Venus rising shifts that question toward first impressions.',
    test: 'Send the same portfolio to two studios in each city. Track paid briefs separately from compliments. A warm reception can still leave you doing unpaid revisions.' },
  { path: '/jupiter-ac-line', planet: 'Jupiter', angle: 'ASC', name: 'Jupiter AC Line',
    title: 'Jupiter AC Line: Rising, Learning & New Opportunities',
    description: 'Trace Jupiter rising on the eastern horizon. See why the Ascendant curve bends with latitude and compare nearby cities at three chart times.',
    reading: 'The Ascendant (AC or ASC) describes how you enter a situation. Jupiter rising is a useful prompt for the first weeks in a new place: which classes would you join, and what would you volunteer to teach? Jupiter MC asks a different question about recognition in an established role.',
    test: 'Choose one course and one recurring group before a trial stay. After two weeks, check which invitations you could sustain on an ordinary budget. Count the hours in transit as well as the tuition.' },
  { path: '/sun-mc-line', planet: 'Sun', angle: 'MC', name: 'Sun MC Line',
    title: 'Sun MC Line: Career Visibility and Leadership',
    description: 'Locate the solar Midheaven, compare it with the Sun IC meridian and measure how ten minutes can change your distance from the line.',
    reading: 'Sun MC is traditionally associated with visible responsibility. A team lead considering a move might ask who presents the results and who answers for delays. On the opposite Sun IC meridian, the emphasis turns to the private life that supports that work.',
    test: 'Compare two versions of the same job offer. Write down decision rights, public credit and on-call hours. A title can bring exposure without the authority to change a project.' },
  { path: '/saturn-ic-line', planet: 'Saturn', angle: 'IC', name: 'Saturn IC Line',
    title: 'Saturn IC Line: Home, Stability and Long-Term Commitments',
    description: 'Explore Saturn at lower culmination. Compare the IC and MC meridians and test the geography behind a long-term home or relocation reading.',
    reading: 'The Imum Coeli (IC) points toward the foundations of daily life. Saturn here is often read as a question about maintenance: which responsibilities make a home dependable, and which become a burden? Saturn MC puts those obligations in a public or professional setting.',
    test: 'Walk the route from a potential home to the grocery store on a wet weekday. Price a year of repairs, heating and visits to family. A practical routine tells you more about staying power than a weekend viewing.' },
  { path: '/moon-dc-line', planet: 'Moon', angle: 'DSC', name: 'Moon DC Line',
    title: 'Moon DC Line: Moonset, Relationships and Emotional Support',
    description: 'Follow the Moon setting on the western horizon. Compare the Descendant with moonrise and see how time uncertainty affects nearby cities.',
    reading: 'The Descendant (DC or DSC) frames one-to-one encounters. A Moon DC reading asks how care travels between two people, while Moon rising focuses on your own immediate responses. Familiarity with a place cannot tell you whether a particular relationship will last.',
    test: 'During a shared stay, take turns organising meals, errands and time alone. Compare notes separately at the end of the week. Did both people feel able to ask for help and decline a request?' },
] as const satisfies readonly { path: string; planet: Planet; angle: Angle; name: string; title: string; description: string; reading: string; test: string }[];

export type GuidePath = typeof ANGLE_GUIDES[number]['path'];

export function mapAngles(value: string | null): Set<Angle> {
  const angles: Angle[] = ['MC', 'IC', 'ASC', 'DSC'];
  const selected = angles.find(angle => angle === value);
  return new Set(selected ? [selected] : angles);
}
