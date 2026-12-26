import { decay } from './bias-math';
import type { Driver, ToneObservation } from './bias-dataset';
import type { ToneSettings } from './bias-settings';

const DAY_MS = 86_400_000;

export interface SubjectTone {
  value: number;
  drivers: Driver[];
}

export const toneAt = (
  tones: readonly ToneObservation[],
  time: number,
  settings: ToneSettings,
): Map<string, SubjectTone> => {
  const from = time - settings.lookbackDays * DAY_MS;
  const sums = new Map<
    string,
    { weighted: number; weights: number; drivers: Driver[] }
  >();
  for (const tone of tones) {
    if (tone.knownAt > time || tone.knownAt <= from) continue;
    const kindWeight = settings.kindWeights[tone.kind] ?? 0;
    if (kindWeight === 0 || tone.confidence === 0) continue;
    const weight =
      kindWeight *
      tone.confidence *
      decay(time - tone.knownAt, settings.halfLifeDays * DAY_MS);
    const entry = sums.get(tone.subject) ?? {
      weighted: 0,
      weights: 0,
      drivers: [],
    };
    entry.weighted += weight * tone.score;
    entry.weights += weight;
    entry.drivers.push({
      factor: 'tone',
      title: tone.title,
      at: new Date(tone.knownAt).toISOString(),
      value: weight * tone.score,
    });
    sums.set(tone.subject, entry);
  }
  const result = new Map<string, SubjectTone>();
  for (const [subject, entry] of sums) {
    if (entry.weights === 0) continue;
    result.set(subject, {
      value: entry.weighted / entry.weights,
      drivers: entry.drivers
        .toSorted((a, b) => Math.abs(b.value) - Math.abs(a.value))
        .slice(0, 3),
    });
  }
  return result;
};
