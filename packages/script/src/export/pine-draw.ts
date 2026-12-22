import type { OutputPlan } from '../semantic/symbols';
import type { Span } from '../syntax/source';
import { quote } from './emit';
import {
  PINE_DRAW_STYLES,
  PINE_ARROWS,
  PINE_EXTENDS,
  PINE_NOTE_PLACES,
  PINE_SIZES,
} from './pine-names';
import { colorLiteral, numberText, tail } from './pine-support';
import { PineParamEmitter } from './pine-param';

export abstract class PineDrawEmitter extends PineParamEmitter {
  protected colorOption(plan: OutputPlan, key = 'color'): string | undefined {
    const dynamic = plan.dynamic[key];
    if (dynamic) return this.expression(dynamic).text;
    const value = plan.props[key];
    return typeof value === 'number' ? colorLiteral(value) : undefined;
  }

  protected emitDraw(plan: OutputPlan): void {
    const statement = plan.statement;
    const shape = statement.shape ?? 'line';
    if (shape === 'path' || shape === 'cell') {
      this.warn(
        'W100',
        `Pine needs an explicit ${shape === 'path' ? 'polyline' : 'table'} setup; the ${shape} is skipped`,
        statement.span,
      );
      return;
    }
    const [x1, y1] = statement.subject
      ? this.point(statement.subject)
      : ['na', 'na'];
    const [x2, y2] = statement.target ? this.point(statement.target) : [x1, y1];
    const condition = statement.condition
      ? this.expression(statement.condition).text
      : 'barstate.islast';
    const text = plan.dynamic['text']
      ? this.expression(plan.dynamic['text']).text
      : quote(
          typeof plan.props['text'] === 'string' && plan.props['text'] !== ''
            ? plan.props['text']
            : statement.title
              ? plan.title
              : '',
        );
    const color = this.colorOption(plan);
    const fill = this.colorOption(plan, 'fill');
    const style =
      shape === 'line'
        ? this.lineStyle(plan, statement.span)
        : this.choice(PINE_DRAW_STYLES, plan, 'style');
    const width = this.numberProp(plan, 'width');
    const extension = this.choice(PINE_EXTENDS, plan, 'extend');
    const options: string[] = [];
    const add = (key: string, value: string | undefined): void => {
      if (value !== undefined) options.push(`${key}=${value}`);
    };
    let call: string;
    if (shape === 'line') {
      add('xloc', 'xloc.bar_time');
      add('extend', extension);
      add('color', color);
      add('style', style);
      add('width', width);
      call = `line.new(${x1}, ${y1}, ${x2}, ${y2}${tail(options)})`;
    } else if (shape === 'box' || shape === 'ellipse') {
      if (shape === 'ellipse') {
        this.warn(
          'W100',
          'Pine has no ellipse; a box with the same corners is drawn',
          statement.span,
        );
      }
      add('xloc', 'xloc.bar_time');
      add('extend', extension);
      add('border_color', color);
      add('border_style', style);
      add('border_width', width);
      add('bgcolor', fill);
      call = `box.new(math.min(${x1}, ${x2}), math.max(${y1}, ${y2}), math.max(${x1}, ${x2}), math.min(${y1}, ${y2})${tail(options)})`;
    } else {
      add('xloc', 'xloc.bar_time');
      add('style', this.choice(PINE_NOTE_PLACES, plan, 'place'));
      add('color', fill ?? colorLiteral(0x00000000));
      add('textcolor', color ?? colorLiteral(0xd1d4dcff));
      add('size', this.choice(PINE_SIZES, plan, 'size'));
      call = `label.new(${x1}, ${y1}, ${text}${tail(options)})`;
    }
    this.line(`if ${condition}`);
    this.scope.indent += 1;
    this.line(call);
    this.scope.indent -= 1;
  }

  protected lineStyle(plan: OutputPlan, span: Span): string | undefined {
    const arrow = plan.props['arrow'];
    const arrowed = typeof arrow === 'string' && arrow !== 'none';
    if (plan.dynamic['arrow'] !== undefined) {
      this.warn(
        'W100',
        'Pine takes an arrow as a constant; the arrow is dropped',
        span,
      );
    }
    if (!arrowed) return this.choice(PINE_DRAW_STYLES, plan, 'style');
    const written = plan.props['style'];
    if (
      plan.dynamic['style'] !== undefined ||
      (typeof written === 'string' && written !== 'solid')
    ) {
      this.warn(
        'W100',
        'A Pine arrow line is always solid; the dash style is dropped',
        span,
      );
    }
    return PINE_ARROWS[arrow];
  }

  protected amount(plan: OutputPlan, key: string): string | undefined {
    const node = plan.dynamic[key];
    if (node) return this.expression(node).text;
    const value = plan.props[key];
    return typeof value === 'number' && Number.isFinite(value)
      ? numberText(value)
      : undefined;
  }
}
