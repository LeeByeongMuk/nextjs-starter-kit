import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import {
  LIST_SEARCH_DEFAULT_VALUES,
  type ListSearchInput,
  ListSearchSchema,
} from './form';

export default function useListSearchForm(q: string) {
  return useForm<ListSearchInput>({
    defaultValues: LIST_SEARCH_DEFAULT_VALUES,
    values: { q },
    resolver: zodResolver(ListSearchSchema),
  });
}
