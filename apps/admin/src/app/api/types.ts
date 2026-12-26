import { MemberFieldsSchema } from '@entities/member';
import { PostFormSchema } from '@entities/post';
import { MAX_SEARCH_LENGTH } from '@shared/config/pagination';
import { z } from 'zod';

import { ApiError } from './http';

const pagination = {
  q: z.string().max(MAX_SEARCH_LENGTH).default(''),
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.int().positive())
    .default(1),
  sort: z.string().optional(),
};

/** 공개 공지에는 페이지 번호 외의 검색 조건을 받지 않는다. */
export const NoticesReqSchema = z.strictObject({
  page: pagination.page,
});

/** 같은 필드 규칙으로 회원 목록과 편집 요청을 검사한다. */
export const MembersReqSchema = z.strictObject({
  ...pagination,
  role: MemberFieldsSchema.shape.role.optional(),
  status: MemberFieldsSchema.shape.status.optional(),
});

/** 게시글 분류와 공개 상태를 함께 적용할 수 있다. */
export const PostsReqSchema = z.strictObject({
  ...pagination,
  category: PostFormSchema.shape.category.optional(),
  status: PostFormSchema.shape.status.optional(),
});

/** 로그인 실패 응답에는 입력값을 반영하지 않는다. */
export const LoginReqSchema = z.strictObject({ password: z.string() });

const creation = { requestId: z.uuidv4().optional() };
const version = { version: z.string().min(1).max(128) };

/** 삭제에도 마지막으로 조회한 버전이 필요하다. */
export const DeletePostReqSchema = z.strictObject(version);

/** 등록 시 서버가 생성하는 회원 정보는 받지 않는다. */
export const CreateMemberReqSchema =
  MemberFieldsSchema.strict().extend(creation);

/** 수정 시 서버가 생성하는 회원 정보 중 버전만 받는다. */
export const UpdateMemberReqSchema =
  MemberFieldsSchema.strict().extend(version);

/** 게시글 작성자는 서버에서 결정한다. */
export const CreatePostReqSchema = PostFormSchema.strict().extend(creation);

/** 게시글의 마지막 조회 이후 변경을 감지한다. */
export const UpdatePostReqSchema = PostFormSchema.strict().extend(version);

/** 상세 검증 오류는 응답 본문에 노출하지 않는다. */
export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new ApiError(400, 'invalid');
  return result.data;
}
