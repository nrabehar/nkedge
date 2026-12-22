import type { Value } from '../runtime/value';
import { SOURCE_NAMES } from '../stdlib/market';
import type { Expression, Qualifier } from '../syntax/ast';
import {
  DEFAULT_STRATEGY,
  ALLOWS,
  FILLS,
  SIZINGS,
  type StrategySettings,
} from './strategy-settings';
import { type PropertyType } from './schemas';
import type {
  ExprInfo,
  FunctionSymbol,
  ParamKind,
  VariableSymbol,
} from './symbols';
import {
  BOOL,
  COLOR,
  INT,
  NUMBER,
  TEXT,
  listOf,
  maxQualifier,
  type Type,
} from './types';

export interface FunctionFrame {
  symbol: FunctionSymbol;
  returns: ExprInfo[];
}

export const PROPERTY_TYPES: Readonly<Record<PropertyType, Type | undefined>> =
  {
    color: COLOR,
    int: INT,
    number: NUMBER,
    bool: BOOL,
    text: TEXT,
    enum: undefined,
    texts: listOf(TEXT),
  };

export const PARAM_TYPES: Readonly<Record<ParamKind, Type>> = {
  int: INT,
  number: NUMBER,
  bool: BOOL,
  text: TEXT,
  choice: TEXT,
  color: COLOR,
  source: NUMBER,
  percent: NUMBER,
  session: TEXT,
};

export const SOURCE_SET: ReadonlySet<string> = new Set(SOURCE_NAMES);

export const kindOfType = (type: Type): ParamKind | undefined => {
  if (type.kind !== 'primitive') return undefined;
  switch (type.name) {
    case 'int':
    case 'number':
    case 'bool':
    case 'text':
    case 'color':
      return type.name;
    default:
      return undefined;
  }
};

export const info = (
  type: Type,
  qualifier: Qualifier,
  params: readonly VariableSymbol[] = [],
): ExprInfo => ({
  type,
  qualifier,
  params,
});

export const union = (
  lists: readonly (readonly VariableSymbol[])[],
): readonly VariableSymbol[] => [...new Set(lists.flat())];

export const strongest = (
  items: readonly ExprInfo[],
  start: Qualifier = 'const',
): Qualifier =>
  items.reduce<Qualifier>(
    (acc, item) => maxQualifier(acc, item.qualifier),
    start,
  );

export const strategySettings = (
  props: Readonly<Record<string, Value>>,
): StrategySettings => {
  const pickNumber = (key: string, fallback: number, minimum: number) => {
    const value = props[key];
    return typeof value === 'number' && value >= minimum ? value : fallback;
  };
  const sizing = SIZINGS.find((item) => item === props['sizing']);
  const fill = FILLS.find((item) => item === props['fill']);
  const allow = ALLOWS.find((item) => item === props['allow']);
  return {
    capital: pickNumber('capital', DEFAULT_STRATEGY.capital, 1),
    commission: pickNumber('commission', DEFAULT_STRATEGY.commission, 0),
    slippage: pickNumber('slippage', DEFAULT_STRATEGY.slippage, 0),
    size: pickNumber('size', DEFAULT_STRATEGY.size, 0),
    sizing: sizing ?? DEFAULT_STRATEGY.sizing,
    pyramiding: Math.trunc(
      pickNumber('pyramiding', DEFAULT_STRATEGY.pyramiding, 1),
    ),
    leverage: pickNumber('leverage', DEFAULT_STRATEGY.leverage, 0.01),
    fill: fill ?? DEFAULT_STRATEGY.fill,
    allow: allow ?? DEFAULT_STRATEGY.allow,
    maxDrawdown: pickNumber('maxDrawdown', DEFAULT_STRATEGY.maxDrawdown, 0),
    maxDailyLoss: pickNumber('maxDailyLoss', DEFAULT_STRATEGY.maxDailyLoss, 0),
    maxLossStreak: Math.trunc(
      pickNumber('maxLossStreak', DEFAULT_STRATEGY.maxLossStreak, 0),
    ),
    maxDailyOrders: Math.trunc(
      pickNumber('maxDailyOrders', DEFAULT_STRATEGY.maxDailyOrders, 0),
    ),
    maintenance: pickNumber('maintenance', DEFAULT_STRATEGY.maintenance, 0),
  };
};

export const dottedName = (node: Expression): string | undefined => {
  if (node.kind === 'identifier') return node.name;
  if (node.kind === 'member') {
    const base = dottedName(node.object);
    return base === undefined ? undefined : `${base}.${node.property}`;
  }
  return undefined;
};
