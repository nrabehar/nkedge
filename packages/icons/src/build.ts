import type { IconDefinition, IconNode } from './types';

export const line = (...d: string[]): IconNode => [
  'path',
  { d: d.join(' '), filled: false },
];

export const dot = (cx: number, cy: number, r = 1.6): IconNode => [
  'circle',
  { cx, cy, r, filled: true },
];

export const ring = (cx: number, cy: number, r = 2): IconNode => [
  'circle',
  { cx, cy, r, filled: false },
];

export const icon = (...nodes: IconNode[]): IconDefinition => nodes;

export const solid = (d: string): IconNode => ['path', { d, filled: true }];

export const tint = (d: string, opacity = 0.25): IconNode => [
  'path',
  { d, filled: true, opacity },
];
