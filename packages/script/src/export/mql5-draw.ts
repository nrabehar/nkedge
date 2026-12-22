import type { OutputPlan } from '../semantic/symbols';
import type { Expression } from '../syntax/ast';
import type { Span } from '../syntax/source';
import { AND, EQUALITY, quote, wrap } from './emit';
import { MQL5_LINE_STYLES } from './mql5-names';
import {
  COLOR_NAMES,
  colorLiteral,
  hasAlpha,
  MQL5_NOTE_SIZES,
  MQL5_NOTE_ANCHORS,
} from './mql5-support';
import { Mql5OutputEmitter } from './mql5-output';

export abstract class Mql5DrawEmitter extends Mql5OutputEmitter {
  protected drawColor(plan: OutputPlan, key: string): string | undefined {
    const dynamic = plan.dynamic[key];
    if (dynamic) return this.expression(dynamic).text;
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

  protected drawPoint(
    node: Expression | undefined,
    span: Span,
  ): [string, string] {
    const parts = node ? this.expression(node).parts : undefined;
    const time = parts?.[0];
    const price = parts?.[1];
    if (!time || !price) {
      this.fail('E100', 'This point cannot be exported', node?.span ?? span);
      return ['NK_NA', 'NK_NA'];
    }
    return [time.text, price.text];
  }

  protected drawChoice(
    table: Readonly<Record<string, string | number>>,
    plan: OutputPlan,
    key: string,
  ): string {
    const entries = Object.entries(table);
    const fallback = String(entries[0]?.[1] ?? 0);
    const node = plan.dynamic[key];
    if (!node) {
      const word = plan.props[key];
      return String(
        (typeof word === 'string' ? table[word] : undefined) ?? fallback,
      );
    }
    const chosen = wrap(this.expression(node), EQUALITY + 1);
    const chain = entries
      .slice(1)
      .reduceRight(
        (otherwise, [word, value]) =>
          `${chosen} == ${quote(word)} ? ${String(value)} : ${otherwise}`,
        fallback,
      );
    return `(${chain})`;
  }

  protected drawExtend(plan: OutputPlan): [string, string] {
    const node = plan.dynamic['extend'];
    if (!node) {
      const extend = plan.props['extend'];
      return [
        String(extend === 'left' || extend === 'both'),
        String(extend === 'right' || extend === 'both'),
      ];
    }
    const chosen = wrap(this.expression(node), EQUALITY + 1);
    return [
      `(${chosen} == "left" || ${chosen} == "both")`,
      `(${chosen} == "right" || ${chosen} == "both")`,
    ];
  }

  protected arrowed(plan: OutputPlan): boolean {
    const arrow = plan.props['arrow'];
    return (
      plan.dynamic['arrow'] !== undefined ||
      (typeof arrow === 'string' && arrow !== 'none')
    );
  }

  protected warnArrow(plan: OutputPlan, span: Span): void {
    const arrow = plan.props['arrow'];
    if (plan.dynamic['arrow'] !== undefined) {
      this.warn(
        'W100',
        'MQL5 takes an arrow as a constant; the arrow points to the end of the line',
        span,
      );
    } else if (arrow === 'both') {
      this.warn(
        'W100',
        'MQL5 arrowed lines have one head; the arrow points to the end of the line',
        span,
      );
    }
    const extend = plan.props['extend'];
    if (
      plan.dynamic['extend'] !== undefined ||
      (typeof extend === 'string' && extend !== 'none')
    ) {
      this.warn(
        'W100',
        'MQL5 arrowed lines cannot be extended; the extension is dropped',
        span,
      );
    }
  }

  protected emitDraw(plan: OutputPlan): void {
    const statement = plan.statement;
    const shape = statement.shape ?? 'line';
    if (shape === 'path' || shape === 'cell') {
      this.warn(
        'W100',
        `MQL5 has no ${shape === 'path' ? 'polyline' : 'table'}; the ${shape} is skipped`,
        statement.span,
      );
      return;
    }
    const [t1, p1] = this.drawPoint(statement.subject, statement.span);
    const [t2, p2] =
      shape === 'note'
        ? [t1, p1]
        : this.drawPoint(statement.target, statement.span);
    const condition = statement.condition
      ? wrap(this.expression(statement.condition), AND + 1)
      : 'bar == rates_total - 1';
    const prefix = `MQLInfoString(MQL_PROGRAM_NAME) + "_d${String(plan.id)}"`;
    const name = statement.condition
      ? `${prefix} + "_" + IntegerToString(bar % 500)`
      : prefix;
    this.drawsUsed = true;
    const color = this.drawColor(plan, 'color');
    const fill = this.drawColor(plan, 'fill');
    const width =
      this.widthOption(plan) ??
      (shape === 'box' || shape === 'ellipse' ? '1' : '2');
    const style = this.drawChoice(MQL5_LINE_STYLES, plan, 'style');
    let call: string;
    if (shape === 'line' && this.arrowed(plan)) {
      this.use('nk_arrow');
      const reversed = plan.props['arrow'] === 'start';
      const [ta, pa, tb, pb] = reversed ? [t2, p2, t1, p1] : [t1, p1, t2, p2];
      this.warnArrow(plan, statement.span);
      call = `nk_arrow(${name}, ${ta}, ${pa}, ${tb}, ${pb}, ${color ?? colorLiteral(0x2962ffff)}, ${width}, ${style});`;
    } else if (shape === 'line') {
      this.use('nk_line');
      const [left, right] = this.drawExtend(plan);
      call = `nk_line(${name}, ${t1}, ${p1}, ${t2}, ${p2}, ${color ?? colorLiteral(0x2962ffff)}, ${width}, ${style}, ${left}, ${right});`;
    } else if (shape === 'ellipse') {
      this.use('nk_ellipse');
      if (fill !== undefined) {
        this.warn(
          'W100',
          'MQL5 ellipses have one color; the fill color replaces the border color',
          statement.span,
        );
      }
      call = `nk_ellipse(${name}, ${t1}, ${p1}, ${t2}, ${p2}, ${fill ?? color ?? colorLiteral(0x2962ffff)}, ${width}, ${style}, ${String(fill !== undefined)});`;
    } else if (shape === 'box') {
      this.use('nk_box');
      if (
        plan.dynamic['extend'] !== undefined ||
        (plan.props['extend'] !== undefined && plan.props['extend'] !== 'none')
      ) {
        this.warn(
          'W100',
          'MQL5 rectangles cannot be extended; the extension is dropped',
          statement.span,
        );
      }
      if (fill !== undefined) {
        this.warn(
          'W100',
          'MQL5 rectangles have one color; the fill color replaces the border color',
          statement.span,
        );
      }
      call = `nk_box(${name}, ${t1}, ${p1}, ${t2}, ${p2}, ${fill ?? color ?? colorLiteral(0x2962ffff)}, ${width}, ${style}, ${String(fill !== undefined)});`;
    } else {
      this.use('nk_note');
      if (fill !== undefined) {
        this.warn(
          'W100',
          'MQL5 text objects have no background; the fill is dropped',
          statement.span,
        );
      }
      const dynamicText = plan.dynamic['text'];
      const fixed = plan.props['text'];
      const text = dynamicText
        ? this.expression(dynamicText).text
        : quote(
            typeof fixed === 'string' && fixed !== ''
              ? fixed
              : statement.title
                ? plan.title
                : '',
          );
      const size = this.drawChoice(MQL5_NOTE_SIZES, plan, 'size');
      const anchor = this.drawChoice(MQL5_NOTE_ANCHORS, plan, 'place');
      call = `nk_note(${name}, ${t1}, ${p1}, ${text}, ${color ?? colorLiteral(0xd1d4dcff)}, ${size}, ${anchor});`;
    }
    this.line(`if(${condition})`);
    this.line('{');
    this.scope.indent += 1;
    this.line(call);
    this.scope.indent -= 1;
    this.line('}');
  }

  protected emitTrace(plan: OutputPlan): void {
    const condition = plan.statement.condition;
    if (!condition) return;
    const test = this.expression(condition);
    this.line(`if(${wrap(test, AND + 1)} && bar == rates_total - 1)`);
    this.line('{');
    this.scope.indent += 1;
    const dynamic = plan.dynamic['message'];
    const written = plan.props['message'];
    const message = dynamic
      ? this.expression(dynamic).text
      : quote(
          typeof written === 'string' && written !== '' ? written : plan.title,
        );
    this.line(`Print(${message});`);
    this.scope.indent -= 1;
    this.line('}');
  }

  protected emitAlert(plan: OutputPlan): void {
    const condition = plan.statement.condition;
    if (!condition) return;
    const guard = `_alerted${String(this.count('_alert'))}`;
    this.globals.push(`datetime ${guard} = 0;`);
    const test = this.expression(condition);
    this.line(
      `if(${wrap(test, AND + 1)} && bar == rates_total - 1 && time[bar] != ${guard})`,
    );
    this.line('{');
    this.scope.indent += 1;
    this.line(`${guard} = time[bar];`);
    const dynamic = plan.dynamic['message'];
    const written = plan.props['message'];
    const message = dynamic
      ? this.expression(dynamic).text
      : quote(
          typeof written === 'string' && written !== '' ? written : plan.title,
        );
    this.line(`Alert(${message});`);
    this.scope.indent -= 1;
    this.line('}');
  }
}
