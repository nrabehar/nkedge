import type { PrismaService } from '@core/database/prisma.service';
import type { Prisma } from '$prisma/client';
import {
  derivedTuples,
  matchesSubject,
  type DerivedResolver,
} from './engine/memory-source';
import type { Subject, Tuple, TupleSource } from './engine/tuples';
import { WILDCARD } from './model/model.types';

const tupleSelect = {
  objectType: true,
  objectId: true,
  relation: true,
  subjectType: true,
  subjectId: true,
  subjectRelation: true,
} as const;

const live = (now: Date): Prisma.RelationshipWhereInput => ({
  OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
});

export class PrismaTupleSource implements TupleSource {
  constructor(
    private readonly prisma: PrismaService,
    private readonly derived: Map<string, DerivedResolver>,
    private readonly now = new Date(),
  ) {}

  private resolver(
    type: string,
    relation: string,
  ): DerivedResolver | undefined {
    return this.derived.get(`${type}#${relation}`);
  }

  async matching(
    objectType: string,
    objectIds: string[],
    relations: string[],
    subject: Subject,
  ): Promise<Tuple[]> {
    const derived = relations.filter((relation) =>
      this.resolver(objectType, relation),
    );
    const stored = relations.filter(
      (relation) => !this.resolver(objectType, relation),
    );
    const results: Tuple[] = [];
    if (stored.length > 0) {
      results.push(
        ...(await this.prisma.relationship.findMany({
          where: {
            objectType,
            objectId: { in: objectIds },
            relation: { in: stored },
            AND: [
              live(this.now),
              {
                OR: [
                  {
                    subjectType: subject.type,
                    subjectId: { in: [subject.id, WILDCARD] },
                    subjectRelation: '',
                  },
                  { subjectRelation: { not: '' } },
                ],
              },
            ],
          },
          select: tupleSelect,
        })),
      );
    }
    for (const relation of derived) {
      const resolver = this.resolver(objectType, relation);
      if (!resolver) continue;
      results.push(
        ...derivedTuples(
          objectType,
          relation,
          await resolver(objectIds),
        ).filter((tuple) => matchesSubject(tuple, subject)),
      );
    }
    return results;
  }

  async related(
    objectType: string,
    objectIds: string[],
    relation: string,
  ): Promise<Tuple[]> {
    const resolver = this.resolver(objectType, relation);
    if (resolver) {
      return derivedTuples(objectType, relation, await resolver(objectIds));
    }
    return this.prisma.relationship.findMany({
      where: {
        objectType,
        objectId: { in: objectIds },
        relation,
        ...live(this.now),
      },
      select: tupleSelect,
    });
  }
}
