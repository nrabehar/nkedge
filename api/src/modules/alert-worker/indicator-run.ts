import { analyze, hasErrors, resolveParams, run } from '@nkedge/script';

import type { IndicatorAnswer, IndicatorJob } from './indicator-job';

const orderText = (
  action: string,
  side: string | undefined,
  label: string,
): string =>
  [action === 'enter' ? 'Enter' : 'Exit', side, label]
    .filter(Boolean)
    .join(' ');

export const runIndicator = (job: IndicatorJob): IndicatorAnswer => {
  const { id, title } = job;
  const analysis = analyze(job.script, (name) => job.libraries[name]);
  if (hasErrors(analysis)) {
    return { id, ok: false, reason: 'The script no longer compiles.' };
  }
  const result = run(analysis, job.bars, {
    params: resolveParams(analysis.params, job.params),
    deriveFrames: true,
    liveLastBar: job.live,
    symbol: {
      ticker: job.ticker,
      timezone: 'UTC',
      timeframeSeconds: job.step / 1000,
      mintick: job.mintick,
    },
  });
  if (result.feeds.length > 0) {
    return {
      id,
      ok: false,
      reason: 'It reads outside data, which server alerts do not have.',
    };
  }
  if (result.error) return { id, ok: false, reason: result.error.message };
  const events =
    job.source === 'alerts'
      ? result.alerts
          .filter((item) => title === undefined || item.title === title)
          .map((item) => ({ bar: item.bar, text: item.message }))
      : result.orders
          .filter((item) => item.action !== 'cancel')
          .filter((item) => title === undefined || item.label === title)
          .map((item) => ({
            bar: item.bar,
            text: orderText(item.action, item.side, item.label),
          }));
  return { id, ok: true, events };
};
