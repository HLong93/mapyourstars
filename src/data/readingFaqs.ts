// The visible answers and the prerendered FAQPage share this copy.
export const HELP_ARTICLES = [
  {
    id: 'mc', category: 'Map lines', keywords: 'career vocation reputation',
    question: 'What does an MC line mean for work?',
    answer: 'The Midheaven (MC) marks where a planet crossed the upper meridian at your birth. Readers associate it with visibility and public work. For example, a Mercury MC line might prompt you to ask where you would enjoy teaching or speaking. It does not predict a job offer.',
  },
  {
    id: 'ic', category: 'Map lines', keywords: 'family roots rest',
    question: 'How is an IC line different from an MC line?',
    answer: 'The Imum Coeli (IC) marks the lower meridian, opposite the Midheaven. It points to private life in a reading. For a long stay near a Moon IC line, ask what would make a place feel like home after work, from a quiet bedroom to a familiar weekly routine.',
  },
  {
    id: 'asc', category: 'Map lines', keywords: 'east identity',
    question: 'What is a rising or ASC line?',
    answer: 'An Ascendant (ASC) line connects places where a planet was rising on the eastern horizon. Its traditional theme is how you show up in a new setting. On a Sun ASC line, for instance, consider which parts of yourself you would like to express more openly.',
  },
  {
    id: 'dsc', category: 'Map lines', keywords: 'west love partnership',
    question: 'What does a DSC line say about relationships?',
    answer: 'A Descendant (DSC) line traces where a planet was setting on the western horizon. It is read through one-to-one relationships, including collaborations. A Venus DSC line can be a prompt to think about reciprocity, not a promise of romance.',
  },
  {
    id: 'birth-time', category: 'Calculation', keywords: 'unknown approximate accuracy date timezone uncertainty',
    question: 'Do I need my exact birth time?',
    answer: 'Use the local clock time and birthplace on your birth record if possible. Earth turns about one degree in four minutes, so a small time difference can shift a line across cities. Try the ±15 minute check and compare the results. If the time is unknown, avoid drawing conclusions from a narrow crossing.',
  },
  {
    id: 'projection', category: 'Calculation', keywords: 'algorithm spherical geometry distance orb',
    question: 'Why do great-circle lines curve on a flat map?',
    answer: 'The calculator uses the sky at your birth moment to trace meridians and rising or setting horizons on a sphere. Each is part of a great circle. A flat projection bends many of those paths. City distances use the nearest point on the relevant arc, not the number of pixels between two marks on your screen.',
  },
  {
    id: 'privacy', category: 'Privacy & use', keywords: 'data storage local delete server save',
    question: 'Does MapYourStars store my birth details?',
    answer: 'The map runs locally in your browser. Calculating a chart does not save your birth date or time to a server or a permanent browser profile. Starting checkout can keep a report draft with birth details in this tab for up to two hours. Saved places and preferences can persist locally. Treat shared chart links and saved PDFs as private.',
  },
  {
    id: 'unlock', category: 'Billing', keywords: 'payment subscription recurring cancel price purchase',
    question: 'Does a report unlock renew automatically?',
    answer: 'No. The interactive map is free. A single payment unlocks the selected digital report in the purchasing browser, with no subscription or automatic renewal. Use Print / Save as PDF to keep a copy before clearing browser data, which can remove access.',
  },
  {
    id: 'refunds', category: 'Billing', keywords: 'support charges receipt order delivery access',
    question: 'How do I request a refund or recover a missing report?',
    answer: 'For a duplicate charge, missing access or a defective report, email hello@mapyourstars.com with your order reference and a description of the issue. Leave out card and birth details. Support checks delivery and payment records and can restore access or arrange an eligible refund through Waffo to the original payment method. Statutory rights are unaffected.',
  },
  {
    id: 'relocation', category: 'Privacy & use', keywords: 'move legal financial advice predictions',
    question: 'Can a reading tell me where to move?',
    answer: 'No. Astrocartography is for entertainment and reflection. It cannot predict outcomes or replace professional advice. Use a reading to frame questions, then check visa and work rules, housing, health care and your budget independently before making a move.',
  },
] as const;

export const NOMAD_FAQS = [
  {
    question: 'Which of the four cities is best for remote work?',
    answer: 'Start with the meeting you cannot miss. A 14:00 UTC call in January lands at 08:00 in Mexico City and 23:00 in Tokyo. Rule out schedules you cannot sustain before comparing the places left on your map.',
  },
  {
    question: 'Can I compare cities without changing my birthplace?',
    answer: 'Yes. Keep your birth record fixed. In Compare, choose two destinations, then swap one for another. The sky at birth stays the same while each local horizon changes.',
  },
  {
    question: 'What if neither city has a nearby line?',
    answer: 'A gap is not a negative score for daily life. Open each city’s relocated chart and compare its rising sign and Midheaven. Give your trial stay, work schedule and housing options more weight than a distant line.',
  },
  {
    question: 'Can the map tell me whether I can legally work abroad?',
    answer: 'No. The readings are for entertainment and reflection. Check current entry, work and tax rules with official sources or a qualified adviser for your nationality, employment arrangement and length of stay.',
  },
] as const;
