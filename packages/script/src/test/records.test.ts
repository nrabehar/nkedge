import { describe, expect, it } from 'vitest';

import { diagnose, execute, seriesOf, values } from './helpers';

const HEADER = 'indicator "T"\n';
const TYPE = 'type Level {\n price: number\n weight: number = 2\n}\n';

const shown = (source: string, closes: readonly number[]) =>
  values(seriesOf(execute(HEADER + source, closes).outputs, 0));

describe('record types', () => {
  it('builds a record with named fields and defaults', () => {
    expect(
      shown(
        `${TYPE}let l = Level(price: close)\nshow l.price * l.weight`,
        [1, 2, 3],
      ),
    ).toEqual([2, 4, 6]);
  });

  it('calls methods on a record', () => {
    const source = `${TYPE}fn Level.scaled(self, factor: number) = self.price * factor\nlet l = Level(price: close)\nshow l.scaled(10)`;
    expect(shown(source, [1, 2])).toEqual([10, 20]);
  });

  it('changes a field through a method and keeps it from bar to bar', () => {
    const source = `${TYPE}fn Level.add(self, amount: number) { self.price += amount }\nlet total = Level(price: 0) then total.prev\ntotal.add(close)\nshow total.price`;
    expect(shown(source, [1, 2, 3, 4])).toEqual([1, 3, 6, 10]);
  });

  it('assigns a field directly and reads it back', () => {
    const source = `${TYPE}let l = Level(price: 1)\nl.price = close + 1\nshow l.price`;
    expect(shown(source, [1, 2])).toEqual([2, 3]);
  });

  it('shares a record between names', () => {
    const source = `${TYPE}fn move(spot: Level) { spot.price = 99 }\nlet l = Level(price: close)\nmove(l)\nshow l.price`;
    expect(shown(source, [1, 2])).toEqual([99, 99]);
  });

  it('nests records and lists of records', () => {
    const source = `${TYPE}type Zone {\n top: Level\n bottom: Level\n}\nlet z = Zone(top: Level(price: close + 1), bottom: Level(price: close - 1))\nshow z.top.price - z.bottom.price`;
    expect(shown(source, [5, 6])).toEqual([2, 2]);
  });

  it('keeps a growing list of records across bars', () => {
    const source = `${TYPE}let book: list<Level> = [] then book.prev\npush(book, Level(price: close))\nshow size(book)\nshow last(book).price`;
    const result = execute(HEADER + source, [4, 5, 6]);
    expect(values(seriesOf(result.outputs, 0))).toEqual([1, 2, 3]);
    expect(values(seriesOf(result.outputs, 1))).toEqual([4, 5, 6]);
  });

  it('removes values from a list', () => {
    const source = `let a: list<number> = [] then a.prev\npush(a, close)\nif size(a) > 2 { pop(a) }\nshow size(a)`;
    expect(shown(source, [1, 2, 3, 4])).toEqual([1, 2, 2, 2]);
  });

  it('reports unknown fields, wrong types and missing fields', () => {
    expect(
      diagnose(`${HEADER}${TYPE}let l = Level(price: close)\nshow l.nope`),
    ).toContain('error:S024');
    expect(
      diagnose(`${HEADER}${TYPE}let l = Level(price: "x")\nshow l.price`),
    ).toContain('error:S020');
    expect(
      diagnose(`${HEADER}${TYPE}let l = Level()\nshow l.price`).some((d) =>
        d.startsWith('error'),
      ),
    ).toBe(true);
    expect(
      diagnose(
        `${HEADER}${TYPE}let l = Level(price: 1)\nl.nope = 2\nshow l.price`,
      ).some((d) => d.startsWith('error')),
    ).toBe(true);
  });

  it('refuses an unknown type', () => {
    expect(diagnose(`${HEADER}fn Ghost.run(self) = 1\nshow 1`)).toContain(
      'error:S004',
    );
  });
});
