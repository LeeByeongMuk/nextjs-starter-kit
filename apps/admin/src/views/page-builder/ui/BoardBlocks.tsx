import {
  NOTICE_PAGE_SIZE,
  type NoticeSummary,
} from '@frontend-kit/core/notices';
import { Input, ValidationError } from '@frontend-kit/ui';
import type { CustomField } from '@puckeditor/core';
import { ArrowRight } from 'lucide-react';
import { createContext, useContext } from 'react';

import type { BoardConfig } from '../lib/editorData';

/** 공지 내용은 편집 데이터에 복사하지 않고 미리보기에만 전달한다. */
export const BoardNotices = createContext<NoticeSummary[]>([]);

function textField(
  label: string,
  limit: number,
  multiline = false
): CustomField<string> {
  return {
    type: 'custom',
    render: ({ id, name, value, onChange }) => {
      const error = !value.trim()
        ? '필수 입력 항목입니다.'
        : value.trim().length > limit
          ? `${limit}자 이내로 입력하세요.`
          : '';
      const props = {
        id,
        name,
        value,
        autoComplete: 'off',
        'aria-invalid': !!error,
        'aria-describedby': error ? id + '-error' : undefined,
      };
      return (
        <div className="mt-4">
          <label htmlFor={id} className="mb-1 block text-sm font-semibold">
            {label}
          </label>
          {multiline ? (
            <textarea
              {...props}
              rows={4}
              className="block w-full resize-y rounded border border-line bg-surface px-3 py-2 text-base text-ink"
              onChange={event => onChange(event.target.value)}
            />
          ) : (
            <Input
              {...props}
              onChange={event => onChange(event.target.value)}
            />
          )}
          <ValidationError
            id={id + '-error'}
            isError={!!error}
            message={error}
          />
        </div>
      );
    },
  };
}

function choiceField<Value extends string | number>(
  label: string,
  options: [Value, string][]
): CustomField<Value> {
  return {
    type: 'custom',
    render: ({ id, name, value, onChange }) => (
      <div className="mt-4">
        <label htmlFor={id} className="block text-sm font-semibold">
          {label}
        </label>
        <select
          id={id}
          name={name}
          autoComplete="off"
          className="mt-1 block min-h-12 w-full rounded border border-line bg-surface text-base font-normal text-ink"
          value={value}
          onChange={event => onChange(options[event.target.selectedIndex][0])}
        >
          {options.map(([key, title]) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
        </select>
      </div>
    ),
  };
}

const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });
const heading = textField('제목', 80);
const body = textField('본문', 600, true);

function NoticeList({ count }: { count: number }) {
  const notices = useContext(BoardNotices);
  if (!notices.length)
    return <p className="text-muted">공개된 공지가 없습니다.</p>;
  return (
    <ul className="divide-y divide-line">
      {notices.slice(0, count).map(notice => (
        <li
          className="flex flex-wrap items-baseline justify-between gap-x-4 py-3"
          key={notice.id}
        >
          <span className="min-w-0 font-medium">{notice.title}</span>
          <time
            className="text-sm text-muted tabular-nums"
            dateTime={notice.updatedAt}
          >
            {dateFormat.format(new Date(notice.updatedAt))}
          </time>
        </li>
      ))}
    </ul>
  );
}

/** 허용한 필드로만 구성하며 편집 중에는 실제 경로로 이동하지 않는다. */
export const boardConfig: BoardConfig = {
  root: {
    fields: { title: textField('페이지 제목', 80) },
    render: ({ title, children }) => (
      <div className="@container px-4 py-5 wrap-anywhere [&_h2]:text-balance [&_h3]:text-balance">
        <h2 className="mb-4 text-2xl font-bold">{title || '페이지 제목'}</h2>
        {children}
      </div>
    ),
  },
  components: {
    banner: {
      label: '배너',
      defaultProps: {
        heading: '새 소식',
        body: '서비스 변경 사항을 확인하세요.',
        tone: 'accent',
      },
      fields: {
        heading,
        body,
        tone: choiceField('배경', [
          ['accent', '강조'],
          ['plain', '기본'],
        ]),
      },
      render: ({ heading, body, tone }) => (
        <div className="py-3">
          <div
            className={`rounded p-5 @md:p-7 ${tone === 'accent' ? 'bg-accent-soft' : 'bg-paper'}`}
          >
            <h3 className="text-xl font-bold">{heading}</h3>
            <p className="mt-2 leading-[1.9] whitespace-pre-wrap">{body}</p>
          </div>
        </div>
      ),
    },
    notices: {
      label: '공지 목록',
      defaultProps: { heading: '최근 공지', count: 4 },
      fields: {
        heading,
        count: choiceField(
          '표시할 공지 수',
          Array.from({ length: NOTICE_PAGE_SIZE }, (_, index) => [
            index + 1,
            `${index + 1}개`,
          ])
        ),
      },
      render: ({ heading, count }) => (
        <div className="py-3">
          <h3 className="mb-2 text-lg font-bold">{heading}</h3>
          <NoticeList count={count} />
        </div>
      ),
    },
    text: {
      label: '본문',
      defaultProps: {
        heading: '이용 안내',
        body: '이용에 필요한 내용을 안내합니다.',
      },
      fields: { heading, body },
      render: ({ heading, body }) => (
        <div className="py-3">
          <h3 className="text-lg font-bold">{heading}</h3>
          <p className="mt-2 leading-[1.9] whitespace-pre-wrap">{body}</p>
        </div>
      ),
    },
    link: {
      label: '링크',
      defaultProps: { label: '모든 공지 보기', destination: 'notices' },
      fields: {
        label: textField('링크 문구', 48),
        destination: choiceField('이동할 화면', [
          ['notices', '공지 목록'],
          ['home', '홈'],
        ]),
      },
      render: ({ label, destination }) => (
        <div className="flex min-h-11 items-center gap-2 font-semibold text-accent">
          <span>{label}</span>
          <ArrowRight aria-hidden className="shrink-0" size={18} />
          <span className="sr-only">
            {destination === 'home' ? '홈' : '공지 목록'}으로 이동
          </span>
        </div>
      ),
    },
  },
};
