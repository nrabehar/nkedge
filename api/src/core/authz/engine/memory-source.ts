import { WILDCARD } from '../model/model.types';
import type { Subject, Tuple, TupleSource } from './tuples';

export type DerivedResolver = (
  ids: string[],
) => Promise<Map<string, Subject[]>>;

export const parseTuple = (text: string): Tuple => {
  const match =
    /^([a-z_]+):([^#]+)#([a-z_]+)@([a-z_]+):([^#]+)(?:#([a-z_]+))?$/.exec(text);
  if (!match) throw new Error(`bad tuple ${text}`);
  const [
    ,
    objectType,
    objectId,
    relation,
    subjectType,
    subjectId,
    subjectRelation,
  ] = match;
  return {
    objectType: objectType ?? '',
    objectId: objectId ?? '',
    relation: relation ?? '',
    subjectType: subjectType ?? '',
    subjectId: subjectId ?? '',
    subjectRelation: subjectRelation ?? '',
  };
};

export const derivedTuples = (
  objectType: string,
  relation: string,
  resolved: Map<string, Subject[]>,
): Tuple[] =>
  [...resolved.entries()].flatMap(([objectId, subjects]) =>
    subjects.map((subject) => ({
      objectType,
      objectId,
      relation,
      subjectType: subject.type,
      subjectId: subject.id,
      subjectRelation: '',
    })),
  );

export const matchesSubject = (tuple: Tuple, subject: Subject): boolean =>
  tuple.subjectRelation !== '' ||
  (tuple.subjectType === subject.type &&
    (tuple.subjectId === subject.id || tuple.subjectId === WILDCARD));

export class MemoryTupleSource implements TupleSource {
  calls = 0;

  constructor(
    private readonly tuples: Tuple[],
    private readonly derived: Map<string, DerivedResolver> = new Map(),
  ) {}

  private async read(
    objectType: string,
    objectIds: string[],
    relation: string,
  ): Promise<Tuple[]> {
    const resolver = this.derived.get(`${objectType}#${relation}`);
    if (resolver) {
      return derivedTuples(objectType, relation, await resolver(objectIds));
    }
    return this.tuples.filter(
      (tuple) =>
        tuple.objectType === objectType &&
        tuple.relation === relation &&
        objectIds.includes(tuple.objectId),
    );
  }

  async matching(
    objectType: string,
    objectIds: string[],
    relations: string[],
    subject: Subject,
  ): Promise<Tuple[]> {
    this.calls += 1;
    const all = await Promise.all(
      relations.map((relation) => this.read(objectType, objectIds, relation)),
    );
    return all.flat().filter((tuple) => matchesSubject(tuple, subject));
  }

  async related(
    objectType: string,
    objectIds: string[],
    relation: string,
  ): Promise<Tuple[]> {
    this.calls += 1;
    return this.read(objectType, objectIds, relation);
  }
}
