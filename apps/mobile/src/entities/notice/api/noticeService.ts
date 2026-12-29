import {
  type Notice,
  type NoticeList,
  noticeListPath,
  NoticeListSchema,
  noticePageCount,
  noticePath,
  NoticeSchema,
} from '@frontend-kit/core/notices';

/** 공개 공지 화면에는 검증한 응답이나 복구에 필요한 상태만 전달한다. */
export type NoticeResult<Data> =
  | { status: 'ready'; data: Data }
  | { status: 'unconfigured' | 'not-found' | 'failed' | 'invalid-response' };

function apiOrigin() {
  const value = process.env.EXPO_PUBLIC_NOTICE_API_URL?.trim();
  if (!value || !/^https?:\/\/[^\s/?#@\\]+\/?$/i.test(value)) return;
  try {
    return new URL(value).origin;
  } catch {
    return;
  }
}

/** 공개 API에 인증 정보를 보내지 않고 응답을 검증한다. */
export async function request<Data>(
  path: string,
  signal: AbortSignal,
  parse: (body: unknown) => Data | undefined
): Promise<NoticeResult<Data>> {
  const origin = apiOrigin();
  if (!origin) return { status: 'unconfigured' };
  const response = await fetch(origin + path, {
    credentials: 'omit',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (response.status === 404) return { status: 'not-found' };
  if (!response.ok) return { status: 'failed' };
  try {
    const data = parse(await response.json());
    if (data !== undefined) return { status: 'ready', data };
  } catch {
    return { status: 'invalid-response' };
  }
  return { status: 'invalid-response' };
}

/** 마지막 공지가 삭제되면 서버가 보정한 마지막 페이지를 허용한다. */
export function loadNotices(page: number, signal: AbortSignal) {
  return request<NoticeList>(noticeListPath(page), signal, body => {
    const { data } = NoticeListSchema.safeParse(body);
    return data && data.page === Math.min(page, noticePageCount(data.total))
      ? data
      : undefined;
  });
}

/** 요청한 공지의 본문만 표시한다. */
export function loadNotice(id: string, signal: AbortSignal) {
  return request<Notice>(noticePath(id), signal, body => {
    const { data } = NoticeSchema.safeParse(body);
    return data?.id === id ? data : undefined;
  });
}
