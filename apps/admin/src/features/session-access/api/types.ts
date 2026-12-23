import { z } from 'zod';

export const SessionResSchema = z.discriminatedUnion('authenticated', [
  z.object({ authenticated: z.literal(true), expiresAt: z.int().positive() }),
  z.object({ authenticated: z.literal(false), expiresAt: z.null() }),
]);
export type SessionRes = z.infer<typeof SessionResSchema>;
