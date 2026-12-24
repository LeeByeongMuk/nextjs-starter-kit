'use client';

import { toast } from '@frontend-kit/ui';
import { useIsMutating, useMutation } from '@tanstack/react-query';

import { fetchDeletePost } from '../api/postDeleteServices';
import { invalidatePostQueries } from './invalidatePostQueries';

/** 게시글을 삭제하고 완료를 알린다. */
export default function useDeletePost(id: number) {
  const mutationKey = ['deletePost', id];
  const pendingCount = useIsMutating({ mutationKey });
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
    isPending,
    isSuccess,
    deletingElsewhere: !isPending && pendingCount > 0,
  };
}
