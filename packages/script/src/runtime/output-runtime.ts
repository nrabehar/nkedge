import type { OutputPlan } from '../semantic/symbols';
import {
  LINE_STYLES,
  MARK_PLACES,
  MARK_SHAPES,
  MARK_SIZES,
  SERIES_STYLES,
} from '../semantic/schemas';
import type { AlertEvent, Output } from './outputs';
import { MISSING, toNumber, type Value } from './value';

interface OutputInput {
  bar: number;
  subject: Value;
  target: Value;
  condition: boolean | undefined;
  color: Value;
}

interface OutputHandle {
  step(input: OutputInput): void;
}

export interface OutputRuntime {
  handle(id: number): OutputHandle;
  outputs(): Output[];
  alerts(): AlertEvent[];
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

const NOOP: OutputHandle = { step: () => undefined };

export const createOutputs = (
  plans: readonly OutputPlan[],
  length: number,
): OutputRuntime => {
  const outputs: Output[] = [];
  const alerts: AlertEvent[] = [];
  const handles = new Map<number, OutputHandle>();
  for (const plan of plans) {
    const handle = build(plan, length, outputs, alerts);
    handles.set(plan.id, handle);
  }
  return {
    handle: (id) => handles.get(id) ?? NOOP,
    outputs: () => outputs,
    alerts: () => alerts,
  };
};

const build = (
  plan: OutputPlan,
  length: number,
  outputs: Output[],
  alerts: AlertEvent[],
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
    default:
      return {
        step: ({ bar, condition }) => {
          if (condition === true)
            alerts.push({ bar, title: plan.title, message: plan.title });
        },
      };
  }
};
