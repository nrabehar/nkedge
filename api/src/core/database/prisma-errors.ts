import { Prisma } from '$prisma/client';

const hasCode = (error: unknown, code: string): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

export const isUniqueViolation = (error: unknown): boolean =>
  hasCode(error, 'P2002');

export const isMissingRecord = (error: unknown): boolean =>
  hasCode(error, 'P2025');
