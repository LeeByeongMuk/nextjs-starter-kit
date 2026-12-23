import { randomUUID } from 'node:crypto';

import { getHandlerURI } from '@shared/lib/url';
import { http, HttpResponse } from 'msw/http';

import { createDemoPostHandlers } from './demoPostHandler';
import { postReadHandler, postWriteHandler } from './postHandler';
import { createUserHandlers } from './userHandler';

const sharedHandlers = [...createUserHandlers(), ...postWriteHandler];

/** 테스트마다 개별 요청을 재정의할 수 있는 Jest 기본 핸들러 */
export const handlers = [...sharedHandlers, ...postReadHandler];

/** 개발 서버에서는 검색 조건과 게시글 식별자를 반영한다. */
export const mockHandlers = [...sharedHandlers, ...createDemoPostHandlers()];

/** 데모 실행마다 독립적인 API 토큰과 게시글 저장소를 사용한다. */
export function createDemoHandlers() {
  const accessToken = randomUUID();
  return [
    http.all(getHandlerURI('/api/users'), ({ request }) => {
      if (request.headers.get('Authorization') !== accessToken)
        return new HttpResponse(null, { status: 401 });
    }),
    ...createUserHandlers(accessToken),
    ...createDemoPostHandlers(accessToken),
  ];
}
