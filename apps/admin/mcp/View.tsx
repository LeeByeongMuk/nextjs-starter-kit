import {
  type Notice,
  type NoticeList,
  NoticeListSchema,
  noticePageCount,
  NoticeSchema,
} from '@frontend-kit/core/notices';
import { zodResolver } from '@hookform/resolvers/zod';
import { App } from '@modelcontextprotocol/ext-apps';
import { ArrowLeft, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { useForm } from 'react-hook-form';
import Markdown from 'react-markdown';

import {
  firstPage,
  GetNoticeReqSchema,
  ListNoticesReqSchema,
  type ToolCall,
} from './tools.ts';

const app = new App({ name: 'public-notices', version: '1.0.0' });
const root = createRoot(document.getElementById('root')!);
const date = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeZone: 'Asia/Seoul',
});

function DateLabel({ updatedAt }: { updatedAt: string }) {
  return <time dateTime={updatedAt}>{date.format(new Date(updatedAt))}</time>;
}

interface ListProps {
  list: NoticeList;
  query: string;
  returnId?: string;
}

function NoticeListView({ list, query, returnId }: ListProps) {
  const { page, total, items } = list;
  const pages = noticePageCount(total);
  const { register, handleSubmit } = useForm({
    resolver: zodResolver(ListNoticesReqSchema),
    defaultValues: { query, page: 1 },
  });
  const selected = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (returnId) (selected.current ?? heading.current)?.focus();
  }, [returnId]);
  const go = (page: number) =>
    load({ name: 'list_notices', arguments: { page, query } });
  // 호스트가 폼 전송을 허용하지 않아도 도구 호출로 검색한다.
  const search = handleSubmit(args =>
    load({ name: 'list_notices', arguments: args })
  );
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        공개 공지
      </h1>
      <search aria-label="공지 검색">
        <input
          type="search"
          aria-label="공지 제목"
          autoComplete="off"
          placeholder="제목으로 검색…"
          maxLength={100}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing)
              void search();
          }}
          {...register('query')}
        />
        <button className="primary" type="button" onClick={search}>
          <Search size={18} aria-hidden />
          검색
        </button>
        {query && (
          <button
            type="button"
            aria-label="검색 초기화"
            title="검색 초기화"
            onClick={() => load(firstPage)}
          >
            <RotateCcw size={18} aria-hidden />
          </button>
        )}
      </search>
      <p role="status">
        {query ? '검색 결과' : '전체'} {total}건
      </p>
      {items.length === 0 && (
        <p>
          {query
            ? '검색 결과가 없습니다. 다른 제목으로 검색해 보세요.'
            : '아직 공개된 공지가 없습니다.'}
        </p>
      )}
      <ul className="notices">
        {items.map(item => (
          <li key={item.id}>
            <button
              ref={item.id === returnId ? selected : null}
              type="button"
              onClick={() =>
                load(
                  { name: 'get_notice', arguments: { id: item.id } },
                  { name: 'list_notices', arguments: { query, page } }
                )
              }
            >
              <span>{item.title}</span>
              <DateLabel updatedAt={item.updatedAt} />
              <ChevronRight aria-hidden size={18} />
            </button>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="공지 페이지">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => go(page - 1)}
          >
            이전
          </button>
          <span>
            {page} / {pages}
          </span>
          <button
            type="button"
            disabled={page === pages}
            onClick={() => go(page + 1)}
          >
            다음
          </button>
        </nav>
      )}
    </>
  );
}

function NoticeDetail({ notice, back }: { notice: Notice; back: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => heading.current?.focus(), [notice]);
  return (
    <article>
      <button type="button" onClick={back}>
        <ArrowLeft size={18} aria-hidden />
        목록으로
      </button>
      <h1 ref={heading} tabIndex={-1}>
        {notice.title}
      </h1>
      <DateLabel updatedAt={notice.updatedAt} />
      <section aria-label="공지 본문">
        <Markdown
          skipHtml
          unwrapDisallowed
          components={{ img: ({ alt }) => <span>{alt || '이미지'}</span> }}
          allowedElements={[
            'img',
            'p',
            'strong',
            'em',
            'h2',
            'h3',
            'ul',
            'ol',
            'li',
            'blockquote',
            'br',
            'code',
          ]}
        >
          {notice.body}
        </Markdown>
      </section>
    </article>
  );
}

function render(content: ReactNode) {
  root.render(<main>{content}</main>);
}

function show(
  call: ToolCall,
  content: unknown,
  previous = firstPage,
  returnId?: string
) {
  if (call.name === 'list_notices') {
    const result = NoticeListSchema.safeParse(content);
    if (result.success) {
      return render(
        <NoticeListView
          list={result.data}
          query={call.arguments.query ?? ''}
          returnId={returnId}
        />
      );
    }
  } else {
    const result = NoticeSchema.safeParse(content);
    if (result.success && result.data.id === call.arguments.id)
      return render(
        <NoticeDetail
          notice={result.data}
          back={() => load(previous, firstPage, result.data.id)}
        />
      );
  }
  render(
    <>
      <h1>공개 공지</h1>
      <p role="alert">
        공지를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
      </p>
      <button
        className="primary"
        type="button"
        onClick={() => load(call, previous, returnId)}
      >
        다시 시도
      </button>
      <button type="button" onClick={() => load(previous)}>
        목록으로
      </button>
    </>
  );
}

let generation = 0;
function loading() {
  render(<p role="status">공지를 불러오는 중…</p>);
  return ++generation;
}

async function load(call: ToolCall, previous = firstPage, returnId?: string) {
  const current = loading();
  const result = await app
    .callServerTool(call, { timeout: 8000 })
    .catch(() => null);
  if (current === generation)
    show(
      call,
      result?.isError ? undefined : result?.structuredContent,
      previous,
      returnId
    );
}

let initial: ToolCall = firstPage;
app.ontoolinput = ({ arguments: args }) => {
  const detail = GetNoticeReqSchema.safeParse(args);
  const list = ListNoticesReqSchema.safeParse(args);
  if (detail.success) initial = { name: 'get_notice', arguments: detail.data };
  else if (list.success)
    initial = { name: 'list_notices', arguments: list.data };
  loading();
};
app.ontoolresult = result =>
  show(initial, result.isError ? undefined : result.structuredContent);
app.ontoolcancelled = () => show(initial, undefined);
loading();
app.connect(undefined, { timeout: 5000 }).catch(() => {
  render(
    <p role="alert">
      호스트에 연결하지 못했습니다. 호스트 화면을 새로고침해 주세요.
    </p>
  );
});
