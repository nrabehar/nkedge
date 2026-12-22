import type { OutputPlan } from '../semantic/symbols';
import { AND, atom, COMPARISON, quote, wrap, type Emitted } from './emit';
import {
  PINE_LINE_STYLES,
  PINE_PLACES,
  PINE_SERIES_STYLES,
  PINE_SHAPES,
} from './pine-names';
import { colorLiteral, wrapArg, tail } from './pine-support';
import { PineDrawEmitter } from './pine-draw';

export abstract class PineOutputEmitter extends PineDrawEmitter {
  protected emitOrder(plan: OutputPlan): void {
    const statement = plan.statement;
    const condition = statement.condition
      ? this.expression(statement.condition)
      : atom('false');
    const label = quote(plan.title);
    const span = statement.span;
    if (this.amount(plan, 'trail') !== undefined) {
      this.report(
        'E120',
        'A trailing stop has no safe Pine equivalent yet. Use a stop level instead',
        span,
      );
    }
    if (plan.kind === 'cancel') {
      const labels = this.analysis.outputs
        .filter(
          (item) =>
            item.kind === 'enter' &&
            this.restingEntry(item) &&
            (!statement.side || item.statement.side === statement.side),
        )
        .map((item) => quote(item.title));
      if (labels.length === 0) return;
      this.line(`if ${condition.text}`);
      this.scope.indent += 1;
      for (const entry of labels) this.line(`strategy.cancel(${entry})`);
      this.scope.indent -= 1;
      return;
    }
    if (plan.kind === 'exit') {
      if (this.amount(plan, 'size') !== undefined) {
        this.report(
          'E121',
          'Closing part of a position cannot be exported to Pine yet',
          span,
        );
      }
      const held =
        statement.side === 'long'
          ? ' and strategy.position_size > 0'
          : statement.side === 'short'
            ? ' and strategy.position_size < 0'
            : '';
      this.line(`if ${wrap(condition, AND + 1)}${held}`);
      this.scope.indent += 1;
      this.line(`strategy.close_all(comment=${label})`);
      this.scope.indent -= 1;
      return;
    }
    const direction =
      statement.side === 'short' ? 'strategy.short' : 'strategy.long';
    const settings = this.analysis.script.strategy;
    const size = this.amount(plan, 'size');
    let quantity = '';
    if (size !== undefined && settings) {
      const text =
        settings.sizing === 'percent'
          ? `strategy.equity * ${size} / 100 / close`
          : settings.sizing === 'units'
            ? size
            : `${size} / close`;
      quantity = `, qty=${text}`;
    }
    const limit = this.amount(plan, 'limit');
    const trigger = this.amount(plan, 'trigger');
    const resting = limit !== undefined || trigger !== undefined;
    const placed = [
      limit === undefined ? '' : `, limit=${limit}`,
      trigger === undefined ? '' : `, stop=${trigger}`,
      typeof plan.props['group'] === 'string' && plan.props['group'] !== ''
        ? `, oca_name=${quote(plan.props['group'])}, oca_type=strategy.oca.cancel`
        : '',
    ].join('');
    const marker = `nk_order_${plan.id}`;
    if (resting) this.line(`var int ${marker} = na`);
    this.line(`if ${condition.text}`);
    this.scope.indent += 1;
    this.line(`strategy.entry(${label}, ${direction}${quantity}${placed})`);
    if (resting) this.line(`${marker} := bar_index`);
    const stop = this.amount(plan, 'stop');
    const target = this.amount(plan, 'target');
    if (stop !== undefined || target !== undefined) {
      const levels = [
        stop === undefined ? '' : `, stop=${stop}`,
        target === undefined ? '' : `, limit=${target}`,
      ].join('');
      this.line(
        `strategy.exit(${quote(`${plan.title} exit`)}, ${label}${levels})`,
      );
    }
    this.scope.indent -= 1;
    if (resting) {
      const expire = Math.max(1, Math.trunc(Number(plan.props.expire)) || 1);
      this.line(`if not na(${marker}) and bar_index - ${marker} >= ${expire}`);
      this.scope.indent += 1;
      this.line(`strategy.cancel(${label})`);
      this.line(`${marker} := na`);
      this.scope.indent -= 1;
    }
  }

  protected restingEntry(plan: OutputPlan): boolean {
    return (
      this.amount(plan, 'limit') !== undefined ||
      this.amount(plan, 'trigger') !== undefined
    );
  }

  protected emitOutput(plan: OutputPlan): void {
    if (plan.kind === 'draw') {
      this.emitDraw(plan);
      return;
    }
    if (
      plan.kind === 'enter' ||
      plan.kind === 'exit' ||
      plan.kind === 'cancel'
    ) {
      this.emitOrder(plan);
      return;
    }
    const statement = plan.statement;
    const title = quote(plan.title);
    const subject = statement.subject
      ? this.expression(statement.subject)
      : undefined;
    const target = statement.target
      ? this.expression(statement.target)
      : undefined;
    const condition = statement.condition
      ? this.expression(statement.condition)
      : undefined;
    const color = this.colorOption(plan);
    const options: string[] = [];
    const add = (key: string, value: string | undefined): void => {
      if (value !== undefined) options.push(`${key}=${value}`);
    };
    switch (plan.kind) {
      case 'show': {
        add('title', title);
        add('color', color);
        add('linewidth', this.numberProp(plan, 'width'));
        add('style', this.mapped(PINE_SERIES_STYLES, plan, 'style'));
        add('offset', this.numberProp(plan, 'offset'));
        this.line(`plot(${wrapArg(subject)}${tail(options)})`);
        return;
      }
      case 'level': {
        this.emitLevel(plan, subject, title, color);
        return;
      }
      case 'fill': {
        this.temporaries += 1;
        const first = `_p${this.temporaries}`;
        this.temporaries += 1;
        const second = `_p${this.temporaries}`;
        this.line(
          `${first} = plot(${wrapArg(subject)}, display=display.none, editable=false)`,
        );
        this.line(
          `${second} = plot(${wrapArg(target)}, display=display.none, editable=false)`,
        );
        add('title', title);
        add('color', color);
        this.line(`fill(${first}, ${second}${tail(options)})`);
        return;
      }
      case 'shade': {
        const fallback = colorLiteral(0x787b8626);
        this.line(
          `bgcolor(${wrapArg(condition)} ? ${color ?? fallback} : na, title=${title})`,
        );
        return;
      }
      case 'candle': {
        const elements =
          statement.subject?.kind === 'tuple' ? statement.subject.elements : [];
        if (elements.length !== 4) {
          this.warn(
            'W100',
            'Pine plots candles from four values; a candle built from a variable is skipped',
            statement.span,
          );
          return;
        }
        const [open, high, low, close] = elements.map(
          (element) => this.expression(element).text,
        );
        add('title', title);
        add('color', color);
        add('wickcolor', this.colorOption(plan, 'wick'));
        add('bordercolor', this.colorOption(plan, 'border'));
        this.line(
          `plotcandle(${open}, ${high}, ${low}, ${close}${tail(options)})`,
        );
        return;
      }
      case 'paintbar': {
        const fallback = colorLiteral(0x787b86ff);
        this.line(
          `barcolor(${wrapArg(condition)} ? ${color ?? fallback} : na, title=${title})`,
        );
        return;
      }
      case 'trace': {
        const dynamic = plan.dynamic['message'];
        const written = plan.props['message'];
        const message = dynamic
          ? this.expression(dynamic).text
          : typeof written === 'string' && written !== ''
            ? quote(written)
            : title;
        const level = plan.props['level'];
        const call =
          level === 'error'
            ? 'log.error'
            : level === 'warn'
              ? 'log.warning'
              : 'log.info';
        this.line(`if ${wrapArg(condition)}`);
        this.scope.indent += 1;
        this.line(`${call}(${message})`);
        this.scope.indent -= 1;
        return;
      }
      case 'mark': {
        add('title', title);
        add('style', this.mapped(PINE_SHAPES, plan, 'shape') ?? 'shape.circle');
        add(
          'location',
          this.mapped(PINE_PLACES, plan, 'place') ?? 'location.abovebar',
        );
        add('color', color);
        const size = plan.props['size'];
        add('size', typeof size === 'string' ? `size.${size}` : undefined);
        const text = plan.props['text'];
        add(
          'text',
          typeof text === 'string' && text !== '' ? quote(text) : undefined,
        );
        add('textcolor', this.colorOption(plan, 'textColor'));
        this.line(`plotshape(${wrapArg(condition)}${tail(options)})`);
        return;
      }
      default: {
        const dynamic = plan.dynamic['message'];
        if (dynamic) {
          this.line(`if ${wrapArg(condition)}`);
          this.scope.indent += 1;
          this.line(
            `alert(${this.expression(dynamic).text}, alert.freq_once_per_bar_close)`,
          );
          this.scope.indent -= 1;
          return;
        }
        const written = plan.props['message'];
        const message =
          typeof written === 'string' && written !== ''
            ? quote(written)
            : title;
        this.line(
          `alertcondition(${wrapArg(condition)}, title=${title}, message=${message})`,
        );
      }
    }
  }

  protected emitLevel(
    plan: OutputPlan,
    subject: Emitted | undefined,
    title: string,
    color: string | undefined,
  ): void {
    const node = plan.statement.subject;
    const info = node ? this.analysis.info.get(node.id) : undefined;
    if (info && (info.qualifier === 'run' || info.qualifier === 'bar')) {
      this.report(
        'E200',
        'Pine only draws a level at a price that is a constant or a param',
        node?.span ?? plan.statement.span,
      );
    }
    const options = [`title=${title}`];
    if (color) options.push(`color=${color}`);
    const style = this.mapped(PINE_LINE_STYLES, plan, 'style');
    if (style) options.push(`linestyle=${style}`);
    const width = this.numberProp(plan, 'width');
    if (width) options.push(`linewidth=${width}`);
    this.line(`hline(${wrapArg(subject)}, ${options.join(', ')})`);
  }

  protected numberProp(plan: OutputPlan, key: string): string | undefined {
    const value = plan.props[key];
    if (typeof value === 'number') return String(value);
    const dynamic = plan.dynamic[key];
    return dynamic ? this.expression(dynamic).text : undefined;
  }

  protected choice(
    table: Readonly<Record<string, string>>,
    plan: OutputPlan,
    key: string,
  ): string | undefined {
    const node = plan.dynamic[key];
    if (!node) return this.mapped(table, plan, key);
    const chosen = wrap(this.expression(node), COMPARISON + 1);
    const entries = Object.entries(table);
    const fallback = entries[0]?.[1] ?? 'na';
    return entries
      .slice(1)
      .reduceRight(
        (otherwise, [word, value]) =>
          `${chosen} == ${quote(word)} ? ${value} : ${otherwise}`,
        fallback,
      );
  }

  protected mapped(
    table: Readonly<Record<string, string>>,
    plan: OutputPlan,
    key: string,
  ): string | undefined {
    const value = plan.props[key];
    return typeof value === 'string' ? table[value] : undefined;
  }
}
