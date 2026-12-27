const MINUTE_MS = 60_000;
const DAY_MINUTES = 1440;

export const isTimeZone = (zone: string): boolean => {
  try {
    return Boolean(new Intl.DateTimeFormat('en-US', { timeZone: zone }));
  } catch {
    return false;
  }
};

export const minutesOf = (clock: string): number => {
  const [hours = 0, minutes = 0] = clock.split(':').map(Number);
  return hours * 60 + minutes;
};

export const localMinutes = (at: Date, zone: string): number => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const read = (type: string): number =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return read('hour') * 60 + read('minute');
};

export const nextLocalTime = (at: Date, clock: string, zone: string): Date => {
  const wanted = minutesOf(clock);
  const start = Math.floor(at.getTime() / MINUTE_MS) * MINUTE_MS;
  const ahead =
    (wanted - localMinutes(at, zone) + DAY_MINUTES) % DAY_MINUTES ||
    DAY_MINUTES;
  const guess = new Date(start + ahead * MINUTE_MS);
  const drift = wanted - localMinutes(guess, zone);
  if (drift === 0) return guess;
  const shift = drift > DAY_MINUTES / 2 ? drift - DAY_MINUTES : drift;
  const corrected = new Date(guess.getTime() + shift * MINUTE_MS);
  return localMinutes(corrected, zone) === wanted ? corrected : guess;
};
