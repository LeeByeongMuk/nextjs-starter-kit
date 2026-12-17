'use client';

import { toast } from '@shared/ui/toast';
import { useMutation } from '@tanstack/react-query';

import { fetchUpdatePost } from '../api/postUpdateServices';
import { UpdatePostReq } from '../api/types';

/** 게시글을 수정하고 완료를 알린다. */
export default function useUpdatePost() {
  return useMutation({
    mutationFn: (req: UpdatePostReq) => fetchUpdatePost(req),
    meta: { errorMessage: '게시글을 수정하지 못했습니다.' },
    onSuccess: () => {
      toast.success('게시글을 수정했습니다.');
    },
  });
}
