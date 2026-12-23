import { type Post, postApi, readPosts } from '@entities/post';
import { PostEditorForm } from '@features/post-edit';
import { isApiMode } from '@shared/api/admin';
import { RecordLoader } from '@shared/ui/record-loader';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';

/** 작성·수정 라우트에서 목록의 검색 조건을 보존한다. */
export default function PostEditorView() {
  const { postId } = useParams();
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
      {item => (
        <EditorContent
          post={item}
          editing={postId !== undefined}
          listUrl={listUrl}
        />
      )}
    </RecordLoader>
  );
}

function EditorContent({
  post,
  editing,
  listUrl,
}: {
  post?: Post;
  editing: boolean;
  listUrl: string;
}) {
  useEffect(() => {
    if (!isApiMode() || !editing) return;
    const heading = document.querySelector('h1');
    if (heading) {
      document.title = heading.textContent + ' · 운영 콘솔';
      heading.focus({ preventScroll: true });
    }
  }, [editing]);
  if (editing && !post) {
    return (
      <div>
        <h1 tabIndex={-1} className="text-2xl font-bold">
          게시글을 찾을 수 없습니다
        </h1>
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
