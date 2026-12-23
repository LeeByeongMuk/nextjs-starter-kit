'use client';

import { useSessionUserId } from '@entities/auth';
import { useQuery } from '@tanstack/react-query';

import { fetchPosts } from '../api/postsServices';
import { PostsReq } from '../api/types';

interface Props {
  searchFilters: PostsReq;
}

/** 검색 조건에 맞는 목록 데이터와 조회 상태를 화면에 제공한다. */
export default function usePostList({ searchFilters }: Props) {
  const userId = useSessionUserId();
  return useQuery({
    queryKey: ['posts', { ...searchFilters, userId }],
    queryFn: () => fetchPosts(searchFilters),
    enabled: userId !== undefined,
  });
}
