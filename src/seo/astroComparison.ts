import type { FaqEntry } from './routesManifest';

export const comparison = {
  path: '/vs-astro-com',
  title: 'MapYourStars vs Astro.com AstroClick Travel: 3D or 2D?',
  description: 'Compare a free 3D astrocartography globe and ranked cities with Astro.com’s 2D travel map. See how scores work and preview the optional $19 report.',
  modified: '2026-12-30',
  source: 'https://www.astro.com/cgi/aclch.cgi?btyp=acm',
  faqs: [
    {
      question: 'Which map should I use if I already know my destination?',
      answer: 'Start with AstroClick Travel if you want to click a particular point and read its interpretation. Try the MapYourStars globe if you also want to see how that city compares with other destinations.',
    },
    {
      question: 'Is a 3D globe more accurate than a 2D map?',
      answer: 'No. A globe lets you follow a line across the edge of a flat map without a break. A flat map lets you see distant regions at once. The projection alone tells you nothing about calculation accuracy.',
    },
    {
      question: 'Does a higher city score mean I should move there?',
      answer: 'No. A score reflects the weights MapYourStars assigns to nearby lines. A Career score of 80 does not mean an 80% chance of getting a job. Check work eligibility, housing costs and local conditions separately.',
    },
    {
      question: 'Why might the same city look different on two maps?',
      answer: 'First check the birth date, local time and birthplace. Then compare the same planet and angle at the same point. A reading for a crossing and a score that combines several lines answer different questions.',
    },
    {
      question: 'What if I only know my approximate birth time?',
      answer: 'Try the earliest and latest plausible times. If a nearby line or the order of your cities changes, treat that result as time-sensitive. A more detailed report cannot recover a missing birth time.',
    },
    {
      question: 'Do I need the $19 Personal report to try MapYourStars?',
      answer: 'No. You can explore the globe, see your leading cities and read Chapter I for free. The optional $19 Personal edition is a one-time purchase for the full report, not a subscription.',
    },
  ] satisfies FaqEntry[],
};
