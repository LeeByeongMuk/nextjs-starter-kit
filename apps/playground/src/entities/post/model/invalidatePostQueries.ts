import type { QueryClient } from '@tanstack/react-query';

/** 모든 계정의 게시글 목록과 변경한 글의 상세 캐시를 무효화한다. */
export function invalidatePostQueries(
  client: QueryClient,
  id: number,
  { deleted = false } = {}
) {
  void client.invalidateQueries({
    queryKey: ['posts'],
    // 편집용 조회도 'posts'를 쓰지만 방문마다 별도의 편집 기준을 유지한다.
    predicate: ({ queryKey: [, params] }) =>
      !Object.hasOwn(params ?? {}, 'visit'),
  });
  void client.invalidateQueries({
    queryKey: ['post', { id }],
    refetchType: deleted ? 'none' : 'active',
  });
}
