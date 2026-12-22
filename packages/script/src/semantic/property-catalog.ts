import {
  DRAW_SCHEMAS,
  HEADER_SCHEMAS,
  OUTPUT_SCHEMAS,
  PARAM_SCHEMAS,
} from './schemas';
import type { PropertyType, Schema } from './schemas';

export interface PropertyInfo {
  name: string;
  type: PropertyType;
  values: readonly string[];
}

const KIND =
  /^(?:draw:(line|box|ellipse|note)|header:(\w+)|param:(\w+)|(\w+))$/;

const schemaOf = (scope: string): Schema | undefined => {
  const match = KIND.exec(scope);
  if (!match) return undefined;
  const [, shape, header, param, output] = match;
  if (shape) return Reflect.get(DRAW_SCHEMAS, shape);
  if (header) return Reflect.get(HEADER_SCHEMAS, header);
  if (param) return Reflect.get(PARAM_SCHEMAS, param);
  return output ? Reflect.get(OUTPUT_SCHEMAS, output) : undefined;
};

export const listProperties = (scope: string): PropertyInfo[] =>
  Object.entries(schemaOf(scope) ?? {}).map(([name, schema]) => ({
    name,
    type: schema.type,
    values: schema.values ?? [],
  }));
