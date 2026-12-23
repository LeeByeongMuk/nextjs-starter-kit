import { Input } from '@frontend-kit/ui';
import { RotateCcw, Search } from 'lucide-react';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';

import {
  LIST_SEARCH_DEFAULT_VALUES,
  type ListSearchInput,
} from '../model/form';

interface SearchProps {
  noun: string;
  placeholder: string;
  maxLength?: number;
  filters: {
    key: string;
    label: string;
    value: string;
    options: { value: string; label: string }[];
  }[];
  change: (key: string, value: string) => void;
  onReset: () => void;
}

export default function ListSearchForm({
  noun,
  placeholder,
  maxLength,
  filters,
  change,
  onReset,
}: SearchProps) {
  const { register, handleSubmit, reset } = useFormContext<ListSearchInput>();
  const filterId = useId();
  return (
    <form
      role="search"
      aria-label={noun + ' 검색'}
      onSubmit={handleSubmit(({ q }) => change('q', q))}
      className="flex flex-wrap items-center gap-2"
    >
      <div className="relative w-full min-w-0 sm:w-auto sm:min-w-56 sm:flex-1 md:min-w-60">
        <label>
          <span className="sr-only">{noun} 검색어</span>
          <Input
            type="search"
            maxLength={maxLength}
            placeholder={placeholder}
            autoComplete="off"
            className="pr-14"
            {...register('q')}
          />
        </label>
        <button
          type="submit"
          aria-label="검색"
          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded text-muted hover:text-accent"
        >
          <Search size={19} aria-hidden />
        </button>
      </div>
      {filters.map(filter => (
        <div key={filter.key} className="min-w-0 flex-1 sm:flex-none">
          <label htmlFor={filterId + filter.key} className="sr-only">
            {filter.label} 필터
          </label>
          <select
            id={filterId + filter.key}
            name={filter.key}
            value={filter.value}
            onChange={event => change(filter.key, event.target.value)}
            className="min-h-12 w-full rounded border-line bg-surface px-2 pr-7 text-ink sm:min-w-32 sm:pl-3"
          >
            <option value="">{filter.label} 전체</option>
            {filter.options.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ))}
      <button
        type="button"
        aria-label="조회 조건 초기화"
        title="조회 조건 초기화"
        onClick={() => {
          reset(LIST_SEARCH_DEFAULT_VALUES);
          onReset();
        }}
        className="inline-flex min-h-12 min-w-11 items-center justify-center gap-2 rounded px-2 text-sm font-medium text-muted hover:bg-accent-soft hover:text-accent sm:px-3"
      >
        <RotateCcw size={16} aria-hidden />
        <span className="hidden md:inline">초기화</span>
      </button>
    </form>
  );
}
