import { z } from 'zod';

const categories = z.enum(
  ['notice', 'guide', 'update'],
  '분류를 선택해 주세요.'
);
const statuses = z.enum(['draft', 'published'], '상태를 선택해 주세요.');

/** 목록 필터와 편집 폼에서 함께 쓰는 분류 */
export const categoryLabels = {
  notice: '공지',
  guide: '이용 안내',
  update: '업데이트',
} satisfies Record<z.infer<typeof categories>, string>;

/** 게시글의 공개 상태 */
export const statusLabels = {
  draft: '초안',
  published: '게시 중',
} satisfies Record<z.infer<typeof statuses>, string>;

/** 본문의 들여쓰기와 줄 끝 공백은 마크다운 문법이므로 보존한다. */
export const PostFormSchema = z.object({
  title: z
    .string('제목을 입력해 주세요.')
    .regex(/\S/, '제목을 입력해 주세요.')
    .refine(value => value.length <= 100, '제목은 100자 이내로 입력해 주세요.'),
  category: categories,
  status: statuses,
  body: z
    .string('본문을 입력해 주세요.')
    .regex(/\S/, '본문을 입력해 주세요.')
    .refine(
      value => value.length <= 20000,
      '본문은 20,000자 이내로 입력해 주세요.'
    ),
});

/** 작성과 수정에서 공유하는 입력값 */
export type PostFormInput = z.input<typeof PostFormSchema>;

/** 새 게시글은 초안으로 시작한다. */
export const POST_FORM_DEFAULT_VALUES: PostFormInput = {
  title: '',
  category: 'notice',
  status: 'draft',
  body: '',
};

/** 로컬 저장소에서 읽고 쓰는 게시글 */
export const PostSchema = PostFormSchema.extend({
  id: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  author: z.string().regex(/\S/),
  updatedAt: z.iso.datetime(),
});

/** 작성자와 최종 수정 시각을 포함한 게시글 */
export type Post = z.infer<typeof PostSchema>;
