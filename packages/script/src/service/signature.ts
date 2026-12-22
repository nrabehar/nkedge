import { tokenize } from '../syntax/tokenize';
import type { Analysis } from '../semantic/symbols';
import { typeToString } from '../semantic/types';
import { listFunctions } from '../stdlib/registry';
import { builtinSignature } from './describe';

export interface SignatureHelp {
  label: string;
  parameters: string[];
  active: number;
  summary: string;
}

const builtinParameters = (name: string) => {
  const spec = listFunctions().find((item) => item.name === name);
  if (!spec) return undefined;
  const parameters = spec.params.map(
    (param) =>
      `${param.name}${param.optional ? '?' : ''}: ${typeToString(param.type)}`,
  );
  if (spec.rest) {
    parameters.push(`...${spec.rest.name}: ${typeToString(spec.rest.type)}`);
  }
  return {
    label: builtinSignature(spec),
    names: [...spec.params.map((param) => param.name), spec.rest?.name ?? ''],
    parameters,
    summary: spec.summary,
  };
};

const userParameters = (analysis: Analysis | undefined, name: string) => {
  if (!analysis) return undefined;
  for (const symbol of analysis.functions.values()) {
    if (symbol.name !== name && !symbol.name.endsWith(`.${name}`)) continue;
    const parameters = symbol.params.map(
      (param) => `${param.name}: ${typeToString(param.type)}`,
    );
    return {
      label: `${symbol.name}(${parameters.join(', ')}) -> ${typeToString(symbol.returnType)}`,
      names: symbol.params.map((param) => param.name),
      parameters,
      summary: '',
    };
  }
  return undefined;
};

export const signatureAt = (
  text: string,
  offset: number,
  analysis?: Analysis,
): SignatureHelp | undefined => {
  const tokens = tokenize(text).tokens.filter(
    (token) => token.span.end <= offset,
  );
  let depth = 0;
  let commas = 0;
  let segmentStart: number | undefined;
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    const token = tokens[index];
    if (!token || token.kind !== 'operator') continue;
    if (token.text === ')' || token.text === ']' || token.text === '}') depth++;
    else if (token.text === '(' || token.text === '[' || token.text === '{') {
      if (depth > 0) {
        depth--;
        continue;
      }
      if (token.text !== '(') return undefined;
      const callee = tokens[index - 1];
      if (callee?.kind !== 'identifier') return undefined;
      const found =
        userParameters(analysis, callee.text) ?? builtinParameters(callee.text);
      if (!found) return undefined;
      let active = commas;
      const first = segmentStart ?? index + 1;
      const named = tokens[first];
      const sign = tokens[first + 1];
      if (
        named?.kind === 'identifier' &&
        sign?.kind === 'operator' &&
        (sign.text === '=' || sign.text === ':')
      ) {
        const position = found.names.indexOf(named.text);
        if (position >= 0) active = position;
      }
      return {
        label: found.label,
        parameters: found.parameters,
        active: Math.min(active, Math.max(found.parameters.length - 1, 0)),
        summary: found.summary,
      };
    } else if (token.text === ',' && depth === 0) {
      if (commas === 0) segmentStart = index + 1;
      commas++;
    }
  }
  return undefined;
};
