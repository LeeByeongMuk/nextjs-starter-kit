import {
  type Post,
  postApi,
  PostDraftContext,
  type PostFormInput,
  PostFormSchema,
  savePost,
} from '@entities/post';
import { ConfirmDialog, toast } from '@frontend-kit/ui';
import { AdminApiError, isApiMode } from '@shared/api/admin';
import { useRequest } from '@shared/api/useRequest';
import { useContext, useEffect, useRef } from 'react';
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
  const requestId = useRef<string | undefined>(undefined);
  const blocker = useBlocker(() => isDirty && !saved.current);
  const draft = useContext(PostDraftContext);
  const original = useRef(post);
  const { getValues, reset } = methods;

  useEffect(
    () =>
      draft?.connect(
        post?.id,
        () =>
          isDirty && !saved.current
            ? {
                original: original.current,
                fields: getValues(),
                requestId: requestId.current,
              }
            : undefined,
        pending => {
          // 저장 응답만 잃고 같은 글을 다시 읽었다면 서버의 최신 버전을 그대로 쓴다.
          if (
            pending.original &&
            PostFormSchema.keyof().options.every(
              field => getValues(field) === pending.fields[field]
            )
          )
            return;
          // 재로그인 중 다른 탭에서 수정한 글을 덮어쓰지 않도록 원래 버전을 유지한다.
          original.current = pending.original;
          requestId.current = pending.requestId;
          reset(pending.fields, { keepDefaultValues: true });
          toast.success('이 탭에서 작성 중이던 게시글을 복원했습니다.');
        }
      ),
    [draft, post?.id, getValues, reset, isDirty]
  );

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

  const run = useRequest();

  function handleSave(input: PostFormInput) {
    if (saved.current) return;
    toast.dismiss();
    return run(
      async () => {
        if (!isApiMode()) return savePost(input, post);
        if (!post) requestId.current ??= crypto.randomUUID();
        return (await postApi.save(input, original.current, requestId.current))
          .id;
      },
      id => {
        saved.current = true;
        toast.success(
          post ? '게시글을 수정했습니다.' : '게시글을 작성했습니다.'
        );
        returnToList(id);
      },
      error => {
        const stale =
          error instanceof AdminApiError && [404, 409].includes(error.status);
        methods.setError('root.save', {
          message: stale
            ? '게시글이 변경되었거나 삭제되었습니다. 작성한 내용을 복사한 뒤 최신 글을 확인해 주세요.'
            : isApiMode()
              ? '게시글을 저장하지 못했습니다. 서버 연결을 확인한 뒤 다시 시도해 주세요.'
              : '게시글을 저장하지 못했습니다. 작성한 내용을 복사한 뒤 브라우저 저장 공간과 최신 글을 확인해 주세요.',
        });
      }
    );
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
