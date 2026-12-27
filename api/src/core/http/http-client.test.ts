import { describe, expect, it } from 'vitest';

import { failureReason } from './http-client';

describe('failureReason', () => {
  it('names the low level network code when fetch hides it in the cause', () => {
    const cause = Object.assign(new Error('connect'), { code: 'ECONNRESET' });
    expect(failureReason(new TypeError('fetch failed', { cause }))).toBe(
      'TypeError ECONNRESET',
    );
  });

  it('falls back to the error name or a generic reason', () => {
    expect(failureReason(new DOMException('late', 'TimeoutError'))).toBe(
      'TimeoutError',
    );
    expect(failureReason('boom')).toBe('network error');
  });
});
