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

const PAGE_SIZE = 8;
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

export default function useListRows<T extends { id: string }>({
  items,
  columns,
  filters,
  searchText,
}: DataListProps<T>) {
  const [params, setParams] = useSearchParams();
  // 주소 변경이 렌더링되기 전 연달아 고른 필터도 직전 변경에 이어서 적용한다.
  const pending = useRef(params);
  useLayoutEffect(() => {
    pending.current = params;
  }, [params]);
  const query = params.get('q')?.trim() ?? '';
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
    const term = query.toLowerCase();
    return items.filter(
      item =>
        (!term || searchText(item).toLowerCase().includes(term)) &&
        activeFilters.every(
          filter => !filter.value || filter.getValue(item) === filter.value
        )
    );
  }, [items, searchText, query, activeFilters]);

  const pages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
  const pageParam = params.get('page') ?? '';
  const page = /^[1-9]\d*$/.test(pageParam)
    ? Math.min(Number(pageParam), pages)
    : 1;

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
    more,
    page,
    pages,
    activeFilters,
    count: data.length,
    rows: table.getRowModel().rows.map(row => row.original),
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
