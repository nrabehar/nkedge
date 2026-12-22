import { MISSING, toNumber, type Value } from '../runtime/value';
import { BOOL, INT, NUMBER, VOID, listOf, type Type } from '../semantic/types';
import { optional, pure, required, type FunctionSpec } from './spec';

const MATRIX = listOf(listOf(NUMBER));
const ROW = listOf(NUMBER);

type Grid = number[][];

const MAX_CELLS = 1_000_000;

const gridOf = (value: Value): Grid | undefined => {
  if (!Array.isArray(value)) return undefined;
  const rows: Grid = [];
  for (const row of value) {
    if (!Array.isArray(row)) return undefined;
    rows.push(row.map((cell) => toNumber(cell)));
  }
  return rows;
};

const live = (value: Value): Value[][] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const rows: Value[][] = [];
  for (const row of value) {
    if (!Array.isArray(row)) return undefined;
    rows.push(row);
  }
  return rows;
};

const columns = (grid: Grid): number => grid[0]?.length ?? 0;

const identity = (size: number): Grid =>
  Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_unused, column) => (row === column ? 1 : 0)),
  );

const multiply = (a: Grid, b: Grid): Grid | undefined => {
  if (columns(a) !== b.length) return undefined;
  return a.map((row) =>
    Array.from({ length: columns(b) }, (_, column) =>
      row.reduce(
        (sum, cell, inner) => sum + cell * (b[inner]?.[column] ?? Number.NaN),
        0,
      ),
    ),
  );
};

const eliminate = (
  grid: Grid,
  partner: Grid,
): { det: number; partner: Grid } => {
  const size = grid.length;
  const left = grid.map((row) => [...row]);
  const right = partner.map((row) => [...row]);
  let det = 1;
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (
        Math.abs(left[row]?.[column] ?? 0) >
        Math.abs(left[pivot]?.[column] ?? 0)
      )
        pivot = row;
    }
    const pivotRow = left[pivot];
    if (!pivotRow || Math.abs(pivotRow[column] ?? 0) < 1e-12)
      return { det: 0, partner: right };
    if (pivot !== column) {
      [left[pivot], left[column]] = [left[column] ?? [], left[pivot] ?? []];
      [right[pivot], right[column]] = [right[column] ?? [], right[pivot] ?? []];
      det = -det;
    }
    const base = left[column] ?? [];
    const baseRight = right[column] ?? [];
    const divisor = base[column] ?? 1;
    det *= divisor;
    for (let inner = 0; inner < size; inner += 1) {
      base[inner] = (base[inner] ?? 0) / divisor;
    }
    for (let inner = 0; inner < baseRight.length; inner += 1) {
      baseRight[inner] = (baseRight[inner] ?? 0) / divisor;
    }
    for (let row = 0; row < size; row += 1) {
      if (row === column) continue;
      const target = left[row] ?? [];
      const targetRight = right[row] ?? [];
      const factor = target[column] ?? 0;
      for (let inner = 0; inner < size; inner += 1) {
        target[inner] = (target[inner] ?? 0) - factor * (base[inner] ?? 0);
      }
      for (let inner = 0; inner < targetRight.length; inner += 1) {
        targetRight[inner] =
          (targetRight[inner] ?? 0) - factor * (baseRight[inner] ?? 0);
      }
    }
  }
  return { det, partner: right };
};

const define = (
  name: string,
  summary: string,
  params: FunctionSpec['params'],
  returns: Type,
  impl: (args: readonly Value[]) => Value,
): FunctionSpec => ({
  name,
  category: 'matrices',
  summary,
  params,
  returns,
  result: 'bar',
  stateful: false,
  create: pure((args) => impl(args)),
});

const withGrid = (
  name: string,
  summary: string,
  params: FunctionSpec['params'],
  returns: Type,
  impl: (grid: Grid, args: readonly Value[]) => Value,
): FunctionSpec =>
  define(name, summary, params, returns, (args) => {
    const grid = gridOf(args[0]);
    return grid ? impl(grid, args) : MISSING;
  });

const inside = (grid: Grid, row: number, column: number): boolean =>
  Number.isInteger(row) &&
  Number.isInteger(column) &&
  row >= 0 &&
  column >= 0 &&
  row < grid.length &&
  column < columns(grid);

export const matrixFunctions: FunctionSpec[] = [
  define(
    'matrix',
    'A new matrix of rows by columns, filled with a number (0 by default)',
    [
      required('rows', INT, 'param'),
      required('columns', INT, 'param'),
      optional('fill', NUMBER),
    ],
    MATRIX,
    (args) => {
      const rows = toNumber(args[0]);
      const cols = toNumber(args[1]);
      const fill = Number.isNaN(toNumber(args[2])) ? 0 : toNumber(args[2]);
      if (!(rows >= 0) || !(cols >= 0) || rows * cols > MAX_CELLS)
        return MISSING;
      return Array.from({ length: rows }, () =>
        Array.from({ length: cols }, () => fill),
      );
    },
  ),
  define(
    'identity',
    'The identity matrix of a size',
    [required('size', INT, 'param')],
    MATRIX,
    (args) => {
      const size = toNumber(args[0]);
      return size >= 0 && size * size <= MAX_CELLS ? identity(size) : MISSING;
    },
  ),
  withGrid(
    'cell',
    'The number at a row and a column of a matrix, or none',
    [required('matrix', MATRIX), required('row', INT), required('column', INT)],
    NUMBER,
    (grid, args) => {
      const row = toNumber(args[1]);
      const column = toNumber(args[2]);
      return inside(grid, row, column)
        ? (grid[row]?.[column] ?? MISSING)
        : MISSING;
    },
  ),
  define(
    'setCell',
    'Set the number at a row and a column of a matrix',
    [
      required('matrix', MATRIX),
      required('row', INT),
      required('column', INT),
      required('value', NUMBER),
    ],
    VOID,
    (args) => {
      const rows = live(args[0]);
      const row = toNumber(args[1]);
      const column = toNumber(args[2]);
      const target = rows && Number.isInteger(row) ? rows[row] : undefined;
      if (
        target &&
        Number.isInteger(column) &&
        column >= 0 &&
        column < target.length
      ) {
        target[column] = args[3];
      }
      return undefined;
    },
  ),
  withGrid(
    'rowCount',
    'Number of rows of a matrix',
    [required('matrix', MATRIX)],
    INT,
    (grid) => grid.length,
  ),
  withGrid(
    'colCount',
    'Number of columns of a matrix',
    [required('matrix', MATRIX)],
    INT,
    (grid) => columns(grid),
  ),
  withGrid(
    'rowOf',
    'A copy of one row of a matrix',
    [required('matrix', MATRIX), required('row', INT)],
    ROW,
    (grid, args) => {
      const row = grid[toNumber(args[1])];
      return row ? [...row] : MISSING;
    },
  ),
  withGrid(
    'colOf',
    'A copy of one column of a matrix',
    [required('matrix', MATRIX), required('column', INT)],
    ROW,
    (grid, args) => {
      const column = toNumber(args[1]);
      return Number.isInteger(column) && column >= 0 && column < columns(grid)
        ? grid.map((row) => row[column] ?? MISSING)
        : MISSING;
    },
  ),
  withGrid(
    'transpose',
    'The transposed matrix',
    [required('matrix', MATRIX)],
    MATRIX,
    (grid) =>
      Array.from({ length: columns(grid) }, (_, column) =>
        grid.map((row) => row[column] ?? MISSING),
      ),
  ),
  define(
    'multiply',
    'The product of two matrices, or none when their sizes do not fit',
    [required('left', MATRIX), required('right', MATRIX)],
    MATRIX,
    (args) => {
      const left = gridOf(args[0]);
      const right = gridOf(args[1]);
      return (left && right ? multiply(left, right) : undefined) ?? MISSING;
    },
  ),
  withGrid(
    'determinant',
    'The determinant of a square matrix',
    [required('matrix', MATRIX)],
    NUMBER,
    (grid) =>
      grid.length > 0 && grid.every((row) => row.length === grid.length)
        ? eliminate(grid, identity(grid.length)).det
        : MISSING,
  ),
  withGrid(
    'inverse',
    'The inverse of a square matrix, or none when it has none',
    [required('matrix', MATRIX)],
    MATRIX,
    (grid) => {
      if (grid.length === 0 || !grid.every((row) => row.length === grid.length))
        return MISSING;
      const result = eliminate(grid, identity(grid.length));
      return result.det === 0 ? MISSING : result.partner;
    },
  ),
  withGrid(
    'isSquare',
    'True when a matrix has as many rows as columns',
    [required('matrix', MATRIX)],
    BOOL,
    (grid) =>
      grid.length > 0 && grid.every((row) => row.length === grid.length),
  ),
];
