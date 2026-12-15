import { describe, expect, it } from 'vitest';

import type { Expression } from './ast';
import { parse } from './parse';

const HEADER = 'indicator "Test"\n';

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
    case 'call':
      return `${show(expression.callee)}(${expression.args.map((arg) => (arg.name ? `${arg.name}=` : '') + show(arg.value)).join(', ')})`;
    case 'member':
      return `${show(expression.object)}.${expression.property}`;
    case 'index':
      return `${show(expression.object)}[${show(expression.index)}]`;
    case 'history':
      return `${show(expression.object)}.prev(${expression.offset ? show(expression.offset) : '1'})`;
    default:
      return expression.kind;
  }
};

describe('parser header', () => {
  it('reads the script kind, title and properties', () => {
    const { program, diagnostics } = parse(
      'indicator "RSI" { overlay: false, precision: 2 }',
    );
    expect(diagnostics).toEqual([]);
    expect(program.header?.scriptKind).toBe('indicator');
    expect(program.header?.title.kind).toBe('string');
    expect(program.header?.properties.map((property) => property.key)).toEqual([
      'overlay',
      'precision',
    ]);
  });

  it('accepts every script kind', () => {
    for (const kind of ['indicator', 'strategy', 'library', 'tool']) {
      expect(parse(`${kind} "x"`).program.header?.scriptKind).toBe(kind);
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

  it('parses the default operator below logical operators', () => {
    expect(show(firstExpression('a ?? b + 1'))).toBe('(a ?? (b + 1))');
    expect(show(firstExpression('a ?? b || c'))).toBe('(a ?? (b || c))');
  });

  it('desugars pipes into calls with the piped value first', () => {
    expect(show(firstExpression('close |> sma(14) |> ema(3)'))).toBe(
      'ema(sma(close, 14), 3)',
    );
    expect(show(firstExpression('close |> abs'))).toBe('abs(close)');
    expect(show(firstExpression('x |> math.max(1)'))).toBe('math.max(x, 1)');
  });

  it('rejects a pipe into a non-callable', () => {
    expect(parseBody('close |> 5').diagnostics[0]?.code).toBe('P006');
  });

  it('parses calls with named arguments and members', () => {
    expect(show(firstExpression('plot(x, title: "A", width: 2)'))).toBe(
      'plot(x, title=string, width=2)',
    );
  });

  it('parses history with prev', () => {
    expect(show(firstExpression('close.prev'))).toBe('close.prev(1)');
    expect(show(firstExpression('close.prev(3)'))).toBe('close.prev(3)');
    expect(show(firstExpression('sma(close, 9).prev(2)'))).toBe(
      'sma(close, 9).prev(2)',
    );
  });

  it('keeps brackets for list indexing', () => {
    expect(show(firstExpression('values[2]'))).toBe('values[2]');
  });

  it('parses tuples and list literals', () => {
    expect(firstExpression('(a, b, c)').kind).toBe('tuple');
    expect(firstExpression('(a)').kind).toBe('identifier');
    expect(firstExpression('[1, 2, 3]').kind).toBe('array');
  });

  it('parses if expressions with else-if chains', () => {
    const expression = firstExpression('if a { 1 } else if b { 2 } else { 3 }');
    expect(expression.kind).toBe('if');
    if (expression.kind === 'if') expect(expression.otherwise?.kind).toBe('if');
  });

  it('parses none and color literals', () => {
    expect(firstExpression('none').kind).toBe('none');
    const hex = firstExpression('#2962FF');
    expect(hex.kind === 'color' && hex.rgba).toBe(0x2962ffff);
    const short = firstExpression('#f00');
    expect(short.kind === 'color' && short.rgba).toBe(0xff0000ff);
    const alpha = firstExpression('#26A69A80');
    expect(alpha.kind === 'color' && alpha.rgba).toBe(0x26a69a80);
  });
});

describe('parser declarations', () => {
  it('parses let, mutable let and tuple patterns', () => {
    const { body, diagnostics } = parseBody(
      'let a = 1\nlet mut b: number = 2\nlet (x, y) = pair(1)',
    );
    expect(diagnostics).toEqual([]);
    const mutability = body.map(
      (statement) => statement.kind === 'declaration' && statement.mutable,
    );
    expect(mutability).toEqual([false, true, false]);
    const last = body[2];
    expect(last?.kind === 'declaration' && last.pattern.kind).toBe(
      'tuplePattern',
    );
  });

  it('parses recurrences with then', () => {
    const { body, diagnostics } = parseBody(
      'let count = 0 then count.prev + 1',
    );
    expect(diagnostics).toEqual([]);
    const declaration = body[0];
    expect(
      declaration?.kind === 'declaration' && declaration.recurrence?.kind,
    ).toBe('binary');
  });

  it('parses parameters with types, defaults and properties', () => {
    const { body, diagnostics } = parseBody(
      'param length: int = 14 { min: 1, max: 500, group: "Core" }\nparam src = close\nparam up: color = #26A69A',
    );
    expect(diagnostics).toEqual([]);
    const first = body[0];
    expect(first?.kind === 'param' && first.typeAnnotation?.name).toBe('int');
    expect(
      first?.kind === 'param' &&
        first.properties.map((property) => property.key),
    ).toEqual(['min', 'max', 'group']);
    expect(body[1]?.kind === 'param' && body[1].typeAnnotation).toBeUndefined();
  });

  it('parses multi-line property blocks', () => {
    const { body, diagnostics } = parseBody(
      'param n = 5 {\n  min: 1\n  max: 9\n}',
    );
    expect(diagnostics).toEqual([]);
    expect(body[0]?.kind === 'param' && body[0].properties).toHaveLength(2);
  });

  it('parses functions with block and expression bodies', () => {
    const { body, diagnostics } = parseBody(
      'fn add(a: number, b: number = 1) -> number {\n return a + b\n}\nfn twice(x) = x * 2',
    );
    expect(diagnostics).toEqual([]);
    const first = body[0];
    expect(
      first?.kind === 'function' && first.params.map((param) => param.name),
    ).toEqual(['a', 'b']);
    expect(first?.kind === 'function' && first.returnType?.name).toBe('number');
    expect(body[1]?.kind).toBe('function');
  });

  it('parses record types and methods', () => {
    const { body, diagnostics } = parseBody(
      'type Level {\n price: number\n label: text = "x"\n}\nexport fn Level.move(self, delta: number) { self.price += delta }',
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
      'fn f(values: list<number>) -> number {\nlet mut x = 0\nfor i = 0 to 10 by 2 { x += i }\nfor v in values { x += v }\nfor i, v in values { x += v }\nwhile x < 5 { x += 1\n break }\nreturn x\n}',
    );
    expect(diagnostics).toEqual([]);
    const fn = body[0];
    const kinds =
      fn?.kind === 'function'
        ? fn.body.statements.map((statement) => statement.kind)
        : [];
    expect(kinds).toEqual([
      'declaration',
      'for',
      'forIn',
      'forIn',
      'while',
      'return',
    ]);
  });

  it('parses generic and list types', () => {
    const { body } = parseBody('let m: list<number[]> = none');
    const first = body[0];
    expect(first?.kind === 'declaration' && first.typeAnnotation?.name).toBe(
      'list',
    );
    expect(
      first?.kind === 'declaration' &&
        first.typeAnnotation?.typeArgs[0]?.arrayDepth,
    ).toBe(1);
  });

  it('recovers after a syntax error and keeps parsing', () => {
    const { body, diagnostics } = parseBody('let a = )\nlet b = 2');
    expect(diagnostics.length).toBeGreaterThan(0);
    expect(body.some((statement) => statement.kind === 'declaration')).toBe(
      true,
    );
  });
});

describe('parser outputs', () => {
  it('parses show with title and properties', () => {
    const { body, diagnostics } = parseBody(
      'show basis as "Basis" { color: blue, width: 2 }',
    );
    expect(diagnostics).toEqual([]);
    const output = body[0];
    expect(output?.kind === 'output' && output.output).toBe('show');
    expect(output?.kind === 'output' && output.title?.kind).toBe('string');
    expect(output?.kind === 'output' && output.properties).toHaveLength(2);
  });

  it('parses level, fill, shade, mark and alert', () => {
    const { body, diagnostics } = parseBody(
      [
        'level 70 { style: dashed }',
        'fill upper to lower { color: blue.alpha(0.1) }',
        'shade when inSession',
        'mark when buy { shape: arrowUp, place: below }',
        'alert when buy as "Buy signal"',
      ].join('\n'),
    );
    expect(diagnostics).toEqual([]);
    expect(
      body.map((statement) => statement.kind === 'output' && statement.output),
    ).toEqual(['level', 'fill', 'shade', 'mark', 'alert']);
    const fill = body[1];
    expect(fill?.kind === 'output' && fill.target?.kind).toBe('identifier');
    const alert = body[4];
    expect(alert?.kind === 'output' && alert.condition?.kind).toBe(
      'identifier',
    );
  });

  it('requires when for conditional outputs', () => {
    expect(parseBody('shade inSession').diagnostics.length).toBeGreaterThan(0);
  });
});

describe('parser recovery', () => {
  it('skips a stray closing brace instead of looping', () => {
    const result = parse('indicator "T" { o}\nshow close');
    expect(result.diagnostics.some((item) => item.severity === 'error')).toBe(
      true,
    );
    expect(result.program.body.length).toBeGreaterThan(0);
  });

  it('terminates on every prefix of a script, with and without auto-closed brackets', () => {
    const script =
      'indicator "Spread" { overlay: false }\nparam length: int = 5 { min: 1 }\nlet gap = close - open\nfn twice(x: number) -> number { if x > 0 { x * 2 } else { 0 } }\nshow gap as "Gap" { style: columns, color: if gap >= 0 { #26A69A } else { #EF5350 } }\nmark when crossover(gap, 0) { shape: arrowUp }\n';
    for (let end = 0; end <= script.length; end += 1) {
      const prefix = script.slice(0, end);
      expect(() => parse(prefix)).not.toThrow();
      expect(() => parse(`${prefix})]}`)).not.toThrow();
      expect(() => parse(`${prefix}}`)).not.toThrow();
    }
  });
});
