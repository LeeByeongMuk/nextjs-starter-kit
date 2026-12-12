'use server';

import { getAccountAuth } from '@shared/lib/accountAuth';
import { fetchApi } from '@shared/lib/api';

import {
  DeleteAccountReq,
  DeleteAccountReqSchema,
  DeleteAccountRes,
  DeleteAccountResSchema,
  UpdateAccountReq,
  UpdateAccountReqSchema,
  UpdateAccountRes,
  UpdateAccountResSchema,
} from './types';

/** 로그인한 회원의 프로필을 수정하고 갱신된 공개 필드를 전달한다. */
export const fetchUpdateAccount = async (
  req: UpdateAccountReq
): Promise<UpdateAccountRes> => {
  const parsed = UpdateAccountReqSchema.safeParse(req);
  if (!parsed.success) {
    throw new Error('회원 정보 입력을 확인해 주세요.');
  }
  const { user_id, ...profile } = parsed.data;

  return fetchApi('/api/users', {
    method: 'PUT',
    auth: await getAccountAuth(
      user_id,
      '수정 중인 계정으로 로그인되어 있지 않습니다.'
    ),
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

  const params = new URLSearchParams({ deleted_reason });
  return fetchApi(`/api/users?${params}`, {
    method: 'DELETE',
    auth: await getAccountAuth(
      user_id,
      '탈퇴를 확인한 계정으로 로그인되어 있지 않습니다.'
    ),
    body: JSON.stringify({ deleted_reason }),
    schema: DeleteAccountResSchema,
  });
};
