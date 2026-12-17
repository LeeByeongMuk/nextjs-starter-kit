'use client';

import { AuthenticatedContent, useSessionUserId } from '@entities/auth';
import {
  CreatePostForm,
  type CreatePostFormOutput,
  useCreatePost,
  useCreatePostForm,
} from '@features/post-create';
import LayerSpinner from '@shared/ui/spinner/LayerSpinner';
import { useRouter } from 'next/navigation';
import { FormProvider } from 'react-hook-form';

/** 게시글 편집 폼과 진행 상태를 조합한다. */
export default function PostCreateView() {
  return (
    <AuthenticatedContent>
      <PostCreate />
    </AuthenticatedContent>
  );
}

function PostCreate() {
  const router = useRouter();
  const userId = useSessionUserId();
  const methods = useCreatePostForm();
  const { mutateAsync, isPending } = useCreatePost();

  const handleCreatePost = (data: CreatePostFormOutput) =>
    mutateAsync(
      {
        user_id: userId ?? '',
        title: data.title,
        type: data.type,
        contents: data.contents,
        is_open: data.isOpen === '1',
      },
      { onSuccess: res => router.push(`/post/${res.data.id}`) }
    );

  return (
    <FormProvider {...methods}>
      <section className="mx-auto w-full max-w-[760px]">
        <header className="mb-8 border-b border-line pb-7">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            글쓰기
          </h1>
          <p className="mt-4 text-muted">
            제목과 본문을 작성하고 공개 범위를 선택해 주세요.
          </p>
        </header>
        <CreatePostForm handleCreatePost={handleCreatePost} />
      </section>

      {isPending && <LayerSpinner />}
    </FormProvider>
  );
}
