const HAWKISH = [
  'inflation pressures',
  'inflationary pressures',
  'upside risks to inflation',
  'upside risk to inflation',
  'inflation remains too high',
  'inflation remains elevated',
  'elevated inflation',
  'persistent inflation',
  'price pressures',
  'tighten',
  'tightening',
  'tighter',
  'raise interest rates',
  'raise rates',
  'raise the policy rate',
  'rate increase',
  'rate increases',
  'rate hike',
  'rate hikes',
  'further increases',
  'hike',
  'restrictive',
  'sufficiently restrictive',
  'higher for longer',
  'strong labour market',
  'strong labor market',
  'tight labour market',
  'tight labor market',
  'overheating',
  'robust growth',
  'wage growth remains strong',
  'remove accommodation',
  'balance sheet reduction',
  'vigilant',
];

const DOVISH = [
  'rate cut',
  'rate cuts',
  'cut interest rates',
  'cut rates',
  'lower interest rates',
  'lower the policy rate',
  'reduce the policy rate',
  'reduction in the policy rate',
  'easing',
  'ease policy',
  'accommodative',
  'downside risks',
  'downside risk',
  'weaker demand',
  'weak demand',
  'slowdown',
  'slowing economy',
  'rising unemployment',
  'unemployment has risen',
  'labour market has softened',
  'labor market has softened',
  'disinflation',
  'inflation has eased',
  'inflation has declined',
  'inflation is moving down',
  'below target',
  'support the economy',
  'stimulus',
  'patient',
  'softening',
  'subdued',
];

const NEGATIONS = new Set(['not', 'no', 'without', 'nor', 'never', 'unlikely']);

export interface ToneReading {
  score: number;
  confidence: number;
  hawkish: number;
  dovish: number;
}

const escape = (text: string): string =>
  text.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');

const patternOf = (phrases: readonly string[]): RegExp =>
  new RegExp(
    `\\b(${phrases
      .toSorted((a, b) => b.length - a.length)
      .map((phrase) => escape(phrase).replaceAll(' ', '\\s+'))
      .join('|')})\\b`,
    'gi',
  );

const HAWKISH_PATTERN = patternOf(HAWKISH);
const DOVISH_PATTERN = patternOf(DOVISH);

const negated = (text: string, index: number): boolean =>
  text
    .slice(Math.max(0, index - 40), index)
    .toLowerCase()
    .split(/\W+/)
    .slice(-4)
    .some((word) => NEGATIONS.has(word));

const countHits = (text: string, pattern: RegExp): number => {
  let hits = 0;
  for (const match of text.matchAll(pattern)) {
    if (!negated(text, match.index)) hits += 1;
  }
  return hits;
};

const SATURATION = 20;
const SMOOTHING = 2;

export const lexiconTone = (text: string): ToneReading => {
  const hawkish = countHits(text, HAWKISH_PATTERN);
  const dovish = countHits(text, DOVISH_PATTERN);
  const total = hawkish + dovish;
  return {
    score: total === 0 ? 0 : (hawkish - dovish) / (total + SMOOTHING),
    confidence: Math.min(1, total / SATURATION),
    hawkish,
    dovish,
  };
};
