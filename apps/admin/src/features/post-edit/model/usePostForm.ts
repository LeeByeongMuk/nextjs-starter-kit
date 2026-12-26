import {
  type Post,
  POST_FORM_DEFAULT_VALUES,
  type PostFormInput,
  PostFormSchema,
} from '@entities/post';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

/** 수정할 때도 게시글 식별자와 작성자는 폼 값에 넣지 않는다. */
export function usePostForm(post?: Post) {
  return useForm<PostFormInput>({
    defaultValues: post ? PostFormSchema.parse(post) : POST_FORM_DEFAULT_VALUES,
    resolver: zodResolver(PostFormSchema),
  });
}
