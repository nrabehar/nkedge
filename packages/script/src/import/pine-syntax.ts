export type PineExpression =
  | { form: 'number'; text: string }
  | { form: 'string'; text: string }
  | { form: 'color'; text: string }
  | { form: 'name'; name: string }
  | { form: 'member'; object: PineExpression; property: string }
  | { form: 'call'; callee: PineExpression; args: PineArgument[] }
  | { form: 'index'; object: PineExpression; index: PineExpression }
  | { form: 'unary'; operator: string; operand: PineExpression }
  | {
      form: 'binary';
      operator: string;
      left: PineExpression;
      right: PineExpression;
    }
  | {
      form: 'ternary';
      test: PineExpression;
      yes: PineExpression;
      no: PineExpression;
    }
  | { form: 'array'; items: PineExpression[] };

export interface PineArgument {
  name?: string;
  value: PineExpression;
}

interface Token {
  type: 'number' | 'string' | 'color' | 'name' | 'operator' | 'end';
  text: string;
}

const OPERATORS = [
  ':=',
  '=>',
  '==',
  '!=',
  '<=',
  '>=',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '+',
  '-',
  '*',
  '/',
  '%',
  '<',
  '>',
  '=',
  '?',
  ':',
  ',',
  '(',
  ')',
  '[',
  ']',
  '.',
];

export const tokenizePine = (text: string): Token[] => {
  const tokens: Token[] = [];
  let index = 0;
  while (index < text.length) {
    const char = text[index] ?? '';
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (char === '"' || char === "'") {
      let end = index + 1;
      let value = '';
      while (end < text.length && text[end] !== char) {
        if (text[end] === '\\' && end + 1 < text.length) {
          value += text[end + 1] ?? '';
          end += 2;
        } else {
          value += text[end] ?? '';
          end += 1;
        }
      }
      tokens.push({ type: 'string', text: value });
      index = end + 1;
      continue;
    }
    if (char === '#') {
      const match = /^#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?/.exec(
        text.slice(index),
      );
      if (match) {
        tokens.push({ type: 'color', text: match[0] });
        index += match[0].length;
        continue;
      }
    }
    const number = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(
      text.slice(index),
    );
    if (number) {
      tokens.push({ type: 'number', text: number[0] });
      index += number[0].length;
      continue;
    }
    const name = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(index));
    if (name) {
      tokens.push({ type: 'name', text: name[0] });
      index += name[0].length;
      continue;
    }
    const operator = OPERATORS.find((item) => text.startsWith(item, index));
    if (operator) {
      tokens.push({ type: 'operator', text: operator });
      index += operator.length;
      continue;
    }
    throw new Error(`Unexpected character '${char}'`);
  }
  tokens.push({ type: 'end', text: '' });
  return tokens;
};

const BINARY: readonly (readonly string[])[] = [
  ['or'],
  ['and'],
  ['==', '!='],
  ['<', '<=', '>', '>='],
  ['+', '-'],
  ['*', '/', '%'],
];

export class PineParser {
  private index = 0;

  private readonly tokens: Token[];

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private get current(): Token {
    return this.tokens[this.index] ?? { type: 'end', text: '' };
  }

  private is(text: string): boolean {
    return this.current.type !== 'string' && this.current.text === text;
  }

  private take(text: string): boolean {
    if (!this.is(text)) return false;
    this.index += 1;
    return true;
  }

  private expect(text: string): void {
    if (!this.take(text)) throw new Error(`Expected '${text}'`);
  }

  atEnd(): boolean {
    return this.current.type === 'end';
  }

  parseExpression(): PineExpression {
    return this.ternary();
  }

  private ternary(): PineExpression {
    const test = this.binary(0);
    if (!this.take('?')) return test;
    const yes = this.ternary();
    this.expect(':');
    const no = this.ternary();
    return { form: 'ternary', test, yes, no };
  }

  private binary(level: number): PineExpression {
    if (level >= BINARY.length) return this.unary();
    let left = this.binary(level + 1);
    for (;;) {
      const operators = BINARY[level] ?? [];
      const found = operators.find((item) => this.is(item));
      if (!found) return left;
      this.index += 1;
      const right = this.binary(level + 1);
      left = { form: 'binary', operator: found, left, right };
    }
  }

  private unary(): PineExpression {
    if (this.take('-')) {
      return { form: 'unary', operator: '-', operand: this.unary() };
    }
    if (this.take('+')) return this.unary();
    if (this.take('not')) {
      return { form: 'unary', operator: '!', operand: this.unary() };
    }
    return this.postfix();
  }

  private postfix(): PineExpression {
    let expression = this.primary();
    for (;;) {
      if (this.take('(')) {
        expression = {
          form: 'call',
          callee: expression,
          args: this.arguments(),
        };
      } else if (this.take('[')) {
        const index = this.parseExpression();
        this.expect(']');
        expression = { form: 'index', object: expression, index };
      } else if (this.is('.') && this.tokens[this.index + 1]?.type === 'name') {
        this.index += 1;
        const property = this.current.text;
        this.index += 1;
        expression = { form: 'member', object: expression, property };
      } else {
        return expression;
      }
    }
  }

  private arguments(): PineArgument[] {
    const args: PineArgument[] = [];
    while (!this.is(')')) {
      const next = this.tokens[this.index + 1];
      if (
        this.current.type === 'name' &&
        next?.text === '=' &&
        next.type === 'operator'
      ) {
        const name = this.current.text;
        this.index += 2;
        args.push({ name, value: this.parseExpression() });
      } else {
        args.push({ value: this.parseExpression() });
      }
      if (!this.take(',')) break;
    }
    this.expect(')');
    return args;
  }

  private primary(): PineExpression {
    const token = this.current;
    if (token.type === 'number') {
      this.index += 1;
      return { form: 'number', text: token.text };
    }
    if (token.type === 'string') {
      this.index += 1;
      return { form: 'string', text: token.text };
    }
    if (token.type === 'color') {
      this.index += 1;
      return { form: 'color', text: token.text };
    }
    if (token.type === 'name') {
      this.index += 1;
      return { form: 'name', name: token.text };
    }
    if (this.take('(')) {
      const inner = this.parseExpression();
      this.expect(')');
      return inner;
    }
    if (this.take('[')) {
      const items: PineExpression[] = [];
      while (!this.is(']')) {
        items.push(this.parseExpression());
        if (!this.take(',')) break;
      }
      this.expect(']');
      return { form: 'array', items };
    }
    throw new Error(`Unexpected '${token.text || 'end of line'}'`);
  }
}

export const dottedName = (expression: PineExpression): string | undefined => {
  if (expression.form === 'name') return expression.name;
  if (expression.form === 'member') {
    const base = dottedName(expression.object);
    return base === undefined ? undefined : `${base}.${expression.property}`;
  }
  return undefined;
};
