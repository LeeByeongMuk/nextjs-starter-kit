import 'server-only';

import { AccountIdResSchema } from '@shared/api/types';

import { getAccessToken } from './accessToken';
import { fetchApi } from './api';

/** 화면에서 확인한 계정과 일치할 때만 변경 요청에 사용할 동일한 토큰을 반환한다. */
export async function getAccountAuth(
  userId: string,
  mismatchMessage = '요청한 계정으로 로그인되어 있지 않습니다.'
) {
  if (typeof userId !== 'string' || !userId.trim()) {
    throw new Error(mismatchMessage);
  }

  const accessToken = await getAccessToken();
  if (!accessToken) throw new Error('로그인이 필요합니다.');

  const auth = { accessToken };
  const { data } = await fetchApi('/api/users', {
    method: 'GET',
    auth,
    schema: AccountIdResSchema,
  });
  if (data.id !== userId) throw new Error(mismatchMessage);
  return auth;
}
