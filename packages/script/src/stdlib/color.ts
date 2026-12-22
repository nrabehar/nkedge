import { isMissing, MISSING, toNumber } from '../runtime/value';
import { COLOR, INT, NUMBER } from '../semantic/types';
import {
  optional,
  pure,
  required,
  type FunctionSpec,
  type ValueSpec,
} from './spec';

const rgba = (red: number, green: number, blue: number, alpha = 255): number =>
  (((red & 255) << 24) |
    ((green & 255) << 16) |
    ((blue & 255) << 8) |
    (alpha & 255)) >>>
  0;

const channel = (color: number, shift: number): number =>
  Number.isNaN(color) ? MISSING : (color >>> shift) & 255;

export const PALETTE: Readonly<Record<string, number>> = {
  aqua: 0x00bcd4ff,
  black: 0x000000ff,
  blue: 0x2962ffff,
  fuchsia: 0xe040fbff,
  gray: 0x787b86ff,
  green: 0x089981ff,
  lime: 0x00e676ff,
  maroon: 0x880e4fff,
  navy: 0x311b92ff,
  olive: 0x808000ff,
  orange: 0xff9800ff,
  purple: 0x9c27b0ff,
  red: 0xf23645ff,
  silver: 0xb2b5beff,
  teal: 0x00897bff,
  white: 0xffffffff,
  yellow: 0xfdd835ff,
};

export const colorValues: ValueSpec[] = Object.entries(PALETTE).map(
  ([name, value]) => ({
    name,
    category: 'color',
    summary: `The color ${name}`,
    type: COLOR,
    qualifier: 'const',
    read: () => value,
  }),
);

const mix = (from: number, to: number, ratio: number): number => {
  const parts = [24, 16, 8, 0].map((shift) =>
    Math.round(
      channel(from, shift) +
        (channel(to, shift) - channel(from, shift)) * ratio,
    ),
  );
  return rgba(parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 255);
};

const define = (
  name: string,
  summary: string,
  params: FunctionSpec['params'],
  returns: FunctionSpec['returns'],
  impl: ReturnType<FunctionSpec['create']>,
): FunctionSpec => ({
  name,
  category: 'color',
  summary,
  params,
  returns,
  result: 'args',
  stateful: false,
  create: pure(impl),
});

const hslToRgb = (
  hue: number,
  saturation: number,
  lightness: number,
): [number, number, number] => {
  const wrapped = ((hue % 360) + 360) % 360;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const section = wrapped / 60;
  const second = chroma * (1 - Math.abs((section % 2) - 1));
  const base: [number, number, number] =
    section < 1
      ? [chroma, second, 0]
      : section < 2
        ? [second, chroma, 0]
        : section < 3
          ? [0, chroma, second]
          : section < 4
            ? [0, second, chroma]
            : section < 5
              ? [second, 0, chroma]
              : [chroma, 0, second];
  const shift = lightness - chroma / 2;
  return [
    Math.round((base[0] + shift) * 255),
    Math.round((base[1] + shift) * 255),
    Math.round((base[2] + shift) * 255),
  ];
};

const WHITE = 0xffffffff;
const BLACK = 0x000000ff;

const shade = (color: number, amount: number): number => {
  const target = amount >= 0 ? WHITE : BLACK;
  const blended = mix(color, target, Math.min(1, Math.abs(amount)));
  return ((blended & 0xffffff00) | (color & 255)) >>> 0;
};

export const colorFunctions: FunctionSpec[] = [
  define(
    'hsl',
    'Build a color from hue (0 to 360), saturation and lightness (0 to 1) and an optional opacity (0 to 1)',
    [
      required('hue', NUMBER),
      required('saturation', NUMBER),
      required('lightness', NUMBER),
      optional('opacity', NUMBER),
    ],
    COLOR,
    (args) => {
      const [red, green, blue] = hslToRgb(
        toNumber(args[0]),
        Math.min(1, Math.max(0, toNumber(args[1]))),
        Math.min(1, Math.max(0, toNumber(args[2]))),
      );
      return rgba(
        red,
        green,
        blue,
        Math.round(
          (isMissing(args[3])
            ? 1
            : Math.min(1, Math.max(0, toNumber(args[3])))) * 255,
        ),
      );
    },
  ),
  define(
    'lighten',
    'Move a color toward white by a fraction from 0 to 1',
    [required('color', COLOR), required('amount', NUMBER)],
    COLOR,
    (args) =>
      Number.isNaN(toNumber(args[0]))
        ? MISSING
        : shade(toNumber(args[0]), Math.abs(toNumber(args[1]))),
  ),
  define(
    'darken',
    'Move a color toward black by a fraction from 0 to 1',
    [required('color', COLOR), required('amount', NUMBER)],
    COLOR,
    (args) =>
      Number.isNaN(toNumber(args[0]))
        ? MISSING
        : shade(toNumber(args[0]), -Math.abs(toNumber(args[1]))),
  ),
  define(
    'blend',
    'Blend two colors, a fraction from 0 (first) to 1 (second) of the way',
    [
      required('first', COLOR),
      required('second', COLOR),
      required('fraction', NUMBER),
    ],
    COLOR,
    (args) =>
      Number.isNaN(toNumber(args[0])) || Number.isNaN(toNumber(args[1]))
        ? MISSING
        : mix(
            toNumber(args[0]),
            toNumber(args[1]),
            Math.min(1, Math.max(0, toNumber(args[2]))),
          ),
  ),
  define(
    'alpha',
    'Set the opacity of a color, from 0 (invisible) to 1 (opaque)',
    [required('color', COLOR), required('opacity', NUMBER)],
    COLOR,
    (args) => {
      const color = toNumber(args[0]);
      if (Number.isNaN(color)) return MISSING;
      const opacity = Math.min(1, Math.max(0, toNumber(args[1])));
      return ((color & 0xffffff00) | Math.round(opacity * 255)) >>> 0;
    },
  ),
  define(
    'rgb',
    'Build a color from red, green and blue (0 to 255) and an optional opacity (0 to 1)',
    [
      required('red', NUMBER),
      required('green', NUMBER),
      required('blue', NUMBER),
      optional('opacity', NUMBER),
    ],
    COLOR,
    (args) =>
      rgba(
        toNumber(args[0]),
        toNumber(args[1]),
        toNumber(args[2]),
        Math.round(
          (isMissing(args[3])
            ? 1
            : Math.min(1, Math.max(0, toNumber(args[3])))) * 255,
        ),
      ),
  ),
  define(
    'gradient',
    'Blend two colors according to where a value sits between a low and a high bound',
    [
      required('value', NUMBER),
      required('low', NUMBER),
      required('high', NUMBER),
      required('lowColor', COLOR),
      required('highColor', COLOR),
    ],
    COLOR,
    (args) => {
      const value = toNumber(args[0]);
      const low = toNumber(args[1]);
      const high = toNumber(args[2]);
      if (Number.isNaN(value) || high === low) return MISSING;
      const ratio = Math.min(1, Math.max(0, (value - low) / (high - low)));
      return mix(toNumber(args[3]), toNumber(args[4]), ratio);
    },
  ),
  ...(
    [
      ['red', 'Red channel of a color (0 to 255)', 24],
      ['green', 'Green channel of a color (0 to 255)', 16],
      ['blue', 'Blue channel of a color (0 to 255)', 8],
    ] as const
  ).map(([name, summary, shift]) =>
    define(`${name}Of`, summary, [required('color', COLOR)], INT, (args) =>
      channel(toNumber(args[0]), shift),
    ),
  ),
];
