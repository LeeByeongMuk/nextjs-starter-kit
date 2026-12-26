import { isApiMode } from '@shared/api/admin';
import { useEffect, useReducer, useState } from 'react';

/** 로컬 변경은 즉시 교체하고 서버 변경은 현재 조건으로 다시 조회한다. */
export function useCollection<Item>(
  readLocal: () => Item[],
  subscribe: (refresh: () => void) => () => void
) {
  const [items, setItems] = useState<Item[]>(() =>
    isApiMode() ? [] : readLocal()
  );
  const [refreshKey, refresh] = useReducer((key: number) => key + 1, 0);

  useEffect(() => {
    if (isApiMode()) return subscribe(refresh);
  }, [subscribe]);

  function update(next?: Item[]) {
    if (next) setItems(next);
  }

  return { items, refreshKey, update };
}
