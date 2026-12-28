import { describe, expect, it } from 'vitest';

import { followList, type ListMembers } from './list-members';

const known = new Set(['gold', 'silver', 'euro']);
const read = (matches: string[], unknown: string[] = [], asks = 'calm') => ({
  asks,
  matches,
  unknown,
});
const holding = (inside: ListMembers['inside']): ListMembers => ({
  asks: 'calm',
  inside,
});
const MINUTE = 60_000;

describe('followList', () => {
  it('learns who is inside without ringing', () => {
    expect(followList(undefined, read(['gold']), known, 0)).toEqual({
      members: { asks: 'calm', inside: { gold: null } },
      joined: [],
      left: [],
    });
  });

  it('learns again when the list asks something else', () => {
    const next = followList(
      holding({ gold: null }),
      read(['silver'], [], 'lively'),
      known,
      0,
    );
    expect(next).toMatchObject({ joined: [], left: [] });
  });

  it('tells which market joined', () => {
    const next = followList(
      holding({ gold: null }),
      read(['gold', 'silver']),
      known,
      0,
    );
    expect(next.joined).toEqual(['silver']);
  });

  it('waits before saying a market left, so one at the edge stays quiet', () => {
    const out = followList(holding({ gold: null }), read([]), known, MINUTE);
    expect(out).toMatchObject({
      left: [],
      members: { inside: { gold: MINUTE } },
    });
    const back = followList(out.members, read(['gold']), known, 3 * MINUTE);
    expect(back.joined).toEqual([]);
    const gone = followList(out.members, read([]), known, 11 * MINUTE);
    expect(gone).toMatchObject({ left: ['gold'], members: { inside: {} } });
  });

  it('keeps a market whose data is missing and forgets one that is gone', () => {
    const next = followList(
      holding({ gold: null, oil: null }),
      read([], ['gold']),
      known,
      60 * MINUTE,
    );
    expect(next).toEqual({
      members: { asks: 'calm', inside: { gold: null } },
      joined: [],
      left: [],
    });
  });
});
