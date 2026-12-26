import { createResource } from '@shared/api/resource';

import { MemberFieldsSchema, MemberSchema } from '../model/member';

const { list, read, save, subscribe } = createResource(
  '/members',
  MemberSchema,
  MemberFieldsSchema
);

/** 회원은 목록 조회, 상세 조회, 등록과 수정만 허용한다. */
export const memberApi = { list, read, save, subscribe };
