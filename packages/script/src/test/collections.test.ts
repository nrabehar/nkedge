import { describe, expect, it } from 'vitest';

import { listFunctions } from '../stdlib/registry';
import { diagnose, execute, seriesOf, values } from './helpers';

const HEADER = 'indicator "T"\n';

const shown = (source: string, closes: readonly number[], index = 0) =>
  values(seriesOf(execute(HEADER + source, closes).outputs, index));

describe('function names', () => {
  it('are unique across the whole library', () => {
    const names = listFunctions().map((item) => item.name);
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });
});

describe('maps', () => {
  const book = 'let m: map<text, number> = map() then m.prev\n';

  it('keeps values under keys from bar to bar', () => {
    const source = `${book}put(m, if close > 2 { "high" } else { "low" }, close)\nshow size(m)\nshow get(m, "low")\nshow get(m, "high")`;
    const result = execute(HEADER + source, [1, 2, 3, 4]);
    expect(values(seriesOf(result.outputs, 0))).toEqual([1, 1, 2, 2]);
    expect(values(seriesOf(result.outputs, 1))).toEqual([1, 2, 2, 2]);
    expect(values(seriesOf(result.outputs, 2))).toEqual([null, null, 3, 4]);
  });

  it('tests, removes, lists and empties', () => {
    const source = `let m: map<number, number> = map() then m.prev\nput(m, close, close * 10)\nshow if hasKey(m, 2) { 1 } else { 0 }\nshow total(values(m))\nshow size(keys(m))\nif close == 3 { removeKey(m, 1) }\nif close == 4 { clear(m) }\nshow size(m)`;
    const result = execute(HEADER + source, [1, 2, 3, 4]);
    expect(values(seriesOf(result.outputs, 0))).toEqual([0, 1, 1, 1]);
    expect(values(seriesOf(result.outputs, 1))).toEqual([10, 30, 60, 90]);
    expect(values(seriesOf(result.outputs, 3))).toEqual([1, 2, 2, 0]);
  });

  it('checks key and value types', () => {
    expect(
      diagnose(
        `${HEADER}let m: map<text, number> = map()\nshow get(m, "a")`,
      ).some((d) => d.startsWith('error')),
    ).toBe(false);
    expect(
      diagnose(`${HEADER}let m: map<text, number> = 3\nshow 1`).some((d) =>
        d.startsWith('error'),
      ),
    ).toBe(true);
  });
});

describe('lists', () => {
  it('sorts, cuts, joins and reports statistics', () => {
    const source = `fn probe() -> number {\n let mut a = [3, 1, 2]\n sort(a)\n return first(a) * 100 + last(a) * 10 + size(sublist(a, 1))\n}\nshow probe()\nshow median([5, 1, 3])\nshow mean([1, 2, 3, 4])\nshow total(concat([1, 2], [3]))\nshow largest([4, 9, 2]) - smallest([4, 9, 2])`;
    const result = execute(HEADER + source, [0]);
    expect(values(seriesOf(result.outputs, 0))).toEqual([132]);
    expect(values(seriesOf(result.outputs, 1))).toEqual([3]);
    expect(values(seriesOf(result.outputs, 2))).toEqual([2.5]);
    expect(values(seriesOf(result.outputs, 3))).toEqual([6]);
    expect(values(seriesOf(result.outputs, 4))).toEqual([7]);
  });

  it('sorts in descending order and copies without sharing', () => {
    const source = `fn probe() -> number {\n let mut a = [1, 3, 2]\n let b = copy(a)\n sort(a, true)\n return first(a) * 10 + first(b)\n}\nshow probe()`;
    expect(shown(source, [0])).toEqual([31]);
  });
});

describe('matrices', () => {
  it('builds, reads and writes cells', () => {
    const source = `fn probe() -> number {\n let m: matrix = matrix(2, 3, 1)\n setCell(m, 1, 2, 7)\n return cell(m, 1, 2) * 100 + rowCount(m) * 10 + colCount(m)\n}\nshow probe()`;
    expect(shown(source, [0])).toEqual([723]);
  });

  it('multiplies, transposes and inverts', () => {
    const source = `fn probe() -> number {\n let a: matrix = [[1, 2], [3, 4]]\n let product = multiply(a, inverse(a))\n return cell(product, 0, 0) + cell(product, 1, 1) + cell(product, 0, 1)\n}\nshow probe()\nshow determinant([[1, 2], [3, 4]])\nshow cell(transpose([[1, 2, 3]]), 2, 0)\nshow size(rowOf(identity(3), 1))`;
    const result = execute(HEADER + source, [0]);
    expect(values(seriesOf(result.outputs, 0))[0]).toBeCloseTo(2, 9);
    expect(values(seriesOf(result.outputs, 1))[0]).toBeCloseTo(-2, 9);
    expect(values(seriesOf(result.outputs, 2))).toEqual([3]);
    expect(values(seriesOf(result.outputs, 3))).toEqual([3]);
  });

  it('gives none for sizes that do not fit or a matrix without inverse', () => {
    const source = `show cell(multiply([[1, 2]], [[1, 2]]), 0, 0)\nshow cell(inverse([[1, 2], [2, 4]]), 0, 0)`;
    const result = execute(HEADER + source, [0]);
    expect(values(seriesOf(result.outputs, 0))).toEqual([null]);
    expect(values(seriesOf(result.outputs, 1))).toEqual([null]);
  });
});
