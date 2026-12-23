import type { ReactNode } from 'react';

export interface ListFilter<T> {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  getValue: (row: T) => string;
}

export interface ListColumn<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  hideOnMobile?: boolean;
  align?: 'left' | 'right';
}

export interface ListPage<T> {
  items: T[];
  total: number;
  page: number;
  revision: string;
}

export interface DataListProps<T> {
  title: string;
  noun: string;
  items: T[];
  loadPage?: (
    params: URLSearchParams,
    signal: AbortSignal
  ) => Promise<ListPage<T>>;
  refreshKey?: number;
  onRowsReady?: () => void;
  action?: ReactNode;
  searchPlaceholder: string;
  searchText: (row: T) => string;
  filters: ListFilter<T>[];
  columns: ListColumn<T>[];
}
