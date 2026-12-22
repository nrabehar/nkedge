import { constrainAnchors } from '../semantic/anchor-locks';
import type { OutputPlan } from '../semantic/symbols';
import { readSource } from '../stdlib/market';
import type { Statement } from '../syntax/ast';
import { MISSING, type Value } from './value';
import type { Frame, Eval, Unit } from './compiler-support';
import { StatementCompiler } from './compiler-statement';

export abstract class TopLevelCompiler extends StatementCompiler {
  private lockedAnchors: Record<string, [number, number]> | undefined;

  protected get anchorPoints(): Record<string, [number, number]> {
    this.lockedAnchors ??= constrainAnchors(
      this.runtime.anchors,
      this.analysis.locks,
    );
    return this.lockedAnchors;
  }

  protected compileTopLevel(): ((frame: Frame) => void)[] {
    const steps: ((frame: Frame) => void)[] = [];
    const body = this.inner?.statements ?? this.analysis.program.body;
    for (const statement of body) {
      const step = this.compileTopLevelStatement(statement);
      if (step) steps.push(step);
    }
    return steps;
  }

  protected compileTopLevelStatement(
    statement: Statement,
  ): ((frame: Frame) => void) | undefined {
    const unit = this.globalUnit;
    switch (statement.kind) {
      case 'param':
        return this.compileParam(statement.id, statement.name.name);
      case 'declaration':
        return this.compileDeclaration(statement, unit, true);
      case 'assignment':
      case 'expressionStatement': {
        const run = this.statement(statement, unit);
        return (frame) => {
          run(frame);
        };
      }
      case 'anchor':
        return this.compileAnchor(statement.id, statement.name.name);
      case 'output': {
        const plan = this.analysis.outputs.find(
          (item) => item.statement === statement,
        );
        return plan ? this.compileOutput(plan, unit) : undefined;
      }
      default:
        return undefined;
    }
  }

  protected compileParam(
    id: number,
    name: string,
  ): ((frame: Frame) => void) | undefined {
    const symbol = this.analysis.declarations.get(id)?.[0];
    if (!symbol) return undefined;
    const slot = this.slotOf(symbol, this.globalUnit);
    this.trackHistory(symbol, slot);
    const definition = this.analysis.params.find((item) => item.name === name);
    return (frame) => {
      const value = this.runtime.params[name] ?? definition?.defaultValue;
      frame.slots[slot] =
        definition?.kind === 'source' && typeof value === 'string'
          ? readSource(value, this.callContext())
          : value;
    };
  }

  protected compileAnchor(
    id: number,
    name: string,
  ): ((frame: Frame) => void) | undefined {
    const symbol = this.analysis.declarations.get(id)?.[0];
    if (!symbol) return undefined;
    const slot = this.slotOf(symbol, this.globalUnit);
    this.trackHistory(symbol, slot);
    return (frame) => {
      const point = this.anchorPoints[name];
      frame.slots[slot] = point ? [point[0], point[1]] : [MISSING, MISSING];
    };
  }

  protected compileDeclaration(
    statement: Statement & { kind: 'declaration' },
    unit: Unit,
    topLevel: boolean,
  ): (frame: Frame) => void {
    const symbols = this.analysis.declarations.get(statement.id) ?? [];
    const slots = symbols.map((symbol) => this.slotOf(symbol, unit));
    if (topLevel) {
      symbols.forEach((symbol, index) => {
        const slot = slots[index];
        if (slot !== undefined) this.trackHistory(symbol, slot);
      });
    }
    const initializer = this.expression(statement.initializer, unit);
    const recurrence = statement.recurrence
      ? this.expression(statement.recurrence, unit)
      : undefined;
    const single = statement.pattern.kind === 'identifier';
    const persistent = statement.persistent === true;
    let started = false;
    return (frame) => {
      const first =
        !recurrence || (persistent ? !started : this.context.bar === 0);
      started = true;
      const value = first ? initializer(frame) : recurrence(frame);
      if (single) {
        frame.slots[slots[0] ?? 0] = value;
        return;
      }
      const parts = Array.isArray(value) ? value : [];
      slots.forEach((slot, index) => {
        frame.slots[slot] = parts[index] ?? MISSING;
      });
    };
  }

  protected compileOutput(
    plan: OutputPlan,
    unit: Unit,
  ): (frame: Frame) => void {
    const handle = this.outputs.handle(plan.id);
    const dynamic = (key: string): Eval | undefined => {
      const node = plan.dynamic[key];
      return node ? this.expression(node, unit) : undefined;
    };
    const statement = plan.statement;
    const subject = statement.subject
      ? this.expression(statement.subject, unit)
      : undefined;
    const target = statement.target
      ? this.expression(statement.target, unit)
      : undefined;
    const condition = statement.condition
      ? this.expression(statement.condition, unit)
      : undefined;
    const color = dynamic('color');
    const extras = Object.keys(plan.dynamic)
      .filter((key) => key !== 'color')
      .map((key) => ({ key, evaluate: dynamic(key) }));
    return (frame) => {
      const extra: Record<string, Value> = {};
      for (const { key, evaluate } of extras) extra[key] = evaluate?.(frame);
      handle.step({
        bar: this.context.bar,
        subject: subject?.(frame),
        target: target?.(frame),
        condition: condition ? condition(frame) === true : undefined,
        color: color?.(frame),
        extra,
      });
    };
  }
}
