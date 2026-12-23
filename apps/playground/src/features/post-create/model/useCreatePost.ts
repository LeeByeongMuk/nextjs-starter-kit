'use client';

import { invalidatePostQueries } from '@entities/post';
import { toast } from '@frontend-kit/ui';
import { useMutation } from '@tanstack/react-query';

import { fetchCreatePost } from '../api/postCreateServices';
import { CreatePostReq } from '../api/types';

/** 게시글을 등록하고 완료를 알린다. */
export default function useCreatePost() {
  return useMutation({
    mutationFn: (req: CreatePostReq) => fetchCreatePost(req),
    meta: { errorMessage: '게시글을 등록하지 못했습니다.' },
    onSuccess: (res, _req, _result, { client }) => {
      invalidatePostQueries(client, res.data.id);
      toast.success('게시글을 등록했습니다.');
    },
  });
}
