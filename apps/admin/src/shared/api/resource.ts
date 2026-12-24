import { PAGE_SIZE } from '@shared/config/pagination';
import { z } from 'zod';

import { AdminApiError, requestAdmin } from './admin';

const VersionSchema = z.object({ version: z.string().min(1) });
const IdSchema = z.string().regex(/^[a-zA-Z0-9_-]+$/);

/** 목록과 상세 응답을 검증하고 마지막으로 읽은 버전으로만 변경을 요청한다. */
export function createResource<Item extends { id: string }, Fields>(
  path: string,
  record: z.ZodType<Item>,
  fields: z.ZodType<Fields>
) {
  const listeners = new Set<() => void>();
  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  const ItemResSchema = record.and(VersionSchema);
  const PageResSchema = z.object({
    items: z.array(ItemResSchema).max(PAGE_SIZE),
    total: z.int().nonnegative(),
    page: z.int().positive(),
    revision: z.string().min(1),
  });

  async function list(params: URLSearchParams, signal: AbortSignal) {
    const data = await requestAdmin(`${path}?${params}`, { signal });
    const page = PageResSchema.parse(data);
    const offset = (page.page - 1) * PAGE_SIZE;
    if (
      page.page > Math.max(1, Math.ceil(page.total / PAGE_SIZE)) ||
      page.items.length !== Math.min(PAGE_SIZE, page.total - offset) ||
      new Set(page.items.map(item => item.id)).size !== page.items.length
    )
      throw new Error('목록과 페이지 정보가 일치하지 않습니다.');
    return page;
  }

  async function read(id: string, signal: AbortSignal) {
    if (!IdSchema.safeParse(id).success) return;
    try {
      const data = await requestAdmin(`${path}/${id}`, { signal });
      const item = ItemResSchema.parse(data);
      if (item.id !== id) throw new Error('다른 항목이 전달되었습니다.');
      return item;
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 404) return;
      throw error;
    }
  }

  async function save(input: Fields, original?: Item, requestId?: string) {
    const url = original ? `${path}/${IdSchema.parse(original.id)}` : path;
    const body = {
      ...fields.parse(input),
      ...(original ? VersionSchema.parse(original) : { requestId }),
    };
    const data = await requestAdmin(url, {
      method: original ? 'PUT' : 'POST',
      body: JSON.stringify(body),
    });
    const saved = ItemResSchema.parse(data);
    if (original && saved.id !== original.id)
      throw new Error('저장한 항목을 확인할 수 없습니다.');
    listeners.forEach(listener => listener());
    return saved;
  }

  async function remove(original: Item) {
    const data = await requestAdmin(`${path}/${IdSchema.parse(original.id)}`, {
      method: 'DELETE',
      body: JSON.stringify(VersionSchema.parse(original)),
    });
    z.object({ id: z.literal(original.id) }).parse(data);
    listeners.forEach(listener => listener());
  }

  return { list, read, save, remove, subscribe };
}
