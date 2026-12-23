import type { OutputStatement } from '../syntax/ast';
import { DRAW_SCHEMAS, OUTPUT_SCHEMAS } from './schemas';
import { BOOL, NUMBER, isPrimitive, tupleOf } from './types';

const CANDLE_VALUES = tupleOf([NUMBER, NUMBER, NUMBER, NUMBER]);
import { dottedName } from './check-support';
import { DeclarationChecker } from './declaration-checker';

export abstract class OutputChecker extends DeclarationChecker {
  protected checkDraw(statement: OutputStatement): void {
    const shape = statement.shape ?? 'line';
    if (statement.subject) {
      const found = this.check(statement.subject);
      if (shape === 'path' && found.type.kind === 'list') {
        this.expectPoint(
          statement.subject,
          { ...found, type: found.type.element },
          'Each point of the path',
        );
      } else {
        this.expectPoint(statement.subject, found, 'The first point');
      }
    }
    if (statement.target) {
      this.expectPoint(
        statement.target,
        this.check(statement.target),
        'The second point',
      );
    }
    if (statement.condition) {
      this.expect(
        BOOL,
        this.check(statement.condition).type,
        statement.condition.span,
        'The condition',
      );
    }
    const title = this.outputTitle(statement);
    const { props, dynamic } = this.checkProperties(
      statement.properties,
      DRAW_SCHEMAS[shape],
      `'draw ${shape}'`,
      false,
      true,
    );
    this.outputPlans.push({
      id: this.outputPlans.length,
      kind: 'draw',
      statement,
      title,
      props,
      dynamic,
    });
  }

  protected checkOutput(statement: OutputStatement): void {
    if (statement.output === 'draw') {
      this.checkDraw(statement);
      return;
    }
    if (
      (statement.output === 'enter' ||
        statement.output === 'exit' ||
        statement.output === 'cancel') &&
      this.script.kind !== 'strategy'
    ) {
      this.error(
        'S070',
        `'${statement.output}' places an order and is only valid in a strategy`,
        statement.span,
      );
    }
    const subject = statement.subject
      ? this.check(statement.subject)
      : undefined;
    const target = statement.target ? this.check(statement.target) : undefined;
    const condition = statement.condition
      ? this.check(statement.condition)
      : undefined;
    if (statement.subject && subject) {
      this.expect(
        statement.output === 'candle' ? CANDLE_VALUES : NUMBER,
        subject.type,
        statement.subject.span,
        statement.output === 'candle'
          ? "The value of 'candle' (open, high, low, close)"
          : `The value of '${statement.output}'`,
      );
    }
    if (statement.target && target) {
      this.expect(
        NUMBER,
        target.type,
        statement.target.span,
        "The second series of 'fill'",
      );
    }
    if (statement.condition && condition) {
      this.expect(
        BOOL,
        condition.type,
        statement.condition.span,
        'The condition',
      );
    }
    if (statement.output === 'level' && statement.subject && subject) {
      this.requireQualifier(subject, 'run', statement.subject.span, 'A level');
    }
    const title = this.outputTitle(statement);
    const { props, dynamic } = this.checkProperties(
      statement.properties,
      OUTPUT_SCHEMAS[statement.output],
      `'${statement.output}'`,
      false,
    );
    this.outputPlans.push({
      id: this.outputPlans.length,
      kind: statement.output,
      statement,
      title,
      props,
      dynamic,
    });
  }

  protected outputTitle(statement: OutputStatement): string {
    if (statement.title) {
      const titleInfo = this.check(statement.title);
      const text = this.constant(statement.title);
      if (isPrimitive(titleInfo.type, 'text') && typeof text === 'string')
        return text;
      this.error(
        'S002',
        'A title must be a text literal',
        statement.title.span,
      );
    } else if (statement.output === 'alert') {
      this.error(
        'S048',
        '\'alert\' needs a message: alert when condition as "message"',
        statement.span,
      );
    }
    return this.defaultTitle(statement);
  }

  protected defaultTitle(statement: OutputStatement): string {
    const subject = statement.subject
      ? dottedName(statement.subject)
      : undefined;
    switch (statement.output) {
      case 'show':
        return subject ?? `Series ${this.outputPlans.length + 1}`;
      case 'level':
        return subject ?? 'Level';
      case 'fill':
        return subject ?? 'Band';
      case 'shade':
        return 'Shade';
      case 'candle':
        return subject ?? 'Candles';
      case 'paintbar':
        return 'Paintbar';
      case 'mark':
        return 'Mark';
      case 'trace':
        return 'Trace';
      case 'enter':
        return statement.side === 'short' ? 'Short' : 'Long';
      case 'exit':
        return statement.side ? `Exit ${statement.side}` : 'Exit';
      case 'cancel':
        return statement.side ? `Cancel ${statement.side}` : 'Cancel';
      case 'draw':
        return statement.shape === 'box'
          ? 'Box'
          : statement.shape === 'ellipse'
            ? 'Ellipse'
            : statement.shape === 'note'
              ? 'Note'
              : statement.shape === 'path'
                ? 'Path'
                : statement.shape === 'cell'
                  ? 'Cell'
                  : 'Line';
      default:
        return 'Alert';
    }
  }
}
