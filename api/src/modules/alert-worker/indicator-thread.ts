import { parentPort } from 'node:worker_threads';

import type { IndicatorAnswer, IndicatorJob } from './indicator-job';
import { runIndicator } from './indicator-run';

const answer = (job: IndicatorJob): IndicatorAnswer => {
  try {
    return runIndicator(job);
  } catch (error) {
    return {
      id: job.id,
      ok: false,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
};

parentPort?.on('message', (job: IndicatorJob) => {
  parentPort?.postMessage(answer(job));
});
