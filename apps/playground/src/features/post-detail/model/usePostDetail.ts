'use client';

import { useSessionUserId } from '@entities/auth';
import { useDeletePost } from '@entities/post';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';

import usePost from './usePost';

/** 상세 데이터와 돌아가기, 확인 후 삭제 동작을 화면에 제공한다. */
export default function usePostDetail() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const userId = useSessionUserId();

  const { mutate, isPending, isSuccess } = useDeletePost();
  // 재연결하면 대기하던 삭제가 먼저 끝난다. 이어서 다시 조회하면 화면을 옮기기 전에 오류가 보인다.
  const {
    data,
    isError,
    isPending: isPostPending,
    isPaused,
    isFetching,
  } = usePost({ refetchOnReconnect: !isPending && !isSuccess });
  const deleteStarted = useRef(false);
  const [deleteTarget, setDeleteTarget] = useState<number>();
  const canEdit = !!userId && !isError && !isPaused && !!data?.data.is_editable;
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
    post: data?.data,
    isError:
      isError ||
      (data === null && !isPending && !isSuccess && !isFetching && !isPaused),
    isLoading: isPostPending || isPaused,
    isOffline: isPaused,
    isFetching,
    canEdit,
    isDeleteDisabled: isPending || isSuccess,
    isDeleteConfirmOpen,
    handleRedirectBack,
    handleDeletePost,
    handleCancelDeletePost,
    handleConfirmDeletePost,
  };
}
