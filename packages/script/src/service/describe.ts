import type { Analysis, Resolution } from '../semantic/symbols';
import { typeToString, type Type } from '../semantic/types';
import type { FunctionSpec, ParamSpec } from '../stdlib/spec';
import { pathAt } from './locate';

export interface Description {
  from: number;
  to: number;
  title: string;
  detail: string;
  summary: string;
}

const paramText = (param: ParamSpec): string =>
  `${param.name}${param.optional ? '?' : ''}: ${typeToString(param.type)}`;

export const builtinSignature = (spec: FunctionSpec): string => {
  const params = spec.params.map(paramText);
  if (spec.rest) params.push(`...${paramText(spec.rest)}`);
  const returns =
    typeof spec.returns === 'function'
      ? ''
      : ` -> ${typeToString(spec.returns)}`;
  return `${spec.name}(${params.join(', ')})${returns}`;
};

const typeLabel = (type: Type): string => typeToString(type);

const resolutionText = (
  resolution: Resolution,
): { title: string; detail: string; summary: string } | undefined => {
  switch (resolution.kind) {
    case 'variable': {
      const symbol = resolution.symbol;
      return {
        title: `${symbol.origin} ${symbol.name}: ${typeLabel(symbol.type)}`,
        detail: symbol.qualifier,
        summary: '',
      };
    }
    case 'value':
      return {
        title: `${resolution.spec.name}: ${typeLabel(resolution.spec.type)}`,
        detail: resolution.spec.category,
        summary: resolution.spec.summary,
      };
    case 'builtin':
      return {
        title: builtinSignature(resolution.spec),
        detail: resolution.spec.category,
        summary: resolution.spec.summary,
      };
    case 'function': {
      const symbol = resolution.symbol;
      const params = symbol.params
        .map((param) => `${param.name}: ${typeLabel(param.type)}`)
        .join(', ');
      return {
        title: `fn ${symbol.name}(${params}) -> ${typeLabel(symbol.returnType)}`,
        detail: 'function',
        summary: '',
      };
    }
    default: {
      const fields = resolution.symbol.fields
        .map((field) => `${field.name}: ${typeLabel(field.type)}`)
        .join(', ');
      return {
        title: `type ${resolution.symbol.name} { ${fields} }`,
        detail: 'type',
        summary: '',
      };
    }
  }
};

export const describeAt = (
  analysis: Analysis,
  offset: number,
): Description | undefined => {
  const path = pathAt(analysis.program, offset);
  for (let index = path.length - 1; index >= 0; index -= 1) {
    const node = path[index];
    if (!node) continue;
    const parent = path[index - 1];
    const callee =
      parent?.kind === 'call' && Reflect.get(parent, 'callee') === node
        ? analysis.calls.get(parent.id)?.callee
        : undefined;
    const resolution = callee ?? analysis.resolutions.get(node.id);
    const text = resolution ? resolutionText(resolution) : undefined;
    if (text) {
      return { from: node.span.start, to: node.span.end, ...text };
    }
    const enumMember = analysis.enums.get(node.id);
    if (enumMember !== undefined) {
      return {
        from: node.span.start,
        to: node.span.end,
        title: `enum member ${enumMember}`,
        detail: 'enum',
        summary: '',
      };
    }
    const info = analysis.info.get(node.id);
    if (info && node.kind !== 'block' && node.kind !== 'expressionStatement') {
      return {
        from: node.span.start,
        to: node.span.end,
        title: typeLabel(info.type),
        detail: info.qualifier,
        summary: '',
      };
    }
  }
  return undefined;
};
