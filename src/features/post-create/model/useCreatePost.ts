'use client';

import { toast } from '@shared/ui/toast';
import { useMutation } from '@tanstack/react-query';

import { fetchCreatePost } from '../api/postCreateServices';
import { CreatePostReq } from '../api/types';

/** 게시글을 등록하고 완료를 알린다. */
export default function useCreatePost() {
  return useMutation({
    mutationFn: (req: CreatePostReq) => fetchCreatePost(req),
    meta: { errorMessage: '게시글을 등록하지 못했습니다.' },
    onSuccess: () => {
      toast.success('게시글을 등록했습니다.');
    },
  });
}
