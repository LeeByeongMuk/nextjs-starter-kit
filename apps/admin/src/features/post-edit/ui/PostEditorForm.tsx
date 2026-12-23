import { type Post, type PostFormInput, savePost } from '@entities/post';
import { ConfirmDialog, toast } from '@frontend-kit/ui';
import { useEffect, useRef } from 'react';
import { FormProvider } from 'react-hook-form';
import { useBlocker, useNavigate } from 'react-router';

import { usePostForm } from '../model/usePostForm';
import PostForm from './PostForm';

interface PostEditorFormProps {
  post?: Post;
  listUrl: string;
}

/** 저장하기 전 취소와 다른 화면으로의 이동을 같은 방식으로 확인한다. */
export default function PostEditorForm({ post, listUrl }: PostEditorFormProps) {
  const methods = usePostForm(post);
  const { isDirty } = methods.formState;
  const navigate = useNavigate();
  const saved = useRef(false);
  const blocker = useBlocker(() => isDirty && !saved.current);

  useEffect(() => {
    if (!isDirty) return;
    function warnOnExit(event: BeforeUnloadEvent) {
      if (!saved.current) event.preventDefault();
    }
    window.addEventListener('beforeunload', warnOnExit);
    return () => window.removeEventListener('beforeunload', warnOnExit);
  }, [isDirty]);

  function returnToList(id?: string) {
    void navigate(listUrl, { replace: true, state: { focusPostId: id } });
  }

  function handleSave(input: PostFormInput) {
    if (saved.current) return;
    toast.dismiss();
    let id;
    try {
      id = savePost(input, post);
    } catch {
      methods.setError('root.save', {
        message:
          '게시글을 저장하지 못했습니다. 작성한 내용을 복사한 뒤 브라우저 저장 공간과 최신 글을 확인해 주세요.',
      });
      return;
    }
    saved.current = true;
    toast.success(post ? '게시글을 수정했습니다.' : '게시글을 작성했습니다.');
    returnToList(id);
  }

  return (
    <FormProvider {...methods}>
      <PostForm onSave={handleSave} onCancel={() => returnToList(post?.id)} />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="저장하지 않고 나갈까요?"
        description="작성 중인 내용은 사라집니다."
        confirmLabel="나가기"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
    </FormProvider>
  );
}
