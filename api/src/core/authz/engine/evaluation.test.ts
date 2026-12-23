import { describe, expect, it } from 'vitest';

import { parseModel } from '../model/parse-model';
import { NKEDGE_MODEL, PLATFORM_ID } from '../nkedge-model';
import { Evaluation } from './evaluation';
import { Explainer, type ExpandNode, type ExplainNode } from './explain';
import { AuthzEvaluationError } from './model-walk';
import {
  MemoryTupleSource,
  parseTuple,
  type DerivedResolver,
} from './memory-source';
import type { Subject } from './tuples';

const model = parseModel(NKEDGE_MODEL);

const platform = (ids: string[]) =>
  Promise.resolve(
    new Map(ids.map((id) => [id, [{ type: 'platform', id: PLATFORM_ID }]])),
  );

const instrumentSources: Record<string, string> = { i1: 'd1', i2: 'd2' };

const derived = new Map<string, DerivedResolver>([
  [
    'user#self',
    (ids) =>
      Promise.resolve(new Map(ids.map((id) => [id, [{ type: 'user', id }]]))),
  ],
  ['user#platform', platform],
  ['service_account#platform', platform],
  ['group#platform', platform],
  ['data_source#platform', platform],
  ['secret#platform', platform],
  ['library_family#platform', platform],
  [
    'instrument#source',
    (ids) =>
      Promise.resolve(
        new Map(
          ids.flatMap((id) => {
            const source = instrumentSources[id];
            return source ? [[id, [{ type: 'data_source', id: source }]]] : [];
          }),
        ),
      ),
  ],
  [
    'library_entry#family',
    (ids) =>
      Promise.resolve(
        new Map(ids.map((id) => [id, [{ type: 'library_family', id: 'f1' }]])),
      ),
  ],
]);

const baseTuples = [
  'platform:root#owner@user:o',
  'platform:root#member@user:*',
  'platform:root#source_manager@group:ops#member',
  'platform:root#owner@group:ops#member',
  'group:ops#member@user:s',
  'group:ops#member@group:sub#member',
  'group:sub#member@user:deep',
  'data_source:d2#viewer@service_account:bot',
].map(parseTuple);

const user = (id: string): Subject => ({ type: 'user', id });

const evaluate = async (
  subject: Subject,
  type: string,
  ids: string[],
  name: string,
  tuples = baseTuples,
) => {
  const source = new MemoryTupleSource(tuples, derived);
  const result = await new Evaluation(model, source, subject).allowed(
    type,
    ids,
    name,
  );
  return { result, calls: source.calls };
};

const can = async (subject: Subject, type: string, id: string, name: string) =>
  (await evaluate(subject, type, [id], name)).result.has(id);

describe('nkedge model evaluation', () => {
  it('gives an owner every platform permission', async () => {
    for (const name of model.definitions.get('platform')?.permissions.keys() ??
      []) {
      expect(await can(user('o'), 'platform', PLATFORM_ID, name)).toBe(true);
    }
  });

  it('lets any user read the market through the wildcard but nothing more', async () => {
    expect(await can(user('m'), 'platform', PLATFORM_ID, 'use_market')).toBe(
      true,
    );
    expect(
      await can(user('m'), 'platform', PLATFORM_ID, 'manage_sources'),
    ).toBe(false);
    expect(await can(user('m'), 'platform', PLATFORM_ID, 'open_admin')).toBe(
      false,
    );
    expect(await can(user('m'), 'instrument', 'i1', 'view')).toBe(true);
    expect(await can(user('m'), 'data_source', 'd1', 'edit')).toBe(false);
  });

  it('follows group membership, nested groups included', async () => {
    expect(
      await can(user('s'), 'platform', PLATFORM_ID, 'manage_sources'),
    ).toBe(true);
    expect(
      await can(user('deep'), 'platform', PLATFORM_ID, 'manage_sources'),
    ).toBe(true);
    expect(await can(user('deep'), 'data_source', 'd1', 'delete')).toBe(true);
    expect(await can(user('deep'), 'instrument', 'i2', 'manage')).toBe(true);
  });

  it('ignores tuples the model does not allow', async () => {
    expect(
      await can(user('s'), 'platform', PLATFORM_ID, 'administer_platform'),
    ).toBe(false);
  });

  it('does not extend user wildcards to service accounts', async () => {
    const bot: Subject = { type: 'service_account', id: 'bot' };
    expect(await can(bot, 'platform', PLATFORM_ID, 'use_market')).toBe(false);
    expect(await can(bot, 'instrument', 'i1', 'view')).toBe(false);
    expect(await can(bot, 'instrument', 'i2', 'view')).toBe(true);
  });

  it('stops a user from administering themselves', async () => {
    expect(await can(user('o'), 'user', 'x', 'administer')).toBe(true);
    expect(await can(user('o'), 'user', 'o', 'administer')).toBe(false);
    expect(await can(user('x'), 'user', 'x', 'manage_account')).toBe(true);
    expect(await can(user('x'), 'user', 'y', 'manage_account')).toBe(false);
  });

  it('filters many objects with a bounded number of reads', async () => {
    const ids = [
      'i1',
      'i2',
      ...Array.from({ length: 48 }, (_, index) => `n${index}`),
    ];
    const { result, calls } = await evaluate(
      user('m'),
      'instrument',
      ids,
      'view',
    );
    expect([...result].toSorted()).toEqual(['i1', 'i2']);
    expect(calls).toBeLessThan(12);
  });

  it('survives membership cycles', async () => {
    const tuples = [
      ...baseTuples,
      ...[
        'group:a#member@group:b#member',
        'group:b#member@group:a#member',
        'group:b#member@user:z',
      ].map(parseTuple),
    ];
    expect(
      (await evaluate(user('z'), 'group', ['a'], 'member', tuples)).result.has(
        'a',
      ),
    ).toBe(true);
    expect(
      (await evaluate(user('q'), 'group', ['a'], 'member', tuples)).result.has(
        'a',
      ),
    ).toBe(false);
  });

  it('fails closed when nesting is too deep', async () => {
    const chain = Array.from({ length: 40 }, (_, index) =>
      parseTuple(`group:g${index}#member@group:g${index + 1}#member`),
    );
    const tuples = [...chain, parseTuple('group:g40#member@user:far')];
    await expect(
      evaluate(user('far'), 'group', ['g0'], 'member', tuples),
    ).rejects.toBeInstanceOf(AuthzEvaluationError);
  });

  it('rejects unknown permissions', async () => {
    await expect(
      evaluate(user('o'), 'platform', [PLATFORM_ID], 'fly'),
    ).rejects.toBeInstanceOf(AuthzEvaluationError);
  });
});

const flatten = (node: ExplainNode | ExpandNode): string[] => [
  node.label,
  ...node.children.flatMap(flatten),
];

describe('explain and expand', () => {
  const explainer = new Explainer(
    model,
    new MemoryTupleSource(baseTuples, derived),
  );

  it('shows the path that grants access', async () => {
    const node = await explainer.explain(
      user('deep'),
      'platform',
      PLATFORM_ID,
      'manage_sources',
    );
    expect(node.allowed).toBe(true);
    expect(flatten(node)).toContain('group:sub#member');
  });

  it('explains a denial', async () => {
    const node = await explainer.explain(
      user('m'),
      'platform',
      PLATFORM_ID,
      'manage_sources',
    );
    expect(node.allowed).toBe(false);
  });

  it('lists who holds a relation', async () => {
    const node = await explainer.expand(
      'platform',
      PLATFORM_ID,
      'source_manager',
    );
    const labels = flatten(node);
    expect(labels).toContain('user:s');
    expect(labels).toContain('user:deep');
  });
});
