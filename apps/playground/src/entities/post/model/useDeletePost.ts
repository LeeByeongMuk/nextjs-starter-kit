'use client';

import { toast } from '@frontend-kit/ui';
import { useMutation, useMutationState } from '@tanstack/react-query';
import { useState } from 'react';

import { fetchDeletePost } from '../api/postDeleteServices';
import { invalidatePostQueries } from './invalidatePostQueries';

const deleteKey = (id: number) => ['deletePost', id];

/** 이 글을 연 뒤 완료된 삭제만 기억한다. 세션 변경이나 캐시 정리로 지우지 않는다. */
export function useDeletedDuringVisit(id: number) {
  const completed = useMutationState({
    filters: { mutationKey: deleteKey(id), status: 'success' },
    select: mutation => mutation.mutationId,
  });
  const [previous] = useState(() => new Set(completed));
  const [deleted, setDeleted] = useState(false);
  if (!deleted && completed.some(key => !previous.has(key))) setDeleted(true);
  return deleted;
}

/** 게시글을 삭제하고 완료를 알린다. */
export default function useDeletePost(id: number) {
  const mutationKey = deleteKey(id);
  const pending = useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: mutation => (mutation.state.isPaused ? 'paused' : 'sending'),
  });
  const { mutate, isPending, isSuccess } = useMutation({
    mutationKey,
    mutationFn: fetchDeletePost,
    meta: { errorMessage: '게시글을 삭제하지 못했습니다.' },
    onSuccess: (_res, { id }, _result, { client }) => {
      invalidatePostQueries(client, id, { deleted: true });
      toast.success('게시글을 삭제했습니다.');
    },
  });
  // 재진입한 화면의 새 관찰자는 이전 화면에서 시작한 삭제 요청을 소유하지 않는다.
  return {
    mutate,
    isDeleteDisabled: isPending || isSuccess,
    deletingElsewhere: !isPending && pending.length > 0,
    deleteProgress: pending[0],
  };
}
