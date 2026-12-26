'use client';

import { useSessionUserId } from '@entities/auth';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';

import { fetchPost } from '../api/postDetailServices';
import type { PostRes } from '../api/types';

/** 상세 데이터와 조회 상태를 화면에 제공한다. */
export default function usePost({
  deleted = false,
  refetchOnReconnect = true,
} = {}) {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);

  const userId = useSessionUserId();
  return useQuery<PostRes | null>({
    queryKey: ['post', { id, userId }],
    queryFn: () => fetchPost({ id }),
    enabled: userId !== undefined && !deleted,
    // 삭제 직후의 빈 캐시만 제외한다. 다음 방문의 조회가 실패했다면 재시도한다.
    refetchOnReconnect: query =>
      refetchOnReconnect &&
      (query.state.status === 'error' || query.state.data !== null),
  });
}
