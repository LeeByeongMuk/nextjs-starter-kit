import { setupServer } from 'msw/node';

/** 각 테스트가 필요한 응답만 등록하는 로컬 요청 인터셉터. */
export const server = setupServer();
