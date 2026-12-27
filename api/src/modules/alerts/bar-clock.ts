const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;
const MONDAY_OFFSET_MS = 4 * DAY_MS;

export const barTimeOf = (at: number, stepMs: number): number => {
  const offset = stepMs % WEEK_MS === 0 ? MONDAY_OFFSET_MS : 0;
  return Math.floor((at - offset) / stepMs) * stepMs + offset;
};
