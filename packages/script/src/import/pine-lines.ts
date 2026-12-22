export interface PineNode {
  text: string;
  line: number;
  children: PineNode[];
}

const stripComment = (line: string): string => {
  let quote = '';
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index] ?? '';
    if (quote) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '/' && line[index + 1] === '/') {
      return line.slice(0, index);
    }
  }
  return line;
};

const depthOf = (text: string): number => {
  let depth = 0;
  let quote = '';
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] ?? '';
    if (quote) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '(' || char === '[') {
      depth += 1;
    } else if (char === ')' || char === ']') {
      depth -= 1;
    }
  }
  return depth;
};

const indentOf = (line: string): number => {
  let width = 0;
  for (const char of line) {
    if (char === ' ') width += 1;
    else if (char === '\t') width += 4;
    else break;
  }
  return width;
};

const CONTINUES = /(?:[+\-*/%<>=?:,]|\band|\bor|\bnot)$/;

interface Logical {
  text: string;
  line: number;
  indent: number;
}

const logicalLines = (source: string): Logical[] => {
  const result: Logical[] = [];
  const physical = source.replaceAll('\r', '').split('\n');
  let pending: Logical | undefined;
  physical.forEach((raw, index) => {
    const body = stripComment(raw).trimEnd();
    if (body.trim() === '') return;
    if (pending) {
      pending.text = `${pending.text} ${body.trim()}`;
    } else {
      pending = { text: body.trim(), line: index + 1, indent: indentOf(body) };
    }
    const continued =
      depthOf(pending.text) > 0 ||
      (CONTINUES.test(pending.text) && !pending.text.endsWith('=>'));
    if (!continued) {
      result.push(pending);
      pending = undefined;
    }
  });
  if (pending) result.push(pending);
  return result;
};

export const buildTree = (source: string): PineNode[] => {
  const roots: PineNode[] = [];
  const stack: { indent: number; node: PineNode }[] = [];
  for (const item of logicalLines(source)) {
    const node: PineNode = { text: item.text, line: item.line, children: [] };
    while (stack.length > 0 && (stack.at(-1)?.indent ?? 0) >= item.indent) {
      stack.pop();
    }
    const parent = stack.at(-1);
    if (parent) parent.node.children.push(node);
    else roots.push(node);
    stack.push({ indent: item.indent, node });
  }
  return roots;
};
