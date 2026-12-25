'use client';

import { useSessionUserId } from '@entities/auth';
import { useDeletedDuringVisit } from '@entities/post';
import {
  PostDetail,
  PostDetailActions,
  usePostDetail,
} from '@features/post-detail';
import { ConfirmDialog } from '@frontend-kit/ui';
import Link from 'next/link';
import { useParams } from 'next/navigation';

/** 조회 오류와 로딩을 분리한 읽기 화면이다. */
export default function PostDetailView() {
  const { id } = useParams<{ id: string }>();
  return <PostVisit key={id} id={Number(id)} />;
}

function PostVisit({ id }: { id: number }) {
  const userId = useSessionUserId();
  const deleted = useDeletedDuringVisit(id);
  return (
    <PostDetailContent key={JSON.stringify({ userId })} deleted={deleted} />
  );
}

function PostDetailContent({ deleted }: { deleted: boolean }) {
  const {
    id,
    post,
    isError,
    isOffline,
    deleteProgress,
    isLoading,
    isFetching,
    canEdit,
    isDeleteDisabled,
    isDeleteConfirmOpen,
    handleRedirectBack,
    handleDeletePost,
    handleCancelDeletePost,
    handleConfirmDeletePost,
  } = usePostDetail(deleted);

  if (isError)
    return (
      <section className="mx-auto max-w-[760px]">
        <h1 className="text-3xl font-bold">게시글을 불러오지 못했습니다.</h1>
        <p role="alert" className="mt-5 text-muted">
          글이 없거나 일시적인 오류가 발생했습니다.
        </p>
        <Link
          href="/post"
          className="mt-6 inline-flex min-h-11 items-center text-accent underline underline-offset-4"
        >
          게시판으로 돌아가기
        </Link>
      </section>
    );

  return (
    <section className="mx-auto w-full max-w-[760px]">
      <Link
        href="/post"
        className="mb-7 inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-accent"
      >
        <span aria-hidden="true">←</span> 게시판
      </Link>
      {deleteProgress ? (
        <p role="status">
          {deleteProgress === 'paused'
            ? '연결되면 게시글 삭제를 요청합니다.'
            : '게시글을 삭제하는 중입니다.'}
        </p>
      ) : isOffline ? (
        <p role="status">네트워크에 연결되면 게시글을 불러옵니다.</p>
      ) : null}
      {!isOffline && (
        <PostDetail post={post} isLoading={isFetching || isLoading} />
      )}

      {!isFetching && !isLoading && (
        <PostDetailActions
          id={id}
          isEditable={canEdit}
          isDeleteDisabled={isDeleteDisabled}
          handleRedirectBack={handleRedirectBack}
          handleDeletePost={handleDeletePost}
        />
      )}
      <ConfirmDialog
        open={isDeleteConfirmOpen}
        title="이 게시글을 삭제할까요?"
        confirmLabel="삭제"
        onConfirm={handleConfirmDeletePost}
        onCancel={handleCancelDeletePost}
      />
    </section>
  );
}
