import { arrayCall, arrayLiteral, mapCall } from './pine-arrays';
import {
  COLOR_NAMES,
  PINE_FUNCTIONS,
  PINE_NAMESPACES,
  PINE_VALUES,
} from './pine-names';
import {
  dottedName,
  type PineArgument,
  type PineExpression,
} from './pine-syntax';

export interface EmitContext {
  isArray(name: string): boolean;
  isAlias(name: string): boolean;
  isMap(name: string): boolean;
  isMethod(name: string): boolean;
  typeFields(name: string): string[] | undefined;
  resolve(name: string): string | undefined;
  isFunction(name: string): boolean;
  warn(message: string): void;
}

const isUnset = (side: PineExpression): boolean =>
  side.form === 'name' && side.name === 'na';

const checkSymbol = (
  symbol: PineExpression | undefined,
  context: EmitContext,
): void => {
  const own =
    symbol === undefined ||
    (symbol.form === 'member' &&
      symbol.object.form === 'name' &&
      symbol.object.name === 'syminfo');
  if (!own) context.warn('Financial data is read for the chart symbol only');
};

const PREFIXES = new Set(['ta', 'math', 'str']);

const atomic = (expression: PineExpression): boolean =>
  expression.form !== 'binary' &&
  expression.form !== 'ternary' &&
  expression.form !== 'unary';

const wrap = (expression: PineExpression, context: EmitContext): string => {
  const text = emitExpression(expression, context);
  return atomic(expression) ? text : `(${text})`;
};

const hexColor = (text: string): string => {
  const red = Number.parseInt(text.slice(1, 3), 16);
  const green = Number.parseInt(text.slice(3, 5), 16);
  const blue = Number.parseInt(text.slice(5, 7), 16);
  if (text.length === 9) {
    const opacity = Number.parseInt(text.slice(7, 9), 16) / 255;
    return `rgb(${red}, ${green}, ${blue}, ${Number(opacity.toFixed(3))})`;
  }
  return `rgb(${red}, ${green}, ${blue})`;
};

const opacityOf = (
  transparency: PineExpression,
  context: EmitContext,
): string => {
  if (transparency.form === 'number') {
    return String(Number(((100 - Number(transparency.text)) / 100).toFixed(4)));
  }
  return `((100 - ${wrap(transparency, context)}) / 100)`;
};

const timeframeText = (value: string): string | undefined => {
  if (/^\d{1,4}$/.test(value)) return `${value}m`;
  if (/^\d{1,4}[smHhDdWwM]$/.test(value)) return value;
  const single = /^([SDWM])$/.exec(value);
  if (single) return `1${single[1]?.toLowerCase() === 's' ? 's' : single[1]}`;
  return undefined;
};

const positional = (
  args: PineArgument[],
  context: EmitContext,
  count?: number,
): string[] =>
  args
    .slice(0, count)
    .map((argument) => emitExpression(argument.value, context));

const sourceDefault = (
  args: PineArgument[],
  context: EmitContext,
  base: string,
  fallback: string,
  total: number,
): string => {
  const items = positional(args, context);
  if (items.length < total) items.unshift(fallback);
  return `${base}(${items.join(', ')})`;
};

const emitCall = (
  callee: PineExpression,
  args: PineArgument[],
  context: EmitContext,
): string => {
  const dotted = dottedName(callee);
  if (dotted === undefined) {
    context.warn('A call on a computed value is not supported');
    return 'none';
  }
  const segments = dotted.split('.');
  const first = segments[0] ?? '';
  const emitter = {
    expression: (value: PineExpression) => emitExpression(value, context),
    warn: (message: string) => context.warn(message),
  };
  if (segments.length === 2 && first === 'array') {
    const property = segments[1] ?? '';
    if (property === 'from' || property.startsWith('new')) {
      return arrayLiteral(property, args, emitter);
    }
    const text = arrayCall(property, args, emitter);
    if (text !== undefined) return text;
  }
  if (segments.length === 2 && first === 'map') {
    const property = segments[1] ?? '';
    if (property.startsWith('new')) return 'map()';
    const text = mapCall(property, args, emitter);
    if (text !== undefined) return text;
  }
  if (segments.length === 2 && context.isMap(first)) {
    const receiver = { form: 'name', name: first } as const;
    const text = mapCall(
      segments[1] ?? '',
      [{ value: receiver }, ...args],
      emitter,
    );
    if (text !== undefined) return text;
  }
  if (segments.length === 2 && segments[1] === 'new') {
    const fields = context.typeFields(first);
    if (fields) {
      const named = args.map((item, position) => {
        const field = item.name ?? fields[position] ?? `f${position}`;
        return `${field}: ${emitExpression(item.value, context)}`;
      });
      return `${first}(${named.join(', ')})`;
    }
  }
  if (callee.form === 'member' && context.isMethod(callee.property)) {
    const receiver = emitExpression(callee.object, context);
    return `${callee.property}(${[receiver, ...positional(args, context)].join(', ')})`;
  }
  if (segments.length === 2 && context.isAlias(first)) {
    return `${dotted}(${positional(args, context).join(', ')})`;
  }
  if (segments.length === 2 && context.isArray(first)) {
    const receiver = { form: 'name', name: first } as const;
    const text = arrayCall(
      segments[1] ?? '',
      [{ value: receiver }, ...args],
      emitter,
    );
    if (text !== undefined) return text;
  }
  const local =
    segments.length === 1 && context.isFunction(dotted) ? dotted : undefined;
  if (local) return `${local}(${positional(args, context).join(', ')})`;
  const key =
    segments.length === 2 && PREFIXES.has(first) ? (segments[1] ?? '') : dotted;
  switch (dotted) {
    case 'nz':
    case 'ta.nz':
    case 'math.nz': {
      const [value, fallback] = positional(args, context);
      return `(${value ?? 'none'} ?? ${fallback ?? '0'})`;
    }
    case 'na':
      return `missing(${positional(args, context, 1).join('')})`;
    case 'color.new': {
      const [base, transparency] = args;
      if (!base || !transparency) break;
      return `alpha(${emitExpression(base.value, context)}, ${opacityOf(transparency.value, context)})`;
    }
    case 'color.rgb': {
      const channels = positional(args, context, 3);
      const transparency = args[3];
      return transparency
        ? `rgb(${[...channels, opacityOf(transparency.value, context)].join(', ')})`
        : `rgb(${channels.join(', ')})`;
    }
    case 'request.security': {
      const timeframe = args[1]?.value;
      const body = args[2]?.value;
      if (!timeframe || !body) break;
      if (timeframe.form === 'string') {
        const converted = timeframeText(timeframe.text);
        if (converted === undefined) {
          context.warn(`Unknown timeframe '${timeframe.text}'`);
          return emitExpression(body, context);
        }
        return `(on "${converted}" { ${emitExpression(body, context)} })`;
      }
      context.warn('request.security needs a literal timeframe');
      return emitExpression(body, context);
    }
    case 'request.earnings':
    case 'request.dividends':
    case 'request.splits': {
      checkSymbol(args[0]?.value, context);
      const field = args[1]?.value;
      const name = field?.form === 'member' ? field.property : 'actual';
      return `financial("${dotted.split('.')[1]}", "${name}")`;
    }
    case 'request.financial': {
      checkSymbol(args[0]?.value, context);
      const item = args[1]?.value;
      const period = args[2]?.value;
      if (item?.form !== 'string' || period?.form !== 'string') break;
      return `financial("financial_${period.text.toLowerCase()}", "${item.text.toLowerCase()}")`;
    }
    case 'request.economic': {
      const country = args[0]?.value;
      const field = args[1]?.value;
      if (country?.form !== 'string' || field?.form !== 'string') break;
      return `financial("economic", "${country.text.toLowerCase()}_${field.text.toLowerCase()}")`;
    }
    case 'time': {
      const frame = args[0]?.value;
      const session = args[1]?.value;
      const base =
        frame?.form === 'string' && timeframeText(frame.text)
          ? `(on "${timeframeText(frame.text)}" { time })`
          : 'time';
      if (session?.form === 'string') {
        return `(if inSession(${JSON.stringify(session.text)}) { ${base} } else { none })`;
      }
      return base;
    }
    case 'math.round_to_mintick':
      return `roundTick(${positional(args, context, 1).join('')})`;
    case 'str.tostring':
    case 'tostring':
      return `fmt(${positional(args, context, 2).join(', ')})`;
    default:
      break;
  }
  if (dotted === 'ta.tr' || dotted === 'tr') return 'trueRange';
  if (key === 'highest' || key === 'lowest') {
    return sourceDefault(
      args,
      context,
      PINE_FUNCTIONS[key] ?? key,
      key === 'highest' ? 'high' : 'low',
      2,
    );
  }
  if (key === 'highestbars' || key === 'lowestbars') {
    return sourceDefault(
      args,
      context,
      PINE_FUNCTIONS[key] ?? key,
      key === 'highestbars' ? 'high' : 'low',
      2,
    );
  }
  if (key === 'pivothigh' || key === 'pivotlow') {
    return sourceDefault(
      args,
      context,
      PINE_FUNCTIONS[key] ?? key,
      key === 'pivothigh' ? 'high' : 'low',
      3,
    );
  }
  if (key === 'mfi') {
    const items = positional(args, context, 2);
    return `mfi(${[...items, 'volume'].join(', ')})`;
  }
  if (key === 'vwap') {
    return `vwap(${positional(args, context, 1).join('') || 'typical'})`;
  }
  if (key === 'kc')
    return `keltner(${positional(args, context, 3).join(', ')})`;
  if (key === 'atr' || key === 'wpr') {
    return `${PINE_FUNCTIONS[key] ?? key}(${positional(args, context, 1).join('')})`;
  }
  if (key === 'sum' && segments.length === 2) {
    return `sum(${positional(args, context, 2).join(', ')})`;
  }
  const mapped = PINE_FUNCTIONS[key];
  if (mapped !== undefined && (segments.length === 1 || PREFIXES.has(first))) {
    return `${mapped}(${positional(args, context).join(', ')})`;
  }
  if (segments.length === 1 && key === 'sum') {
    return `sum(${positional(args, context, 2).join(', ')})`;
  }
  if (segments.length === 1 && !PINE_NAMESPACES.has(first)) {
    const resolved = context.resolve(dotted);
    if (resolved === undefined) {
      context.warn(`'${dotted}' is not a known function`);
    }
    return `${dotted}(${positional(args, context).join(', ')})`;
  }
  context.warn(`'${dotted}' has no NkScript equivalent`);
  return 'none';
};

export const emitExpression = (
  expression: PineExpression,
  context: EmitContext,
): string => {
  switch (expression.form) {
    case 'number':
      return expression.text;
    case 'string':
      return JSON.stringify(expression.text);
    case 'color':
      return hexColor(expression.text);
    case 'name': {
      const resolved = context.resolve(expression.name);
      if (resolved !== undefined) return resolved;
      return PINE_VALUES[expression.name] ?? expression.name;
    }
    case 'member': {
      const dotted = dottedName(expression);
      if (dotted !== undefined) {
        const direct = PINE_VALUES[dotted];
        if (direct !== undefined) return direct;
        if (dotted.startsWith('color.')) {
          const name = dotted.slice(6);
          if (COLOR_NAMES.has(name)) return name;
        }
        const root = dotted.split('.')[0] ?? '';
        if (PINE_NAMESPACES.has(root) && context.resolve(root) === undefined) {
          context.warn(`'${dotted}' has no NkScript equivalent`);
          return 'none';
        }
      }
      return `${wrap(expression.object, context)}.${expression.property}`;
    }
    case 'call':
      return emitCall(expression.callee, expression.args, context);
    case 'index': {
      const subject = wrap(expression.object, context);
      if (expression.index.form === 'number' && expression.index.text === '0') {
        return subject;
      }
      return `${subject}.prev(${emitExpression(expression.index, context)})`;
    }
    case 'unary':
      return `${expression.operator}${wrap(expression.operand, context)}`;
    case 'binary': {
      const operator =
        expression.operator === 'and'
          ? '&&'
          : expression.operator === 'or'
            ? '||'
            : expression.operator;
      if (
        (operator === '==' || operator === '!=') &&
        isUnset(expression.right)
      ) {
        const test = `missing(${emitExpression(expression.left, context)})`;
        return operator === '==' ? test : `!${test}`;
      }
      return `${wrap(expression.left, context)} ${operator} ${wrap(expression.right, context)}`;
    }
    case 'ternary':
      return `if ${emitExpression(expression.test, context)} { ${emitExpression(expression.yes, context)} } else { ${emitExpression(expression.no, context)} }`;
    default:
      return `[${expression.items.map((item) => emitExpression(item, context)).join(', ')}]`;
  }
};
