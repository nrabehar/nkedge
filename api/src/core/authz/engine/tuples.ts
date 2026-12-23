export interface Subject {
  type: string;
  id: string;
}

export interface Tuple {
  objectType: string;
  objectId: string;
  relation: string;
  subjectType: string;
  subjectId: string;
  subjectRelation: string;
}

export interface TupleSource {
  matching(
    objectType: string,
    objectIds: string[],
    relations: string[],
    subject: Subject,
  ): Promise<Tuple[]>;
  related(
    objectType: string,
    objectIds: string[],
    relation: string,
  ): Promise<Tuple[]>;
}

export const subjectLabel = (tuple: Tuple): string =>
  tuple.subjectRelation
    ? `${tuple.subjectType}:${tuple.subjectId}#${tuple.subjectRelation}`
    : `${tuple.subjectType}:${tuple.subjectId}`;
