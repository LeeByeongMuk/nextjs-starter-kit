'use client';

import {
  type BlockProps,
  type BoardFeed,
  boardSpec,
} from '@frontend-kit/core/board';
import type { NoticeSummary } from '@frontend-kit/core/notices';
import type { Spec } from '@json-render/core';
import {
  type ComponentRegistry,
  type ComponentRenderProps,
  JSONUIProvider,
  Renderer,
} from '@json-render/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useTransition } from 'react';

const date = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function Board({ element, children }: ComponentRenderProps<{ title: string }>) {
  return (
    <article className="grid min-w-0 gap-9 wrap-anywhere break-keep">
      <h1 className="text-[2rem] leading-tight font-bold tracking-tight sm:text-[2.5rem]">
        {element.props.title}
      </h1>
      {children}
    </article>
  );
}

function Message({
  element,
}: ComponentRenderProps<BlockProps<'banner'> | BlockProps<'text'>>) {
  const block = element.props;
  const accent = block.kind === 'banner' && block.tone === 'accent';
  return (
    <section className={accent ? 'rounded-xl bg-accent-soft p-6' : 'py-1'}>
      <h2 className="text-xl leading-snug font-bold tracking-tight text-ink">
        {block.heading}
      </h2>
      <p className="mt-2 leading-[1.9] whitespace-pre-wrap text-ink">
        {block.body}
      </p>
    </section>
  );
}

function Notices({
  element,
}: ComponentRenderProps<BlockProps<'notices'> & { items: NoticeSummary[] }>) {
  const prefix = useId();
  const { heading, items } = element.props;
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold tracking-tight">{heading}</h2>
      {items.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {items.map(item => (
            <li
              key={item.id}
              className="relative flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
            >
              <Link
                aria-describedby={`${prefix}-${item.id}`}
                href={`/notices/${item.id}`}
                prefetch={false}
                className="leading-relaxed font-semibold text-ink underline-offset-4 after:absolute after:inset-0 hover:text-accent hover:underline focus-visible:underline"
              >
                {item.title}
              </Link>
              <time
                id={`${prefix}-${item.id}`}
                dateTime={item.updatedAt}
                className="shrink-0 text-sm whitespace-nowrap text-muted tabular-nums"
              >
                {date.format(new Date(item.updatedAt))}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-y border-line py-6 text-muted">
          아직 공개된 공지가 없습니다.
        </p>
      )}
    </section>
  );
}

function Destination({ element }: ComponentRenderProps<BlockProps<'link'>>) {
  const { destination, label } = element.props;
  return (
    <Link
      href={destination === 'home' ? '/' : '/notices'}
      prefetch={false}
      className="inline-flex min-h-12 max-w-full items-center justify-self-start rounded bg-accent px-5 py-2 font-semibold text-inverse hover:bg-accent-hover"
    >
      {label}
    </Link>
  );
}

const registry = {
  board: Board,
  banner: Message,
  text: Message,
  notices: Notices,
  link: Destination,
} satisfies ComponentRegistry;

interface BoardContentProps {
  feed?: BoardFeed;
  preview?: boolean;
}

/** 새로고침 중에도 현재 공지를 읽을 수 있게 유지한다. */
export default function BoardContent({ feed, preview }: BoardContentProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const spec: Spec | null = feed ? boardSpec(feed) : null;
  return (
    <div aria-busy={pending}>
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center font-semibold text-accent underline-offset-4 hover:underline"
        >
          시작 화면
        </Link>
        {!preview && (
          <button
            type="button"
            disabled={pending}
            onClick={() => start(() => router.refresh())}
            className="min-h-11 font-semibold text-accent underline-offset-4 hover:underline disabled:text-muted"
          >
            {pending ? '불러오는 중…' : feed ? '새로고침' : '다시 시도'}
          </button>
        )}
      </div>
      {preview && (
        <p role="status" className="mb-5 leading-relaxed text-muted">
          기본 구성 미리보기입니다. 공지 서버를 연결하면 게시된 내용이
          표시됩니다.
        </p>
      )}
      {spec ? (
        <JSONUIProvider registry={registry}>
          <Renderer spec={spec} registry={registry} />
        </JSONUIProvider>
      ) : (
        <section role="alert">
          <h1 className="text-2xl font-bold">공지 홈을 불러오지 못했습니다</h1>
          <p className="mt-3 leading-relaxed text-muted">
            잠시 후 다시 시도하거나 공지 목록을 확인해 주세요.
          </p>
          <Link
            href="/notices"
            className="mt-4 inline-flex min-h-11 items-center text-accent underline"
          >
            공지 목록
          </Link>
        </section>
      )}
    </div>
  );
}
