export const TONES = {
  good: { colors: ['#10b981', '#14b8a6'], text: 'text-emerald-700 dark:text-emerald-300' },
  mid: { colors: ['#f59e0b', '#f97316'], text: 'text-amber-700 dark:text-amber-300' },
  bad: { colors: ['#dc2626', '#e11d48'], text: 'text-rose-700 dark:text-rose-300' },
}

export const CITIES = [
  { id: 'kolkata', name: 'Kolkata', pm25: 105 },
  { id: 'howrah', name: 'Howrah', pm25: 145 },
  { id: 'delhi', name: 'Delhi NCR', pm25: 265 },
  { id: 'mumbai', name: 'Mumbai', pm25: 72 },
  { id: 'bengaluru', name: 'Bengaluru', pm25: 45 },
]

export const GUIDELINES = { who: 15, naaqs: 60 }

export const IAQ = {
  openFactor: 0.92,
  hacks: [
    {
      id: 'seal',
      label: 'Seal windows at peak smog',
      note: '≈58% of outdoor gets in',
      factor: 0.58,
      type: 'seal',
    },
    {
      id: 'hepa',
      label: 'HEPA purifier',
      note: '≈75% cut in a closed room',
      factor: 0.25,
      type: 'filter',
    },
    {
      id: 'diy',
      label: 'DIY MERV-13 box fan',
      note: '≈56% cut in a large room',
      factor: 0.44,
      type: 'filter',
    },
    {
      id: 'ac',
      label: 'AC on recirculate',
      note: '≈38% cut with a good filter',
      factor: 0.62,
      type: 'filter',
    },
    {
      id: 'exhaust',
      label: 'Kitchen exhaust while cooking',
      note: 'removes ≈22 µg/m³ source',
      add: 22,
      type: 'source',
    },
    {
      id: 'incense',
      label: 'Zero incense or candles',
      note: 'removes ≈15 µg/m³ source',
      add: 15,
      type: 'source',
    },
  ],
}

export const WINTER_DAYS = 120

export const TRANSPORT = [
  { id: 'petrol', name: 'Petrol car', g: 149 },
  { id: 'diesel', name: 'Diesel car', g: 139 },
  { id: 'moto', name: 'Motorcycle', g: 103 },
  { id: 'bus', name: 'Bus', g: 80 },
  { id: 'ev', name: 'Electric car', g: 69 },
  { id: 'rail', name: 'Metro / rail', g: 33 },
  { id: 'active', name: 'Cycle / walk', g: 0 },
]

export const SENSITIVE_GROUPS = ['children', 'elderly', 'asthma']

export const FIELD_CLASS =
  'h-9 w-full rounded-lg border border-border/60 bg-white/50 dark:bg-stone-900/40 backdrop-blur-md px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50'
