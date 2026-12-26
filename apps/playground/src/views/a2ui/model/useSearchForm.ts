import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import {
  SEARCH_DEFAULT_VALUES,
  type SearchFormInput,
  SearchFormSchema,
} from './form';

export default function useSearchForm() {
  return useForm<SearchFormInput>({
    defaultValues: SEARCH_DEFAULT_VALUES,
    resolver: zodResolver(SearchFormSchema),
  });
}
