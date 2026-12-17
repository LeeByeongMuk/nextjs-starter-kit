'use client';

import { toast } from '@shared/ui/toast';
import { useMutation } from '@tanstack/react-query';

import { fetchDeletePost } from '../api/postDeleteServices';
import { invalidatePostQueries } from './invalidatePostQueries';

/** 게시글을 삭제하고 완료를 알린다. */
export default function useDeletePost() {
  return useMutation({
    mutationFn: fetchDeletePost,
    meta: { errorMessage: '게시글을 삭제하지 못했습니다.' },
    onSuccess: (_res, { id }, _result, { client }) => {
      invalidatePostQueries(client, id, { deleted: true });
      toast.success('게시글을 삭제했습니다.');
    },
  });
}
