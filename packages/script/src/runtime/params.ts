import type { ParamDefinition } from '../semantic/symbols';
import { SOURCE_NAMES } from '../stdlib/market';
import { isSession } from '../stdlib/session';
import { toNumber, type Value } from './value';

const clamp = (value: number, definition: ParamDefinition): number => {
  let result = value;
  if (definition.min !== undefined && result < definition.min)
    result = definition.min;
  if (definition.max !== undefined && result > definition.max)
    result = definition.max;
  return result;
};

const coerce = (definition: ParamDefinition, raw: Value): Value => {
  const fallback = definition.defaultValue;
  switch (definition.kind) {
    case 'int':
    case 'number':
    case 'percent': {
      const value = toNumber(raw ?? fallback);
      if (Number.isNaN(value)) return toNumber(fallback);
      const bounded = clamp(value, definition);
      return definition.kind === 'int' ? Math.trunc(bounded) : bounded;
    }
    case 'bool':
      return typeof raw === 'boolean' ? raw : fallback === true;
    case 'color':
      return typeof raw === 'number' && !Number.isNaN(raw) ? raw : fallback;
    case 'source':
      return typeof raw === 'string' &&
        SOURCE_NAMES.some((name) => name === raw)
        ? raw
        : fallback;
    case 'session':
      return typeof raw === 'string' && isSession(raw) ? raw : fallback;
    case 'choice':
      return typeof raw === 'string' && definition.options?.includes(raw)
        ? raw
        : fallback;
    default:
      return typeof raw === 'string' ? raw : fallback;
  }
};

export const resolveParams = (
  definitions: readonly ParamDefinition[],
  overrides: Readonly<Record<string, Value>> = {},
): Record<string, Value> => {
  const resolved: Record<string, Value> = {};
  for (const definition of definitions) {
    resolved[definition.name] = coerce(definition, overrides[definition.name]);
  }
  return resolved;
};
