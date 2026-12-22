import { plainValue } from '../runtime/value';
import type { VariableSymbol } from '../semantic/symbols';
import type { Statement } from '../syntax/ast';
import { quote, TERNARY, wrap } from './emit';
import { MQL5_SOURCES } from './mql5-names';
import { colorLiteral, numberLiteral } from './mql5-support';
import { Mql5StatementEmitter } from './mql5-statement';

export abstract class Mql5ParamEmitter extends Mql5StatementEmitter {
  protected emitTopLevel(statement: Statement): void {
    switch (statement.kind) {
      case 'param':
        this.emitParam(statement.id);
        break;
      case 'declaration':
        this.emitGlobalDeclaration(statement);
        break;
      case 'anchor':
        this.emitAnchor(statement.name.name);
        break;
      case 'output': {
        const plan = this.analysis.outputs.find(
          (item) => item.statement === statement,
        );
        if (plan) this.emitOutput(plan);
        break;
      }
      default:
        break;
    }
    this.flush();
  }

  protected emitAnchor(name: string): void {
    const safe = this.safe(name);
    if (this.lastGroup !== 'Anchors') {
      this.inputs.push('input group "Anchors"');
      this.lastGroup = 'Anchors';
    }
    this.inputs.push(
      `input datetime ${safe}_time = D'2026.01.01 00:00'; // ${name}`,
      `input double ${safe}_price = 0.0; // ${name}`,
    );
  }

  protected isAnchor(symbol: VariableSymbol): boolean {
    return symbol.global && this.analysis.anchors.includes(symbol.name);
  }

  protected emitParam(id: number): void {
    const symbol = this.analysis.declarations.get(id)?.[0];
    const definition = this.analysis.params.find(
      (item) => item.name === symbol?.name,
    );
    if (!symbol || !definition) return;
    this.paramDefinitions.set(symbol.id, definition);
    const name = this.safe(definition.name);
    const group = definition.group;
    if (group !== this.lastGroup) {
      this.inputs.push(`input group ${quote(group ?? 'General')}`);
      this.lastGroup = group;
    }
    const label = definition.label.replaceAll('\n', ' ');
    const fallback = plainValue(definition.defaultValue);
    switch (definition.kind) {
      case 'int':
        this.inputs.push(
          `input int ${name} = ${String(fallback)}; // ${label}`,
        );
        return;
      case 'number':
      case 'percent':
        this.inputs.push(
          `input double ${name} = ${numberLiteral(Number(fallback))}; // ${label}`,
        );
        return;
      case 'bool':
        this.inputs.push(
          `input bool ${name} = ${String(fallback)}; // ${label}`,
        );
        return;
      case 'color':
        this.inputs.push(
          `input color ${name} = ${colorLiteral(Number(fallback))}; // ${label}`,
        );
        return;
      case 'source': {
        this.sourceEnumUsed = true;
        this.use('nk_source');
        this.inputs.push(
          `input NkSource ${name} = ${MQL5_SOURCES[String(fallback)] ?? 'NK_SRC_CLOSE'}; // ${label}`,
        );
        const array = this.declareSeries('double', '_src');
        this.paramArrays.set(symbol.id, array);
        this.line(
          `${array}[bar] = nk_source(${name}, bar, open, high, low, close, tick_volume);`,
        );
        return;
      }
      case 'choice': {
        const options = (definition.options ?? []).join(' | ');
        this.inputs.push(
          `input string ${name} = ${quote(String(fallback))}; // ${label} (${options})`,
        );
        return;
      }
      default:
        this.inputs.push(
          `input string ${name} = ${quote(String(fallback))}; // ${label}`,
        );
    }
  }

  protected emitGlobalDeclaration(
    statement: Statement & { kind: 'declaration' },
  ): void {
    const symbols = this.analysis.declarations.get(statement.id) ?? [];
    for (const symbol of symbols) {
      const name = this.safe(symbol.name);
      this.arrays.push({ name, type: this.typeOf(symbol.type) });
      this.globalSeries.set(symbol.id, name);
    }
    if (statement.recurrence) {
      const initial = this.expression(statement.initializer);
      const next = this.expression(statement.recurrence);
      const name = this.globalSeries.get(symbols[0]?.id ?? -1) ?? '_';
      if (statement.persistent) {
        this.line(`if(bar == 0) ${name}[bar] = ${initial.text};`);
        this.line('else');
        this.line('{');
        this.line(`   ${name}[bar] = ${name}[bar - 1];`);
        this.line(`   ${name}[bar] = ${next.text};`);
        this.line('}');
        return;
      }
      this.line(
        `${name}[bar] = bar == 0 ? ${wrap(initial, TERNARY + 1)} : ${wrap(next, TERNARY + 1)};`,
      );
      return;
    }
    const value = this.expression(statement.initializer);
    if (symbols.length === 1) {
      const name = this.globalSeries.get(symbols[0]?.id ?? -1) ?? '_';
      this.line(`${name}[bar] = ${value.text};`);
      return;
    }
    symbols.forEach((symbol, index) => {
      const name = this.globalSeries.get(symbol.id) ?? '_';
      const part = value.parts?.[index];
      if (!part) {
        this.fail('E100', 'This tuple cannot be exported', statement.span);
        return;
      }
      this.line(`${name}[bar] = ${part.text};`);
    });
  }
}
