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
  const detail = { queryKey: ['post', { id }] };
  if (deleted) {
    // 상세 화면을 다시 열었을 때 진행 중인 조회가 삭제 전 본문을 되살리지 않도록 한다.
    void client.cancelQueries(detail);
    client.setQueriesData(detail, () => null);
  }
  void client.invalidateQueries({
    ...detail,
    refetchType: deleted ? 'none' : 'active',
  });
}
