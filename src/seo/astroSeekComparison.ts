import type { FaqEntry } from './routesManifest';

export const astroSeekComparison = {
  path: '/vs-astro-seek',
  title: 'MapYourStars vs Astro-Seek: 3D City Comparison or 2D Tables?',
  description:
    'Looking for an Astro-Seek alternative? Compare MapYourStars’ free 3D globe and city comparison tool with Astro-Seek’s 2D maps and tables. For reflection only.',
  modified: '2027-01-02',
  source: 'https://horoscopes.astro-seek.com/astrocartography-online-astro-map-relocation',
  faqs: [
    {
      question: 'Is MapYourStars more accurate than Astro-Seek?',
      answer:
        'No — we don’t claim our projection is “more accurate.” MapYourStars uses VSOP87 astronomical calculations locally in your browser to plot 48 lines and measure spherical surface distances. If two maps look slightly different, check birth time, time zone, and whether the other map is set to Zodio or Mundo projection.',
    },
    {
      question: 'Does a high city score on MapYourStars guarantee I’ll get a job or be happy there?',
      answer:
        'No. Line distances are geometric measurements, and every interpretation on MapYourStars is strictly for reflection only (and entertainment). A high career reflection score never predicts hiring outcomes, salary, visa eligibility, or cost of living — always lead with real-world research.',
    },
    {
      question: 'Can I compare two US or international cities for free without buying the PDF?',
      answer:
        'Yes. Both the interactive 3D globe and the Compare Cities tool are free to use as many times as you like, with no account required.',
    },
    {
      question: 'What does the optional $19 Personal PDF city dossier include?',
      answer:
        'After exploring your free 3D globe and reading Chapter I, the optional $19 one-time Personal dossier unlocks the full written 291-city atlas ranking and structured city notes to keep offline. It is a single one-time payment, never a subscription.',
    },
    {
      question: 'Should I check astrocartography or a relocation chart first?',
      answer:
        'Use astrocartography as a fast wide-angle filter to see which cities sit near major lines, then check a relocation chart once you’ve narrowed down to one or two finalists. Our ACG vs. Relocation Chart guide explains both in plain English.',
    },
  ] satisfies FaqEntry[],
};
