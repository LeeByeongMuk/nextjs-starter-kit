import { createDemoPostHandlers } from './demoPostHandler';
import { postReadHandler, postWriteHandler } from './postHandler';
import { userHandler } from './userHandler';

const sharedHandlers = [...userHandler, ...postWriteHandler];

/** 테스트마다 개별 요청을 재정의할 수 있는 Jest 기본 핸들러 */
export const handlers = [...sharedHandlers, ...postReadHandler];

/** 개발 서버에서는 검색 조건과 게시글 식별자를 반영한다. */
export const mockHandlers = [
  ...sharedHandlers,
  ...createDemoPostHandlers({ writable: false }),
];

/** 단일 사용자용 데모에서는 실행 중인 서버 안에서만 게시글을 변경한다. */
export const createDemoHandlers = () => [
  ...userHandler,
  ...createDemoPostHandlers({ writable: true }),
];
