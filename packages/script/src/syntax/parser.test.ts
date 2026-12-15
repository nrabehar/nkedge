import { describe, expect, it } from 'vitest';

import type { Expression } from './ast';
import { parse } from './parse';

const HEADER = 'indicator("Test")\n';

const parseBody = (body: string) => {
  const result = parse(HEADER + body);
  return { ...result, body: result.program.body };
};

const firstExpression = (code: string): Expression => {
  const statement = parseBody(code).body[0];
  if (statement?.kind !== 'expressionStatement')
    throw new Error('not an expression');
  return statement.expression;
};

const show = (expression: Expression): string => {
  switch (expression.kind) {
    case 'number':
      return String(expression.value);
    case 'identifier':
      return expression.name;
    case 'binary':
      return `(${show(expression.left)} ${expression.operator} ${show(expression.right)})`;
    case 'unary':
      return `(${expression.operator}${show(expression.operand)})`;
    case 'ternary':
      return `(${show(expression.condition)} ? ${show(expression.whenTrue)} : ${show(expression.whenFalse)})`;
    case 'call':
      return `${show(expression.callee)}(${expression.args.map((arg) => (arg.name ? `${arg.name}=` : '') + show(arg.value)).join(', ')})`;
    case 'member':
      return `${show(expression.object)}.${expression.property}`;
    case 'index':
      return `${show(expression.object)}[${show(expression.index)}]`;
    default:
      return expression.kind;
  }
};

describe('parser header', () => {
  it('reads the script kind and arguments', () => {
    const { program, diagnostics } = parse('indicator("RSI", overlay = false)');
    expect(diagnostics).toEqual([]);
    expect(program.header?.scriptKind).toBe('indicator');
    expect(program.header?.args.map((arg) => arg.name)).toEqual([
      undefined,
      'overlay',
    ]);
  });

  it('accepts every script kind', () => {
    for (const kind of ['indicator', 'strategy', 'library', 'drawing']) {
      expect(parse(`${kind}("x")`).program.header?.scriptKind).toBe(kind);
    }
  });

  it('reports a missing header', () => {
    expect(parse('let x = 1').diagnostics[0]?.code).toBe('P010');
  });
});

describe('parser expressions', () => {
  it('respects operator precedence', () => {
    expect(show(firstExpression('1 + 2 * 3 - 4'))).toBe('((1 + (2 * 3)) - 4)');
    expect(show(firstExpression('a || b && c == d'))).toBe(
      '(a || (b && (c == d)))',
    );
    expect(show(firstExpression('-a * b'))).toBe('((-a) * b)');
    expect(show(firstExpression('!a && b'))).toBe('((!a) && b)');
  });

  it('parses ternaries as right associative', () => {
    expect(show(firstExpression('a ? b : c ? d : e'))).toBe(
      '(a ? b : (c ? d : e))',
    );
    expect(show(firstExpression('a > 1 ? 2 + 3 : 4'))).toBe(
      '((a > 1) ? (2 + 3) : 4)',
    );
  });

  it('parses calls with named arguments and members', () => {
    expect(show(firstExpression('ta.sma(close, 14)'))).toBe(
      'ta.sma(close, 14)',
    );
    expect(show(firstExpression('plot(x, title = "A", linewidth = 2)'))).toBe(
      'plot(x, title=string, linewidth=2)',
    );
  });

  it('parses history indexing after calls and members', () => {
    expect(show(firstExpression('close[1]'))).toBe('close[1]');
    expect(show(firstExpression('ta.ema(close, 9)[2]'))).toBe(
      'ta.ema(close, 9)[2]',
    );
  });

  it('parses tuples and array literals', () => {
    expect(firstExpression('(a, b, c)').kind).toBe('tuple');
    expect(firstExpression('(a)').kind).toBe('identifier');
    expect(firstExpression('[1, 2, 3]').kind).toBe('array');
  });

  it('parses if expressions with else-if chains', () => {
    const expression = firstExpression('if a { 1 } else if b { 2 } else { 3 }');
    expect(expression.kind).toBe('if');
    if (expression.kind === 'if') expect(expression.otherwise?.kind).toBe('if');
  });

  it('parses color literals into RGBA numbers', () => {
    const expression = firstExpression('#2962FF');
    expect(expression.kind === 'color' && expression.rgba).toBe(0x2962ffff);
    const short = firstExpression('#f00');
    expect(short.kind === 'color' && short.rgba).toBe(0xff0000ff);
    const alpha = firstExpression('#26A69A80');
    expect(alpha.kind === 'color' && alpha.rgba).toBe(0x26a69a80);
  });
});

describe('parser statements', () => {
  it('parses declarations with modes, annotations and tuple patterns', () => {
    const { body, diagnostics } = parseBody(
      'let a = 1\nmut b: float = 2\nvar c = 0\nlet (x, y) = pair(1)',
    );
    expect(diagnostics).toEqual([]);
    expect(body.map((statement) => statement.kind)).toEqual([
      'declaration',
      'declaration',
      'declaration',
      'declaration',
    ]);
    const modes = body.map((statement) =>
      statement.kind === 'declaration' ? statement.mode : '',
    );
    expect(modes).toEqual(['let', 'mut', 'var', 'let']);
    const last = body[3];
    expect(last?.kind === 'declaration' && last.pattern.kind).toBe(
      'tuplePattern',
    );
  });

  it('parses assignments including compound operators', () => {
    const { body } = parseBody('x = 1\nx += 2\narr[0] = 3');
    expect(
      body.map(
        (statement) => statement.kind === 'assignment' && statement.operator,
      ),
    ).toEqual(['=', '+=', '=']);
  });

  it('parses functions with block and expression bodies', () => {
    const { body, diagnostics } = parseBody(
      'fn add(a: float, b: float = 1) -> float {\n return a + b\n}\nfn twice(x) => x * 2',
    );
    expect(diagnostics).toEqual([]);
    const first = body[0];
    expect(
      first?.kind === 'function' && first.params.map((param) => param.name),
    ).toEqual(['a', 'b']);
    expect(first?.kind === 'function' && first.returnType?.name).toBe('float');
    expect(body[1]?.kind).toBe('function');
  });

  it('parses methods, exported functions and type declarations', () => {
    const { body, diagnostics } = parseBody(
      'type Level {\n price: float\n label: string = "x"\n}\nexport fn Level.move(self, delta: float) { self.price += delta }',
    );
    expect(diagnostics).toEqual([]);
    const type = body[0];
    expect(
      type?.kind === 'typeDeclaration' &&
        type.fields.map((field) => field.name),
    ).toEqual(['price', 'label']);
    const method = body[1];
    expect(method?.kind === 'function' && method.receiver).toBe('Level');
    expect(method?.kind === 'function' && method.exported).toBe(true);
  });

  it('parses all loop forms', () => {
    const { body, diagnostics } = parseBody(
      'for i = 0 to 10 by 2 { x += i }\nfor v in values { x += v }\nfor i, v in values { x += v }\nwhile x < 5 { x += 1\n break }',
    );
    expect(diagnostics).toEqual([]);
    expect(body.map((statement) => statement.kind)).toEqual([
      'for',
      'forIn',
      'forIn',
      'while',
    ]);
    const indexed = body[2];
    expect(indexed?.kind === 'forIn' && indexed.indexVariable?.name).toBe('i');
  });

  it('parses qualified and generic types', () => {
    const { body } = parseBody(
      'let m: map<string, float[]> = na\nlet s: series float = close',
    );
    const first = body[0];
    expect(first?.kind === 'declaration' && first.typeAnnotation?.name).toBe(
      'map',
    );
    expect(
      first?.kind === 'declaration' &&
        first.typeAnnotation?.typeArgs[1]?.arrayDepth,
    ).toBe(1);
    const second = body[1];
    expect(
      second?.kind === 'declaration' && second.typeAnnotation?.qualifier,
    ).toBe('series');
  });

  it('continues multi-line expressions after trailing operators', () => {
    const { body, diagnostics } = parseBody('let a = 1 +\n 2');
    expect(diagnostics).toEqual([]);
    expect(body).toHaveLength(1);
  });

  it('recovers after a syntax error and keeps parsing', () => {
    const { body, diagnostics } = parseBody('let a = )\nlet b = 2');
    expect(diagnostics.length).toBeGreaterThan(0);
    expect(body.some((statement) => statement.kind === 'declaration')).toBe(
      true,
    );
  });
});
