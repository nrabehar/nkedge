import type { Statement } from '../syntax/ast';
import { KEYWORDS, PYTHON_KEYWORDS } from '../syntax/tokens';
import type { Span } from '../syntax/source';
import type { Analysis, Resolution } from '../semantic/symbols';
import { calleeOf, pathAt, walk, type Located } from './locate';

const symbolOf = (resolution: Resolution | undefined): object | undefined => {
  if (!resolution) return undefined;
  if (
    resolution.kind === 'variable' ||
    resolution.kind === 'function' ||
    resolution.kind === 'record'
  )
    return resolution.symbol;
  return undefined;
};

const STATEMENTS = new Set([
  'declaration',
  'param',
  'for',
  'forIn',
  'function',
  'typeDeclaration',
]);

const isStatement = (node: Located): node is Located & Statement =>
  STATEMENTS.has(node.kind ?? '');

const nameSpan = (text: string, span: Span, name: string): Span => {
  const slice = text.slice(span.start, span.end);
  const match = new RegExp(
    `\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
  ).exec(slice);
  const start = span.start + (match?.index ?? 0);
  return { start, end: start + name.length };
};

const declarationSpans = (
  analysis: Analysis,
  text: string,
): Map<object, Span> => {
  const spans = new Map<object, Span>();
  walk(analysis.program, (node) => {
    if (!isStatement(node)) return;
    const statement = node;
    const symbols = analysis.declarations.get(node.id);
    if (symbols) {
      if (statement.kind === 'declaration') {
        const pattern = statement.pattern;
        const names =
          pattern.kind === 'identifier' ? [pattern] : pattern.elements;
        names.forEach((identifier, index) => {
          const symbol = symbols[index];
          if (symbol) spans.set(symbol, identifier.span);
        });
      } else if (statement.kind === 'param') {
        const symbol = symbols[0];
        if (symbol) spans.set(symbol, statement.name.span);
      } else if (statement.kind === 'for') {
        const symbol = symbols[0];
        if (symbol) spans.set(symbol, statement.variable.span);
      } else if (statement.kind === 'forIn') {
        const names = statement.indexVariable
          ? [statement.indexVariable, statement.variable]
          : [statement.variable];
        names.forEach((identifier, index) => {
          const symbol = symbols[index];
          if (symbol) spans.set(symbol, identifier.span);
        });
      }
    }
    if (statement.kind === 'function') {
      const symbol = analysis.functions.get(node.id);
      if (symbol) {
        spans.set(symbol, nameSpan(text, node.span, statement.name));
        symbol.params.forEach((param, index) => {
          const declared = statement.params[index];
          if (declared) {
            spans.set(param, {
              start: declared.span.start,
              end: declared.span.start + param.name.length,
            });
          }
        });
      }
    }
    if (statement.kind === 'typeDeclaration') {
      const record = [...analysis.resolutions.values()].find(
        (item) => item.kind === 'record' && item.symbol.name === statement.name,
      );
      if (record?.kind === 'record') {
        spans.set(record.symbol, nameSpan(text, node.span, statement.name));
      }
    }
  });
  return spans;
};

const targetAt = (
  analysis: Analysis,
  offset: number,
): { symbol: object; node: Located } | undefined => {
  const path = pathAt(analysis.program, offset);
  for (let index = path.length - 1; index >= 0; index -= 1) {
    const node = path[index];
    if (!node) continue;
    const parent = path[index - 1];
    const callee =
      parent?.kind === 'call' && Reflect.get(parent, 'callee') === node
        ? analysis.calls.get(parent.id)?.callee
        : undefined;
    const symbol = symbolOf(callee ?? analysis.resolutions.get(node.id));
    if (symbol) return { symbol, node };
  }
  const spans = declarationSpans(analysis, '');
  for (const [symbol, span] of spans) {
    if (span.start <= offset && offset <= span.end)
      return { symbol, node: { id: -1, span } };
  }
  return undefined;
};

export const definitionAt = (
  analysis: Analysis,
  text: string,
  offset: number,
): Span | undefined => {
  const target = targetAt(analysis, offset);
  if (!target) return undefined;
  return declarationSpans(analysis, text).get(target.symbol);
};

export const referencesAt = (
  analysis: Analysis,
  text: string,
  offset: number,
): Span[] => {
  const target = targetAt(analysis, offset);
  if (!target) return [];
  const result: Span[] = [];
  const declared = declarationSpans(analysis, text).get(target.symbol);
  if (declared) result.push(declared);
  const spanById = new Map<number, Span>();
  walk(analysis.program, (node) => {
    spanById.set(node.id, node.span);
  });
  walk(analysis.program, (node) => {
    if (node.kind !== 'call') return;
    const callee = calleeOf(node);
    const resolution = analysis.calls.get(node.id)?.callee;
    if (
      callee &&
      symbolOf(resolution) === target.symbol &&
      !result.some((item) => item.start === callee.span.start)
    ) {
      result.push(callee.span);
    }
  });
  for (const [id, resolution] of analysis.resolutions) {
    if (symbolOf(resolution) !== target.symbol) continue;
    const span = spanById.get(id);
    if (span && !result.some((item) => item.start === span.start)) {
      result.push(span);
    }
  }
  return result.toSorted((a, b) => a.start - b.start);
};

export interface RenameResult {
  edits: { from: number; to: number; insert: string }[];
  error?: string;
}

export const renameAt = (
  analysis: Analysis,
  text: string,
  offset: number,
  name: string,
): RenameResult => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    return { edits: [], error: `'${name}' is not a valid name` };
  }
  if (KEYWORDS.has(name) || PYTHON_KEYWORDS.has(name)) {
    return { edits: [], error: `'${name}' is a keyword` };
  }
  const target = targetAt(analysis, offset);
  if (!target) return { edits: [], error: 'Nothing to rename here' };
  const references = referencesAt(analysis, text, offset);
  const clash = [...analysis.resolutions.values()].some(
    (resolution) =>
      resolution.kind === 'variable' &&
      resolution.symbol.name === name &&
      resolution.symbol !== target.symbol,
  );
  if (clash) {
    return {
      edits: [],
      error: `'${name}' already names something else in this script`,
    };
  }
  return {
    edits: references
      .filter((span) => span.end > span.start)
      .map((span) => ({ from: span.start, to: span.end, insert: name })),
  };
};
