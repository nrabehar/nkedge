import { calendarFunctions } from './calendar';
import { feedFunctions } from './feed';
import { colorFunctions, colorValues } from './color';
import { analysisFunctions } from './analysis';
import { indicatorFunctions, indicatorValues } from './indicators';
import { moreIndicatorFunctions } from './indicators-more';
import { listFunctions as listSpecs, listToolkit } from './lists';
import { containerFunctions, mapFunctions } from './maps';
import { matrixFunctions } from './matrices';
import { accountValues } from './account';
import { marketValues } from './market';
import { mathFunctions, mathValues } from './math';
import type { FunctionSpec, ValueSpec } from './spec';
import { sessionFunctions } from './session';
import { textFunctions } from './text';

const index = <T extends { name: string }>(
  items: readonly T[],
): ReadonlyMap<string, T> => new Map(items.map((item) => [item.name, item]));

const allFunctions: readonly FunctionSpec[] = [
  ...mathFunctions,
  ...indicatorFunctions,
  ...moreIndicatorFunctions,
  ...analysisFunctions,
  ...colorFunctions,
  ...textFunctions,
  ...sessionFunctions,
  ...calendarFunctions,
  ...feedFunctions,
  ...listSpecs,
  ...listToolkit,
  ...mapFunctions,
  ...containerFunctions,
  ...matrixFunctions,
];

const allValues: readonly ValueSpec[] = [
  ...marketValues,
  ...accountValues,
  ...mathValues,
  ...indicatorValues,
  ...colorValues,
];

const functions = index(allFunctions);
const values = index(allValues);

const namespaces: ReadonlySet<string> = new Set(
  allValues
    .map((value) => value.name)
    .filter((name) => name.includes('.'))
    .map((name) => name.split('.')[0] ?? ''),
);

export const findFunction = (name: string): FunctionSpec | undefined =>
  functions.get(name);

export const findValue = (name: string): ValueSpec | undefined =>
  values.get(name);

export const isNamespace = (name: string): boolean => namespaces.has(name);

export const listFunctions = (): readonly FunctionSpec[] => allFunctions;

export const listValues = (): readonly ValueSpec[] => allValues;
