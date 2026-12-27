import { NEVER } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { BarStreamService } from './bar-stream.service';
import type { QuoteStreamService } from './quote-stream.service';
import { StreamController } from './stream.controller';

describe('StreamController', () => {
  it('ends open streams when the app stops, so the server can close', () => {
    const quotes = { quotes: () => NEVER } as unknown as QuoteStreamService;
    const bars = { bars: () => NEVER } as unknown as BarStreamService;
    const controller = new StreamController(quotes, bars);
    const complete = vi.fn();
    controller.quotes({ instruments: ['a'] }).subscribe({ complete });
    controller
      .bars({ instrument: 'a', step: 60, offset: 0, price: 'bid' })
      .subscribe({ complete });
    expect(complete).not.toHaveBeenCalled();
    controller.beforeApplicationShutdown();
    expect(complete).toHaveBeenCalledTimes(2);
  });
});
