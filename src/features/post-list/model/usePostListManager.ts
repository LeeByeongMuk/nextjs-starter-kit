'use client';

import { useEffect } from 'react';

import usePostList from './usePostList';
import useSearchFilters from './useSearchFilters';

/** URL 필터로 게시글 목록을 조회하고 필터 변경 함수를 함께 제공한다 */
export default function usePostListManager() {
  const { searchFilters, setSearchFilters } = useSearchFilters();

  const { data, isPending, isFetching, isPaused, isError } = usePostList({
    searchFilters,
  });
  const lastPage = Math.max(1, data?.meta.last_page ?? searchFilters.page);
  const isPageOutOfRange =
    !isError && !isFetching && !isPaused && searchFilters.page > lastPage;

  useEffect(() => {
    if (!isPageOutOfRange) return;
    // 응답을 기다리는 사이 사용자가 선택한 새 필터를 이전 응답으로 덮어쓰지 않는다.
    setSearchFilters(current =>
      current === searchFilters ? { ...current, page: lastPage } : current
    );
  }, [isPageOutOfRange, lastPage, searchFilters, setSearchFilters]);

  return {
    searchFilters,
    setSearchFilters,
    posts: data?.data ?? [],
    meta: data?.meta,
    isLoading: isPending || isFetching || isPageOutOfRange,
    isOffline: isPending && isPaused,
    isError,
  };
}
