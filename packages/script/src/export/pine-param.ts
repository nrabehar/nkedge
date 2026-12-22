import { plainValue } from '../runtime/value';
import type { FunctionSymbol, ParamDefinition } from '../semantic/symbols';
import type { Type } from '../semantic/types';
import type { Expression, Statement } from '../syntax/ast';
import { atom, quote, TERNARY, wrap, type Emitted } from './emit';
import { PINE_SOURCES } from './pine-names';
import { colorLiteral, numberLiteral, number } from './pine-support';
import { PineStatementEmitter } from './pine-statement';

const pineType = (type: Type): string => {
  switch (type.kind) {
    case 'primitive':
      return type.name === 'number'
        ? 'float'
        : type.name === 'text'
          ? 'string'
          : type.name === 'void'
            ? 'float'
            : type.name;
    case 'list':
      return `array<${pineType(type.element)}>`;
    default:
      return 'float';
  }
};

export abstract class PineParamEmitter extends PineStatementEmitter {
  protected emitTopLevel(statement: Statement): void {
    switch (statement.kind) {
      case 'param':
        this.emitParam(statement.id);
        break;
      case 'declaration':
        this.emitDeclaration(statement, true);
        break;
      case 'anchor':
        this.emitAnchor(statement.name.name);
        break;
      case 'function': {
        const symbol = this.analysis.functions.get(statement.id);
        if (symbol) this.ensureFunction(symbol);
        break;
      }
      case 'output': {
        const plan = this.analysis.outputs.find(
          (item) => item.statement === statement,
        );
        if (plan) this.emitOutput(plan);
        break;
      }
      case 'typeDeclaration':
        this.warn(
          'W103',
          `The ${statement.members ? 'enum' : 'type'} '${statement.name}' is not exported to Pine`,
          statement.span,
        );
        break;
      default:
        break;
    }
  }

  protected emitAnchor(name: string): void {
    const label = quote(name);
    this.line(
      `${this.name(name)}_time = input.time(timestamp(2026, 1, 1, 0, 0), ${label}, confirm=true)`,
    );
    this.line(
      `${this.name(name)}_price = input.price(0.0, ${label}, confirm=true)`,
    );
  }

  protected isAnchor(node: Expression): boolean {
    if (node.kind !== 'identifier') return false;
    const resolution = this.analysis.resolutions.get(node.id);
    return (
      resolution?.kind === 'variable' &&
      resolution.symbol.global &&
      this.analysis.anchors.includes(resolution.symbol.name)
    );
  }

  protected pointParts(node: Expression): [Emitted, Emitted] | undefined {
    if (node.kind === 'tuple' && node.elements.length === 2) {
      const [first, second] = node.elements;
      if (first && second)
        return [this.expression(first), this.expression(second)];
    }
    if (node.kind === 'identifier' && this.isAnchor(node)) {
      const name = this.name(node.name);
      return [atom(`${name}_time`), atom(`${name}_price`)];
    }
    return undefined;
  }

  protected point(node: Expression): [string, string] {
    const direct = this.pointParts(node);
    if (direct) return [direct[0].text, direct[1].text];
    const value = this.expression(node);
    this.temporaries += 1;
    const x = `_t${this.temporaries}`;
    this.temporaries += 1;
    const y = `_t${this.temporaries}`;
    this.scope.pending.push(`[${x}, ${y}] = ${value.text}`);
    return [x, y];
  }

  protected emitParam(id: number): void {
    const symbol = this.analysis.declarations.get(id)?.[0];
    const definition = this.analysis.params.find(
      (item) => item.name === symbol?.name,
    );
    if (!symbol || !definition) return;
    this.line(`${this.name(symbol.name)} = ${this.inputCall(definition)}`);
  }

  protected inputCall(definition: ParamDefinition): string {
    const options: string[] = [];
    const add = (key: string, value: string | undefined): void => {
      if (value !== undefined) options.push(`${key}=${value}`);
    };
    const label = quote(definition.label);
    const fallback = plainValue(definition.defaultValue);
    let base: string;
    switch (definition.kind) {
      case 'int':
        base = `input.int(${String(fallback)}, ${label}`;
        add('minval', number(definition.min));
        add('maxval', number(definition.max));
        add('step', number(definition.step));
        break;
      case 'number':
      case 'percent':
        base = `input.float(${numberLiteral(Number(fallback), false)}, ${label}`;
        add('minval', number(definition.min));
        add('maxval', number(definition.max));
        add('step', number(definition.step));
        break;
      case 'bool':
        base = `input.bool(${String(fallback)}, ${label}`;
        break;
      case 'color':
        base = `input.color(${colorLiteral(Number(fallback))}, ${label}`;
        break;
      case 'source':
        base = `input.source(${PINE_SOURCES[String(fallback)] ?? 'close'}, ${label}`;
        break;
      case 'choice':
        base = `input.string(${quote(String(fallback))}, ${label}`;
        add(
          'options',
          `[${(definition.options ?? []).map((option) => quote(option)).join(', ')}]`,
        );
        break;
      default:
        base = `input.string(${quote(String(fallback))}, ${label}`;
    }
    if (definition.tooltip) add('tooltip', quote(definition.tooltip));
    if (definition.inline) add('inline', quote(definition.inline));
    if (definition.group) add('group', quote(definition.group));
    return `${base}${options.length > 0 ? `, ${options.join(', ')}` : ''})`;
  }

  protected emitDeclaration(
    statement: Statement & { kind: 'declaration' },
    topLevel: boolean,
  ): void {
    const symbols = this.analysis.declarations.get(statement.id) ?? [];
    const names = symbols.map((symbol) => this.name(symbol.name));
    const target =
      names.length === 1 ? (names[0] ?? '_') : `[${names.join(', ')}]`;
    if (!statement.recurrence) {
      const parts =
        names.length === 2 ? this.pointParts(statement.initializer) : undefined;
      if (parts) {
        this.line(`${names[0] ?? '_'} = ${parts[0].text}`);
        this.line(`${names[1] ?? '_'} = ${parts[1].text}`);
        return;
      }
      const value = this.expression(statement.initializer);
      this.line(`${target} = ${value.text}`);
      return;
    }
    if (!topLevel) return;
    this.conditional += 1;
    const initial = this.expression(statement.initializer);
    const next = this.expression(statement.recurrence);
    this.conditional -= 1;
    if (statement.persistent) {
      const started = `nk_started_${names[0] ?? '_'}`;
      this.line(`varip ${started} = false`);
      this.line(`varip ${target} = ${initial.text}`);
      this.line(`if ${started}`);
      this.line(`    ${target} := ${next.text}`);
      this.line(`${started} := true`);
      return;
    }
    this.line(
      `${target} = bar_index == 0 ? ${wrap(initial, TERNARY + 1)} : ${wrap(next, TERNARY + 1)}`,
    );
  }

  protected ensureFunction(symbol: FunctionSymbol): void {
    if (this.emittedFunctions.has(symbol.id)) return;
    this.emittedFunctions.add(symbol.id);
    const outer = this.scope;
    const savedConditional = this.conditional;
    this.conditional = 0;
    this.scope = { lines: [], pending: [], indent: 1 };
    const params = symbol.params.map((param) => this.name(param.name));
    this.emitStatements(symbol.declaration.body.statements, true);
    const body = this.scope.lines;
    this.scope = outer;
    this.conditional = savedConditional;
    const library = this.analysis.script.kind === 'library';
    const shared = library && symbol.declaration.exported;
    const typed = shared
      ? symbol.params.map(
          (param) => `${pineType(param.type)} ${this.name(param.name)}`,
        )
      : params;
    this.root.lines.push(
      `${shared ? 'export ' : ''}${this.name(symbol.name)}(${typed.join(', ')}) =>`,
      ...body,
      '',
    );
  }
}
