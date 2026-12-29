import {
  categoryLabels,
  type Post,
  postApi,
  PostDraftContext,
  readPosts,
  statusLabels,
} from '@entities/post';
import { PostEditorForm } from '@features/post-edit';
import { Input } from '@frontend-kit/ui';
import { isApiMode, useReadOnly } from '@shared/api/admin';
import { RecordLoader } from '@shared/ui/record-loader';
import { useContext, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router';

/** 작성·수정 라우트에서 목록의 검색 조건을 보존한다. */
export default function PostEditorView() {
  const { postId } = useParams();
  const { search } = useLocation();
  if (useReadOnly()) {
    const params = new URLSearchParams(search);
    if (postId) params.set('post', postId);
    else params.delete('post');
    return (
      <Navigate
        replace
        to={{ pathname: '/posts', search: params.toString() }}
      />
    );
  }
  return <Editor key={postId ?? 'new'} postId={postId} />;
}

function Editor({ postId }: { postId?: string }) {
  const { search } = useLocation();
  const listUrl = '/posts' + search;
  const [post] = useState(() =>
    postId && !isApiMode()
      ? readPosts().find(item => item.id === postId)
      : undefined
  );
  return (
    <RecordLoader
      id={postId}
      load={postApi.read}
      local={post}
      listUrl={listUrl}
    >
      {item => <EditorContent post={item} postId={postId} listUrl={listUrl} />}
    </RecordLoader>
  );
}

function EditorContent({
  post,
  postId,
  listUrl,
}: {
  post?: Post;
  postId?: string;
  listUrl: string;
}) {
  const draft = useContext(PostDraftContext);
  useEffect(() => {
    if (!isApiMode() || !postId) return;
    const heading = document.querySelector('h1');
    if (heading) {
      document.title = heading.textContent + ' · 운영 콘솔';
      heading.focus({ preventScroll: true });
    }
  }, [postId]);
  if (postId && !post) {
    const fields = draft?.readMissing(postId);
    return (
      <div>
        <h1 tabIndex={-1} className="text-2xl font-bold">
          게시글을 찾을 수 없습니다
        </h1>
        {fields && (
          <section
            aria-label="중단된 초안"
            className="mt-5 max-w-[760px] space-y-4"
          >
            <p>
              이 탭에 남은 초안입니다. 다른 글을 편집하거나 새로고침하기 전에
              필요한 내용을 복사해 주세요.
            </p>
            <p className="text-sm text-muted">
              {categoryLabels[fields.category]} · {statusLabels[fields.status]}
            </p>
            <label className="block text-sm font-semibold">
              초안 제목
              <Input
                readOnly
                autoComplete="off"
                value={fields.title}
                className="mt-2"
              />
            </label>
            <label className="block text-sm font-semibold">
              초안 본문
              <textarea
                readOnly
                autoComplete="off"
                value={fields.body}
                rows={8}
                className="mt-2 block w-full rounded border border-line bg-surface p-3 text-base font-normal text-ink"
              />
            </label>
          </section>
        )}
        <Link
          to={listUrl}
          replace
          className="mt-4 inline-flex min-h-11 items-center text-accent underline underline-offset-4"
        >
          목록으로 돌아가기
        </Link>
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-[760px]">
      <h1
        tabIndex={-1}
        className="text-2xl font-bold tracking-tight sm:text-3xl"
      >
        {post ? '게시글 수정' : '게시글 작성'}
      </h1>
      <PostEditorForm post={post} listUrl={listUrl} />
    </div>
  );
}
