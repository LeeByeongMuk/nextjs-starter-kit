import {
  createComponentImplementation,
  type ReactCatalogComponent,
  useA2uiSurface,
  useSignalValue,
} from '@a2ui/react';
import { Catalog } from '@a2ui/web_core';
import { Button, Input, ValidationError } from '@frontend-kit/ui';
import { useFormContext } from 'react-hook-form';

import { type SearchFormInput, SearchFormSchema } from '../model/form';
import {
  CardSchema,
  CATALOG_ID,
  RowsSchema,
  TableSchema,
} from '../model/messages';

function usePostsSurface() {
  const surface = useA2uiSurface();
  if (!surface) throw new Error('게시글 화면을 찾을 수 없습니다.');
  return surface;
}

const card = createComponentImplementation(
  { name: 'SearchCard', schema: CardSchema },
  function SearchCard({ props }) {
    const { input, select, button } = CardSchema.parse(props);
    const surface = usePostsSurface();
    const {
      handleSubmit,
      register,
      formState: { errors, isSubmitting },
    } = useFormContext<SearchFormInput>();
    const search = handleSubmit(context =>
      surface.dispatchAction(
        { event: { name: button.actionName, context } },
        'root'
      )
    );

    return (
      <form
        aria-label="게시글 검색"
        onSubmit={search}
        className="grid gap-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_9rem_auto] sm:p-6"
      >
        <div>
          <label
            htmlFor="post-keyword"
            className="mb-2 block text-sm font-semibold"
          >
            {input.label}
          </label>
          <Input
            id="post-keyword"
            type="search"
            autoComplete="off"
            placeholder="예: 배포…"
            aria-invalid={!!errors.keyword}
            aria-describedby={errors.keyword ? 'keyword-error' : undefined}
            {...register('keyword')}
          />
          <ValidationError
            id="keyword-error"
            isError={!!errors.keyword}
            message={errors.keyword?.message}
          />
        </div>
        <div>
          <label
            htmlFor="post-category"
            className="mb-2 block text-sm font-semibold"
          >
            {select.label}
          </label>
          <select
            id="post-category"
            className="block min-h-12 w-full rounded border border-line bg-surface px-3 py-2 text-ink"
            {...register('category')}
          >
            {SearchFormSchema.shape.category.options.map(category => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </div>
        <Button
          type="submit"
          disabled={isSubmitting}
          className="self-start leading-6 sm:mt-7"
        >
          {button.label}
        </Button>
      </form>
    );
  }
);

const table = createComponentImplementation(
  { name: 'PostTable', schema: TableSchema },
  function PostTable({ props: source }) {
    const props = TableSchema.parse(source);
    const surface = usePostsSurface();
    const rows = RowsSchema.safeParse(
      useSignalValue(surface.dataModel.getSignal(props.dataPath))
    );
    if (!rows.success) return <p role="alert">게시글 형식을 확인해 주세요.</p>;
    return (
      <section aria-labelledby="result-heading" className="mt-9">
        <h2 id="result-heading" className="mb-3 text-lg font-bold">
          {props.label}{' '}
          <span role="status" className="text-accent tabular-nums">
            {rows.data.length}건
          </span>
        </h2>
        {rows.data.length === 0 ? (
          <p className="border-y border-line py-8 text-center text-muted">
            일치하는 게시글이 없습니다. 검색어나 분류를 바꿔 보세요.
          </p>
        ) : (
          <table
            aria-labelledby="result-heading"
            className="w-full text-left text-sm"
          >
            <thead className="border-y border-line bg-surface text-muted">
              <tr>
                <th scope="col" className="w-16 p-3 font-medium sm:w-24">
                  분류
                </th>
                <th scope="col" className="py-3 font-medium">
                  제목
                </th>
                <th scope="col" className="w-20 p-3 font-medium sm:w-24">
                  작성자
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.data.map(row => (
                <tr key={row.id} className="border-b border-line">
                  <td className="p-3 text-muted">{row.category}</td>
                  <td className="py-4 font-medium">{row.title}</td>
                  <td className="p-3 text-muted">{row.author}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    );
  }
);

export const catalog = new Catalog<ReactCatalogComponent>(CATALOG_ID, '1.0', [
  card,
  table,
]);
