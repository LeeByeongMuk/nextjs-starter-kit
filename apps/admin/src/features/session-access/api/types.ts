import { z } from 'zod';

export const SessionResSchema = z.discriminatedUnion('authenticated', [
  z.object({
    authenticated: z.literal(true),
    role: z.enum(['admin', 'viewer']),
    expiresAt: z.int().positive(),
    draftScope: z.uuidv4().optional(),
  }),
  z.object({
    authenticated: z.literal(false),
    expiresAt: z.null(),
    revokedExpiresAt: z.int().positive().optional(),
  }),
]);
export type SessionRes = z.infer<typeof SessionResSchema>;
