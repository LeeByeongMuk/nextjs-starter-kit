import {
  categoryLabels,
  type Post,
  postApi,
  readPosts,
  statusLabels,
} from '@entities/post';
import { DeletePostButton } from '@features/post-delete';
import { Button, Dialog, Spinner } from '@frontend-kit/ui';
import { isApiMode, useReadOnly } from '@shared/api/admin';
import { useCollection } from '@shared/lib/useCollection';
import { DataList } from '@shared/ui/data-list';
import { RecordLoader } from '@shared/ui/record-loader';
import { Pencil, Plus } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';

const MarkdownPreview = lazy(async () => ({
  default: (await import('@shared/ui/markdown-editor')).MarkdownPreview,
}));

const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });

function filterOptions(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}

/** 검색과 상세 선택을 URL에 보존하는 게시글 목록 */
export default function PostsView() {
  const {
    items: posts,
    refreshKey,
    update,
  } = useCollection(readPosts, postApi.subscribe);
  const [params, setParams] = useSearchParams();
  const readOnly = useReadOnly();
  const createLink = useRef<HTMLAnchorElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const selectedId = params.get('post');
  const previous = useRef<string | null>(null);
  const restoreFocus = useRef(true);
  const returnId = location.state?.focusPostId;

  const focusSavedRow = useCallback(() => {
    if (typeof returnId !== 'string' || !restoreFocus.current) return;
    restoreFocus.current = false;
    const active = document.activeElement;
    if (isApiMode() && active && !active.matches('body, main, h1')) return;
    const target =
      document.getElementById(`post-${returnId}`) ??
      document.querySelector('h1');
    target?.focus();
  }, [returnId]);

  useEffect(() => {
    if (!isApiMode()) focusSavedRow();
  }, [focusSavedRow]);

  useEffect(() => {
    if (previous.current !== null && selectedId === null) {
      const target =
        document.getElementById(`post-${previous.current}`) ??
        createLink.current ??
        document.querySelector('h1');
      target?.focus({ preventScroll: true });
    }
    previous.current = selectedId;
  }, [selectedId]);
  const listParams = new URLSearchParams(params);
  listParams.delete('post');
  const search = listParams.size ? '?' + listParams : '';

  function closeDetail() {
    if (location.state?.fromPosts) {
      void navigate(-1);
      return;
    }
    setParams(listParams, { replace: true, preventScrollReset: true });
  }

  function showDetail(post: Post) {
    const next = new URLSearchParams(params);
    next.set('post', post.id);
    setParams(next, { state: { fromPosts: true }, preventScrollReset: true });
  }

  return (
    <>
      <DataList
        title="게시글 관리"
        noun="게시글"
        items={posts}
        loadPage={isApiMode() ? postApi.list : undefined}
        refreshKey={refreshKey}
        onRowsReady={focusSavedRow}
        action={
          !readOnly && (
            <Link
              ref={createLink}
              to={'/posts/new' + search}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded bg-accent px-4 py-2 font-semibold text-inverse hover:bg-accent-hover"
            >
              <Plus size={18} aria-hidden />
              게시글 작성
            </Link>
          )
        }
        searchPlaceholder="제목, 본문, 작성자 검색"
        searchText={post => [post.title, post.body, post.author].join(' ')}
        filters={[
          {
            key: 'category',
            label: '분류',
            options: filterOptions(categoryLabels),
            getValue: post => post.category,
          },
          {
            key: 'status',
            label: '상태',
            options: filterOptions(statusLabels),
            getValue: post => post.status,
          },
        ]}
        columns={[
          {
            key: 'title',
            label: '제목',
            sortValue: post => post.title,
            render: post => (
              <button
                type="button"
                aria-haspopup="dialog"
                id={`post-${post.id}`}
                className="group flex min-h-11 w-full min-w-0 flex-col items-start justify-center gap-1 rounded text-left"
                onClick={() => showDetail(post)}
              >
                <span className="font-semibold wrap-anywhere underline-offset-4 group-hover:text-accent group-hover:underline">
                  {post.title}
                </span>
                <span className="text-xs text-muted tabular-nums md:hidden">
                  {categoryLabels[post.category]} · {post.author} ·{' '}
                  {dateFormat.format(new Date(post.updatedAt))}
                </span>
              </button>
            ),
          },
          {
            key: 'category',
            label: '분류',
            sortValue: post => categoryLabels[post.category],
            hideOnMobile: true,
            render: post => (
              <span className="whitespace-nowrap text-muted">
                {categoryLabels[post.category]}
              </span>
            ),
          },
          {
            key: 'author',
            label: '작성자',
            hideOnMobile: true,
            sortValue: post => post.author,
            render: post => (
              <span className="whitespace-nowrap text-muted">
                {post.author}
              </span>
            ),
          },
          {
            key: 'status',
            label: '상태',
            sortValue: post => statusLabels[post.status],
            render: post => (
              <span
                className={`inline-flex items-center gap-1.5 whitespace-nowrap font-medium ${post.status === 'published' ? 'text-accent' : 'text-muted'}`}
              >
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-current"
                />
                {statusLabels[post.status]}
              </span>
            ),
          },
          {
            key: 'updatedAt',
            label: '수정일',
            align: 'right',
            hideOnMobile: true,
            sortValue: post => post.updatedAt,
            render: post => (
              <time
                dateTime={post.updatedAt}
                className="whitespace-nowrap text-muted tabular-nums"
              >
                {dateFormat.format(new Date(post.updatedAt))}
              </time>
            ),
          },
        ]}
      />
      <RecordLoader
        id={selectedId}
        local={posts.find(post => post.id === selectedId)}
        load={postApi.read}
        onClose={closeDetail}
      >
        {selected => (
          <Dialog
            open={params.has('post')}
            title={selected?.title ?? '게시글을 찾을 수 없습니다'}
            onClose={closeDetail}
            initialFocusRef={closeButton}
          >
            {selected && (
              <>
                <p className="mt-2 border-b border-line pb-4 text-sm text-muted tabular-nums">
                  {categoryLabels[selected.category]} ·{' '}
                  {statusLabels[selected.status]} · {selected.author} ·{' '}
                  {dateFormat.format(new Date(selected.updatedAt))}
                </p>
                <section
                  aria-label="본문"
                  tabIndex={0}
                  className="my-5 max-h-[48dvh] overflow-auto"
                >
                  <Suspense fallback={<Spinner />}>
                    <MarkdownPreview value={selected.body} />
                  </Suspense>
                </section>
              </>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              {selected && !readOnly && (
                <div className="mr-auto">
                  <DeletePostButton
                    post={selected}
                    onDeleted={remaining => {
                      closeDetail();
                      update(remaining);
                    }}
                  />
                </div>
              )}
              <Button
                className="max-sm:px-2.5"
                variant="secondary"
                ref={closeButton}
                onClick={closeDetail}
              >
                닫기
              </Button>
              {selected && !readOnly && (
                <Link
                  to={`/posts/${selected.id}/edit${search}`}
                  replace
                  className="inline-flex min-h-11 items-center gap-1.5 rounded bg-accent px-2.5 py-2 text-sm font-semibold text-inverse hover:bg-accent-hover sm:px-4"
                >
                  <Pencil aria-hidden size={16} />
                  수정
                </Link>
              )}
            </div>
          </Dialog>
        )}
      </RecordLoader>
    </>
  );
}
