import type { BiasObservation, BiasSeries } from './bias-dataset';

export interface VolCurve {
  front: string;
  back: string;
}

const derived = new WeakMap<BiasSeries, WeakMap<BiasSeries, BiasSeries>>();

const latestRevision = (
  front: BiasObservation,
  back: BiasObservation,
): number | null => {
  if (front.revisedAt === null && back.revisedAt === null) return null;
  return Math.max(
    front.revisedAt ?? front.availableAt,
    back.revisedAt ?? back.availableAt,
  );
};

const ratioSeries = (front: BiasSeries, back: BiasSeries): BiasSeries => {
  const backByPeriod = new Map(
    back.observations.map((observation) => [observation.period, observation]),
  );
  const observations = front.observations.flatMap((observation) => {
    const match = backByPeriod.get(observation.period);
    if (!match || match.value <= 0 || match.firstValue <= 0) return [];
    return [
      {
        period: observation.period,
        value: observation.value / match.value,
        firstValue: observation.firstValue / match.firstValue,
        availableAt: Math.max(observation.availableAt, match.availableAt),
        revisedAt: latestRevision(observation, match),
      },
    ];
  });
  return {
    key: curveKey({ front: front.key, back: back.key }),
    subject: front.subject,
    kind: 'volatility_curve',
    observations,
  };
};

const cachedRatio = (front: BiasSeries, back: BiasSeries): BiasSeries => {
  const byBack = derived.get(front) ?? new WeakMap<BiasSeries, BiasSeries>();
  derived.set(front, byBack);
  const known = byBack.get(back);
  if (known) return known;
  const ratio = ratioSeries(front, back);
  byBack.set(back, ratio);
  return ratio;
};

export const curveKey = (curve: VolCurve): string =>
  `${curve.front}/${curve.back}`;

export const curveSeries = (
  series: readonly BiasSeries[],
  curves: readonly VolCurve[],
): BiasSeries[] => {
  const byKey = new Map(series.map((item) => [item.key, item]));
  return curves.flatMap((curve) => {
    const front = byKey.get(curve.front);
    const back = byKey.get(curve.back);
    return front && back ? [cachedRatio(front, back)] : [];
  });
};
