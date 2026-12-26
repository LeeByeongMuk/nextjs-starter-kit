'use client';

import {
  PROJECT_NAME_DEFAULT_VALUES,
  type ProjectNameFormInput,
} from '@frontend-kit/core';
import { ConfirmDialog, toast } from '@frontend-kit/ui';
import { useState } from 'react';
import { FormProvider } from 'react-hook-form';

import useProjectNameForm from '../model/useProjectNameForm';
import ProjectNameForm from './ProjectNameForm';

/** 별도의 API 연결 없이 첫 화면과 공통 폼 동작을 확인한다. */
export default function HomeView() {
  const [name, setName] = useState(PROJECT_NAME_DEFAULT_VALUES.name);
  const [confirmReset, setConfirmReset] = useState(false);
  const methods = useProjectNameForm();

  const handlePreview = ({ name }: ProjectNameFormInput) => {
    setName(name);
    toast.success('미리보기를 적용했습니다.');
  };

  const handleReset = () => {
    methods.reset();
    setName(PROJECT_NAME_DEFAULT_VALUES.name);
    setConfirmReset(false);
  };

  return (
    <>
      <div className="border-b border-line pb-10 sm:pb-12">
        <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
          {name}
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted">
          서비스를 시작할 준비가 됐습니다. 아래 파일을 수정해 첫 화면을 만들어
          보세요.
        </p>
        <p className="mt-6 inline-block rounded border border-line bg-surface px-4 py-3 text-sm text-ink">
          <code>src/views/home/ui/HomeView.tsx</code>
        </p>
      </div>
      <section aria-labelledby="preview-title" className="pt-8 sm:pt-10">
        <h2 id="preview-title" className="text-xl font-semibold">
          이름 미리보기
        </h2>
        <p className="mt-2 text-sm text-muted">
          미리보기를 적용하면 위 제목이 바뀝니다. 새로고침하면 기본 이름으로
          돌아갑니다.
        </p>
        <FormProvider {...methods}>
          <ProjectNameForm
            onPreview={handlePreview}
            onReset={() => setConfirmReset(true)}
          />
        </FormProvider>
      </section>
      <ConfirmDialog
        open={confirmReset}
        title="이름을 초기화할까요?"
        description="입력한 서비스 이름을 기본값으로 되돌립니다."
        confirmLabel="초기화"
        onCancel={() => setConfirmReset(false)}
        onConfirm={handleReset}
      />
    </>
  );
}
