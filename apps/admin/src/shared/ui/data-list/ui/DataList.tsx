import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ListEnd,
  SearchX,
  TableRowsSplit,
  X,
} from 'lucide-react';
import { FormProvider } from 'react-hook-form';

import type { DataListProps } from '../model/types';
import useListRows from '../model/useListRows';
import useListSearchForm from '../model/useListSearchForm';
import ListSearchForm from './ListSearchForm';
import PageControls from './PageControls';

const modes = [
  { label: '페이지', value: '', Icon: TableRowsSplit },
  { label: '더 보기', value: 'more', Icon: ListEnd },
];

function cellClass({
  hideOnMobile,
  align,
}: {
  hideOnMobile?: boolean;
  align?: string;
}) {
  return `px-2.5 first:pl-3 last:pr-3 sm:px-4 sm:first:pl-5 sm:last:pr-5 ${hideOnMobile ? 'hidden md:table-cell' : ''} ${align === 'right' ? 'text-right' : ''}`;
}

/** 화면에서 주입한 열과 필터로 URL을 공유할 수 있는 목록을 만든다. */
export default function DataList<T extends { id: string }>(
  props: DataListProps<T>
) {
  const { title, noun, columns, action, searchPlaceholder } = props;
  const {
    query,
    maxSearchLength,
    more,
    page,
    pages,
    count,
    loading,
    failed,
    retry,
    filtered,
    rows,
    activeFilters,
    sortKey,
    desc,
    change,
    setPage,
    reset,
  } = useListRows(props);
  const methods = useListSearchForm(query);
  const sortedColumn = columns.find(column => column.key === sortKey);

  return (
    <>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 sm:mb-8">
        <h1
          tabIndex={-1}
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          {title}
        </h1>
        {action}
      </header>
      <FormProvider {...methods}>
        <ListSearchForm
          noun={noun}
          placeholder={searchPlaceholder}
          maxLength={maxSearchLength}
          filters={activeFilters}
          change={change}
          onReset={reset}
        />
      </FormProvider>
      {sortedColumn?.hideOnMobile && (
        <button
          type="button"
          onClick={() => change('sort', '')}
          className="mt-2 inline-flex min-h-11 items-center gap-2 rounded text-sm font-medium text-accent md:hidden"
        >
          {sortedColumn.label} {desc ? '내림차순' : '오름차순'}
          <X size={16} aria-hidden />
          <span className="sr-only">정렬 해제</span>
        </button>
      )}
      <div className="mt-5 mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-muted tabular-nums">
          {loading
            ? rows.length
              ? '추가 항목을 불러오는 중입니다.'
              : '목록을 불러오는 중입니다.'
            : (!failed || count > 0) && (
                <>
                  {filtered ? '검색 결과 ' : '전체 '}
                  <strong className="font-semibold text-ink">
                    {count.toLocaleString('ko-KR')}
                  </strong>
                  건
                  {count > 0 && (
                    <span className="sr-only">
                      {more
                        ? `, ${rows.length}건 표시`
                        : `, ${pages}페이지 중 ${page}페이지`}
                    </span>
                  )}
                </>
              )}
        </p>
        <div role="group" aria-label="목록 표시 방식" className="flex gap-1">
          {modes.map(({ label, value, Icon }) => (
            <button
              key={label}
              type="button"
              aria-pressed={more === Boolean(value)}
              onClick={() => {
                if (more !== Boolean(value)) change('mode', value);
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded px-2 text-sm font-medium text-muted hover:text-accent aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent sm:px-3"
            >
              <Icon size={16} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-lg border border-line bg-surface">
        <table aria-busy={loading} className="w-full text-sm">
          <caption className="sr-only">{noun} 목록</caption>
          <thead className="border-b border-line bg-paper/70 text-muted">
            <tr>
              {columns.map(column => {
                const sorted = column.key === sortKey;
                const Icon = sorted
                  ? desc
                    ? ArrowDown
                    : ArrowUp
                  : ArrowUpDown;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={
                      sorted ? (desc ? 'descending' : 'ascending') : undefined
                    }
                    className={`whitespace-nowrap font-medium ${cellClass(column)}`}
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        className={`inline-flex min-h-11 items-center gap-1.5 rounded hover:text-accent ${sorted ? 'font-semibold text-accent' : ''}`}
                        aria-label={column.label + ' 정렬'}
                        onClick={() =>
                          change(
                            'sort',
                            sorted ? (desc ? '' : '-' + column.key) : column.key
                          )
                        }
                      >
                        {column.label}
                        <Icon size={14} aria-hidden />
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(row => (
              <tr
                key={row.id}
                className="focus-within:bg-accent-soft/40 hover:bg-accent-soft/40"
              >
                {columns.map((column, index) => (
                  <td
                    key={column.key}
                    className={`py-2.5 ${index === 0 ? 'w-full md:w-auto' : ''} ${cellClass(column)}`}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {failed && (
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-line px-4 py-5 text-sm">
            <p role="alert" className="text-danger">
              목록을 불러오지 못했습니다.
            </p>
            <button
              type="button"
              onClick={retry}
              className="min-h-11 rounded px-2 font-semibold text-accent underline underline-offset-4"
            >
              다시 시도
            </button>
          </div>
        )}
        {!failed && !loading && count === 0 && (
          <div className="grid justify-items-center gap-2 px-4 py-16 text-center">
            <SearchX aria-hidden className="mb-1 text-muted" size={26} />
            <p className="font-semibold">
              {filtered
                ? '검색 결과가 없습니다.'
                : `등록된 ${noun}이 없습니다.`}
            </p>
            {filtered && (
              <button
                type="button"
                onClick={reset}
                className="min-h-11 rounded text-sm font-semibold text-accent underline underline-offset-4"
              >
                전체 목록 보기
              </button>
            )}
          </div>
        )}
      </div>
      {count > 0 && (
        <footer className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-between">
          <p className="hidden text-sm text-muted tabular-nums sm:block">
            {more
              ? `${count}건 중 ${rows.length}건 표시`
              : `${page} / ${pages} 페이지`}
          </p>
          <PageControls
            page={page}
            pages={pages}
            more={more}
            setPage={setPage}
            disabled={loading || failed}
          />
        </footer>
      )}
    </>
  );
}
