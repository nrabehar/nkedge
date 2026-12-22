import { isPrimitive } from '../semantic/types';
import type {
  Block,
  CallExpression,
  Expression,
  IfExpression,
  OnExpression,
  Statement,
} from '../syntax/ast';
import { parseTimeframe } from '../runtime/timeframe';
import { atom, quote, TERNARY, UNARY, wrap, type Emitted } from './emit';
import { PINE_FUNCTIONS, PINE_VALUES, type Operand } from './pine-names';
import {
  BINARY_TEXT,
  colorLiteral,
  numberLiteral,
  pineFrame,
} from './pine-support';
import { PineEmitterBase } from './pine-base';

export abstract class PineExpressionEmitter extends PineEmitterBase {
  protected expression(node: Expression): Emitted {
    switch (node.kind) {
      case 'number':
        return atom(numberLiteral(node.value, node.isInt));
      case 'string':
        return atom(quote(node.value));
      case 'bool':
        return atom(String(node.value));
      case 'none':
        return atom('na');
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
          text:
            node.operator === '!' ? `not ${text}` : `${node.operator}${text}`,
          precedence: UNARY,
        };
      }
      case 'binary':
        return this.binary(node);
      case 'call':
        return this.call(node);
      case 'index': {
        const list = this.expression(node.object);
        const index = this.expression(node.index);
        return atom(`array.get(${list.text}, ${index.text})`);
      }
      case 'history':
        return this.history(node);
      case 'if':
        return this.conditionalValue(node);
      case 'on':
        return this.onBlock(node);
      case 'array': {
        const items = node.elements.map((item) => this.expression(item).text);
        return atom(`array.from(${items.join(', ')})`);
      }
      default: {
        const items = node.elements.map((item) => this.expression(item).text);
        return atom(`[${items.join(', ')}]`);
      }
    }
  }

  protected reference(node: Expression): Emitted {
    const resolution = this.analysis.resolutions.get(node.id);
    if (resolution?.kind === 'variable') {
      if (this.isAnchor(node)) {
        this.report(
          'E202',
          'Pine only takes an anchor as a point of a drawing or in a destructuring let',
          node.span,
        );
      }
      return atom(this.name(resolution.symbol.name));
    }
    if (resolution?.kind === 'value') {
      const spec = resolution.spec;
      if (spec.category === 'color') return atom(`color.${spec.name}`);
      const mapped = PINE_VALUES[spec.name];
      if (mapped === undefined) {
        this.report('E100', `'${spec.name}' has no Pine equivalent`, node.span);
        return atom('na');
      }
      return atom(mapped);
    }
    return atom('na');
  }

  protected binary(node: Expression & { kind: 'binary' }): Emitted {
    const lazy = node.operator === '&&' || node.operator === '||';
    const left = this.expression(node.left);
    if (lazy) this.conditional += 1;
    const right = this.expression(node.right);
    if (lazy) this.conditional -= 1;
    if (node.operator === '??') return atom(`nz(${left.text}, ${right.text})`);
    const entry = BINARY_TEXT[node.operator];
    if (!entry) return atom('na');
    const [symbol, precedence] = entry;
    const textual =
      node.operator === '+' &&
      isPrimitive(
        this.analysis.info.get(node.id)?.type ?? { kind: 'any' },
        'text',
      );
    const render = (
      operand: Expression,
      item: Emitted,
      minimum: number,
    ): string =>
      textual && !this.isText(operand)
        ? `str.tostring(${item.text})`
        : wrap(item, minimum);
    return {
      text: `${render(node.left, left, precedence)} ${symbol} ${render(node.right, right, precedence + 1)}`,
      precedence,
    };
  }

  protected isText(node: Expression): boolean {
    const type = this.analysis.info.get(node.id)?.type;
    return type !== undefined && isPrimitive(type, 'text');
  }

  protected call(node: CallExpression): Emitted {
    const info = this.analysis.calls.get(node.id);
    if (!info) return atom('na');
    const operand = (expression: Expression | undefined): Operand | undefined =>
      expression
        ? { text: this.expression(expression).text, node: expression }
        : undefined;
    if (info.callee.kind === 'function') {
      const symbol = info.callee.symbol;
      this.ensureFunction(symbol);
      const args = symbol.params.map((_param, index) => {
        const expression =
          info.args[index] ?? symbol.declaration.params[index]?.defaultValue;
        return expression ? this.expression(expression).text : 'na';
      });
      const text = `${this.name(symbol.name)}(${args.join(', ')})`;
      return this.settle(symbol.stateful, text);
    }
    if (info.callee.kind !== 'builtin') return atom('na');
    const spec = info.callee.spec;
    const translate = PINE_FUNCTIONS[spec.name];
    if (!translate) {
      this.report('E100', `'${spec.name}' has no Pine equivalent`, node.span);
      return atom('na');
    }
    const args = info.args.map(operand);
    const rest = info.rest.flatMap((item) => operand(item) ?? []);
    return this.settle(spec.stateful, translate(args, rest));
  }

  protected settle(stateful: boolean, text: string): Emitted {
    if (stateful && this.conditional > 0) return this.hoist(text);
    return atom(text);
  }

  protected history(node: Expression & { kind: 'history' }): Emitted {
    const subject = node.object;
    const object = this.expression(subject);
    const offset = node.offset ? this.expression(node.offset).text : '1';
    const direct =
      subject.kind === 'identifier' ||
      subject.kind === 'member' ||
      subject.kind === 'call';
    const target = direct ? object : this.hoist(object.text);
    return atom(`${target.text}[${offset}]`);
  }

  protected pineTimeframe(node: Expression): string {
    if (node.kind === 'string') {
      const found = parseTimeframe(node.value);
      if (found) return quote(pineFrame(found.text));
    }
    this.frameText = true;
    return `nk_timeframe(${this.expression(node).text})`;
  }

  protected onBlock(node: OnExpression): Emitted {
    this.frameBlocks += 1;
    const label = `nk_on_${this.frameBlocks}`;
    const timeframe = this.pineTimeframe(node.timeframe);
    const statements = node.body.statements;
    const last = statements[statements.length - 1];
    const declarations = statements.filter(
      (statement) => statement.kind === 'declaration',
    );
    const saved = {
      scope: this.scope,
      conditional: this.conditional,
      aliases: new Map(this.aliases),
    };
    for (const statement of declarations) {
      const symbols = this.analysis.declarations.get(statement.id) ?? [];
      for (const symbol of symbols) {
        this.aliases.set(symbol.name, `${symbol.name}_${label}`);
      }
    }
    this.conditional = 0;
    this.scope = { lines: [], pending: [], indent: 1 };
    for (const statement of declarations) {
      if (statement.kind === 'declaration')
        this.emitDeclaration(statement, true);
    }
    const shift = node.live ? '' : '[1]';
    const value =
      last?.kind === 'expressionStatement' ? last.expression : undefined;
    const type = this.analysis.info.get(node.id)?.type;
    const shifted = (item: Emitted): string => {
      const target = item.precedence >= 10 ? item : this.hoist(item.text);
      return `${target.text}${shift}`;
    };
    if (value?.kind === 'tuple') {
      const items = value.elements.map((element) =>
        shifted(this.expression(element)),
      );
      this.line(`[${items.join(', ')}]`);
    } else if (value && type?.kind === 'tuple') {
      const names = type.elements.map((_, index) => `${label}_${index}`);
      this.line(`[${names.join(', ')}] = ${this.expression(value).text}`);
      this.line(`[${names.map((name) => `${name}${shift}`).join(', ')}]`);
    } else if (value) {
      this.line(shifted(this.expression(value)));
    }
    const body = this.scope.lines;
    this.scope = saved.scope;
    this.conditional = saved.conditional;
    this.aliases.clear();
    for (const [key, alias] of saved.aliases) this.aliases.set(key, alias);
    this.root.lines.push(`${label}() =>`, ...body, '');
    if (node.live) {
      this.warn(
        'W110',
        'Pine shows the developing value of a live on block only in real time. On past bars it shows the value of the completed bar',
        node.span,
      );
    }
    this.guardTimeframe(timeframe);
    const lookahead = node.live ? '' : ', lookahead = barmerge.lookahead_on';
    return this.settle(
      true,
      `request.security(syminfo.tickerid, ${timeframe}, ${label}()${lookahead})`,
    );
  }

  protected guardTimeframe(timeframe: string): void {
    this.scope.pending.push(
      `if timeframe.in_seconds() > timeframe.in_seconds(${timeframe})`,
      '    runtime.error("An on block needs the chart timeframe or a higher one")',
    );
  }

  protected conditionalValue(node: IfExpression): Emitted {
    const chain = this.ternaryChain(node);
    if (chain) return chain;
    return this.hoistIf(node);
  }

  protected ternaryChain(node: IfExpression): Emitted | undefined {
    const consequent = this.single(node.consequent);
    const otherwise = node.otherwise
      ? node.otherwise.kind === 'block'
        ? this.single(node.otherwise)
        : undefined
      : undefined;
    if (!consequent) return undefined;
    if (node.otherwise?.kind === 'if') {
      const condition = this.expression(node.condition);
      this.conditional += 1;
      const whenTrue = this.expression(consequent);
      const nested = this.ternaryChain(node.otherwise);
      this.conditional -= 1;
      if (!nested) return undefined;
      return {
        text: `${wrap(condition, TERNARY + 1)} ? ${wrap(whenTrue, TERNARY + 1)} : ${wrap(nested, TERNARY)}`,
        precedence: TERNARY,
      };
    }
    if (node.otherwise && !otherwise) return undefined;
    const condition = this.expression(node.condition);
    this.conditional += 1;
    const whenTrue = this.expression(consequent);
    const whenFalse = otherwise ? this.expression(otherwise) : atom('na');
    this.conditional -= 1;
    return {
      text: `${wrap(condition, TERNARY + 1)} ? ${wrap(whenTrue, TERNARY + 1)} : ${wrap(whenFalse, TERNARY + 1)}`,
      precedence: TERNARY,
    };
  }

  protected single(block: Block): Expression | undefined {
    const only = block.statements[0];
    return block.statements.length === 1 && only?.kind === 'expressionStatement'
      ? only.expression
      : undefined;
  }

  protected hoistIf(node: IfExpression): Emitted {
    this.temporaries += 1;
    const name = `_t${this.temporaries}`;
    const outer = this.scope;
    const condition = this.expression(node.condition);
    const captured = (statements: readonly Statement[]): string[] => {
      this.scope = { lines: [], pending: [], indent: 1 };
      this.emitStatements(statements, true);
      if (this.scope.lines.length === 0) this.line('na');
      const lines = this.scope.lines;
      this.scope = outer;
      return lines;
    };
    const lines = [
      `${name} = if ${condition.text}`,
      ...captured(node.consequent.statements),
    ];
    let branch = node.otherwise;
    while (branch?.kind === 'if') {
      lines.push(`else if ${this.expression(branch.condition).text}`);
      lines.push(...captured(branch.consequent.statements));
      branch = branch.otherwise;
    }
    if (branch?.kind === 'block') {
      lines.push('else', ...captured(branch.statements));
    }
    this.scope.pending.push(...lines);
    return atom(name);
  }
}
