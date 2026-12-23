import { MAX_SEARCH_LENGTH, PAGE_SIZE } from '@shared/config/pagination';
import {
  type ColumnDef,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router';

import type { DataListProps } from './types';
import useServerRows from './useServerRows';

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});
const collator = new Intl.Collator('ko', {
  numeric: true,
  sensitivity: 'base',
});

function serverSearch(
  query: string,
  filters: { key: string; value: string }[],
  sort: string
) {
  const search = new URLSearchParams();
  if (query) search.set('q', query);
  for (const filter of filters) {
    if (filter.value) search.set(filter.key, filter.value);
  }
  const filtered = search.size > 0;
  if (sort) search.set('sort', sort);
  return { search: search.toString(), filtered };
}

export default function useListRows<T extends { id: string }>({
  items,
  columns,
  filters,
  searchText,
  loadPage,
  refreshKey,
  onRowsReady,
}: DataListProps<T>) {
  const [params, setParams] = useSearchParams();
  // 주소 변경이 렌더링되기 전 연달아 고른 필터도 직전 변경에 이어서 적용한다.
  const pending = useRef(params);
  useLayoutEffect(() => {
    pending.current = params;
  }, [params]);
  const term = params.get('q')?.trim() ?? '';
  const query = loadPage ? term.slice(0, MAX_SEARCH_LENGTH) : term;
  const more = params.get('mode') === 'more';
  const sort = params.get('sort') ?? '';
  const desc = sort.startsWith('-');
  const sortKey = desc ? sort.slice(1) : sort;
  const activeSort = columns.find(
    column => column.sortValue && column.key === sortKey
  );

  const activeFilters = useMemo(
    () =>
      filters.map(filter => ({
        ...filter,
        value:
          filter.options.find(option => option.value === params.get(filter.key))
            ?.value ?? '',
      })),
    [filters, params]
  );

  const data = useMemo(() => {
    if (loadPage) return [];
    const term = query.toLowerCase();
    return items.filter(
      item =>
        (!term || searchText(item).toLowerCase().includes(term)) &&
        activeFilters.every(
          filter => !filter.value || filter.getValue(item) === filter.value
        )
    );
  }, [items, searchText, query, activeFilters, loadPage]);

  const pages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
  const pageParam = params.get('page') ?? '';
  const requested = /^[1-9]\d*$/.test(pageParam) ? Number(pageParam) : 1;
  const page = Math.min(requested, pages);
  const { search, filtered } = serverSearch(
    query,
    activeFilters,
    activeSort ? sort : ''
  );
  const server = useServerRows({
    loadPage,
    refreshKey,
    onRowsReady,
    search,
    page: Number.isSafeInteger(requested) ? requested : 1,
    more,
  });

  const tableColumns = useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columns.map(column => ({
        id: column.key,
        accessorFn: column.sortValue,
        sortFn: (a, b, id) => {
          const left = a.getValue(id);
          const right = b.getValue(id);
          return typeof left === 'number' && typeof right === 'number'
            ? left - right
            : collator.compare(String(left), String(right));
        },
      })),
    [columns]
  );

  const table = useTable({
    features,
    data,
    columns: tableColumns,
    getRowId: row => row.id,
    autoResetPageIndex: false,
    state: {
      sorting: activeSort ? [{ id: activeSort.key, desc }] : [],
      pagination: {
        pageIndex: more ? 0 : page - 1,
        pageSize: more ? page * PAGE_SIZE : PAGE_SIZE,
      },
    },
  });

  function change(key: string, value: string) {
    const next = new URLSearchParams(pending.current);
    next.delete('page');
    if (value) next.set(key, value);
    else next.delete(key);
    pending.current = next;
    setParams(next, {
      replace: more && key === 'page',
      preventScrollReset: true,
    });
  }

  return {
    query,
    maxSearchLength: loadPage ? MAX_SEARCH_LENGTH : undefined,
    more,
    activeFilters,
    filtered: loadPage ? filtered : data.length !== items.length,
    ...(server ?? {
      page,
      pages,
      count: data.length,
      rows: table.getRowModel().rows.map(row => row.original),
      loading: false,
      failed: false,
      retry: undefined,
    }),
    sortKey: activeSort?.key,
    desc,
    change,
    setPage: (number: number) =>
      change('page', number === 1 ? '' : String(number)),
    reset: () => {
      pending.current = new URLSearchParams();
      setParams(pending.current);
    },
  };
}
