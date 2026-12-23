import { argument, properties, tail, type PineHost } from './pine-host';
import { LINE_STYLE_NAMES } from './pine-names';
import type { PineArgument, PineExpression } from './pine-syntax';

type Shape = 'note' | 'line' | 'box';

interface Drawing {
  shape: Shape;
  key: string;
  x1: string;
  y1: string;
  x2?: string;
  y2?: string;
  values: Map<string, string>;
}

const NOTE_PLACES: Readonly<Record<string, string>> = {
  style_label_down: 'above',
  style_label_up: 'below',
  style_label_left: 'right',
  style_label_right: 'left',
  style_label_center: 'center',
  style_label_lower_left: 'above',
  style_label_lower_right: 'above',
  style_label_upper_left: 'below',
  style_label_upper_right: 'below',
  style_text_outline: 'center',
  style_none: 'center',
  style_arrowdown: 'above',
  style_arrowup: 'below',
  style_circle: 'center',
  style_square: 'center',
  style_diamond: 'center',
  style_flag: 'above',
  style_cross: 'center',
  style_xcross: 'center',
  style_triangleup: 'below',
  style_triangledown: 'above',
};

const SIZES: Readonly<Record<string, string>> = {
  tiny: 'tiny',
  small: 'small',
  normal: 'normal',
  large: 'large',
  huge: 'huge',
  auto: 'normal',
};

const EXTENDS: Readonly<Record<string, string>> = {
  none: 'none',
  left: 'left',
  right: 'right',
  both: 'both',
};

const quoted = (text: string): string => JSON.stringify(text);

export class DrawingBook {
  private readonly items = new Map<string, Drawing>();
  private readonly tables = new Map<string, string>();

  private readonly host: PineHost;

  constructor(host: PineHost) {
    this.host = host;
  }

  private coordinate(x: PineExpression | undefined, byTime: boolean): string {
    if (!x) return 'time';
    if (byTime) return this.host.emit(x);
    if (x.form === 'name' && x.name === 'bar_index') return 'time';
    if (
      x.form === 'binary' &&
      x.left.form === 'name' &&
      x.left.name === 'bar_index'
    ) {
      const offset = this.host.emit(x.right);
      if (x.operator === '-') return `time.prev(${offset})`;
      if (x.operator === '+') {
        return `(time + (${offset}) * frame.seconds * 1000)`;
      }
    }
    return `time.prev(barIndex - (${this.host.emit(x)}))`;
  }

  private timeBased(args: PineArgument[], position: number): boolean {
    return tail(argument(args, 'xloc', position)) === 'bar_time';
  }

  create(
    callee: string,
    args: PineArgument[],
    handle: string | undefined,
    keyed: boolean,
  ): boolean {
    const key = keyed && handle ? handle : '';
    let drawing: Drawing | undefined;
    if (callee === 'label.new') drawing = this.label(args, key);
    else if (callee === 'line.new') drawing = this.line(args, key);
    else if (callee === 'box.new') drawing = this.box(args, key);
    if (!drawing) return false;
    if (handle) this.items.set(handle, drawing);
    this.write(drawing);
    return true;
  }

  private label(args: PineArgument[], key: string): Drawing {
    const byTime = this.timeBased(args, 3);
    const x = this.coordinate(argument(args, 'x', 0), byTime);
    const y = argument(args, 'y', 1);
    const text = argument(args, 'text', 2);
    const color = argument(args, 'color', 5);
    const style = tail(argument(args, 'style', 6));
    const textColor = argument(args, 'textcolor', 7);
    const size = tail(argument(args, 'size', 8));
    const values = new Map<string, string>();
    if (text) values.set('text', this.host.emit(text));
    if (textColor) values.set('color', this.host.emit(textColor));
    if (color && style !== 'style_none' && style !== 'style_text_outline') {
      values.set('fill', this.host.emit(color));
    }
    values.set('place', quoted(NOTE_PLACES[style] ?? 'above'));
    const mappedSize = SIZES[size];
    if (mappedSize) values.set('size', quoted(mappedSize));
    return {
      shape: 'note',
      key,
      x1: x,
      y1: y ? this.host.emit(y) : 'close',
      values,
    };
  }

  private line(args: PineArgument[], key: string): Drawing {
    const byTime = this.timeBased(args, 4);
    const values = new Map<string, string>();
    const extend = EXTENDS[tail(argument(args, 'extend', 5))];
    if (extend && extend !== 'none') values.set('extend', quoted(extend));
    const color = argument(args, 'color', 6);
    if (color) values.set('color', this.host.emit(color));
    const style = LINE_STYLE_NAMES[tail(argument(args, 'style', 7))];
    if (style) values.set('style', quoted(style));
    const width = argument(args, 'width', 8);
    if (width) values.set('width', this.host.emit(width));
    return {
      shape: 'line',
      key,
      x1: this.coordinate(argument(args, 'x1', 0), byTime),
      y1: this.optional(argument(args, 'y1', 1)),
      x2: this.coordinate(argument(args, 'x2', 2), byTime),
      y2: this.optional(argument(args, 'y2', 3)),
      values,
    };
  }

  private box(args: PineArgument[], key: string): Drawing {
    const byTime = this.timeBased(args, 8);
    const left = this.coordinate(argument(args, 'left', 0), byTime);
    const right = this.coordinate(argument(args, 'right', 2), byTime);
    const values = new Map<string, string>();
    const border = argument(args, 'border_color', 4);
    if (border) values.set('color', this.host.emit(border));
    const width = argument(args, 'border_width', 5);
    if (width) values.set('width', this.host.emit(width));
    const style = LINE_STYLE_NAMES[tail(argument(args, 'border_style', 6))];
    if (style) values.set('style', quoted(style));
    const extend = EXTENDS[tail(argument(args, 'extend', 7))];
    if (extend && extend !== 'none') values.set('extend', quoted(extend));
    const background = argument(args, 'bgcolor', 9);
    if (background) values.set('fill', this.host.emit(background));
    return {
      shape: 'box',
      key,
      x1: left,
      y1: this.optional(argument(args, 'top', 1)),
      x2: right,
      y2: this.optional(argument(args, 'bottom', 3)),
      values,
    };
  }

  private optional(expression: PineExpression | undefined): string {
    return expression ? this.host.emit(expression) : 'close';
  }

  private write(drawing: Drawing, remove = false): void {
    const items: [string, string | undefined][] = [];
    if (drawing.key) items.push(['key', quoted(drawing.key)]);
    if (remove) items.push(['remove', 'true']);
    for (const [name, value] of drawing.values) items.push([name, value]);
    const target =
      drawing.x2 === undefined ? '' : ` to (${drawing.x2}, ${drawing.y2})`;
    this.host.lines.push(
      `draw ${drawing.shape} (${drawing.x1}, ${drawing.y1})${target} when ${this.host.withCondition(undefined)}${properties(items)}`,
    );
  }

  table(handle: string, args: PineArgument[]): void {
    const place = tail(argument(args, 'position', 0));
    const corner = place.replaceAll(/_(\w)/g, (_match, letter: string) =>
      letter.toUpperCase(),
    );
    this.tables.set(handle, corner || 'topRight');
  }

  cell(args: PineArgument[]): void {
    const handle = args[0]?.value;
    const corner =
      handle?.form === 'name' ? this.tables.get(handle.name) : undefined;
    if (!corner) {
      this.host.warn('table.cell needs a table created in this script');
      return;
    }
    const column = argument(args, 'column', 1);
    const row = argument(args, 'row', 2);
    const text = argument(args, 'text', 3);
    const textColor = argument(args, 'text_color', 6);
    const background = argument(args, 'bgcolor', 10);
    const size = SIZES[tail(argument(args, 'text_size', 9))];
    this.host.lines.push(
      `draw cell (${column ? this.host.emit(column) : '0'}, ${row ? this.host.emit(row) : '0'}) when ${this.host.withCondition(undefined)}${properties(
        [
          ['text', text ? this.host.emit(text) : undefined],
          ['color', textColor ? this.host.emit(textColor) : undefined],
          ['fill', background ? this.host.emit(background) : undefined],
          ['size', size ? quoted(size) : undefined],
          ['corner', quoted(corner)],
        ],
      )}`,
    );
  }

  update(name: string, args: PineArgument[]): boolean {
    const match = /^(label|line|box)\.(set_\w+|delete)$/.exec(name);
    if (!match) return false;
    const handleArg = args[0]?.value;
    const handle = handleArg?.form === 'name' ? handleArg.name : undefined;
    const drawing = handle ? this.items.get(handle) : undefined;
    if (!handle || !drawing) {
      this.host.warn(`'${name}' needs a drawing created in this script`);
      return true;
    }
    if (!drawing.key) {
      this.host.warn(`'${name}' on '${handle}' needs a persistent drawing`);
      return true;
    }
    const action = match[2] ?? '';
    if (action === 'delete') {
      this.write(drawing, true);
      return true;
    }
    const value = args[1]?.value;
    const second = args[2]?.value;
    const copy: Drawing = { ...drawing, values: new Map(drawing.values) };
    const x = value ? this.coordinate(value, false) : undefined;
    const y = value ? this.host.emit(value) : undefined;
    switch (action) {
      case 'set_text':
        if (y) copy.values.set('text', y);
        break;
      case 'set_color':
        if (y) copy.values.set(copy.shape === 'note' ? 'fill' : 'color', y);
        break;
      case 'set_textcolor':
        if (y) copy.values.set('color', y);
        break;
      case 'set_xy':
      case 'set_xy1':
        if (x && value) {
          copy.x1 = x;
          copy.y1 = second ? this.host.emit(second) : copy.y1;
        }
        break;
      case 'set_xy2':
        if (x && value) {
          copy.x2 = x;
          copy.y2 = second ? this.host.emit(second) : copy.y2;
        }
        break;
      case 'set_x':
      case 'set_x1':
      case 'set_left':
        if (x) copy.x1 = x;
        break;
      case 'set_x2':
      case 'set_right':
        if (x) copy.x2 = x;
        break;
      case 'set_y':
      case 'set_y1':
      case 'set_top':
        if (y) copy.y1 = y;
        break;
      case 'set_y2':
      case 'set_bottom':
        if (y) copy.y2 = y;
        break;
      default:
        this.host.warn(`'${name}' is not supported`);
        return true;
    }
    this.items.set(handle, copy);
    this.write(copy);
    return true;
  }
}
