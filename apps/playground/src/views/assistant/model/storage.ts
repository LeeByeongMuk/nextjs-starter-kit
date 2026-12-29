import { z } from 'zod';

import { DraftFormSchema } from './form';

const STORAGE_KEY = 'frontend-kit:assistant:approved';
const changes = new EventTarget();
const SavedDraftSchema = z.strictObject({
  id: z.uuid(),
  draft: DraftFormSchema,
});

/** 승인 요청 식별자로 보관본을 구별한다. */
export type SavedDraft = z.infer<typeof SavedDraftSchema>;

/** 서버 렌더링에서 탭 자료를 읽지 않도록 스냅샷을 분리한다. */
export function getSnapshot() {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** 같은 문서의 sessionStorage 변경에는 브라우저가 storage 이벤트를 보내지 않는다. */
export function subscribe(notify: () => void) {
  changes.addEventListener('save', notify);
  return () => changes.removeEventListener('save', notify);
}

/** 손상된 자료는 화면에 표시하거나 덮어쓰지 않는다. */
export function readDrafts(snapshot: string | null) {
  try {
    return z.array(SavedDraftSchema).parse(JSON.parse(snapshot ?? '[]'));
  } catch {
    return null;
  }
}

/** 탭을 닫으면 사라지는 승인본만 보관한다. */
export function saveDraft(entry: SavedDraft) {
  const saved = readDrafts(sessionStorage.getItem(STORAGE_KEY));
  if (!saved) throw new Error('보관한 초안을 읽을 수 없습니다.');
  if (saved.some(item => item.id === entry.id)) return;
  const next = [SavedDraftSchema.parse(entry), ...saved];
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  changes.dispatchEvent(new Event('save'));
}
