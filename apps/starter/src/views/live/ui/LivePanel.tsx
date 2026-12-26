'use client';

import { Button } from '@frontend-kit/ui';
import Link from 'next/link';
import { useState } from 'react';

import type { PreferencesDefinition } from '../model/form';
import { useLiveNotices } from '../model/useLiveNotices';
import PreferencesForm from './PreferencesForm';

interface LivePanelProps {
  source: 'api' | 'sample' | 'off' | 'invalid';
  definition: PreferencesDefinition | 'off' | 'invalid';
}

const date = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function Feed({ keyword }: { keyword: string }) {
  const { status, items, toggle, stopped } = useLiveNotices();
  const visible = items.filter(item =>
    item.title.toLowerCase().includes(keyword.toLowerCase())
  );
  const messages = {
    connecting: '공지 서버에 연결 중…',
    connected: keyword
      ? `수신 중 · ‘${keyword}’ 포함 ${visible.length}건`
      : `수신 중 · 전체 ${visible.length}건`,
    paused: '수신을 잠시 멈췄습니다.',
    retrying: '공지를 받지 못해 다시 시도 중입니다.',
    closed: '연결이 끊겼습니다. 다시 연결해 주세요.',
  };

  return (
    <section aria-label="최근 공지" className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink pb-3">
        <p
          role={status === 'closed' ? 'alert' : 'status'}
          className="text-sm font-semibold"
        >
          {messages[status]}
        </p>
        <Button variant="secondary" onClick={toggle}>
          {stopped ? '다시 연결' : '수신 멈추기'}
        </Button>
      </div>
      <div aria-live="polite" className="min-h-36">
        {status === 'connected' && !visible.length && (
          <p className="py-6 text-muted">
            {keyword
              ? '조건에 맞는 공지가 없습니다. 다른 단어를 입력해 보세요.'
              : '새 공지가 올라오면 여기에 표시됩니다.'}
          </p>
        )}
        <ul>
          {visible.map(item => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line py-5"
            >
              <span className="font-semibold">{item.title}</span>
              <time
                dateTime={item.updatedAt}
                className="text-sm text-muted tabular-nums"
              >
                {date.format(new Date(item.updatedAt))}
              </time>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** 이번 탭에 저장한 단어로 수신한 공지를 걸러 보여 준다. */
export default function LivePanel({ source, definition }: LivePanelProps) {
  const [keyword, setKeyword] = useState('');

  return (
    <>
      <Link
        href="/"
        prefetch={false}
        className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold text-accent underline-offset-4 hover:text-accent-hover hover:underline focus-visible:text-accent-hover focus-visible:underline"
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 20 20"
          fill="none"
        >
          <path
            d="M16 10H4m5-5-5 5 5 5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        시작 화면
      </Link>
      <h1 className="mt-6 text-3xl leading-[1.35] font-semibold tracking-tight sm:text-4xl">
        공지 알림
      </h1>
      <p
        className="mt-3 text-muted"
        role={source === 'invalid' ? 'alert' : undefined}
      >
        {
          {
            sample: '예시 공지 두 건이 5초 간격으로 도착합니다.',
            api: '공개 공지의 첫 페이지를 5초마다 확인합니다.',
            off: '현재 공지 수신 기능이 꺼져 있습니다.',
            invalid:
              '공지 수신 설정을 확인해 주세요. 서버에 연결할 수 없습니다.',
          }[source]
        }
      </p>
      {(source === 'api' || source === 'sample') && <Feed keyword={keyword} />}
      <section aria-labelledby="preferences-heading" className="mt-9">
        <h2 id="preferences-heading" className="text-xl font-semibold">
          수신 설정
        </h2>
        {typeof definition === 'string' ? (
          <p
            className="mt-2 text-sm text-muted"
            role={definition === 'invalid' ? 'alert' : undefined}
          >
            {definition === 'off'
              ? '현재 수신 설정 기능이 꺼져 있습니다.'
              : '설정 양식을 불러올 수 없습니다. 서버 설정을 확인해 주세요.'}
          </p>
        ) : (
          <PreferencesForm definition={definition} onApply={setKeyword} />
        )}
      </section>
    </>
  );
}
