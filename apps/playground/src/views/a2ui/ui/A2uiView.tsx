'use client';

import { A2uiSurface, type ReactCatalogComponent } from '@a2ui/react';
import { MessageProcessor, type SurfaceModel } from '@a2ui/web_core';
import { useEffect, useState } from 'react';
import { FormProvider } from 'react-hook-form';

import { filterPosts, messages } from '../model/messages';
import useSearchForm from '../model/useSearchForm';
import { catalog } from './catalog';

export default function A2uiView() {
  const methods = useSearchForm();
  const [surfaces, setSurfaces] = useState<
    Record<string, SurfaceModel<ReactCatalogComponent>>
  >({});
  const [trace, setTrace] = useState<ReturnType<typeof filterPosts>>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const processor = new MessageProcessor(
      [catalog],
      event => {
        const next = filterPosts(event);
        if (!next) {
          setFailed(true);
          return;
        }
        processor.processMessages(next.response);
        setTrace(next);
      },
      {
        version: '1.0',
        reportErrorsOnly: true,
        errorHandler: () => setFailed(true),
      }
    );
    const subscription = processor.onSurfaceCreated(surface =>
      setSurfaces(previous => ({ ...previous, [surface.id]: surface }))
    );
    processor.processMessages(messages);
    return () => {
      subscription.unsubscribe();
      processor.dispose();
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1
        tabIndex={-1}
        className="text-2xl font-bold tracking-tight sm:text-3xl"
      >
        A2UI 게시글 검색
      </h1>
      <p className="mt-3 mb-7 leading-7 text-muted">
        제목에 ‘배포’를 입력해 보세요. 이 브라우저에서 예시 게시글을 검색하고
        A2UI가 주고받은 JSON을 확인할 수 있습니다.
      </p>
      {failed ? (
        <p role="alert" className="text-danger">
          화면에 허용되지 않은 메시지가 들어왔습니다. 페이지를 새로 고쳐 주세요.
        </p>
      ) : surfaces.search && surfaces.results ? (
        <FormProvider {...methods}>
          <A2uiSurface surface={surfaces.search} />
          <A2uiSurface surface={surfaces.results} />
        </FormProvider>
      ) : (
        <p role="status">검색 화면을 불러오는 중입니다.</p>
      )}
      <details className="mt-7">
        <summary className="cursor-pointer py-3 font-semibold text-accent hover:text-accent-hover">
          A2UI 메시지와 이벤트 보기
        </summary>
        {trace && (
          <>
            <h2 className="mt-4 mb-2 font-semibold">최근 검색 이벤트와 응답</h2>
            <pre className="rounded bg-surface p-4 text-sm break-all whitespace-pre-wrap">
              {JSON.stringify(trace, null, 2)}
            </pre>
          </>
        )}
        <h2 className="mt-4 mb-2 font-semibold">처음 화면을 만든 메시지</h2>
        <pre className="rounded bg-surface p-4 text-sm break-all whitespace-pre-wrap">
          {JSON.stringify(messages, null, 2)}
        </pre>
      </details>
    </div>
  );
}
