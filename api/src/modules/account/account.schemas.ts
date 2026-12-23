import { z } from 'zod';

export const idSchema = z.uuid();

export const profilePatchSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(80),
});
export type ProfilePatch = z.infer<typeof profilePatchSchema>;

export const renameSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
});
export type Rename = z.infer<typeof renameSchema>;

export const tokenInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.string().trim().min(1).max(120)).min(1).max(50),
  expiresAt: z.coerce.date().nullable().default(null),
});
export type TokenInput = z.infer<typeof tokenInputSchema>;
