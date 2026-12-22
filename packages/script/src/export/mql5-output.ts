import type { OutputPlan } from '../semantic/symbols';
import type { Expression } from '../syntax/ast';
import type { Span } from '../syntax/source';
import { quote, TERNARY, wrap } from './emit';
import {
  MQL5_LINE_STYLES,
  MQL5_SERIES_STYLES,
  MQL5_SHAPES,
} from './mql5-names';
import {
  COLOR_NAMES,
  colorLiteral,
  hasAlpha,
  numberLiteral,
} from './mql5-support';
import type { Plot, Level } from './mql5-support';
import { Mql5ParamEmitter } from './mql5-param';

export abstract class Mql5OutputEmitter extends Mql5ParamEmitter {
  protected emitOutput(plan: OutputPlan): void {
    if (this.expert) {
      this.emitExpertOutput(plan);
      return;
    }
    switch (plan.kind) {
      case 'show':
        this.emitShow(plan);
        return;
      case 'level':
        this.emitLevel(plan);
        return;
      case 'fill':
        this.emitFill(plan);
        return;
      case 'shade':
        this.warn(
          'W101',
          'MQL5 has no background shading; the shade is skipped',
          plan.statement.span,
        );
        return;
      case 'candle':
        this.warn(
          'W101',
          'MQL5 candle plots need a dedicated buffer set; the candle output is skipped',
          plan.statement.span,
        );
        return;
      case 'paintbar':
        this.warn(
          'W101',
          'MQL5 has no bar coloring; the paintbar is skipped',
          plan.statement.span,
        );
        return;
      case 'mark':
        this.emitMark(plan);
        return;
      case 'trace':
        this.emitTrace(plan);
        return;
      case 'draw':
        this.emitDraw(plan);
        return;
      default:
        this.emitAlert(plan);
    }
  }

  protected emitExpertOutput(plan: OutputPlan): void {
    if (
      plan.kind === 'enter' ||
      plan.kind === 'exit' ||
      plan.kind === 'cancel'
    ) {
      this.emitOrder(plan);
      return;
    }
    if (plan.kind === 'trace') {
      this.emitTrace(plan);
      return;
    }
    this.warn(
      'W102',
      'An Expert Advisor draws nothing; plots, marks, shapes and alerts are skipped',
      plan.statement.span,
    );
  }

  protected orderValue(plan: OutputPlan, key: string): string {
    const node = plan.dynamic[key];
    if (node) {
      const value = this.expression(node);
      const name = this.declareSeries('double', '_o');
      this.line(`${name}[bar] = ${value.text};`);
      return `${name}[signal]`;
    }
    const value = plan.props[key];
    return typeof value === 'number' && Number.isFinite(value)
      ? numberLiteral(value)
      : 'NK_NA';
  }

  protected emitOrder(plan: OutputPlan): void {
    const statement = plan.statement;
    const condition = statement.condition;
    if (!condition) return;
    const span = statement.span;
    const trail = plan.props.trail;
    if (
      plan.dynamic.trail ||
      (typeof trail === 'number' && Number.isFinite(trail))
    ) {
      this.fail(
        'E120',
        'A trailing stop cannot be exported to MQL5 yet. Use a stop level instead',
        span,
      );
    }
    const test = this.expression(condition);
    const flag = this.declareSeries('double', '_o');
    this.line(`${flag}[bar] = ${wrap(test, TERNARY + 1)} ? 1.0 : 0.0;`);
    const comment = quote(plan.title.slice(0, 31));
    const side = statement.side === 'short' ? -1 : statement.side ? 1 : 0;
    if (plan.kind === 'cancel') {
      this.orders.push(
        `if(${flag}[signal] > 0.5) nk_cancel(${String(side)}, "");`,
      );
      return;
    }
    if (plan.kind === 'exit') {
      if (this.orderValue(plan, 'size') !== 'NK_NA') {
        this.fail(
          'E121',
          'Closing part of a position cannot be exported to MQL5 yet',
          span,
        );
      }
      const kind =
        side > 0 ? 'POSITION_TYPE_BUY' : side < 0 ? 'POSITION_TYPE_SELL' : '-1';
      this.orders.push(
        `if(${flag}[signal] > 0.5) nk_close_positions(${kind});`,
      );
      return;
    }
    const settings = this.analysis.script.strategy;
    const size = this.orderValue(plan, 'size');
    const units = `nk_units(${size === 'NK_NA' ? numberLiteral(settings?.size ?? 100) : size})`;
    const expire = Math.max(1, Math.trunc(Number(plan.props.expire)) || 1);
    const args = [
      side < 0 ? 'false' : 'true',
      comment,
      units,
      this.orderValue(plan, 'limit'),
      this.orderValue(plan, 'trigger'),
      this.orderValue(plan, 'stop'),
      this.orderValue(plan, 'target'),
      String(expire),
    ];
    this.orders.push(`if(${flag}[signal] > 0.5) nk_enter(${args.join(', ')});`);
  }

  protected buffer(): string {
    const name = `_b${String(this.bufferCount)}`;
    this.bufferCount += 1;
    return name;
  }

  protected initText(
    expression: Expression,
    span: Span,
    silent = false,
  ): string | undefined {
    const saved = this.scope;
    this.scope = { lines: [], pending: [], indent: 0 };
    const value = this.expression(expression);
    const dirty =
      this.scope.lines.length > 0 ||
      this.scope.pending.length > 0 ||
      /\bbar\b/.test(value.text);
    this.scope = saved;
    if (dirty) {
      if (!silent) {
        this.fail(
          'E200',
          'MQL5 reads this setting once when the indicator starts; it cannot change bar by bar',
          span,
        );
      }
      return undefined;
    }
    return value.text;
  }

  protected palette(
    expression: Expression,
  ): { index: string; colors: string[] } | undefined {
    const colors: string[] = [];
    const build = (node: Expression): string | undefined => {
      if (node.kind === 'if') {
        const whenTrue = this.single(node.consequent);
        const otherwise = node.otherwise;
        const whenFalse =
          otherwise?.kind === 'if'
            ? otherwise
            : otherwise
              ? this.single(otherwise)
              : undefined;
        if (!whenTrue || !whenFalse) return undefined;
        const condition = this.expression(node.condition);
        const first = build(whenTrue);
        const second = build(whenFalse);
        if (first === undefined || second === undefined) return undefined;
        return `${wrap(condition, TERNARY + 1)} ? ${first} : ${second}`;
      }
      const text = this.initText(node, node.span, true);
      if (text === undefined) return undefined;
      let position = colors.indexOf(text);
      if (position < 0) {
        colors.push(text);
        position = colors.length - 1;
      }
      return `${String(position)}.0`;
    };
    const index = build(expression);
    if (index === undefined || colors.length > 64) {
      this.fail(
        'E200',
        'MQL5 can switch between fixed colors, but it cannot compute a color bar by bar',
        expression.span,
      );
      return undefined;
    }
    return { index, colors };
  }

  protected fillPair(
    plan: OutputPlan,
    upper: string,
    lower: string,
  ): [string, string] | undefined {
    const dynamic = plan.dynamic['color'];
    if (dynamic?.kind !== 'if' || dynamic.otherwise?.kind !== 'block') {
      return undefined;
    }
    const condition = dynamic.condition;
    const whenTrue = this.single(dynamic.consequent);
    const whenFalse = this.single(dynamic.otherwise);
    if (condition.kind !== 'binary' || !whenTrue || !whenFalse)
      return undefined;
    const operator = condition.operator;
    if (!['>', '>=', '<', '<='].includes(operator)) return undefined;
    const left = this.expression(condition.left).text;
    const right = this.expression(condition.right).text;
    const straight = left === upper && right === lower;
    const flipped = left === lower && right === upper;
    if (!straight && !flipped) return undefined;
    const greater = operator.startsWith('>') === straight;
    const first = this.initText(whenTrue, whenTrue.span, true);
    const second = this.initText(whenFalse, whenFalse.span, true);
    if (first === undefined || second === undefined) return undefined;
    return greater ? [first, second] : [second, first];
  }

  protected colorOption(plan: OutputPlan, key = 'color'): string | undefined {
    const dynamic = plan.dynamic[key];
    if (dynamic) return this.initText(dynamic, dynamic.span);
    const value = plan.props[key];
    if (typeof value !== 'number') return undefined;
    if (hasAlpha(value) && !COLOR_NAMES.has(value)) {
      this.warn(
        'W100',
        'MQL5 colors have no transparency; the opacity is dropped',
        plan.statement.span,
      );
    }
    return colorLiteral(value);
  }

  protected widthOption(plan: OutputPlan): string | undefined {
    const value = plan.props['width'];
    if (typeof value === 'number') return String(value);
    const dynamic = plan.dynamic['width'];
    const text = dynamic ? this.initText(dynamic, dynamic.span) : undefined;
    return text === undefined ? undefined : `(int)(${text})`;
  }

  protected shiftOption(plan: OutputPlan): string | undefined {
    const value = plan.props['offset'];
    if (typeof value === 'number') return String(value);
    const dynamic = plan.dynamic['offset'];
    const text = dynamic ? this.initText(dynamic, dynamic.span) : undefined;
    return text === undefined ? undefined : `(int)(${text})`;
  }

  protected emitShow(plan: OutputPlan): void {
    const subject = plan.statement.subject;
    if (!subject) return;
    const styleName = plan.props['style'];
    const style =
      MQL5_SERIES_STYLES[typeof styleName === 'string' ? styleName : 'line'] ??
      MQL5_SERIES_STYLES['line'];
    if (!style) return;
    if (style.warning) {
      this.warn('W100', style.warning, plan.statement.span);
    }
    this.use('nk_out');
    const value = this.expression(subject);
    const dynamic = plan.dynamic['color'];
    const colorful =
      dynamic?.kind === 'if' && !style.zero && style.draw !== 'DRAW_FILLING';
    const first = this.buffer();
    const buffers = [first];
    this.line(`${first}[bar] = nk_out(${value.text});`);
    let draw = style.draw;
    let colors: string[] = [];
    let colorBuffer: string | undefined;
    if (colorful) {
      const choice = this.palette(dynamic);
      if (choice) {
        colorBuffer = this.buffer();
        this.line(`${colorBuffer}[bar] = ${choice.index};`);
        colors = choice.colors;
        draw = draw.replace('DRAW_', 'DRAW_COLOR_');
      }
    } else {
      const fixed = this.colorOption(plan);
      if (fixed !== undefined) colors = style.zero ? [fixed, fixed] : [fixed];
    }
    if (style.zero) {
      const second = this.buffer();
      buffers.push(second);
      this.line(`${second}[bar] = 0.0;`);
    }
    const plot: Plot = { draw, label: plan.title, buffers, colors };
    if (colorBuffer) plot.colorBuffer = colorBuffer;
    const width = this.widthOption(plan);
    if (width !== undefined) plot.width = width;
    if (style.arrow !== undefined) plot.arrow = style.arrow;
    const shift = this.shiftOption(plan);
    if (shift !== undefined) plot.shift = shift;
    this.plots.push(plot);
  }

  protected emitLevel(plan: OutputPlan): void {
    const subject = plan.statement.subject;
    if (!subject) return;
    const info = this.analysis.info.get(subject.id);
    if (info && (info.qualifier === 'run' || info.qualifier === 'bar')) {
      this.fail(
        'E200',
        'MQL5 draws a level at a price that is a constant or a param',
        subject.span,
      );
      return;
    }
    const styleName = plan.props['style'];
    const style =
      MQL5_LINE_STYLES[typeof styleName === 'string' ? styleName : 'solid'] ??
      'STYLE_SOLID';
    const color = this.colorOption(plan);
    const width = this.widthOption(plan);
    if (this.analysis.script.overlay) {
      this.use('nk_out');
      const value = this.expression(subject);
      const buffer = this.buffer();
      this.line(`${buffer}[bar] = nk_out(${value.text});`);
      const plot: Plot = {
        draw: 'DRAW_LINE',
        label: plan.title,
        buffers: [buffer],
        colors: color === undefined ? [] : [color],
        style,
      };
      if (width !== undefined) plot.width = width;
      this.plots.push(plot);
      return;
    }
    const price = this.initText(subject, subject.span);
    if (price === undefined) return;
    const level: Level = { value: price, label: plan.title, style };
    if (color !== undefined) level.color = color;
    if (width !== undefined) level.width = width;
    this.levels.push(level);
  }

  protected emitFill(plan: OutputPlan): void {
    const { subject, target } = plan.statement;
    if (!subject || !target) return;
    this.use('nk_out');
    const upper = this.expression(subject);
    const lower = this.expression(target);
    const first = this.buffer();
    const second = this.buffer();
    this.line(`${first}[bar] = nk_out(${upper.text});`);
    this.line(`${second}[bar] = nk_out(${lower.text});`);
    let colors: string[] = [];
    if (plan.dynamic['color']?.kind === 'if') {
      const pair = this.fillPair(plan, upper.text, lower.text);
      if (pair) {
        colors = pair;
      } else {
        this.fail(
          'E200',
          'MQL5 fills with one color, or two colors depending on which edge is higher',
          plan.statement.span,
        );
      }
    } else {
      const color = this.colorOption(plan);
      if (color !== undefined) colors = [color, color];
    }
    this.plots.push({
      draw: 'DRAW_FILLING',
      label: plan.title,
      buffers: [first, second],
      colors,
    });
  }

  protected emitMark(plan: OutputPlan): void {
    const condition = plan.statement.condition;
    if (!condition) return;
    const place = plan.props['place'];
    const shape = plan.props['shape'];
    const above = place !== 'below' && place !== 'bottom';
    if (place === 'top' || place === 'bottom') {
      this.warn(
        'W100',
        'MQL5 arrows follow the price; top and bottom are drawn above and below the bar',
        plan.statement.span,
      );
    }
    const text = plan.props['text'];
    if (typeof text === 'string' && text !== '') {
      this.warn(
        'W100',
        'MQL5 arrows cannot carry a text; the text is dropped',
        plan.statement.span,
      );
    }
    const test = this.expression(condition);
    const buffer = this.buffer();
    this.line(
      `${buffer}[bar] = ${wrap(test, TERNARY + 1)} ? ${above ? 'high' : 'low'}[bar] : EMPTY_VALUE;`,
    );
    const color = this.colorOption(plan);
    this.plots.push({
      draw: 'DRAW_ARROW',
      label: plan.title,
      buffers: [buffer],
      colors: color === undefined ? [] : [color],
      arrow: MQL5_SHAPES[typeof shape === 'string' ? shape : 'circle'] ?? 108,
      arrowShift: above ? -12 : 12,
    });
  }
}
