import { describe, expect, it } from 'vitest';

import { NKEDGE_MODEL } from '../nkedge-model';
import { ModelError, grantPermissionFor, parseModel } from './parse-model';

const wrap = (body: string) => `definition user {}\n${body}`;

describe('parseModel', () => {
  it('parses the nkedge model', () => {
    const model = parseModel(NKEDGE_MODEL);
    expect([...model.definitions.keys()]).toContain('platform');
    const platform = model.definitions.get('platform');
    expect(platform?.relations.get('member')?.subjects).toContainEqual({
      type: 'user',
      relation: '',
      wildcard: true,
    });
  });

  it('parses grouping and every operator', () => {
    const model = parseModel(
      wrap(`definition doc {
        relation a: user
        relation b: user
        relation c: user
        permission grant = a
        permission x = (a + b) & c
        permission y = a - b - c
      }`),
    );
    const doc = model.definitions.get('doc');
    expect(doc?.permissions.get('x')?.expr.op).toBe('intersection');
    expect(doc?.permissions.get('y')?.expr).toMatchObject({
      op: 'exclusion',
      base: { op: 'exclusion' },
    });
  });

  it.each([
    [
      'mixed operators',
      'definition d { relation a: user\n relation b: user\n permission grant = a\n permission x = a + b & a }',
      'parentheses',
    ],
    [
      'unknown reference',
      'definition d { relation a: user\n permission grant = a\n permission x = a + nope }',
      'unknown "nope"',
    ],
    [
      'unknown subject type',
      'definition d { relation a: ghost\n permission grant = a }',
      'unknown type',
    ],
    [
      'arrow through a permission',
      'definition d { relation a: user\n permission grant = a\n permission x = grant->a }',
      'not a relation',
    ],
    [
      'arrow to a missing permission',
      'definition d { relation p: user\n permission grant = p\n permission x = p->view }',
      'needs "user#view"',
    ],
    [
      'grantable relation without grant',
      'definition d { relation a: user }',
      'neither "grant"',
    ],
    [
      'local cycle',
      'definition d { relation a: user\n permission grant = a\n permission x = y\n permission y = x }',
      'cycle',
    ],
    [
      'derived userset',
      'definition d { relation a: d#a @derived\n relation b: user\n permission grant = b }',
      'derived',
    ],
    [
      'duplicate member',
      'definition d { relation a: user\n relation a: user\n permission grant = a }',
      'twice',
    ],
  ])('rejects %s', (_, body, message) => {
    expect(() => parseModel(wrap(body))).toThrow(ModelError);
    expect(() => parseModel(wrap(body))).toThrow(message);
  });

  it('picks the specific grant permission when it exists', () => {
    const platform = parseModel(NKEDGE_MODEL).definitions.get('platform');
    if (!platform) throw new Error('missing platform');
    expect(grantPermissionFor(platform, 'owner')).toBe('grant_owner');
    expect(grantPermissionFor(platform, 'member')).toBe('grant');
  });
});
