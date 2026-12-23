import type { ZodType } from 'zod';

declare const __ADMIN_PACKAGE_NAME__: string;

function storageKey(key: string) {
  return `frontend-kit.${__ADMIN_PACKAGE_NAME__}.v1.${key}`;
}

/** 손상된 데이터 자체가 오류 화면이나 로그에 노출되지 않게 한다. */
export class CollectionReadError extends Error {}

/** 처음 방문했을 때에만 예제 목록을 사용한다. */
export function readCollection<T>(
  key: string,
  schema: ZodType<T[]>,
  defaults: T[]
): T[] {
  try {
    const value = localStorage.getItem(storageKey(key));
    return value === null ? defaults : schema.parse(JSON.parse(value));
  } catch {
    throw new CollectionReadError('브라우저의 저장 데이터를 읽을 수 없습니다.');
  }
}

/** 저장 실패 시 호출한 화면이 현재 입력을 유지하고 재시도할 수 있게 한다. */
export function saveCollection<T>(key: string, items: T[]) {
  localStorage.setItem(storageKey(key), JSON.stringify(items));
}

/** 같은 출처의 다른 앱과 사용자가 저장한 값은 남긴다. */
export function removeCollection(key: string) {
  localStorage.removeItem(storageKey(key));
}
