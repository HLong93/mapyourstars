export interface CelebrityPreset {
  id: string;
  name: string;
  role: string;
  birthDate: string;
  birthTime: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  tz: string;
  note: string;
  roddenRating?: string;
  storyCity?: string;
  storyNote?: string;
}

/**
 * Curated public-archive charts used as one-click demonstrations.
 * Taylor Swift (post-1970) leads index 0 so the first visit displays cleanly
 * without historical timezone caveat banners.
 */
export const CELEBRITY_PRESETS: readonly CelebrityPreset[] = [
  {
    id: 'taylor-swift',
    name: 'Taylor Swift',
    role: 'Singer-Songwriter & Producer',
    birthDate: '1989-12-13',
    birthTime: '05:17',
    city: 'Reading, PA',
    country: 'United States',
    lat: 40.3356,
    lon: -75.9269,
    tz: 'America/New_York',
    roddenRating: 'AA',
    storyCity: 'Nashville',
    storyNote:
      'Her breakthrough years unfolded across North American meridians linking expressive songwriting, storytelling craft, and vast public stages.',
    note: 'Public archive birth data for illustrative demonstration (post-1970 EST record; Reading, Pennsylvania).',
  },
  {
    id: 'frida-kahlo',
    name: 'Frida Kahlo',
    role: 'Painter & Cultural Icon',
    birthDate: '1907-07-06',
    birthTime: '08:30',
    city: 'Coyoacán, Mexico City',
    country: 'Mexico',
    lat: 19.3467,
    lon: -99.1617,
    tz: 'America/Mexico_City',
    roddenRating: 'A',
    storyCity: 'Mexico City',
    storyNote:
      'Her visual language stayed anchored to Casa Azul in Coyoacán while exhibitions carried her fierce self-portraiture to Paris and New York.',
    note: 'Public archive birth data for illustrative demonstration (historical pre-1970 local time approximated via IANA America/Mexico_City).',
  },
  {
    id: 'albert-einstein',
    name: 'Albert Einstein',
    role: 'Theoretical Physicist',
    birthDate: '1879-03-14',
    birthTime: '11:30',
    city: 'Ulm',
    country: 'Germany',
    lat: 48.4011,
    lon: 9.9876,
    tz: 'Europe/Berlin',
    roddenRating: 'AA',
    storyCity: 'Zurich',
    storyNote:
      'Bern, Zurich, Berlin, and Princeton trace an extraordinary arc from quiet patent-office thought experiments to international scientific renown.',
    note: 'Public archive birth data for illustrative demonstration (historical pre-1970 timezone approximated via IANA Europe/Berlin).',
  },
  {
    id: 'princess-diana',
    name: 'Princess Diana',
    role: 'Humanitarian & Public Figure',
    birthDate: '1961-07-01',
    birthTime: '19:45',
    city: 'Sandringham',
    country: 'United Kingdom',
    lat: 52.8297,
    lon: 0.515,
    tz: 'Europe/London',
    roddenRating: 'AA',
    storyCity: 'London',
    storyNote:
      'London remained her gravitational center, while travels across Europe, Africa, and South Asia amplified her humanitarian presence.',
    note: 'Public archive birth data for illustrative demonstration (British Summer Time record mapped via IANA Europe/London).',
  },
] as const;

export const PRESET_DISCLAIMER = 'Public archive birth data for illustrative demonstration.';
