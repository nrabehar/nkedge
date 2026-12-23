import type { PineNode } from './pine-lines';
import { assignmentStart, COMPOUND, parseTokens } from './pine-parse';
import type { PineTranslator } from './pine-translate';
import { tokenizePine } from './pine-syntax';

let counter = 0;

const assignedNames = (nodes: PineNode[]): Set<string> => {
  const names = new Set<string>();
  const visit = (items: PineNode[]) => {
    for (const node of items) {
      const match = /^([A-Za-z_]\w*)\s*(?::=|[-+*/%]=)/.exec(node.text);
      if (match?.[1]) names.add(match[1]);
      visit(node.children);
    }
  };
  visit(nodes);
  return names;
};

interface LoopScope {
  host: PineTranslator;
  mutables: Map<string, string>;
}

const body = (scope: LoopScope, nodes: PineNode[], depth: number): string[] => {
  const pad = '  '.repeat(depth);
  const lines: string[] = [];
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (!node) continue;
    try {
      if (/^if\b/.test(node.text)) {
        const chain = [node];
        while (/^else\b/.test(nodes[index + 1]?.text ?? '')) {
          index += 1;
          const next = nodes[index];
          if (next) chain.push(next);
        }
        lines.push(...branch(scope, chain, depth));
        continue;
      }
      lines.push(...statement(scope, node, depth));
    } catch (error) {
      scope.host.warn(
        `Line not translated: ${error instanceof Error ? error.message : 'syntax error'}`,
      );
    }
  }
  return lines.length > 0 ? lines : [`${pad}let unused = 0`];
};

const branch = (
  scope: LoopScope,
  chain: PineNode[],
  depth: number,
): string[] => {
  const pad = '  '.repeat(depth);
  const lines: string[] = [];
  chain.forEach((node, position) => {
    const tokens = tokenizePine(node.text);
    const isElse = tokens[0]?.text === 'else';
    const skip = isElse ? (tokens[1]?.text === 'if' ? 2 : 0) : 1;
    const test =
      skip > 0 ? ` ${scope.host.emit(parseTokens(tokens, skip))}` : '';
    const keyword = isElse ? (skip === 0 ? 'else' : 'else if') : 'if';
    const open = position === 0 ? pad : `${pad}} `;
    lines.push(`${open}${keyword}${test} {`);
    lines.push(...body(scope, node.children, depth + 1));
  });
  lines.push(`${pad}}`);
  return lines;
};

const statement = (
  scope: LoopScope,
  node: PineNode,
  depth: number,
): string[] => {
  const pad = '  '.repeat(depth);
  const { host } = scope;
  const tokens = tokenizePine(node.text);
  const first = tokens[0]?.text;
  if (first === 'break' || first === 'continue') return [`${pad}${first}`];
  if (first === 'for' || first === 'while') {
    return nested(scope, node, depth);
  }
  const at = assignmentStart(tokens);
  if (at < 0) {
    host.warn(`'${node.text}' is not supported inside a loop`);
    return [];
  }
  const operator = tokens[at]?.text ?? '=';
  const name = tokens
    .slice(0, at)
    .filter((token) => token.type === 'name')
    .at(-1)?.text;
  if (!name) throw new Error('Cannot read the variable name');
  const value = host.emit(parseTokens(tokens, at + 1));
  const local = scope.mutables.get(name);
  if (operator === ':=' || operator in COMPOUND) {
    if (!local) {
      host.warn(`'${name}' is reassigned in a loop before it is declared`);
      return [];
    }
    const base = COMPOUND[operator];
    return [`${pad}${local} = ${base ? `${local} ${base} (${value})` : value}`];
  }
  const target = host.fresh(name);
  scope.mutables.set(name, target);
  host.env.set(name, target);
  return [`${pad}let mut ${target} = ${value}`];
};

const header = (scope: LoopScope, node: PineNode): string => {
  const tokens = tokenizePine(node.text);
  if (tokens[0]?.text === 'while') {
    return `while ${scope.host.emit(parseTokens(tokens, 1))}`;
  }
  const variable = tokens[1]?.text ?? 'i';
  const equals = tokens.findIndex((token) => token.text === '=');
  const toAt = tokens.findIndex((token) => token.text === 'to');
  const byAt = tokens.findIndex((token) => token.text === 'by');
  if (equals < 0 || toAt < 0) throw new Error('Unsupported for loop');
  const slice = (from: number, to: number) => [
    ...tokens.slice(from, to),
    { type: 'end' as const, text: '' },
  ];
  const first = scope.host.emit(parseTokens(slice(equals + 1, toAt), 0));
  const last = scope.host.emit(
    parseTokens(slice(toAt + 1, byAt < 0 ? tokens.length - 1 : byAt), 0),
  );
  const step =
    byAt < 0
      ? ''
      : ` by ${scope.host.emit(parseTokens(slice(byAt + 1, tokens.length - 1), 0))}`;
  scope.host.env.set(variable, variable);
  return `for ${variable} = ${first} to ${last}${step}`;
};

const nested = (scope: LoopScope, node: PineNode, depth: number): string[] => {
  const pad = '  '.repeat(depth);
  const text = header(scope, node);
  return [
    `${pad}${text} {`,
    ...body(scope, node.children, depth + 1),
    `${pad}}`,
  ];
};

export const runLoop = (host: PineTranslator, node: PineNode): void => {
  const names = [...assignedNames(node.children)].filter((name) =>
    host.env.has(name),
  );
  if (names.some((name) => host.pending.has(name))) {
    host.warn('A persistent variable cannot be updated inside a loop');
    return;
  }
  const saved = new Map(host.env);
  const mutables = new Map<string, string>();
  const scope: LoopScope = { host, mutables };
  counter += 1;
  const fnName = `loop_${counter}`;
  const setup: string[] = [];
  for (const name of names) {
    const local = host.fresh(`${name}_m`);
    setup.push(`  let mut ${local} = ${host.env.get(name) ?? name}`);
    mutables.set(name, local);
  }
  for (const [name, local] of mutables) host.env.set(name, local);
  const lines = nested(scope, node, 1);
  host.env = saved;
  if (names.length === 0) {
    host.warn('A loop that changes no variable has no effect and was skipped');
    return;
  }
  const locals = names.map((name) => mutables.get(name) ?? name);
  const result = locals.length === 1 ? locals[0] : `(${locals.join(', ')})`;
  host.lines.push(
    `fn ${fnName}() {\n${[...setup, ...lines, `  ${result}`].join('\n')}\n}`,
  );
  const targets = names.map((name) => {
    const target = host.fresh(name);
    host.env.set(name, target);
    return target;
  });
  host.lines.push(
    targets.length === 1
      ? `let ${targets[0]} = ${fnName}()`
      : `let (${targets.join(', ')}) = ${fnName}()`,
  );
};
