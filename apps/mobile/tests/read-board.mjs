import { BoardFeedSchema, boardSpec } from '@frontend-kit/core/board';

import { request } from '../src/entities/notice/api/noticeService.ts';

const result = await request(
  '/api/board',
  AbortSignal.timeout(15000),
  body => BoardFeedSchema.safeParse(body).data
);
if (result.status !== 'ready')
  throw new Error(`공지 홈 조회 실패 (${result.status})`);
const { revision, notices } = result.data;
const spec = boardSpec(result.data);
process.stdout.write(JSON.stringify({ revision, notices, spec }));
