import type { OutputPlan } from '../semantic/symbols';
import {
  ARROWS,
  CANDLE_STYLES,
  CORNERS,
  EXTENDS,
  FADES,
  LINE_STYLES,
  MARK_PLACES,
  MARK_SHAPES,
  MARK_SIZES,
  NOTE_PLACES,
  SERIES_STYLES,
  TRACE_LEVELS,
} from '../semantic/schemas';
import type {
  AlertEvent,
  DrawItem,
  Output,
  OrderSignal,
  TraceEvent,
} from './outputs';
import { MISSING, toNumber, type Value } from './value';

interface OutputInput {
  bar: number;
  subject: Value;
  target: Value;
  condition: boolean | undefined;
  color: Value;
  extra: Readonly<Record<string, Value>>;
}

interface OutputHandle {
  step(input: OutputInput): void;
}

export interface OutputRuntime {
  handle(id: number): OutputHandle;
  mute(muted: boolean): void;
  outputs(): Output[];
  alerts(): AlertEvent[];
  traces(): TraceEvent[];
  orders(): OrderSignal[];
}

const blank = (length: number): number[] =>
  Array.from({ length }, () => MISSING);

const pick = <T extends string>(
  options: readonly T[],
  value: Value,
  fallback: T,
): T => options.find((option) => option === value) ?? fallback;

const numberOr = (value: Value, fallback: number): number =>
  typeof value === 'number' && !Number.isNaN(value) ? value : fallback;

const colorAt = (value: Value): number | undefined =>
  typeof value === 'number' && !Number.isNaN(value) ? value : undefined;

const MAX_DRAWINGS = 500;

const NOOP: OutputHandle = { step: () => undefined };

export const createOutputs = (
  plans: readonly OutputPlan[],
  length: number,
): OutputRuntime => {
  const outputs: Output[] = [];
  const alerts: AlertEvent[] = [];
  const traces: TraceEvent[] = [];
  const orders: OrderSignal[] = [];
  const handles = new Map<number, OutputHandle>();
  for (const plan of plans) {
    const handle = build(plan, length, outputs, alerts, orders, traces);
    handles.set(plan.id, handle);
  }
  let muted = false;
  return {
    handle: (id) => {
      const handle = handles.get(id) ?? NOOP;
      return {
        step: (input) => {
          if (!muted) handle.step(input);
        },
      };
    },
    mute: (flag) => {
      muted = flag;
    },
    outputs: () => outputs,
    alerts: () => alerts,
    traces: () => traces,
    orders: () => orders,
  };
};

const build = (
  plan: OutputPlan,
  length: number,
  outputs: Output[],
  alerts: AlertEvent[],
  orders: OrderSignal[],
  traces: TraceEvent[],
): OutputHandle => {
  const props = plan.props;
  const baseColor = (fallback: number): number =>
    numberOr(props['color'], fallback);
  switch (plan.kind) {
    case 'show': {
      const output = {
        kind: 'series' as const,
        id: plan.id,
        title: plan.title,
        style: pick(SERIES_STYLES, props['style'], 'line'),
        width: numberOr(props['width'], 1),
        offset: numberOr(props['offset'], 0),
        color: baseColor(0x2962ffff),
        colors: [] as (number | undefined)[],
        values: blank(length),
      };
      outputs.push(output);
      return {
        step: ({ bar, subject, color }) => {
          output.values[bar] = toNumber(subject);
          output.colors[bar] = colorAt(color);
        },
      };
    }
    case 'level': {
      const output = {
        kind: 'level' as const,
        id: plan.id,
        title: plan.title,
        price: MISSING,
        color: baseColor(0x787b86ff),
        style: pick(LINE_STYLES, props['style'], 'dashed'),
        width: numberOr(props['width'], 1),
      };
      outputs.push(output);
      return {
        step: ({ subject }) => {
          if (Number.isNaN(output.price)) output.price = toNumber(subject);
        },
      };
    }
    case 'fill': {
      const output = {
        kind: 'band' as const,
        fade: pick(FADES, props['fade'], 'none'),
        id: plan.id,
        title: plan.title,
        color: baseColor(0x2962ff33),
        colors: [] as (number | undefined)[],
        upper: blank(length),
        lower: blank(length),
      };
      outputs.push(output);
      return {
        step: ({ bar, subject, target, color }) => {
          output.upper[bar] = toNumber(subject);
          output.lower[bar] = toNumber(target);
          output.colors[bar] = colorAt(color);
        },
      };
    }
    case 'shade': {
      const output = {
        kind: 'shade' as const,
        id: plan.id,
        title: plan.title,
        color: baseColor(0x787b8626),
        colors: [] as (number | undefined)[],
        active: Array.from({ length }, () => false),
      };
      outputs.push(output);
      return {
        step: ({ bar, condition, color }) => {
          output.active[bar] = condition === true;
          output.colors[bar] = colorAt(color);
        },
      };
    }
    case 'paintbar': {
      const output = {
        kind: 'paintbar' as const,
        id: plan.id,
        title: plan.title,
        color: baseColor(0x787b86ff),
        colors: [] as (number | undefined)[],
        active: Array.from({ length }, () => false),
      };
      outputs.push(output);
      return {
        step: ({ bar, condition, color }) => {
          output.active[bar] = condition === true;
          output.colors[bar] = colorAt(color);
        },
      };
    }
    case 'candle': {
      const output = {
        kind: 'candle' as const,
        id: plan.id,
        title: plan.title,
        style: pick(CANDLE_STYLES, props['style'], 'candles'),
        color: baseColor(0x2962ffff),
        wick: numberOr(props['wick'], 0x787b86ff),
        border: numberOr(props['border'], 0x00000000),
        colors: [] as (number | undefined)[],
        wicks: [] as (number | undefined)[],
        borders: [] as (number | undefined)[],
        open: blank(length),
        high: blank(length),
        low: blank(length),
        close: blank(length),
      };
      outputs.push(output);
      return {
        step: ({ bar, subject, color, extra }) => {
          const values = Array.isArray(subject) ? subject : [];
          output.open[bar] = toNumber(values[0]);
          output.high[bar] = toNumber(values[1]);
          output.low[bar] = toNumber(values[2]);
          output.close[bar] = toNumber(values[3]);
          output.colors[bar] = colorAt(color);
          output.wicks[bar] = colorAt(extra['wick']);
          output.borders[bar] = colorAt(extra['border']);
        },
      };
    }
    case 'mark': {
      const output = {
        kind: 'mark' as const,
        id: plan.id,
        title: plan.title,
        shape: pick(MARK_SHAPES, props['shape'], 'circle'),
        place: pick(MARK_PLACES, props['place'], 'above'),
        color: baseColor(0x2962ffff),
        textColor: numberOr(props['textColor'], 0x787b86ff),
        text: typeof props['text'] === 'string' ? props['text'] : '',
        size: pick(MARK_SIZES, props['size'], 'small'),
        bars: [] as number[],
        colors: [] as (number | undefined)[],
      };
      outputs.push(output);
      return {
        step: ({ bar, condition, color }) => {
          if (condition !== true) return;
          output.bars.push(bar);
          output.colors.push(colorAt(color));
        },
      };
    }
    case 'draw':
      return drawHandle(plan, length, outputs);
    case 'enter':
    case 'exit':
    case 'cancel':
      return orderHandle(plan, orders);
    case 'trace':
      return {
        step: ({ bar, condition, extra }) => {
          if (condition !== true) return;
          const written = extra['message'] ?? plan.props['message'];
          traces.push({
            bar,
            title: plan.title,
            message:
              typeof written === 'string' && written !== ''
                ? written
                : plan.title,
            level: pick(TRACE_LEVELS, plan.props['level'], 'info'),
          });
        },
      };
    default:
      return {
        step: ({ bar, condition, extra }) => {
          if (condition !== true) return;
          const written = extra['message'] ?? plan.props['message'];
          const message =
            typeof written === 'string' && written !== ''
              ? written
              : plan.title;
          alerts.push({ bar, title: plan.title, message });
        },
      };
  }
};

const orderHandle = (plan: OutputPlan, orders: OrderSignal[]): OutputHandle => {
  const action =
    plan.kind === 'exit' || plan.kind === 'cancel' ? plan.kind : 'enter';
  const side = plan.statement.side;
  const label = plan.statement.title ? plan.title : '';
  return {
    step: ({ bar, condition, extra }) => {
      if (condition !== true) return;
      const setting = (key: string): number =>
        toNumber(extra[key] ?? plan.props[key]);
      orders.push({
        bar,
        action,
        side,
        label: label || plan.title,
        size: setting('size'),
        stop: setting('stop'),
        target: setting('target'),
        trail: setting('trail'),
        risk: setting('risk'),
        breakeven: setting('breakeven'),
        hold: setting('hold'),
        named: label !== '',
        limit: setting('limit'),
        trigger: setting('trigger'),
        expire: Math.max(1, Math.trunc(setting('expire')) || 1),
        group:
          typeof plan.props['group'] === 'string' ? plan.props['group'] : '',
      });
    },
  };
};

const point = (value: Value): [number, number] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const x = toNumber(value[0]);
  const y = toNumber(value[1]);
  return Number.isNaN(x) || Number.isNaN(y) ? undefined : [x, y];
};

const identityOf = (value: Value): string =>
  typeof value === 'string' ? value : '';

const drawHandle = (
  plan: OutputPlan,
  length: number,
  outputs: Output[],
): OutputHandle => {
  const props = plan.props;
  const shape = plan.statement.shape ?? 'line';
  const fallbackText = plan.statement.title ? plan.title : '';
  const single = shape === 'note' || shape === 'path' || shape === 'cell';
  const output = {
    kind: 'draw' as const,
    id: plan.id,
    title: plan.title,
    shape,
    color: numberOr(
      props['color'],
      shape === 'note' || shape === 'cell' ? 0xd1d4dcff : 0x2962ffff,
    ),
    fill: numberOr(
      props['fill'],
      shape === 'box' || shape === 'ellipse' ? 0x2962ff26 : 0x00000000,
    ),
    border: numberOr(props['border'], 0x00000000),
    detail: props['detail'] === true,
    width: numberOr(
      props['width'],
      shape === 'box' || shape === 'ellipse' ? 1 : 2,
    ),
    style: pick(LINE_STYLES, props['style'], 'solid'),
    extend: pick(EXTENDS, props['extend'], 'none'),
    arrow: pick(ARROWS, props['arrow'], 'none'),
    size: pick(MARK_SIZES, props['size'], 'normal'),
    place: pick(NOTE_PLACES, props['place'], 'right'),
    corner: pick(CORNERS, props['corner'], 'topRight'),
    closed: props['closed'] === true,
    items: [] as DrawItem[],
  };
  outputs.push(output);
  const named = new Map<string, DrawItem>();
  const keyOf = new WeakMap<DrawItem, string>();
  return {
    step: ({ bar, subject, target, condition, color, extra }) => {
      const key = identityOf(extra['key'] ?? props['key']);
      if (key !== '' && (extra['remove'] ?? props['remove']) === true) {
        const gone = named.get(key);
        if (gone) {
          output.items.splice(output.items.indexOf(gone), 1);
          named.delete(key);
          keyOf.delete(gone);
        }
        return;
      }
      const active = condition === undefined ? bar === length - 1 : condition;
      if (!active) return;
      const setting = (name: string): Value => extra[name] ?? props[name];
      output.width = numberOr(setting('width'), output.width);
      output.border = numberOr(setting('border'), output.border);
      output.style = pick(LINE_STYLES, setting('style'), output.style);
      output.extend = pick(EXTENDS, setting('extend'), output.extend);
      output.arrow = pick(ARROWS, setting('arrow'), output.arrow);
      output.size = pick(MARK_SIZES, setting('size'), output.size);
      output.place = pick(NOTE_PLACES, setting('place'), output.place);
      output.corner = pick(CORNERS, setting('corner'), output.corner);
      if (
        shape === 'path' &&
        Array.isArray(subject) &&
        Array.isArray(subject[0])
      ) {
        const vertices = subject.flatMap((vertex) => {
          const at = point(vertex);
          return at ? [at] : [];
        });
        const fill = colorAt(extra['fill']);
        named.clear();
        output.items.splice(
          0,
          output.items.length,
          ...vertices.map(([x, y]) => ({
            bar,
            x1: x,
            y1: y,
            x2: x,
            y2: y,
            color: colorAt(color),
            fill,
            text: fallbackText,
          })),
        );
        return;
      }
      const from = point(subject);
      const to = single ? from : point(target);
      if (!from || !to) return;
      const text = setting('text');
      const item: DrawItem = {
        bar,
        x1: from[0],
        y1: from[1],
        x2: to[0],
        y2: to[1],
        color: colorAt(color),
        fill: colorAt(extra['fill']),
        text: typeof text === 'string' && text !== '' ? text : fallbackText,
      };
      const existing = key === '' ? undefined : named.get(key);
      if (existing) {
        Object.assign(existing, item, { bar: existing.bar });
        return;
      }
      if (output.items.length >= MAX_DRAWINGS) {
        const dropped = output.items.shift();
        const droppedKey = dropped ? keyOf.get(dropped) : undefined;
        if (dropped && droppedKey !== undefined) {
          named.delete(droppedKey);
          keyOf.delete(dropped);
        }
      }
      output.items.push(item);
      if (key !== '') {
        named.set(key, item);
        keyOf.set(item, key);
      }
    },
  };
};
