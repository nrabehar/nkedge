import { z } from 'zod';

const DAY_MS = 86_400_000;
const MAX_DAYS = 45;

const subjectsSchema = z
  .string()
  .max(200)
  .transform((value) =>
    value
      .split(',')
      .map((part) => part.trim().toUpperCase())
      .filter(Boolean),
  );

export const calendarQuerySchema = z
  .object({
    from: z.coerce.date(),
    to: z.coerce.date(),
    minImportance: z.coerce.number().int().min(1).max(3).default(2),
    subjects: subjectsSchema.optional(),
  })
  .refine(
    ({ from, to }) =>
      to > from && to.getTime() - from.getTime() <= MAX_DAYS * DAY_MS,
    { message: `the range must be positive and at most ${MAX_DAYS} days` },
  );
export type CalendarQuery = z.infer<typeof calendarQuerySchema>;

export const newsQuerySchema = z.object({
  before: z.coerce.date().optional(),
  subjects: subjectsSchema.optional(),
  kind: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type NewsQuery = z.infer<typeof newsQuerySchema>;
