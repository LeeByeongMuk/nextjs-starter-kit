import { z } from 'zod';

export const ListSearchSchema = z.object({ q: z.string().trim() });

export type ListSearchInput = z.input<typeof ListSearchSchema>;

export const LIST_SEARCH_DEFAULT_VALUES: ListSearchInput = { q: '' };
