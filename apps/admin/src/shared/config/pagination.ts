/** 관리자 목록 한 페이지의 행 수 */
export const PAGE_SIZE = 8;

/** 서버 검색에 허용하는 최대 입력 길이 */
export const MAX_SEARCH_LENGTH = 200;

/** 비어 있는 목록도 첫 페이지에서 조회한다. */
export function pageCount(total: number) {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

/** 마지막 페이지의 남은 행까지 포함해 응답이 한 페이지를 채웠는지 검사한다. */
export function hasPageSize(total: number, page: number, size: number) {
  const offset = (page - 1) * PAGE_SIZE;
  return (
    Number.isSafeInteger(total) &&
    total >= 0 &&
    Number.isSafeInteger(page) &&
    page >= 1 &&
    page <= pageCount(total) &&
    size === Math.min(PAGE_SIZE, total - offset)
  );
}
