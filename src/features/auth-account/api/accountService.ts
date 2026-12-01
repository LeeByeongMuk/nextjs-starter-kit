'use server';

import { fetchApi } from '@shared/lib/api';

import {
  AccountIdResSchema,
  DeleteAccountReq,
  DeleteAccountReqSchema,
  DeleteAccountRes,
  DeleteAccountResSchema,
  UpdateAccountReq,
  UpdateAccountReqSchema,
  UpdateAccountRes,
  UpdateAccountResSchema,
} from './types';

// 다른 탭에서 계정을 바꾸면 이전 화면의 폼과 현재 요청의 API 토큰이 서로 다른 회원을 가리킬 수 있다.
async function isCurrentAccount(userId: string) {
  const { data } = await fetchApi('/api/users', {
    method: 'GET',
    auth: 'required',
    schema: AccountIdResSchema,
  });
  return data.id === userId;
}

/** 로그인한 회원의 프로필을 수정하고 갱신된 공개 필드를 전달한다. */
export const fetchUpdateAccount = async (
  req: UpdateAccountReq
): Promise<UpdateAccountRes> => {
  const parsed = UpdateAccountReqSchema.safeParse(req);
  if (!parsed.success) {
    throw new Error('회원 정보 입력을 확인해 주세요.');
  }
  const { user_id, ...profile } = parsed.data;
  if (!(await isCurrentAccount(user_id))) {
    throw new Error('수정 중인 계정으로 로그인되어 있지 않습니다.');
  }

  return fetchApi('/api/users', {
    method: 'PUT',
    auth: 'required',
    body: JSON.stringify(profile),
    schema: UpdateAccountResSchema,
  });
};

/** 화면에서 탈퇴를 확인한 계정으로 로그인되어 있을 때만 그 회원의 탈퇴를 요청한다. */
export const fetchDeleteAccount = async (
  req: DeleteAccountReq
): Promise<DeleteAccountRes> => {
  const parsed = DeleteAccountReqSchema.safeParse(req);
  if (!parsed.success) {
    throw new Error('회원 탈퇴 사유를 확인해 주세요.');
  }
  const { deleted_reason, user_id } = parsed.data;

  if (!(await isCurrentAccount(user_id))) {
    throw new Error('탈퇴를 확인한 계정으로 로그인되어 있지 않습니다.');
  }

  const params = new URLSearchParams({ deleted_reason });
  return fetchApi(`/api/users?${params}`, {
    method: 'DELETE',
    auth: 'required',
    body: JSON.stringify({ deleted_reason }),
    schema: DeleteAccountResSchema,
  });
};
