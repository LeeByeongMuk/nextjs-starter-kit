import {
  type Notice,
  NoticeIdSchema,
  noticePageCount,
  NoticePageSchema,
} from '@frontend-kit/core/notices';
import { ApiError } from '@shared/lib/api';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { fetchNotice, fetchNotices, hasNoticeApi } from '../api/notices';
import RetryNotice from './RetryNotice';

interface ListProps {
  searchParams: Promise<{ page?: string | string[] }>;
}

interface DetailProps extends ListProps {
  params: Promise<{ id: string }>;
}

const date = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function pageNumber(value: string | string[] | undefined) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return 1;
  const page = NoticePageSchema.safeParse(Number(value));
  return page.success ? page.data : 1;
}

function noticeUrl(page: number, id?: string) {
  const path = id ? `/notices/${id}` : '/notices';
  return page === 1 ? path : `${path}?page=${page}`;
}

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
    >
      <path
        d={back ? 'M16 10H4m5-5-5 5 5 5' : 'M4 10h12m-5-5 5 5-5 5'}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 시작 화면의 미리보기와 독립적으로 공지 목록을 연다. */
export function NoticeLink() {
  return (
    <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4">
      <Link
        className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold text-accent underline-offset-4 hover:text-accent-hover hover:underline focus-visible:text-accent-hover focus-visible:underline [&_svg]:shrink-0"
        href="/notices"
        prefetch={false}
      >
        공지사항 <Arrow />
      </Link>
      <Link
        className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold text-accent underline-offset-4 hover:text-accent-hover hover:underline focus-visible:text-accent-hover focus-visible:underline [&_svg]:shrink-0"
        href="/board"
        prefetch={false}
      >
        공지 홈 <Arrow />
      </Link>
    </div>
  );
}

function BackLink({ page }: { page?: number }) {
  return (
    <Link
      className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold text-accent underline-offset-4 hover:text-accent-hover hover:underline focus-visible:text-accent-hover focus-visible:underline [&_svg]:shrink-0"
      href={page ? noticeUrl(page) : '/'}
      prefetch={false}
    >
      <Arrow back />
      {page ? '목록으로 돌아가기' : '시작 화면'}
    </Link>
  );
}

function SetupGuide() {
  return (
    <section>
      <BackLink />
      <div className="my-6 [&_p]:mt-3 [&_p]:text-muted">
        <h1 className="text-3xl leading-[1.35] font-semibold tracking-tight text-balance sm:text-4xl">
          공지사항 연결이 필요합니다.
        </h1>
        <p>서버에 공지 API 주소를 설정한 뒤 이 화면을 다시 열어 주세요.</p>
      </div>
    </section>
  );
}

function Failure({ page }: { page?: number }) {
  return (
    <section>
      <BackLink page={page} />
      <div className="my-6 [&_p]:mt-3 [&_p]:text-muted" role="alert">
        <h1 className="text-3xl leading-[1.35] font-semibold tracking-tight text-balance sm:text-4xl">
          공지사항을 불러오지 못했습니다.
        </h1>
        <p>잠시 후 다시 시도해 주세요.</p>
      </div>
      <RetryNotice />
    </section>
  );
}

/** 공개되지 않았거나 없는 공지에서 목록으로 돌아갈 수 있게 한다. */
export function NoticeNotFound() {
  return (
    <section>
      <BackLink page={1} />
      <div className="my-6 [&_p]:mt-3 [&_p]:text-muted">
        <h1 className="text-3xl leading-[1.35] font-semibold tracking-tight text-balance sm:text-4xl">
          공지사항을 찾을 수 없습니다.
        </h1>
        <p>주소가 잘못되었거나 더 이상 공개되지 않는 공지입니다.</p>
      </div>
    </section>
  );
}

function Pagination({ page, total }: { page: number; total: number }) {
  const last = noticePageCount(total);
  if (last === 1) return null;
  return (
    <nav
      className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 [&_span+a]:col-start-3 [&_span+a]:justify-self-end"
      aria-label="공지사항 페이지 이동"
    >
      {page > 1 && (
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold text-accent underline-offset-4 hover:text-accent-hover hover:underline focus-visible:text-accent-hover focus-visible:underline [&_svg]:shrink-0"
          href={noticeUrl(page - 1)}
          prefetch={false}
        >
          <Arrow back /> 이전 페이지
        </Link>
      )}
      <span
        aria-current="page"
        className="col-start-2 row-start-1 max-w-[12ch] text-center text-sm text-muted tabular-nums"
      >
        {page} / {last}
      </span>
      {page < last && (
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold text-accent underline-offset-4 hover:text-accent-hover hover:underline focus-visible:text-accent-hover focus-visible:underline [&_svg]:shrink-0"
          href={noticeUrl(page + 1)}
          prefetch={false}
        >
          다음 페이지 <Arrow />
        </Link>
      )}
    </nav>
  );
}

/** 공개 공지의 제목과 수정일을 표시하고 상세 화면까지 목록 위치를 유지한다. */
export async function NoticeListView({ searchParams }: ListProps) {
  const requested = pageNumber((await searchParams).page);
  if (!hasNoticeApi()) return <SetupGuide />;
  const list = await fetchNotices(requested).catch(() => null);
  if (!list) return <Failure />;

  const { items, page, total } = list;
  return (
    <section>
      <BackLink />
      <header className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-b border-ink pb-6">
        <h1 className="text-3xl leading-[1.35] font-semibold tracking-tight text-balance sm:text-4xl">
          공지사항
        </h1>
        <span className="text-sm text-muted tabular-nums">
          총 {total.toLocaleString('ko-KR')}건
        </span>
      </header>
      {items.length ? (
        <ul className="list-none">
          {items.map(({ id, title, updatedAt }) => (
            <li key={id}>
              <Link
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-line py-4.5 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-x-6 [&_svg]:col-start-2 [&_svg]:row-span-2 [&_svg]:row-start-1 [&_svg]:text-accent sm:[&_svg]:col-start-3 sm:[&_svg]:row-span-1"
                href={noticeUrl(page, id)}
                prefetch={false}
                aria-labelledby={`notice-${id}`}
              >
                <span
                  id={`notice-${id}`}
                  className="leading-relaxed font-semibold underline-offset-4 group-hover:text-accent-hover group-hover:underline group-focus-visible:text-accent-hover group-focus-visible:underline sm:text-[1.0625rem]"
                >
                  {title}
                </span>
                <time
                  dateTime={updatedAt}
                  className="text-sm text-muted tabular-nums"
                >
                  {date.format(new Date(updatedAt))}
                </time>
                <Arrow />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p
          className="border-b border-line py-12 text-center text-muted"
          role="status"
        >
          아직 등록된 공지사항이 없습니다.
        </p>
      )}
      <Pagination page={page} total={total} />
    </section>
  );
}

/** 본문은 HTML이나 마크다운을 해석하지 않고 줄바꿈을 보존한다. */
export async function NoticeDetailView({ params, searchParams }: DetailProps) {
  const id = NoticeIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const page = pageNumber((await searchParams).page);
  if (!hasNoticeApi()) return <SetupGuide />;
  let notice: Notice;
  try {
    notice = await fetchNotice(id.data);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return <Failure page={page} />;
  }

  return (
    <article>
      <BackLink page={page} />
      <header className="mt-6 border-b border-ink pb-6">
        <h1 className="text-3xl leading-[1.35] font-semibold tracking-tight text-balance sm:text-4xl">
          {notice.title}
        </h1>
        <time
          dateTime={notice.updatedAt}
          className="mt-3 block text-sm text-muted tabular-nums"
        >
          {date.format(new Date(notice.updatedAt))} 수정
        </time>
      </header>
      <p className="mt-8 max-w-[72ch] leading-[1.9] whitespace-pre-wrap sm:text-[1.0625rem]">
        {notice.body}
      </p>
    </article>
  );
}
