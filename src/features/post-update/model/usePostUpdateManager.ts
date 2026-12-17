'use client';

import { useSessionUserId } from '@entities/auth';
import { useParams, useRouter } from 'next/navigation';

import { type UpdatePostResourceRes } from '../api/types';
import { UpdatePostFormOutput } from './form';
import useUpdatePost from './useUpdatePost';
import useUpdatePostForm from './useUpdatePostForm';

/** 편집용 데이터로 폼을 채우고 수정 동작과 저장 상태를 화면에 제공한다. */
export function useUpdatePostManager(post: UpdatePostResourceRes['data']) {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const userId = useSessionUserId();

  const methods = useUpdatePostForm(post);
  const { mutateAsync, isPending } = useUpdatePost();

  const handleUpdatePost = (data: UpdatePostFormOutput) =>
    mutateAsync(
      {
        id,
        user_id: userId ?? '',
        title: data.title,
        type: data.type,
        contents: data.contents,
        is_open: data.isOpen === '1',
      },
      { onSuccess: () => router.push(`/post/${id}`) }
    );

  return {
    methods,
    handleUpdatePost,
    isPending,
  };
}
