import {
  A2uiSurface,
  createComponentImplementation,
  type ReactCatalogComponent,
  useA2uiSurface,
  useSignalValue,
} from '@a2ui/react';
import { Catalog, MessageProcessor, type SurfaceModel } from '@a2ui/web_core';
import { useEffect, useRef, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { z } from 'zod';

import { type DraftFormInput, DraftFormSchema } from '../model/form';
import styles from './AssistantView.module.css';

const catalogId = 'urn:frontend-kit:notice-preview';
const surfaceId = 'notice';
const dataPath = '/draft';
const preview = createComponentImplementation(
  {
    name: 'NoticePreview',
    schema: z.strictObject({ dataPath: z.literal(dataPath) }),
  },
  function NoticePreview() {
    const surface = useA2uiSurface();
    if (!surface) throw new Error('미리보기 화면을 찾을 수 없습니다.');
    const draft = DraftFormSchema.safeParse(
      useSignalValue(surface.dataModel.getSignal(dataPath))
    );
    if (!draft.success)
      return <p>제목과 본문을 올바르게 입력하면 미리보기가 표시됩니다.</p>;

    return (
      <article aria-label="공지 미리보기">
        <h3>{draft.data.title}</h3>
        <p>{draft.data.body}</p>
      </article>
    );
  }
);
const catalog = new Catalog<ReactCatalogComponent>(catalogId, '1.0', [preview]);

/** 승인 동작은 카탈로그에 노출하지 않고, 검증한 텍스트만 데이터 모델에 반영한다. */
export default function DraftPreview() {
  const [title, body] = useWatch<DraftFormInput, ['title', 'body']>({
    name: ['title', 'body'],
  });
  const [surface, setSurface] = useState<SurfaceModel<ReactCatalogComponent>>();
  const [failed, setFailed] = useState(false);
  const processor = useRef<MessageProcessor<ReactCatalogComponent> | null>(
    null
  );

  useEffect(() => {
    const instance = new MessageProcessor([catalog], undefined, {
      version: '1.0',
      reportErrorsOnly: true,
      errorHandler: () => setFailed(true),
    });
    const subscription = instance.onSurfaceCreated(setSurface);
    processor.current = instance;
    instance.processMessages([
      { version: '1.0', createSurface: { surfaceId, catalogId } },
      {
        version: '1.0',
        updateComponents: {
          surfaceId,
          components: [{ id: 'root', component: 'NoticePreview', dataPath }],
        },
      },
    ]);
    return () => {
      processor.current = null;
      subscription.unsubscribe();
      instance.dispose();
    };
  }, []);

  useEffect(() => {
    const next = DraftFormSchema.safeParse({ title, body });
    processor.current?.processMessages({
      version: '1.0',
      updateDataModel: {
        surfaceId,
        path: dataPath,
        value: next.success ? next.data : null,
      },
    });
  }, [title, body]);

  return (
    <section className={styles.preview} aria-label="A2UI 미리보기">
      <h2>A2UI 미리보기</h2>
      {failed ? (
        <p role="alert">
          미리보기를 열지 못했습니다. 초안을 거절한 뒤 다시 작성해 주세요.
        </p>
      ) : surface ? (
        <A2uiSurface surface={surface} />
      ) : (
        <p role="status">미리보기를 불러오는 중입니다.</p>
      )}
    </section>
  );
}
