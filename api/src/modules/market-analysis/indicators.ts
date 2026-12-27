export interface Bar {
  time: number;
  high: number;
  low: number;
  close: number;
  spread: number;
}

export const clamp = (value: number, limit = 1): number =>
  Math.max(-limit, Math.min(limit, value));

export const ema = (values: readonly number[], length: number): number[] => {
  const alpha = 2 / (length + 1);
  let last = values[0] ?? 0;
  return values.map((value) => (last += alpha * (value - last)));
};

const wilder = (values: readonly number[], length: number): number[] => {
  let last = values[0] ?? 0;
  return values.map((value) => (last += (value - last) / length));
};

export const rsi = (closes: readonly number[], length: number): number[] => {
  const change = closes.map(
    (close, index) => close - (closes[index - 1] ?? close),
  );
  const up = wilder(
    change.map((value) => Math.max(value, 0)),
    length,
  );
  const down = wilder(
    change.map((value) => Math.max(-value, 0)),
    length,
  );
  return up.map((gain, index) => {
    const total = gain + (down[index] ?? 0);
    return total === 0 ? 50 : (100 * gain) / total;
  });
};

export const atr = (bars: readonly Bar[], length: number): number[] =>
  wilder(
    bars.map((bar, index) => {
      const before = bars[index - 1]?.close ?? bar.close;
      return Math.max(bar.high, before) - Math.min(bar.low, before);
    }),
    length,
  );

export const deviation = (
  values: readonly number[],
  length: number,
): number[] => {
  let sum = 0;
  let squares = 0;
  const origin = values[0] ?? 0;
  return values.map((raw, index) => {
    const value = raw - origin;
    const old = (values[index - length] ?? origin) - origin;
    const drop = index >= length;
    sum += value - (drop ? old : 0);
    squares += value * value - (drop ? old * old : 0);
    const count = Math.min(index + 1, length);
    const mean = sum / count;
    const spread = Math.sqrt(Math.max(0, squares / count - mean * mean));
    return spread === 0 ? 0 : (value - mean) / spread;
  });
};
