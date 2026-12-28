const REWRITES: readonly (readonly [RegExp, string])[] = [
  [/\(.*?\)/g, ' '],
  [/m\/m/g, 'mom'],
  [/y\/y/g, 'yoy'],
  [/q\/q/g, 'qoq'],
  [/non[- ]?farm/g, 'nonfarm'],
  [/\bcpi\b|consumer price index/g, 'inflation rate'],
  [
    /\b(prel|preliminary|flash|final|adv|advance|2nd est|3rd est|revised)\b/g,
    ' ',
  ],
  [/[^a-z0-9]+/g, ' '],
];

export const titleKey = (title: string): string =>
  REWRITES.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    title.toLowerCase(),
  ).trim();

export const releaseKey = (subject: string, title: string): string =>
  `${subject}|${title
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, ' ')
    .trim()}`;
