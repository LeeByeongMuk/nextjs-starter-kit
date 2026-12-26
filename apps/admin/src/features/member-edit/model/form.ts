import { MemberFieldsSchema } from '@entities/member';
import type { z } from 'zod';

/** 회원 등록과 상세 수정에 공통으로 적용하는 검증 규칙 */
export const MemberFormSchema = MemberFieldsSchema;

/** 이름, 이메일, 역할과 상태 편집값 */
export type MemberFormInput = z.input<typeof MemberFormSchema>;

/** 새 회원은 일반 회원으로 등록하고 승인 전까지 대기 상태로 둔다. */
export const MEMBER_DEFAULT_VALUES: MemberFormInput = {
  name: '',
  email: '',
  role: 'member',
  status: 'pending',
};
