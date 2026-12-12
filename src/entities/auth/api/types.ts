import { ApiResponseSchema, UserIdSchema } from '@shared/api/types';
import { z } from 'zod';

/** Auth.js 이메일 로그인에 필요한 입력 */
export interface CredentialsReq {
  email: string;
  password: string;
}

/** Auth.js CSRF 토큰 응답 */
export const CsrfResSchema = z.object({ csrfToken: z.string().min(1) });

/** Auth.js 로그인 결과를 판별할 복귀 주소 */
export const CallbackResSchema = z.object({ url: z.string() });

/** 회원 프로필 스키마 — 숫자로 온 식별자는 문자열로, 비어 있는 닉네임은 빈 문자열로 맞춘다 */
export const UserDataSchema = z.object({
  id: UserIdSchema,
  email: z.string(),
  name: z.string(),
  nickname: z
    .string()
    .nullish()
    .transform(nickname => nickname ?? ''),
});

/** 회원 프로필 */
export type UserData = z.infer<typeof UserDataSchema>;

/** 회원 조회 응답 스키마 */
export const UserResSchema = ApiResponseSchema.extend({ data: UserDataSchema });

/** 회원 조회 응답 */
export type UserRes = z.infer<typeof UserResSchema>;
