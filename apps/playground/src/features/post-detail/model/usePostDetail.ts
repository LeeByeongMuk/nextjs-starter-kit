'use client';

import { useSessionUserId } from '@entities/auth';
import { useDeletePost } from '@entities/post';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';

import usePost from './usePost';

/** 상세 데이터와 돌아가기, 확인 후 삭제 동작을 화면에 제공한다. */
export default function usePostDetail(deleted: boolean) {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const userId = useSessionUserId();

  const { mutate, isDeleteDisabled, deletingElsewhere, deleteProgress } =
    useDeletePost(id);
  // 재연결하면 대기하던 삭제가 먼저 끝난다. 이어서 다시 조회하면 화면을 옮기기 전에 오류가 보인다.
  const {
    data: response,
    isError,
    isPending: isPostPending,
    isPaused,
    isFetching,
  } = usePost({
    deleted,
    refetchOnReconnect: !isDeleteDisabled,
  });
  const deleteStarted = useRef(false);
  const [deleteTarget, setDeleteTarget] = useState<number>();
  const waiting = userId === undefined || deletingElsewhere;
  const data = deleted ? null : response;
  const post = waiting ? undefined : data?.data;
  const canEdit = !!userId && !isError && !isPaused && !!post?.is_editable;
  const isDeleteConfirmOpen = deleteTarget === id && canEdit;
  if (deleteTarget !== undefined && !isDeleteConfirmOpen) {
    setDeleteTarget(undefined);
  }

  const handleRedirectBack = useCallback(() => {
    router.back();
  }, [router]);

  const handleDeletePost = useCallback(() => {
    if (canEdit && !deleteStarted.current) setDeleteTarget(id);
  }, [canEdit, id]);

  const handleCancelDeletePost = useCallback(() => {
    setDeleteTarget(undefined);
  }, []);

  const handleConfirmDeletePost = useCallback(() => {
    if (!isDeleteConfirmOpen || !userId || deleteStarted.current) return;

    deleteStarted.current = true;
    setDeleteTarget(undefined);
    mutate(
      { id, user_id: userId },
      {
        onSuccess: () => router.push('/'),
        onError: () => {
          deleteStarted.current = false;
        },
      }
    );
  }, [id, isDeleteConfirmOpen, mutate, router, userId]);

  return {
    id,
    post,
    isError:
      !waiting &&
      (isError ||
        (data === null && !isDeleteDisabled && !isFetching && !isPaused)),
    isLoading: waiting || isPostPending || isPaused,
    isOffline: isPaused,
    deleteProgress: userId ? deleteProgress : undefined,
    isFetching,
    canEdit,
    isDeleteDisabled,
    isDeleteConfirmOpen,
    handleRedirectBack,
    handleDeletePost,
    handleCancelDeletePost,
    handleConfirmDeletePost,
  };
}
