import type {
  CallInfo,
  FunctionSymbol,
  VariableSymbol,
} from '../semantic/symbols';
import { isPrimitive, type Type } from '../semantic/types';
import { PALETTE } from '../stdlib/color';
import type {
  CallExpression,
  Expression,
  IfExpression,
  Statement,
} from '../syntax/ast';
import type { Span } from '../syntax/source';
import {
  atom,
  MULTIPLICATIVE,
  quote,
  TERNARY,
  UNARY,
  wrap,
  type Emitted,
} from './emit';
import {
  MQL5_PURE,
  MQL5_RAW_SERIES,
  MQL5_STATEFUL,
  MQL5_VALUES,
  type Operand,
  type StatefulCall,
} from './mql5-names';
import {
  BINARY_TEXT,
  colorLiteral,
  numberLiteral,
  TRIVIAL,
  DEFAULTS,
} from './mql5-support';
import { Mql5EmitterBase } from './mql5-base';

export abstract class Mql5ExpressionEmitter extends Mql5EmitterBase {
  protected expression(node: Expression): Emitted {
    switch (node.kind) {
      case 'number': {
        const result = atom(numberLiteral(node.value));
        if (Number.isInteger(node.value)) result.whole = String(node.value);
        return result;
      }
      case 'string':
        return atom(quote(node.value));
      case 'bool':
        return atom(String(node.value));
      case 'none':
        return atom('NK_NA');
      case 'color':
        return atom(colorLiteral(node.rgba));
      case 'identifier':
      case 'member': {
        const member = this.analysis.enums.get(node.id);
        return member === undefined
          ? this.reference(node)
          : atom(quote(member));
      }
      case 'unary': {
        const operand = this.expression(node.operand);
        const text = wrap(operand, UNARY);
        return {
          text: `${node.operator === '!' ? '!' : node.operator}${text}`,
          precedence: UNARY,
        };
      }
      case 'binary':
        return this.binary(node);
      case 'call':
        return this.call(node);
      case 'history':
        return this.history(node);
      case 'if':
        return this.conditionalValue(node);
      case 'tuple': {
        const parts = node.elements.map((item) => this.expression(item));
        return { ...(parts[0] ?? atom('NK_NA')), parts };
      }
      case 'on':
        this.fail(
          'E101',
          'Multi-timeframe on blocks cannot be exported to MQL5 yet. Export to Pine instead',
          node.span,
        );
        return atom('NK_NA');
      default:
        this.fail('E100', 'Lists cannot be exported to MQL5', node.span);
        return atom('NK_NA');
    }
  }

  protected reference(node: Expression): Emitted {
    const resolution = this.analysis.resolutions.get(node.id);
    if (resolution?.kind === 'variable')
      return this.variable(resolution.symbol);
    if (resolution?.kind === 'value') {
      const spec = resolution.spec;
      if (spec.category === 'color') {
        const rgba = PALETTE[spec.name];
        return atom(rgba === undefined ? 'clrNONE' : colorLiteral(rgba));
      }
      if (MQL5_RAW_SERIES.has(spec.name)) {
        return {
          text: `${spec.name}[bar]`,
          precedence: 10,
          series: spec.name,
        };
      }
      if (spec.name === 'trueRange') {
        this.trueRangeUsed = true;
        this.use('nk_tr');
        return { text: '_tr[bar]', precedence: 10, series: '_tr' };
      }
      const mapped = MQL5_VALUES[spec.name];
      if (mapped === undefined) {
        this.fail('E100', `'${spec.name}' has no MQL5 equivalent`, node.span);
        return atom('NK_NA');
      }
      if (spec.name === 'frame.label') this.use('nk_frame');
      return atom(mapped);
    }
    return atom('NK_NA');
  }

  protected variable(symbol: VariableSymbol): Emitted {
    if (this.isAnchor(symbol)) {
      const name = this.safe(symbol.name);
      const time = atom(`((double)${name}_time * 1000.0)`);
      return { ...time, parts: [time, atom(`${name}_price`)] };
    }
    const local = this.localNames.get(symbol.id);
    if (local !== undefined) {
      return this.localArrays.has(symbol.id)
        ? { text: `${local}[bar]`, precedence: 10, series: local }
        : atom(local);
    }
    const definition = this.paramDefinitions.get(symbol.id);
    if (definition) {
      const array = this.paramArrays.get(symbol.id);
      if (array)
        return { text: `${array}[bar]`, precedence: 10, series: array };
      const name = this.safe(definition.name);
      if (definition.kind === 'int') {
        return { text: `(double)${name}`, precedence: UNARY, whole: name };
      }
      return atom(name);
    }
    const series = this.globalSeries.get(symbol.id);
    if (series) return { text: `${series}[bar]`, precedence: 10, series };
    return atom(this.safe(symbol.name));
  }

  protected isText(node: Expression): boolean {
    const type = this.analysis.info.get(node.id)?.type;
    return type !== undefined && isPrimitive(type, 'text');
  }

  protected stringify(node: Expression, item: Emitted): string {
    const type = this.analysis.info.get(node.id)?.type;
    if (type && isPrimitive(type, 'text')) return item.text;
    if (type && isPrimitive(type, 'bool')) {
      return `(${item.text} ? "true" : "false")`;
    }
    if (type && isPrimitive(type, 'color')) {
      return `ColorToString(${item.text}, true)`;
    }
    this.use('nk_fmt');
    return `nk_fmt(${item.text}, -1)`;
  }

  protected binary(node: Expression & { kind: 'binary' }): Emitted {
    const left = this.expression(node.left);
    const right = this.expression(node.right);
    switch (node.operator) {
      case '??':
        return this.fallback(node, left, right);
      case '/': {
        const divisor = node.right;
        if (divisor.kind === 'number' && divisor.value !== 0) {
          return {
            text: `${wrap(left, MULTIPLICATIVE)} / ${wrap(right, MULTIPLICATIVE + 1)}`,
            precedence: MULTIPLICATIVE,
          };
        }
        this.use('nk_div');
        return atom(`nk_div(${left.text}, ${right.text})`);
      }
      case '%':
        this.use('nk_mod');
        return atom(`nk_mod(${left.text}, ${right.text})`);
      default:
        break;
    }
    const entry = BINARY_TEXT[node.operator];
    if (!entry) return atom('NK_NA');
    const [symbol, precedence] = entry;
    const textual =
      node.operator === '+' &&
      this.isText(node.left) !== this.isText(node.right);
    const render = (operand: Expression, item: Emitted, minimum: number) =>
      textual && !this.isText(operand)
        ? this.stringify(operand, item)
        : wrap(item, minimum);
    return {
      text: `${render(node.left, left, precedence)} ${symbol} ${render(node.right, right, precedence + 1)}`,
      precedence,
    };
  }

  protected fallback(node: Expression, left: Emitted, right: Emitted): Emitted {
    const type = this.analysis.info.get(node.id)?.type;
    if (type && !isPrimitive(type, 'number') && !isPrimitive(type, 'int')) {
      this.fail('E100', 'The ?? default only exports for numbers', node.span);
      return left;
    }
    this.use('nk_or');
    return atom(`nk_or(${left.text}, ${right.text})`);
  }

  protected operand(expression: Expression | undefined): Operand | undefined {
    if (!expression) return undefined;
    const value = this.expression(expression);
    return {
      text: value.text,
      whole: value.whole ?? `(int)(${value.text})`,
      node: expression,
      type: this.analysis.info.get(expression.id)?.type,
    };
  }

  protected call(node: CallExpression): Emitted {
    const info = this.analysis.calls.get(node.id);
    if (!info) return atom('NK_NA');
    if (info.callee.kind === 'function') {
      return this.inline(info.callee.symbol, info, node);
    }
    if (info.callee.kind !== 'builtin') return atom('NK_NA');
    const spec = info.callee.spec;
    if (spec.stateful) return this.stateful(spec.name, info, node);
    const translate = MQL5_PURE[spec.name];
    if (!translate) {
      this.fail('E100', `'${spec.name}' has no MQL5 equivalent`, node.span);
      return atom('NK_NA');
    }
    const args = info.args.map((item) => this.operand(item));
    const rest = info.rest.flatMap((item) => this.operand(item) ?? []);
    const text = translate({
      args,
      rest,
      context: {
        use: (key) => {
          this.use(key);
        },
        warn: (code, message) => {
          this.warn(code, message, node.span);
        },
        fail: (code, message) => {
          this.fail(code, message, node.span);
        },
      },
    });
    return atom(text);
  }

  protected materialize(item: Emitted, type: string): string {
    if (item.series) return item.series;
    const array = this.declareSeries(type, '_a');
    this.defer(`${array}[bar] = ${item.text};`);
    return array;
  }

  protected stateful(
    name: string,
    info: CallInfo,
    node: CallExpression,
  ): Emitted {
    const lowering = MQL5_STATEFUL[name];
    if (!lowering) {
      this.fail('E100', `'${name}' has no MQL5 equivalent`, node.span);
      return atom('NK_NA');
    }
    if (this.loops > 0) {
      this.fail(
        'E300',
        `'${name}' keeps a memory of past bars and cannot be exported from inside a loop`,
        node.span,
      );
      return atom('NK_NA');
    }
    const spec = info.callee.kind === 'builtin' ? info.callee.spec : undefined;
    const resultType = this.analysis.info.get(node.id)?.type;
    const elements =
      resultType?.kind === 'tuple' ? resultType.elements : [resultType];
    const out = elements.map((element) =>
      this.declareSeries(element ? this.typeOf(element) : 'double'),
    );
    const tmp = Array.from({ length: lowering.scratch }, () =>
      this.declareSeries('double', '_k'),
    );
    const operands = info.args.map((item) =>
      item ? this.expression(item) : undefined,
    );
    const arrays = new Map<number, string>();
    const call: StatefulCall = {
      series: (index) => {
        const known = arrays.get(index);
        if (known) return known;
        const item = operands[index];
        if (!item) return 'NK_NA';
        const type = spec?.params[index]?.type;
        const array = this.materialize(
          item,
          type ? this.typeOf(type) : 'double',
        );
        arrays.set(index, array);
        return array;
      },
      scalar: (index, fallback) => operands[index]?.text ?? fallback,
      whole: (index, fallback) => {
        const item = operands[index];
        if (!item) return fallback;
        return item.whole ?? `(int)(${item.text})`;
      },
      out,
      tmp,
      trueRange: () => {
        this.trueRangeUsed = true;
        this.use('nk_tr');
        return '_tr';
      },
    };
    const expression = lowering.build(call);
    for (const key of lowering.helpers) this.use(key);
    if (lowering.procedure) {
      this.defer(`${expression};`);
    } else {
      this.defer(`${out[0] ?? ''}[bar] = ${expression};`);
    }
    const parts = out.map((array): Emitted => ({
      text: `${array}[bar]`,
      precedence: 10,
      series: array,
    }));
    const head = parts[0] ?? atom('NK_NA');
    return out.length > 1 ? { ...head, parts } : head;
  }

  protected inline(
    symbol: FunctionSymbol,
    info: CallInfo,
    node: CallExpression,
  ): Emitted {
    const outerPrefix = this.prefix;
    const prefix = `_f${String(this.count('_fn'))}_`;
    const bound = symbol.params.map((param, index) => {
      const expression =
        info.args[index] ?? symbol.declaration.params[index]?.defaultValue;
      return {
        param,
        value: expression ? this.expression(expression) : atom('NK_NA'),
      };
    });
    for (const { param, value } of bound) {
      if (param.history) {
        const array = this.declareSeries(this.typeOf(param.type), '_h');
        this.line(`${array}[bar] = ${value.text};`);
        this.localNames.set(param.id, array);
        this.localArrays.add(param.id);
      } else {
        const name = `${prefix}${param.name}`;
        this.line(`${this.typeOf(param.type)} ${name} = ${value.text};`);
        this.localNames.set(param.id, name);
        this.localArrays.delete(param.id);
      }
    }
    this.prefix = prefix;
    const statements = symbol.declaration.body.statements;
    this.emitStatements(statements.slice(0, -1));
    const last = statements[statements.length - 1];
    const result = last ? this.lastValue(last) : atom('NK_NA');
    this.prefix = outerPrefix;
    return this.bind(result, symbol.returnType, node.span);
  }

  protected bind(value: Emitted, type: Type, span: Span): Emitted {
    if (value.parts && type.kind === 'tuple') {
      const parts = value.parts.map((part, index) => {
        const element = type.elements[index];
        const name = `_r${String(this.count('_r'))}`;
        this.line(
          `${element ? this.typeOf(element) : 'double'} ${name} = ${part.text};`,
        );
        return atom(name);
      });
      return { ...(parts[0] ?? atom('NK_NA')), parts };
    }
    if (type.kind === 'tuple') {
      this.fail('E100', 'This tuple cannot be exported', span);
      return atom('NK_NA');
    }
    if (value.series || TRIVIAL.test(value.text)) return value;
    const name = `_r${String(this.count('_r'))}`;
    this.line(`${this.typeOf(type)} ${name} = ${value.text};`);
    return atom(name);
  }

  protected history(node: Expression & { kind: 'history' }): Emitted {
    const subject = this.expression(node.object);
    const type = this.analysis.info.get(node.object.id)?.type;
    const element = type ? this.typeOf(type) : 'double';
    const array = this.materialize(subject, element);
    const offset = node.offset ? this.expression(node.offset) : undefined;
    const back = offset ? (offset.whole ?? `(int)(${offset.text})`) : '1';
    const key =
      element === 'bool'
        ? 'nk_at_bool'
        : element === 'string'
          ? 'nk_at_text'
          : element === 'color'
            ? 'nk_at_color'
            : 'nk_at';
    this.use(key);
    return atom(`nk_at(${array}, bar, ${back})`);
  }

  protected conditionalValue(node: IfExpression): Emitted {
    const info = this.analysis.info.get(node.id);
    const type = info?.type ?? { kind: 'any' as const };
    if (type.kind === 'tuple') {
      this.fail('E100', 'A conditional tuple cannot be exported', node.span);
      return atom('NK_NA');
    }
    const chain = this.ternary(node);
    if (chain) return chain;
    const mql = this.typeOf(type);
    const name = `_t${String(this.count('_t'))}`;
    this.line(`${mql} ${name} = ${DEFAULTS[mql] ?? 'NK_NA'};`);
    this.emitIf(node, name);
    return atom(name);
  }

  protected single(block: { statements: Statement[] }): Expression | undefined {
    const only = block.statements[0];
    return block.statements.length === 1 && only?.kind === 'expressionStatement'
      ? only.expression
      : undefined;
  }

  protected ternary(node: IfExpression): Emitted | undefined {
    const consequent = this.single(node.consequent);
    if (!consequent) return undefined;
    let alternative: Expression | IfExpression | undefined;
    if (node.otherwise?.kind === 'block') {
      alternative = this.single(node.otherwise);
      if (!alternative) return undefined;
    } else if (node.otherwise?.kind === 'if') {
      alternative = node.otherwise;
    }
    if (alternative?.kind === 'if' && !this.chainable(alternative)) {
      return undefined;
    }
    const condition = this.expression(node.condition);
    const whenTrue = this.expression(consequent);
    const whenFalse = alternative
      ? this.expression(alternative)
      : atom('NK_NA');
    return {
      text: `${wrap(condition, TERNARY + 1)} ? ${wrap(whenTrue, TERNARY + 1)} : ${wrap(whenFalse, TERNARY)}`,
      precedence: TERNARY,
    };
  }

  protected chainable(node: IfExpression): boolean {
    if (!this.single(node.consequent)) return false;
    if (!node.otherwise) return true;
    if (node.otherwise.kind === 'if') return this.chainable(node.otherwise);
    return this.single(node.otherwise) !== undefined;
  }
}
