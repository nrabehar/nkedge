import { describe, expect, it } from 'vitest';

import { ICON_STYLE, icons } from './index';

const entries = Object.entries(icons);

describe('icons', () => {
  it('draws every icon with at least one node', () => {
    for (const [name, nodes] of entries) {
      expect(nodes.length, name).toBeGreaterThan(0);
    }
  });

  it('keeps path data to valid commands and numbers', () => {
    for (const [name, nodes] of entries) {
      for (const [kind, attrs] of nodes) {
        if (kind !== 'path') continue;
        expect(attrs.d, name).toMatch(/^[MmLlHhVvCcSsAaZz0-9 .,-]+$/);
        expect(attrs.d.startsWith('M'), name).toBe(true);
      }
    }
  });

  it('keeps every circle inside the grid', () => {
    for (const [name, nodes] of entries) {
      for (const [kind, attrs] of nodes) {
        if (kind !== 'circle') continue;
        expect(attrs.cx - attrs.r, name).toBeGreaterThanOrEqual(0);
        expect(attrs.cy - attrs.r, name).toBeGreaterThanOrEqual(0);
        expect(attrs.cx + attrs.r, name).toBeLessThanOrEqual(24);
        expect(attrs.cy + attrs.r, name).toBeLessThanOrEqual(24);
      }
    }
  });

  it('shares one 24 by 24 grid', () => {
    expect(ICON_STYLE.viewBox).toBe('0 0 24 24');
  });
});
